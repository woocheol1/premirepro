(function (root, factory) {
  "use strict";
  var homographyTools = root && root.TFAgentMaskToMotionHomography;
  var api;
  if (!homographyTools && typeof module === "object" && module && module.exports && typeof require === "function") {
    homographyTools = require("./mask-to-motion-homography.js");
  }
  api = factory(homographyTools || {});
  if (root) root.TFAgentMaskToMotionModel = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function (homographyTools) {
  "use strict";

  function conversionError(message) {
    var error = new Error(message);
    error.code = "MASK_CONVERSION_INVALID";
    return error;
  }

  function finitePair(value, name) {
    if (!Array.isArray(value) || value.length !== 2 || !Number.isFinite(Number(value[0])) || !Number.isFinite(Number(value[1]))) {
      throw conversionError(name + " 값이 올바르지 않습니다.");
    }
    return [Number(value[0]), Number(value[1])];
  }

  function centerOf(points) {
    var totalX = 0;
    var totalY = 0;
    var valid;
    if (!Array.isArray(points) || !points.length) throw conversionError("마스크 중심점이 없습니다.");
    valid = points.map(function (point) { return finitePair(point, "마스크 중심점"); });
    valid.forEach(function (point) {
      totalX += point[0];
      totalY += point[1];
    });
    return [totalX / valid.length, totalY / valid.length];
  }

  function normalizeSamples(samples) {
    var byTicks = {};
    if (!Array.isArray(samples) || !samples.length) throw conversionError("변환할 마스크 키프레임이 없습니다.");
    samples.forEach(function (sample) {
      var ticks = Number(sample && sample.ticks);
      if (!Number.isFinite(ticks)) throw conversionError("마스크 키프레임 시간이 올바르지 않습니다.");
      byTicks[String(ticks)] = { ticks: ticks, center: centerOf(sample.points) };
    });
    return Object.keys(byTicks).map(function (key) { return byTicks[key]; }).sort(function (left, right) {
      return left.ticks - right.ticks;
    });
  }

  function chooseReference(samples, mode, requestedTicks) {
    var target;
    var chosen;
    if (mode !== "playhead") return samples[0];
    target = Number(requestedTicks);
    if (!Number.isFinite(target)) throw conversionError("현재 재생 헤드 시간을 확인할 수 없습니다.");
    chosen = samples[0];
    samples.slice(1).forEach(function (sample) {
      if (Math.abs(sample.ticks - target) < Math.abs(chosen.ticks - target)) chosen = sample;
    });
    return chosen;
  }

  function roundCoordinate(value) {
    return Math.round(value * 1000000) / 1000000;
  }

  function finiteNumber(value, name) {
    var number = Number(value);
    if (!Number.isFinite(number)) throw conversionError(name + " 값이 올바르지 않습니다.");
    return number;
  }

  function normalizeMotionSamples(samples) {
    var byTicks = {};
    if (!Array.isArray(samples) || !samples.length) throw conversionError("변환할 마스크 키프레임이 없습니다.");
    samples.forEach(function (sample) {
      var ticks = finiteNumber(sample && sample.ticks, "마스크 키프레임 시간");
      var center = sample && sample.center ? finitePair(sample.center, "마스크 중심점") : centerOf(sample && sample.points);
      var scale = sample && sample.scale ? finitePair(sample.scale, "마스크 크기") : [1, 1];
      var corners = [];
      if (sample && Array.isArray(sample.corners) && sample.corners.length) {
        corners = sample.corners.map(function (point) { return finitePair(point, "마스크 꼭짓점"); });
      }
      byTicks[String(ticks)] = {
        ticks: ticks,
        center: center,
        scale: scale,
        rotation: finiteNumber(sample && sample.rotation !== undefined ? sample.rotation : 0, "마스크 회전"),
        corners: corners
      };
    });
    return Object.keys(byTicks).map(function (key) { return byTicks[key]; }).sort(function (left, right) {
      return left.ticks - right.ticks;
    });
  }

  function scaleRatio(sample, reference) {
    var sampleArea = Math.abs(sample.scale[0] * sample.scale[1]);
    var referenceArea = Math.abs(reference.scale[0] * reference.scale[1]);
    if (referenceArea <= 0 || sampleArea <= 0) throw conversionError("마스크 크기 값은 0보다 커야 합니다.");
    return Math.sqrt(sampleArea / referenceArea);
  }

  function buildPositionTrack(samples, reference, input, basePosition, frameSize) {
    var normalized = input.coordinateSpace === "normalized";
    return samples.map(function (sample) {
      var deltaX = (sample.center[0] - reference.center[0]) * (normalized ? 1 : frameSize[0]);
      var deltaY = (sample.center[1] - reference.center[1]) * (normalized ? 1 : frameSize[1]);
      if (input.reverse) {
        var radians = -(sample.rotation - reference.rotation) * Math.PI / 180;
        var cosine = Math.cos(radians);
        var sine = Math.sin(radians);
        var rotatedX = deltaX * cosine - deltaY * sine;
        var rotatedY = deltaX * sine + deltaY * cosine;
        var ratio = scaleRatio(sample, reference);
        deltaX = -rotatedX / ratio;
        deltaY = -rotatedY / ratio;
      }
      return {
        ticks: input.clipStartTicks + sample.ticks,
        value: [roundCoordinate(basePosition[0] + deltaX), roundCoordinate(basePosition[1] + deltaY)]
      };
    });
  }

  function buildScaleTrack(samples, reference, input, baseScale) {
    return samples.map(function (sample) {
      var ratio = scaleRatio(sample, reference);
      return {
        ticks: input.clipStartTicks + sample.ticks,
        value: roundCoordinate(baseScale * (input.reverse ? 1 / ratio : ratio))
      };
    });
  }

  function buildRotationTrack(samples, reference, input, baseRotation) {
    return samples.map(function (sample) {
      var delta = sample.rotation - reference.rotation;
      return {
        ticks: input.clipStartTicks + sample.ticks,
        value: roundCoordinate(baseRotation + (input.reverse ? -delta : delta))
      };
    });
  }

  function buildCornerPinTrack(samples, reference, input, baseCorners, frameSize) {
    var normalized = input.coordinateSpace === "normalized";
    if (!reference.corners.length || samples.some(function (sample) { return sample.corners.length !== 4; })) {
      throw conversionError("Corner Pin 변환에 필요한 마스크 꼭짓점 데이터가 없습니다.");
    }
    var normalizedBase = baseCorners.map(function (point) {
      var pair = finitePair(point, "Corner Pin 꼭짓점");
      return normalized ? pair : [pair[0] / frameSize[0], pair[1] / frameSize[1]];
    });
    return samples.map(function (sample) {
      var transform = input.reverse ? homographyTools.solve(sample.corners, reference.corners) : homographyTools.solve(reference.corners, sample.corners);
      var value = normalizedBase.map(function (point) {
        var transformed = homographyTools.transform(transform, point);
        return [
          roundCoordinate(transformed[0] * (normalized ? 1 : frameSize[0])),
          roundCoordinate(transformed[1] * (normalized ? 1 : frameSize[1]))
        ];
      });
      return { ticks: input.clipStartTicks + sample.ticks, value: value };
    });
  }

  function buildMotionTracks(options) {
    var input = options || {};
    var samples = normalizeMotionSamples(input.samples);
    var frameSize = finitePair(input.frameSize, "시퀀스 프레임 크기");
    var clipStartTicks = finiteNumber(input.clipStartTicks || 0, "클립 시작 시간");
    var reference = chooseReference(samples, input.referenceMode || "first", input.referenceTicks);
    var applied = input.appliedItems || {};
    var baseValues = input.baseValues || {};
    var normalizedInput = {
      coordinateSpace: input.coordinateSpace,
      reverse: Boolean(input.reverse),
      clipStartTicks: clipStartTicks
    };
    var tracks = {};
    if (frameSize[0] <= 0 || frameSize[1] <= 0) throw conversionError("시퀀스 프레임 크기 정보가 올바르지 않습니다.");
    if (!applied.position && !applied.scale && !applied.rotation && !applied.cornerPin) {
      throw conversionError("적용할 모션 항목을 하나 이상 선택하세요.");
    }
    if (applied.position) {
      tracks.position = buildPositionTrack(samples, reference, normalizedInput, finitePair(baseValues.position, "위치"), frameSize);
    }
    if (applied.scale) {
      tracks.scale = buildScaleTrack(samples, reference, normalizedInput, finiteNumber(baseValues.scale, "크기"));
    }
    if (applied.rotation) {
      tracks.rotation = buildRotationTrack(samples, reference, normalizedInput, finiteNumber(baseValues.rotation, "회전"));
    }
    if (applied.cornerPin) {
      if (!Array.isArray(baseValues.corners) || baseValues.corners.length !== 4) {
        throw conversionError("Corner Pin 꼭짓점 값이 올바르지 않습니다.");
      }
      tracks.cornerPin = buildCornerPinTrack(samples, reference, normalizedInput, baseValues.corners, frameSize);
    }
    return { referenceTicks: reference.ticks, tracks: tracks };
  }

  function buildPositionKeyframes(options) {
    var input = options || {};
    var result = buildMotionTracks({
      samples: input.samples,
      referenceMode: input.referenceMode,
      referenceTicks: input.referenceTicks,
      clipStartTicks: input.clipStartTicks,
      frameSize: input.frameSize,
      coordinateSpace: input.coordinateSpace,
      baseValues: { position: input.basePosition },
      appliedItems: { position: true }
    });
    return {
      referenceTicks: result.referenceTicks,
      keyframes: result.tracks.position
    };
  }

  function motionTracksVary(tracks) {
    var source = tracks || {};
    var names = ["position", "scale", "rotation", "cornerPin"];
    var i;
    var j;
    var track;
    var first;
    for (i = 0; i < names.length; i += 1) {
      track = source[names[i]];
      if (!Array.isArray(track) || track.length < 2) continue;
      first = JSON.stringify(track[0].value);
      for (j = 1; j < track.length; j += 1) {
        if (JSON.stringify(track[j].value) !== first) return true;
      }
    }
    return false;
  }

  return {
    buildPositionKeyframes: buildPositionKeyframes,
    buildMotionTracks: buildMotionTracks,
    motionTracksVary: motionTracksVary
  };
}));
