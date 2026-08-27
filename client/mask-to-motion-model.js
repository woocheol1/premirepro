(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentMaskToMotionModel = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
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

  function buildPositionKeyframes(options) {
    var input = options || {};
    var samples = normalizeSamples(input.samples);
    var basePosition = finitePair(input.basePosition, "Motion 위치");
    var frameSize = finitePair(input.frameSize, "시퀀스 프레임 크기");
    var clipStartTicks = Number(input.clipStartTicks || 0);
    var reference = chooseReference(samples, input.referenceMode || "first", input.referenceTicks);
    var normalized = input.coordinateSpace === "normalized";
    if (!Number.isFinite(clipStartTicks) || frameSize[0] <= 0 || frameSize[1] <= 0) {
      throw conversionError("클립 또는 시퀀스 크기 정보가 올바르지 않습니다.");
    }
    return {
      referenceTicks: reference.ticks,
      keyframes: samples.map(function (sample) {
        return {
          ticks: clipStartTicks + sample.ticks,
          value: [
            roundCoordinate(basePosition[0] + (sample.center[0] - reference.center[0]) * (normalized ? 1 : frameSize[0])),
            roundCoordinate(basePosition[1] + (sample.center[1] - reference.center[1]) * (normalized ? 1 : frameSize[1]))
          ]
        };
      })
    };
  }

  return {
    buildPositionKeyframes: buildPositionKeyframes
  };
}));
