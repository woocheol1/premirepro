(function () {
  "use strict";

  if (!/(?:^|[?&])ttsQa=1(?:&|$)/.test(window.location.search || "")) {
    return;
  }

  var records = {};
  var randomCounter = 0;
  var projectPath = "C:\\TF Agent Preview\\Project Alpha\\project-alpha.prproj";
  var outputDirectory = "C:\\TF Agent Preview\\Project Alpha\\TF agent TTS";
  var resultsPath = outputDirectory + "\\tts-results.json";
  var audioPath = outputDirectory + "\\preview-supertone.wav";
  var subtitlePath = outputDirectory + "\\preview-supertone.srt";
  var segmentDirectory = outputDirectory + "\\preview-supertone-segments";

  function normalizePath(value) {
    var text = String(value || "").replace(/\//g, "\\").replace(/\\+/g, "\\");
    return /^[A-Za-z]:$/.test(text) ? text + "\\" : text;
  }

  function dirname(value) {
    var pathValue = normalizePath(value).replace(/\\$/, "");
    var index = pathValue.lastIndexOf("\\");
    return index > 2 ? pathValue.slice(0, index) : pathValue.slice(0, Math.max(0, index + 1));
  }

  function basename(value) {
    var pathValue = normalizePath(value).replace(/\\$/, "");
    return pathValue.slice(pathValue.lastIndexOf("\\") + 1);
  }

  function joinPath() {
    var parts = Array.prototype.slice.call(arguments).filter(function (part) {
      return String(part || "") !== "";
    });
    return normalizePath(parts.join("\\"));
  }

  function resolvePath() {
    var resolved = "";
    Array.prototype.slice.call(arguments).forEach(function (part) {
      var value = normalizePath(part);
      resolved = /^[A-Za-z]:\\/.test(value) ? value : joinPath(resolved, value);
    });
    return resolved;
  }

  function relativePath(from, to) {
    var root = normalizePath(from).replace(/\\$/, "");
    var target = normalizePath(to);
    if (target.toLowerCase().indexOf((root + "\\").toLowerCase()) === 0) {
      return target.slice(root.length + 1);
    }
    return target;
  }

  function writeRecord(filePath, text, size) {
    records[normalizePath(filePath).toLowerCase()] = {
      text: String(text === undefined ? "" : text),
      size: Number(size || String(text || "").length || 4096)
    };
  }

  function recordFor(filePath) {
    return records[normalizePath(filePath).toLowerCase()] || null;
  }

  function eventTarget() {
    var handlers = {};
    return {
      on: function (name, handler) {
        handlers[name] = handlers[name] || [];
        handlers[name].push(handler);
        return this;
      },
      emit: function (name, value) {
        (handlers[name] || []).forEach(function (handler) { handler(value); });
      }
    };
  }

  writeRecord(audioPath, "RIFF preview WAVE", 96000);
  writeRecord(subtitlePath, "1\r\n00:00:00,000 --> 00:00:01,100\r\n첫 문장입니다.\r\n\r\n2\r\n00:00:01,400 --> 00:00:02,400\r\n두 번째 문장도 수정할 수 있습니다.\r\n", 180);
  writeRecord(segmentDirectory + "\\segment-001.wav", "RIFF segment one WAVE", 44000);
  writeRecord(segmentDirectory + "\\segment-001.npy", "segment-cache-one", 44000);
  writeRecord(segmentDirectory + "\\segment-002.wav", "RIFF segment two WAVE", 40000);
  writeRecord(segmentDirectory + "\\segment-002.npy", "segment-cache-two", 40000);
  writeRecord(resultsPath, JSON.stringify({
    projectPath: projectPath,
    results: [{
      id: "tts-preview-result",
      name: "preview-supertone.wav",
      path: audioPath,
      provider: "supertonic",
      voiceId: "F1",
      voiceLabel: "서윤",
      language: "ko",
      text: "첫 문장입니다. 두 번째 문장도 수정할 수 있습니다.",
      originalText: "첫 문장입니다. 두 번째 문장도 수정할 수 있습니다.",
      settings: { speed: 1, steps: 8, pauseDuration: 0.3, splitMode: "punctuation", splitMaxChars: 32 },
      segmentDirectory: segmentDirectory,
      subtitlePath: subtitlePath,
      segments: [
        { index: 0, text: "첫 문장입니다.", start: 0, end: 1.1, duration: 1.1, audioPath: segmentDirectory + "\\segment-001.wav", cachePath: segmentDirectory + "\\segment-001.npy" },
        { index: 1, text: "두 번째 문장도 수정할 수 있습니다.", start: 1.4, end: 2.4, duration: 1, audioPath: segmentDirectory + "\\segment-002.wav", cachePath: segmentDirectory + "\\segment-002.npy" }
      ],
      bytes: 96000,
      duration: 2.4,
      createdAt: "2026-08-04T00:00:00.000Z",
      sample: false,
      status: "ready"
    }]
  }));

  window.process = {
    platform: "win32",
    env: {
      LOCALAPPDATA: "C:\\TF Agent Preview\\LocalAppData",
      ProgramFiles: "C:\\Program Files",
      TEMP: "C:\\TF Agent Preview\\Temp",
      TMP: "C:\\TF Agent Preview\\Temp"
    }
  };
  window.require = function (moduleName) {
    if (moduleName === "path") {
      return {
        basename: basename,
        dirname: dirname,
        extname: function (value) {
          var name = basename(value);
          var index = name.lastIndexOf(".");
          return index > 0 ? name.slice(index) : "";
        },
        isAbsolute: function (value) { return /^[A-Za-z]:[\\/]/.test(String(value || "")); },
        join: joinPath,
        normalize: normalizePath,
        relative: relativePath,
        resolve: resolvePath,
        sep: "\\"
      };
    }
    if (moduleName === "fs") {
      return {
        constants: { COPYFILE_EXCL: 1 },
        copyFileSync: function (source, target) {
          var sourceRecord = recordFor(source);
          if (!sourceRecord) throw new Error("QA source file missing: " + source);
          writeRecord(target, sourceRecord.text, sourceRecord.size);
        },
        existsSync: function (filePath) {
          var normalized = normalizePath(filePath);
          if (/nvidia-smi/i.test(normalized)) return false; return !!recordFor(normalized) || /(?:python|nvidia-smi)\.exe$/i.test(normalized) || /install-supertone3-tts\.ps1$/i.test(normalized);
        },
        mkdirSync: function () {},
        readFileSync: function (filePath) {
          var record = recordFor(filePath);
          if (!record) throw new Error("QA file missing: " + filePath);
          return record.text;
        },
        statSync: function (filePath) {
          var record = recordFor(filePath);
          if (!record) throw new Error("QA file missing: " + filePath);
          return { size: record.size, isFile: function () { return true; } };
        },
        unlinkSync: function (filePath) { delete records[normalizePath(filePath).toLowerCase()]; },
        writeFileSync: function (filePath, content) { writeRecord(filePath, content); }
      };
    }
    if (moduleName === "os") {
      return {
        homedir: function () { return "C:\\TF Agent Preview"; },
        tmpdir: function () { return "C:\\TF Agent Preview\\Temp"; }
      };
    }
    if (moduleName === "crypto") {
      return {
        randomBytes: function () {
          randomCounter += 1;
          return { toString: function () { return ("0000000000000000" + randomCounter.toString(16)).slice(-16); } };
        }
      };
    }
    if (moduleName === "child_process") {
      return {
        execFileSync: function (command, args) {
          if (args && args[0] === "nvidia-smi") throw new Error("synthetic QA: nvidia-smi not found"); if (String(command).toLowerCase().indexOf("where") !== -1) {
            if (args && args[0] === "nvidia-smi") return "C:\\Windows\\System32\\nvidia-smi.exe\n";
            if (args && (args[0] === "python" || args[0] === "python3")) return "C:\\TF Agent Preview\\python.exe\n";
          }
          return "";
        },
        spawn: function (command, args) {
          var child = eventTarget();
          child.stdout = eventTarget();
          child.stderr = eventTarget();
          child.kill = function () {};
          window.setTimeout(function () {
            var payloadPath = args && args.length ? args[args.length - 1] : "";
            var payloadRecord = /\.json$/i.test(payloadPath) ? recordFor(payloadPath) : null;
            if (payloadRecord) {
              var payload = JSON.parse(payloadRecord.text);
              var pause = Number(payload.settings && payload.settings.pauseDuration || 0);
              var cursor = 0;
              var timedSegments = (payload.segments || [{ text: payload.text }]).map(function (segment, index) {
                var duration = 1.1 + index * 0.15;
                var segmentPath = payload.segmentOutputDirectory + "\\segment-" + ("00" + (index + 1)).slice(-3) + ".wav";
                var cachePath = payload.segmentOutputDirectory + "\\segment-" + ("00" + (index + 1)).slice(-3) + ".npy";
                var timed = { index: index, text: segment.text, start: cursor, end: cursor + duration, duration: duration, audioPath: segmentPath, cachePath: cachePath };
                writeRecord(segmentPath, "RIFF regenerated segment WAVE", 48000);
                writeRecord(cachePath, "regenerated-segment-cache", 48000);
                cursor += duration + (index < (payload.segments || []).length - 1 ? pause : 0);
                return timed;
              });
              writeRecord(payload.outputPath, "RIFF regenerated WAVE", 128000);
              child.stdout.emit("data", JSON.stringify({ ok: true, path: payload.outputPath, bytes: 128000, duration: cursor, segments: timedSegments }));
            } else {
              child.stdout.emit("data", JSON.stringify({ ok: true, providers: ["CUDAExecutionProvider"] }));
            }
            child.emit("close", 0);
          }, 0);
          return child;
        }
      };
    }
    if (moduleName === "zlib") return {}; if (moduleName === "buffer") return { Buffer: {} };
    if (moduleName === "http" || moduleName === "https") return {};
    throw new Error("Unsupported QA module: " + moduleName);
  };
}());
(function(){var original=window.require;window.require=function(name){var result=original(name);if(name==="path")result.win32=result;return result;};})();