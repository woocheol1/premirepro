(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentSequenceVaultModel = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var FORMAT = "tf-sequence-package";
  var VERSION = 1;

  function text(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function number(value, fallback) {
    var result = Number(value);
    return isFinite(result) ? result : fallback;
  }

  function replaceControlCharacters(value) {
    var source = String(value || "");
    var result = "";
    var index;
    for (index = 0; index < source.length; index += 1) {
      result += source.charCodeAt(index) < 32 ? "-" : source.charAt(index);
    }
    return result;
  }

  function safeSegment(value, fallback) {
    var result = replaceControlCharacters(text(value || fallback || "Sequence"))
      .replace(/[<>:"/\\|?*]/g, "-")
      .replace(/[. ]+$/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 80);
    return result || String(fallback || "Sequence");
  }

  function pad(value) {
    var output = String(Math.max(0, Math.floor(value || 0)));
    return output.length < 2 ? "0" + output : output;
  }

  function formatTimecode(seconds, fps) {
    var frameRate = Math.max(1, Math.round(number(fps, 30)));
    var safeSeconds = Math.max(0, number(seconds, 0));
    var totalFrames = Math.round(safeSeconds * frameRate);
    var frames = totalFrames % frameRate;
    var totalSeconds = Math.floor(totalFrames / frameRate);
    var secs = totalSeconds % 60;
    var totalMinutes = Math.floor(totalSeconds / 60);
    var minutes = totalMinutes % 60;
    var hours = Math.floor(totalMinutes / 60);
    return pad(hours) + ":" + pad(minutes) + ":" + pad(secs) + ":" + pad(frames);
  }

  function parseTimecode(value, fps) {
    var source = text(value);
    var frameRate = Math.max(1, Math.round(number(fps, 30)));
    var parts;
    var hours;
    var minutes;
    var seconds;
    var frames;
    if (/^\d+(?:\.\d+)?$/.test(source)) return Math.max(0, Number(source));
    parts = source.split(/[:;]/);
    if (parts.length !== 4 || parts.some(function (part) { return !/^\d+$/.test(part); })) return null;
    hours = Number(parts[0]);
    minutes = Number(parts[1]);
    seconds = Number(parts[2]);
    frames = Number(parts[3]);
    if (minutes > 59 || seconds > 59 || frames >= frameRate) return null;
    return (hours * 3600) + (minutes * 60) + seconds + (frames / frameRate);
  }

  function formatBytes(value) {
    var size = Math.max(0, number(value, 0));
    var units = ["B", "KB", "MB", "GB", "TB"];
    var unitIndex = 0;
    var precision;
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex += 1;
    }
    if (unitIndex === 0) return Math.round(size) + " B";
    precision = size < 10 && Math.abs(size - Math.round(size)) > 0.05 ? 1 : 0;
    return size.toFixed(precision) + " " + units[unitIndex];
  }

  function normalizeManifest(raw, packagePath) {
    var source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    var sequence = source.sequence && typeof source.sequence === "object" ? source.sequence : {};
    var artifact = source.artifact && typeof source.artifact === "object" ? source.artifact : {};
    var poster = source.poster && typeof source.poster === "object" ? source.poster : {};
    var host = source.host && typeof source.host === "object" ? source.host : {};
    var dependencies = source.dependencies && typeof source.dependencies === "object" ? source.dependencies : {};
    var warnings = Array.isArray(dependencies.warnings) ? dependencies.warnings.map(text).filter(Boolean) : [];
    if (source.format !== FORMAT || Number(source.formatVersion) !== VERSION) return null;
    if (!text(source.packageId) || !text(sequence.name) || !text(artifact.projectPath)) return null;
    return {
      format: FORMAT,
      formatVersion: VERSION,
      packageId: text(source.packageId),
      packagePath: text(packagePath),
      collection: text(source.collection) || "기본 보관함",
      createdAt: text(source.createdAt),
      mode: source.mode === "media" ? "media" : "project",
      verified: source.verified === true,
      host: {
        premiereVersion: text(host.premiereVersion),
        premiereBuild: text(host.premiereBuild),
        sourceProjectName: text(host.sourceProjectName)
      },
      sequence: {
        name: text(sequence.name),
        sourceSequenceID: text(sequence.sourceSequenceID),
        exportedSequenceID: text(sequence.exportedSequenceID),
        durationSeconds: Math.max(0, number(sequence.durationSeconds, 0)),
        frameRate: Math.max(1, number(sequence.frameRate, 30)),
        width: Math.max(0, Math.round(number(sequence.width, 0))),
        height: Math.max(0, Math.round(number(sequence.height, 0)))
      },
      poster: {
        path: text(poster.path),
        timeSeconds: Math.max(0, number(poster.timeSeconds, 0)),
        timecode: text(poster.timecode)
      },
      artifact: {
        projectPath: text(artifact.projectPath),
        projectRelativePath: text(artifact.projectRelativePath)
      },
      dependencies: {
        offlineCount: Math.max(0, Math.round(number(dependencies.offlineCount, 0))),
        mediaCount: Math.max(0, Math.round(number(dependencies.mediaCount, 0))),
        warnings: warnings
      }
    };
  }

  function filterPackages(items, options) {
    var opts = options || {};
    var query = text(opts.query).toLowerCase();
    var collection = text(opts.collection);
    return (Array.isArray(items) ? items : []).filter(function (item) {
      if (!item) return false;
      if (collection && collection !== "all" && item.collection !== collection) return false;
      if (!query) return true;
      return [item.sequence.name, item.collection, item.mode, item.createdAt].join(" ").toLowerCase().indexOf(query) >= 0;
    }).sort(function (left, right) {
      return String(right.createdAt || "").localeCompare(String(left.createdAt || "")) ||
        String(left.sequence.name || "").localeCompare(String(right.sequence.name || ""));
    });
  }

  return {
    FORMAT: FORMAT,
    VERSION: VERSION,
    safeSegment: safeSegment,
    formatTimecode: formatTimecode,
    parseTimecode: parseTimecode,
    formatBytes: formatBytes,
    normalizeManifest: normalizeManifest,
    filterPackages: filterPackages
  };
}));
