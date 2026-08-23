(function (root, factory) {
  "use strict";

  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TFAgentVideoAnalysisModel = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var VIDEO_EXTENSIONS = [
    "mp4", "mov", "m4v", "avi", "mxf", "mkv", "webm", "3gp", "3g2",
    "mpg", "mpeg", "mpe", "m1v", "m2v", "m2p", "m2t", "m2ts", "mts",
    "ts", "wmv", "asf", "dv", "vob", "mod", "tod", "ogv", "ogm", "r3d",
    "braw", "crm", "ari", "arx", "insv", "360", "lrv"
  ];

  var SOURCE_STATES = [
    "validating", "ready", "extracting", "analyzing", "reducing", "complete",
    "cancelled", "error"
  ];

  var SOURCE_STATE_ORDER = {
    extracting: 0,
    analyzing: 1,
    reducing: 2,
    validating: 3,
    ready: 4,
    error: 5,
    cancelled: 6,
    complete: 7
  };

  function finiteNumber(value, fallback) {
    var parsed = Number(value);
    return isFinite(parsed) ? parsed : Number(fallback || 0);
  }

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, finiteNumber(value, minimum)));
  }

  function round(value, digits) {
    var factor = Math.pow(10, digits || 0);
    return Math.round(finiteNumber(value, 0) * factor) / factor;
  }

  function trim(value) {
    return String(value === undefined || value === null ? "" : value).replace(/^\s+|\s+$/g, "");
  }

  function normalizePath(value) {
    var text = trim(value).replace(/\\/g, "/");
    if (/^[A-Za-z]:\/$/.test(text) || text === "/") {
      return text;
    }
    return text.replace(/\/$/, "");
  }

  function pathKey(value) {
    return normalizePath(value).toLowerCase();
  }

  function baseName(value) {
    var path = normalizePath(value);
    var parts = path.split("/");
    return parts.length ? parts[parts.length - 1] : path;
  }

  function extensionOf(value) {
    var match = baseName(value).match(/\.([^.]+)$/);
    return match ? match[1].toLowerCase() : "";
  }

  function hashText(value) {
    var text = String(value || "");
    var hash = 2166136261;
    var index;
    for (index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return (hash >>> 0).toString(16);
  }

  function uniqueText(items, maximum) {
    var seen = {};
    var result = [];
    var index;
    var value;
    var key;
    for (index = 0; index < (items || []).length; index += 1) {
      value = trim(items[index]);
      key = value.toLowerCase();
      if (!value || seen[key]) {
        continue;
      }
      seen[key] = true;
      result.push(value);
      if (maximum && result.length >= maximum) {
        break;
      }
    }
    return result;
  }

  function normalizeSources(items) {
    var seen = {};
    var result = [];
    var index;
    var item;
    var sourcePath;
    var key;
    var extension;
    var size;
    var modifiedAt;
    var fingerprintInput;
    for (index = 0; index < (items || []).length; index += 1) {
      item = items[index] || {};
      sourcePath = normalizePath(item.path || item.fullPath || item.name);
      key = pathKey(sourcePath);
      extension = extensionOf(sourcePath);
      if (!sourcePath || seen[key] || VIDEO_EXTENSIONS.indexOf(extension) < 0) {
        continue;
      }
      seen[key] = true;
      size = Math.max(0, finiteNumber(item.size, 0));
      modifiedAt = Math.max(0, finiteNumber(item.modifiedAt !== undefined ? item.modifiedAt : item.mtimeMs, 0));
      fingerprintInput = key + "|" + String(size) + "|" + String(modifiedAt);
      result.push({
        id: "video-" + hashText(fingerprintInput),
        path: sourcePath,
        pathKey: key,
        name: trim(item.name) || baseName(sourcePath),
        extension: extension,
        size: size,
        modifiedAt: modifiedAt,
        fingerprintInput: fingerprintInput,
        state: "validating",
        selectedForAnalysis: true,
        progress: 0,
        error: "",
        metadata: null,
        prepared: null,
        result: null
      });
    }
    return result;
  }

  function sortSources(items, mode) {
    var source = Array.isArray(items) ? items.slice() : [];
    var sortMode = ["name", "duration", "state"].indexOf(String(mode || "")) >= 0 ? String(mode) : "added";
    return source.sort(function (left, right) {
      var difference = 0;
      if (sortMode === "name") {
        difference = String(left && left.name || "").toLowerCase().localeCompare(String(right && right.name || "").toLowerCase());
      } else if (sortMode === "duration") {
        difference = finiteNumber(left && left.metadata && left.metadata.durationSeconds, Number.MAX_SAFE_INTEGER) -
          finiteNumber(right && right.metadata && right.metadata.durationSeconds, Number.MAX_SAFE_INTEGER);
      } else if (sortMode === "state") {
        difference = finiteNumber(SOURCE_STATE_ORDER[String(left && left.state || "")], 99) -
          finiteNumber(SOURCE_STATE_ORDER[String(right && right.state || "")], 99);
      }
      return difference || finiteNumber(left && left.queueOrder, 0) - finiteNumber(right && right.queueOrder, 0);
    });
  }

  function createFramePlan(durationSeconds, maximumFrames) {
    var duration = Math.max(0, finiteNumber(durationSeconds, 0));
    var maximum = Math.floor(clamp(maximumFrames || 48, 6, 48));
    var desired = Math.ceil(duration / 12) + 1;
    var count;
    var frames = [];
    var index;
    var time;
    if (duration <= 0) {
      return frames;
    }
    count = Math.min(maximum, Math.max(6, desired));
    for (index = 0; index < count; index += 1) {
      time = index === count - 1 ? duration : duration * index / (count - 1);
      frames.push({ index: index, timeSeconds: round(time, 3), path: "" });
    }
    return frames;
  }

  function partitionFrames(frames, maximumPerChunk) {
    var source = Array.isArray(frames) ? frames : [];
    var size = Math.floor(clamp(maximumPerChunk || 12, 1, 12));
    var chunks = [];
    var index;
    var selected;
    var startSeconds;
    var endSeconds;
    for (index = 0; index < source.length; index += size) {
      selected = source.slice(index, index + size);
      startSeconds = index === 0
        ? finiteNumber(selected[0].timeSeconds, 0)
        : round((finiteNumber(source[index - 1].timeSeconds, 0) + finiteNumber(selected[0].timeSeconds, 0)) / 2, 3);
      endSeconds = index + selected.length >= source.length
        ? finiteNumber(selected[selected.length - 1].timeSeconds, startSeconds)
        : round((finiteNumber(selected[selected.length - 1].timeSeconds, startSeconds) +
          finiteNumber(source[index + selected.length].timeSeconds, startSeconds)) / 2, 3);
      if (!(endSeconds > startSeconds)) {
        endSeconds = round(startSeconds + 0.001, 3);
      }
      chunks.push({
        id: "chunk-" + String(chunks.length),
        index: chunks.length,
        startSeconds: startSeconds,
        endSeconds: endSeconds,
        frames: selected
      });
    }
    return chunks;
  }

  function normalizeScene(item, durationSeconds, index) {
    var duration = Math.max(0, finiteNumber(durationSeconds, 0));
    var start = clamp(item && item.startSeconds, 0, duration);
    var end = clamp(item && item.endSeconds, 0, duration);
    var title;
    if (!(end > start)) {
      return null;
    }
    title = trim(item && item.title) || "장면 " + String(index + 1);
    return {
      id: trim(item && item.id) || "scene-" + hashText([start, end, title, index].join("|")),
      startSeconds: round(start, 3),
      endSeconds: round(end, 3),
      title: title,
      description: trim(item && item.description),
      tags: uniqueText(item && item.tags, 12),
      confidence: round(clamp(item && item.confidence, 0, 1), 3),
      sourceChunkIds: uniqueText(item && item.sourceChunkIds, 24)
    };
  }

  function normalizeScenes(items, durationSeconds) {
    var result = [];
    var index;
    var scene;
    for (index = 0; index < (items || []).length; index += 1) {
      scene = normalizeScene(items[index], durationSeconds, index);
      if (scene) {
        result.push(scene);
      }
    }
    return result.sort(function (left, right) {
      return left.startSeconds - right.startSeconds || left.endSeconds - right.endSeconds;
    });
  }

  function sameSceneTitle(left, right) {
    return trim(left && left.title).toLowerCase() === trim(right && right.title).toLowerCase();
  }

  function mergeDescription(left, right) {
    var values = uniqueText([left, right], 2);
    return values.join(" · ");
  }

  function mergeScenes(items) {
    var merged = [];
    var index;
    var current;
    var previous;
    for (index = 0; index < items.length; index += 1) {
      current = items[index];
      previous = merged.length ? merged[merged.length - 1] : null;
      if (previous && sameSceneTitle(previous, current) && current.startSeconds <= previous.endSeconds + 1.25) {
        previous.endSeconds = Math.max(previous.endSeconds, current.endSeconds);
        previous.description = mergeDescription(previous.description, current.description);
        previous.tags = uniqueText(previous.tags.concat(current.tags), 12);
        previous.confidence = Math.max(previous.confidence, current.confidence);
        previous.sourceChunkIds = uniqueText(previous.sourceChunkIds.concat(current.sourceChunkIds), 24);
      } else {
        merged.push(current);
      }
    }
    return merged;
  }

  function mergeChunkResults(results, durationSeconds) {
    var scenes = [];
    var summaries = [];
    var tags = [];
    var index;
    var result;
    for (index = 0; index < (results || []).length; index += 1) {
      result = results[index] || {};
      scenes = scenes.concat(result.scenes || []);
      summaries.push(result.summary);
      tags = tags.concat(result.tags || []);
    }
    return {
      title: "",
      summary: uniqueText(summaries, 12).join(" "),
      tags: uniqueText(tags, 20),
      scenes: mergeScenes(normalizeScenes(scenes, durationSeconds))
    };
  }

  function roundRobinChunkTasks(sources) {
    var queues = (sources || []).map(function (source) {
      return {
        sourceId: source.sourceId || source.id,
        chunks: (source.chunks || []).slice()
      };
    });
    var result = [];
    var remaining = true;
    var index;
    while (remaining) {
      remaining = false;
      for (index = 0; index < queues.length; index += 1) {
        if (!queues[index].chunks.length) {
          continue;
        }
        remaining = true;
        result.push({ sourceId: queues[index].sourceId, chunk: queues[index].chunks.shift() });
      }
    }
    return result;
  }

  function createSceneSegments(cutSeconds, durationSeconds, frameRate) {
    var duration = Math.max(0, finiteNumber(durationSeconds, 0));
    var fps = finiteNumber(frameRate, 0);
    var endFrame;
    var boundaries = [0];
    var seen = { 0: true };
    var segments = [];
    var frame;
    var index;
    if (duration <= 0 || fps <= 0) {
      return segments;
    }
    endFrame = Math.max(1, Math.round(duration * fps));
    (cutSeconds || []).forEach(function (seconds) {
      frame = Math.round(finiteNumber(seconds, -1) * fps);
      if (frame > 0 && frame < endFrame && !seen[frame]) {
        seen[frame] = true;
        boundaries.push(frame);
      }
    });
    boundaries.push(endFrame);
    boundaries.sort(function (left, right) { return left - right; });
    for (index = 0; index < boundaries.length - 1; index += 1) {
      if (boundaries[index + 1] <= boundaries[index]) {
        continue;
      }
      segments.push({
        id: "segment-" + String(boundaries[index]) + "-" + String(boundaries[index + 1]),
        index: segments.length,
        startFrame: boundaries[index],
        endFrame: boundaries[index + 1],
        startSeconds: round(boundaries[index] / fps, 3),
        endSeconds: index === boundaries.length - 2 ? round(duration, 3) : round(boundaries[index + 1] / fps, 3)
      });
    }
    return segments;
  }

  function alignScenesToSegments(scenes, segments, durationSeconds) {
    var normalized = mergeScenes(normalizeScenes(scenes || [], durationSeconds));
    var boundaries = [];
    (segments || []).forEach(function (segment) {
      [segment.startSeconds, segment.endSeconds].forEach(function (value) {
        value = finiteNumber(value, -1);
        if (value >= 0 && boundaries.indexOf(value) < 0) {
          boundaries.push(value);
        }
      });
    });
    return mergeScenes(normalized.map(function (scene) {
      var start = scene.startSeconds;
      var end = scene.endSeconds;
      var startDistance = 1.25;
      var endDistance = 1.25;
      boundaries.forEach(function (boundary) {
        if (Math.abs(boundary - scene.startSeconds) < startDistance) {
          start = boundary;
          startDistance = Math.abs(boundary - scene.startSeconds);
        }
        if (Math.abs(boundary - scene.endSeconds) < endDistance) {
          end = boundary;
          endDistance = Math.abs(boundary - scene.endSeconds);
        }
      });
      if (end > start) {
        scene.startSeconds = round(start, 3);
        scene.endSeconds = round(end, 3);
      }
      return scene;
    }));
  }

  function timelinePercent(seconds, durationSeconds) {
    var duration = finiteNumber(durationSeconds, 0);
    if (duration <= 0) {
      return 0;
    }
    return round(clamp(finiteNumber(seconds, 0) / duration * 100, 0, 100), 4);
  }

  function timelineSecondsFromPointer(clientX, laneLeft, laneWidth, durationSeconds) {
    var width = finiteNumber(laneWidth, 0);
    var duration = Math.max(0, finiteNumber(durationSeconds, 0));
    if (width <= 0 || duration <= 0) {
      return 0;
    }
    return round(clamp((finiteNumber(clientX, laneLeft) - finiteNumber(laneLeft, 0)) / width, 0, 1) * duration, 3);
  }

  function pad(value, width) {
    var text = String(Math.max(0, Math.floor(value)));
    while (text.length < width) {
      text = "0" + text;
    }
    return text;
  }

  function formatTimecode(seconds) {
    var value = Math.max(0, finiteNumber(seconds, 0));
    var whole = Math.floor(value);
    var hundredths = Math.floor((value - whole) * 100 + 0.0001);
    var hours = Math.floor(whole / 3600);
    var minutes = Math.floor((whole % 3600) / 60);
    var remaining = whole % 60;
    if (hours > 0) {
      return pad(hours, 2) + ":" + pad(minutes, 2) + ":" + pad(remaining, 2) + "." + pad(hundredths, 2);
    }
    return pad(minutes, 2) + ":" + pad(remaining, 2) + "." + pad(hundredths, 2);
  }

  function createTimelineTicks(durationSeconds, count) {
    var duration = Math.max(0, finiteNumber(durationSeconds, 0));
    var total = Math.max(2, Math.floor(finiteNumber(count, 8)));
    var ticks = [];
    var index;
    var seconds;
    for (index = 0; index < total; index += 1) {
      seconds = index === total - 1 ? duration : duration * index / (total - 1);
      ticks.push({ seconds: round(seconds, 3), percent: timelinePercent(seconds, duration), label: formatTimecode(seconds) });
    }
    return ticks;
  }

  function isBusyState(state) {
    return ["validating", "extracting", "analyzing", "reducing"].indexOf(String(state || "")) >= 0;
  }

  return {
    VIDEO_EXTENSIONS: VIDEO_EXTENSIONS,
    SOURCE_STATES: SOURCE_STATES,
    normalizePath: normalizePath,
    pathKey: pathKey,
    extensionOf: extensionOf,
    hashText: hashText,
    uniqueText: uniqueText,
    normalizeSources: normalizeSources,
    sortSources: sortSources,
    createFramePlan: createFramePlan,
    partitionFrames: partitionFrames,
    normalizeScenes: normalizeScenes,
    mergeChunkResults: mergeChunkResults,
    createSceneSegments: createSceneSegments,
    alignScenesToSegments: alignScenesToSegments,
    roundRobinChunkTasks: roundRobinChunkTasks,
    timelinePercent: timelinePercent,
    timelineSecondsFromPointer: timelineSecondsFromPointer,
    formatTimecode: formatTimecode,
    createTimelineTicks: createTimelineTicks,
    isBusyState: isBusyState
  };
});
