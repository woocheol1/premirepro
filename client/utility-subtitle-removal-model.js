// Disabled with the subtitle-removal UI and intentionally not loaded by client/index.html.
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TFAgentUtilitySubtitleRemovalModel = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function isFiniteNumber(value) {
    var parsed = Number(value);
    return !isNaN(parsed) && parsed !== Infinity && parsed !== -Infinity;
  }

  function roundNumber(value, decimals) {
    var scale = Math.pow(10, decimals || 0);
    return Math.round(Number(value) * scale) / scale;
  }

  function numberText(value) {
    var rounded = roundNumber(value, 3);
    if (Math.round(rounded) === rounded) {
      return String(rounded);
    }
    return String(rounded).replace(/0+$/, "").replace(/\.$/, "");
  }

  function normalizedResolution(resolution) {
    var width = Math.round(Number(resolution && resolution.width));
    var height = Math.round(Number(resolution && resolution.height));
    if (!width || width < 16 || !height || height < 16) {
      throw new Error("Video resolution is required for subtitle removal.");
    }
    return { width: width, height: height };
  }

  function sanitizeInt(value, label) {
    var parsed = Math.round(Number(value));
    if (!isFiniteNumber(parsed)) {
      throw new Error("Delogo " + label + " must be a number.");
    }
    return parsed;
  }

  function normalizeArea(area, resolution) {
    var bounds = normalizedResolution(resolution);
    var result = {
      x: sanitizeInt(area && area.x, "x"),
      y: sanitizeInt(area && area.y, "y"),
      width: sanitizeInt(area && (area.width !== undefined ? area.width : area.w), "width"),
      height: sanitizeInt(area && (area.height !== undefined ? area.height : area.h), "height")
    };
    if (result.x < 0 || result.y < 0 || result.width <= 0 || result.height <= 0) {
      throw new Error("Delogo area dimensions must be positive.");
    }
    if (result.x + result.width > bounds.width || result.y + result.height > bounds.height) {
      throw new Error("Delogo area is outside video bounds.");
    }
    return result;
  }

  function normalizeSegment(segment, config, resolution) {
    var area = normalizeArea({
      x: segment.x !== undefined ? segment.x : config.x,
      y: segment.y !== undefined ? segment.y : config.y,
      width: segment.width !== undefined ? segment.width : segment.w !== undefined ? segment.w : config.width,
      height: segment.height !== undefined ? segment.height : segment.h !== undefined ? segment.h : config.height
    }, resolution);
    var start = Number(segment.start);
    var end = Number(segment.end);
    if (!isFiniteNumber(start) || start < 0 || !isFiniteNumber(end) || end <= start) {
      throw new Error("Delogo segment requires a valid start/end range.");
    }
    area.start = roundNumber(start, 3);
    area.end = roundNumber(end, 3);
    return area;
  }

  function delogoFilterPart(area, showArea, segment) {
    var text = "delogo=x=" + area.x +
      ":y=" + area.y +
      ":w=" + area.width +
      ":h=" + area.height +
      ":show=" + (showArea ? "1" : "0");
    if (segment) {
      text += ":enable='between(t," + numberText(segment.start) + "," + numberText(segment.end) + ")'";
    }
    return text;
  }

  function buildDelogoFilter(config, resolution) {
    var normalizedConfig = config || {};
    var mode = String(normalizedConfig.mode || "delogo").toLowerCase();
    var showArea = !!normalizedConfig.showArea;
    var segments = Array.isArray(normalizedConfig.segments) ? normalizedConfig.segments : [];
    var enabledSegments = [];
    var i;
    var segment;
    if (mode !== "delogo") {
      throw new Error("Unsupported subtitle removal mode: " + mode);
    }
    for (i = 0; i < segments.length; i += 1) {
      if (segments[i] && segments[i].enabled !== false) {
        enabledSegments.push(segments[i]);
      }
    }
    if (enabledSegments.length) {
      return enabledSegments.map(function (item) {
        segment = normalizeSegment(item, normalizedConfig, resolution);
        return delogoFilterPart(segment, item.showArea !== undefined ? !!item.showArea : showArea, segment);
      }).join(",");
    }
    return delogoFilterPart(normalizeArea(normalizedConfig, resolution), showArea, null);
  }

  function mergeVideoFilters(existingFilter, delogoFilter) {
    var existing = String(existingFilter || "").replace(/^\s+|\s+$/g, "");
    var delogo = String(delogoFilter || "").replace(/^\s+|\s+$/g, "");
    if (!existing) {
      return delogo;
    }
    if (!delogo) {
      return existing;
    }
    return existing + "," + delogo;
  }

  function buildFfmpegDelogoArgs(options) {
    var settings = options || {};
    var previewOnly = !!settings.previewOnly;
    var delogo = buildDelogoFilter(settings.delogo || settings, settings.resolution);
    var filter = mergeVideoFilters(settings.existingVideoFilter || "", delogo);
    var inputPath = String(settings.inputPath || "");
    var outputPath = String(settings.outputPath || "");
    var args;
    if (!inputPath) {
      throw new Error("Input path is required for subtitle removal.");
    }
    if (!outputPath) {
      throw new Error("Output path is required for subtitle removal.");
    }
    if (inputPath === outputPath) {
      throw new Error("Subtitle removal output path must not overwrite the source file.");
    }
    args = ["-y", "-i", inputPath];
    if (previewOnly) {
      args.push("-t", "10");
    }
    args.push("-vf", filter);
    args.push("-c:v", "libx264");
    args.push("-crf", previewOnly ? "23" : "18");
    args.push("-preset", previewOnly ? "fast" : "medium");
    args.push("-c:a", "copy");
    args.push(outputPath);
    return args;
  }

  function sanitizeFilePart(value) {
    var safe = String(value || "media").replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    return safe || "media";
  }

  function basename(filePath) {
    return String(filePath || "").replace(/\\/g, "/").split("/").pop() || "media.mp4";
  }

  function dirname(filePath) {
    var normalized = String(filePath || "");
    var slash = Math.max(normalized.lastIndexOf("\\"), normalized.lastIndexOf("/"));
    return slash >= 0 ? normalized.slice(0, slash) : "";
  }

  function joinPath(dir, name) {
    var sep = String(dir || "").indexOf("\\") >= 0 ? "\\" : "/";
    if (!dir) {
      return name;
    }
    return String(dir).replace(/[\\/]+$/, "") + sep + name;
  }

  function uniqueSubtitleRemovalOutputPath(sourcePath, options) {
    var settings = options || {};
    var sourceName = sanitizeFilePart(basename(sourcePath));
    var dot = sourceName.lastIndexOf(".");
    var stem = dot > 0 ? sourceName.slice(0, dot) : sourceName;
    var ext = dot > 0 ? sourceName.slice(dot) : ".mp4";
    var suffix = settings.previewOnly ? "-delogo-preview" : "-delogo";
    var outputDir = settings.outputDir || dirname(sourcePath);
    var exists = typeof settings.exists === "function" ? settings.exists : function () { return false; };
    var candidateName = stem + suffix + ext;
    var candidatePath = joinPath(outputDir, candidateName);
    var index = 2;
    while (exists(candidatePath)) {
      candidateName = stem + suffix + "-" + index + ext;
      candidatePath = joinPath(outputDir, candidateName);
      index += 1;
    }
    if (String(sourcePath || "").toLowerCase() === String(candidatePath || "").toLowerCase()) {
      throw new Error("Subtitle removal output path must not overwrite the source file.");
    }
    return candidatePath;
  }

  function hasExplicitArea(config) {
    return config &&
      config.x !== undefined &&
      config.y !== undefined &&
      (config.width !== undefined || config.w !== undefined) &&
      (config.height !== undefined || config.h !== undefined);
  }

  function enabledSegments(config) {
    var segments = Array.isArray(config && config.segments) ? config.segments : [];
    var result = [];
    var i;
    for (i = 0; i < segments.length; i += 1) {
      if (segments[i] && segments[i].enabled !== false) {
        result.push(segments[i]);
      }
    }
    return result;
  }

  function unresolvedCodexResult(clipId) {
    return {
      clipId: clipId,
      enabled: false,
      mode: "delogo",
      areaStatus: "unresolved",
      areaSource: "codex"
    };
  }

  function resolvedDelogoConfigForClip(clip, options) {
    var settings = options || {};
    var item = clip || {};
    var resolution = settings.resolution || item.resolution || {};
    var source = item.areaSource || "unresolved";
    var segments = enabledSegments(item);
    var showArea = settings.showArea !== undefined ? !!settings.showArea : !!item.showArea;
    var config;
    var area;
    if (item.enabled === false) {
      throw new Error("Unresolved subtitle removal area for clip: " + (item.name || item.id || item.clipId || "clip"));
    }
    if (segments.length) {
      config = {
        enabled: true,
        mode: "delogo",
        showArea: showArea,
        previewOnly: !!settings.previewOnly,
        segments: segments,
        areaStatus: "resolved",
        areaSource: source === "unresolved" ? "codex" : source
      };
      if (hasExplicitArea(item)) {
        area = normalizeArea(item, resolution);
        config.x = area.x;
        config.y = area.y;
        config.width = area.width;
        config.height = area.height;
      }
      buildDelogoFilter(config, resolution);
      return config;
    }
    if (item.areaStatus !== "resolved" || !hasExplicitArea(item)) {
      throw new Error("Unresolved subtitle removal area for clip: " + (item.name || item.id || item.clipId || "clip"));
    }
    if (source !== "manual" && source !== "codex") {
      throw new Error("Unresolved subtitle removal area for clip: " + (item.name || item.id || item.clipId || "clip"));
    }
    area = normalizeArea(item, resolution);
    return {
      enabled: true,
      mode: "delogo",
      x: area.x,
      y: area.y,
      width: area.width,
      height: area.height,
      showArea: showArea,
      previewOnly: !!settings.previewOnly,
      segments: [],
      areaStatus: "resolved",
      areaSource: source
    };
  }

  function validateCodexAnalysis(output, clips, resolution) {
    var clipMap = {};
    var result = [];
    var clipList = Array.isArray(clips) ? clips : [];
    var entries = output && Array.isArray(output.clips) ? output.clips : [];
    var item;
    var id;
    var area;
    var normalized;
    var i;
    if (!entries.length) {
      throw new Error("Codex analysis did not return subtitle removal clips.");
    }
    for (i = 0; i < clipList.length; i += 1) {
      if (clipList[i] && clipList[i].id) {
        clipMap[String(clipList[i].id)] = clipList[i];
      }
    }
    for (i = 0; i < entries.length; i += 1) {
      item = entries[i] || {};
      id = String(item.clipId || item.id || "");
      if (!id || !clipMap[id]) {
        throw new Error("Codex analysis returned an unknown clipId.");
      }
      if (item.enabled === false) {
        result.push(unresolvedCodexResult(id));
        continue;
      }
      normalized = resolution || clipMap[id].resolution || {};
      if (!enabledSegments(item).length && !hasExplicitArea(item)) {
        result.push(unresolvedCodexResult(id));
        continue;
      }
      area = hasExplicitArea(item) ? normalizeArea(item, normalized) : null;
      if (enabledSegments(item).length) {
        buildDelogoFilter(item, normalized);
      }
      item = {
        clipId: id,
        enabled: true,
        mode: "delogo",
        showArea: !!item.showArea,
        previewOnly: !!item.previewOnly,
        segments: Array.isArray(item.segments) ? item.segments : [],
        areaStatus: "resolved",
        areaSource: "codex"
      };
      if (area) {
        item.x = area.x;
        item.y = area.y;
        item.width = area.width;
        item.height = area.height;
      }
      result.push(item);
    }
    return result;
  }

  return {
    normalizeArea: normalizeArea,
    buildDelogoFilter: buildDelogoFilter,
    mergeVideoFilters: mergeVideoFilters,
    buildFfmpegDelogoArgs: buildFfmpegDelogoArgs,
    uniqueSubtitleRemovalOutputPath: uniqueSubtitleRemovalOutputPath,
    resolvedDelogoConfigForClip: resolvedDelogoConfigForClip,
    validateCodexAnalysis: validateCodexAnalysis
  };
});
