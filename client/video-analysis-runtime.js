(function (root, factory) {
  "use strict";

  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TFAgentVideoAnalysisRuntime = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var PROMPT_VERSION = "video-analysis-v4";
  var ANALYSIS_DETAIL_POLICY = {
    summarySentences: [2, 3],
    sceneDescriptionSentences: [1, 2],
    visibleDetails: [
      "화면에서 확인되는 주요 행동",
      "장소나 화면 구성",
      "장면의 의미 있는 변화"
    ],
    tone: "간결하고 구체적이되 추측하지 않음"
  };
  var DEFAULT_PROCESS_TIMEOUT_MS = 30 * 60 * 1000;
  var CODEX_SOFT_TIMEOUT_MS = 8 * 60 * 1000;
  var CODEX_HARD_TIMEOUT_MS = 30 * 60 * 1000;
  var DEFAULT_FOLDER_FILE_LIMIT = 250;
  var DEFAULT_FOLDER_ENTRY_LIMIT = 20000;
  var DEFAULT_FOLDER_DIRECTORY_LIMIT = 2000;
  var DEFAULT_FOLDER_DEPTH_LIMIT = 32;
  var SCENE_DETECTOR_VERSION = "ffmpeg-scene-v1";

  function CancellationError(message) {
    this.name = "CancellationError";
    this.message = message || "작업이 취소되었습니다.";
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, CancellationError);
    }
  }
  CancellationError.prototype = Object.create(Error.prototype);
  CancellationError.prototype.constructor = CancellationError;

  function isCancellationError(error) {
    return !!error && (error.name === "CancellationError" || error.code === "VIDEO_ANALYSIS_CANCELLED");
  }

  function createCancelToken() {
    return { cancelled: false, children: [], codexTokens: [], child: null, deps: null };
  }

  function assertNotCancelled(token) {
    if (token && token.cancelled) {
      throw new CancellationError();
    }
  }

  function errorMessage(error) {
    return error && error.message ? error.message : String(error || "알 수 없는 오류");
  }

  function runPool(items, concurrency, worker, cancelToken, onSettled) {
    var source = Array.isArray(items) ? items.slice() : [];
    var limit = Math.max(1, Math.floor(Number(concurrency || 1)));
    var results = new Array(source.length);
    var nextIndex = 0;
    var active = 0;
    return new Promise(function (resolve) {
      function finishCancelledItems() {
        while (nextIndex < source.length) {
          results[nextIndex] = { status: "rejected", reason: new CancellationError(), item: source[nextIndex] };
          nextIndex += 1;
        }
      }

      function launch() {
        var index;
        if (cancelToken && cancelToken.cancelled) {
          finishCancelledItems();
        }
        if (nextIndex >= source.length && active === 0) {
          resolve(results);
          return;
        }
        while (active < limit && nextIndex < source.length && !(cancelToken && cancelToken.cancelled)) {
          index = nextIndex;
          nextIndex += 1;
          active += 1;
          Promise.resolve().then(function (taskIndex) {
            return worker(source[taskIndex], taskIndex).then(function (value) {
              results[taskIndex] = { status: "fulfilled", value: value, item: source[taskIndex] };
            }, function (error) {
              results[taskIndex] = { status: "rejected", reason: error, item: source[taskIndex] };
            }).then(function () {
              active -= 1;
              if (typeof onSettled === "function") {
                onSettled(results[taskIndex], taskIndex);
              }
              launch();
            });
          }.bind(null, index));
        }
      }
      launch();
    });
  }

  function pcmToWaveform(buffer, binCount) {
    var source = buffer || { length: 0 };
    var samples = Math.floor(source.length / 2);
    var count = Math.max(1, Math.floor(Number(binCount || 320)));
    var bins = [];
    var binIndex;
    var start;
    var end;
    var sampleIndex;
    var peak;
    var value;
    for (binIndex = 0; binIndex < count; binIndex += 1) {
      start = Math.floor(samples * binIndex / count);
      end = Math.max(start + 1, Math.floor(samples * (binIndex + 1) / count));
      peak = 0;
      for (sampleIndex = start; sampleIndex < end && sampleIndex < samples; sampleIndex += 1) {
        value = Math.abs(source.readInt16LE(sampleIndex * 2)) / 32768;
        if (value > peak) {
          peak = value;
        }
      }
      bins.push(Math.round(Math.min(1, peak) * 1000) / 1000);
    }
    return bins;
  }

  function buildProxyArgs(sourcePath, outputPath) {
    return [
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", sourcePath,
      "-map", "0:v:0", "-map", "0:a:0?",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
      "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
      "-fflags", "+genpts", "-movflags", "+faststart",
      outputPath
    ];
  }

  function buildFrameExtractionArgs(sourcePath, outputPattern, durationSeconds, count) {
    var duration = Math.max(0, Number(durationSeconds || 0));
    var frameCount = Math.max(1, Math.floor(Number(count || 1)));
    var interval = frameCount > 1 && duration > 0 ? duration / (frameCount - 1) : 1;
    var fps = frameCount > 1 && duration > 0 ? (frameCount - 1) / duration : 1;
    return [
      "-hide_banner", "-loglevel", "error", "-y", "-i", sourcePath,
      "-vf", "fps=" + String(fps) + ",tpad=stop_mode=clone:stop_duration=" + String(interval) + ",scale=640:640:force_original_aspect_ratio=decrease",
      "-frames:v", String(frameCount), "-q:v", "3", outputPattern
    ];
  }

  function buildPosterArgs(sourcePath, outputPath, durationSeconds) {
    var duration = Math.max(0, Number(durationSeconds || 0));
    var seekSeconds = Math.min(2, Math.max(0.2, duration * 0.08));
    return [
      "-hide_banner", "-loglevel", "error", "-y",
      "-ss", String(Math.round(seekSeconds * 1000) / 1000), "-i", sourcePath,
      "-vf", "scale=640:640:force_original_aspect_ratio=decrease",
      "-frames:v", "1", "-q:v", "3", outputPath
    ];
  }

  function buildSceneDetectionArgs(sourcePath) {
    return [
      "-hide_banner", "-loglevel", "info", "-i", sourcePath,
      "-an", "-vf", "select='gt(scene,0.32)',showinfo",
      "-f", "null", "-"
    ];
  }

  function buildSceneThumbnailArgs(sourcePath, outputPattern, segments) {
    var source = Array.isArray(segments) ? segments : [];
    var expression = source.map(function (segment) {
      var start = Math.max(0, Math.floor(Number(segment.startFrame || 0)));
      var end = Math.max(start + 1, Math.floor(Number(segment.endFrame || start + 1)));
      return "eq(n\\," + String(Math.floor((start + end - 1) / 2)) + ")";
    }).join("+");
    return [
      "-hide_banner", "-loglevel", "error", "-y", "-i", sourcePath,
      "-vf", "select='" + expression + "',scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2",
      "-fps_mode", "vfr", "-frames:v", String(source.length), "-q:v", "3", outputPattern
    ];
  }

  function parseSceneCutTimes(text) {
    var result = [];
    var pattern = /pts_time:([0-9]+(?:\.[0-9]+)?)/g;
    var match = pattern.exec(String(text || ""));
    while (match) {
      result.push(Number(match[1]));
      match = pattern.exec(String(text || ""));
    }
    return result;
  }

  function parseFraction(value) {
    var text = String(value || "");
    var parts = text.split("/");
    var numerator;
    var denominator;
    if (parts.length === 2) {
      numerator = Number(parts[0]);
      denominator = Number(parts[1]);
      return denominator ? numerator / denominator : 0;
    }
    return Number(text) || 0;
  }

  function parseProbeJson(text) {
    var parsed = JSON.parse(String(text || "{}"));
    var streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    var format = parsed.format || {};
    var video = null;
    var audio = null;
    var index;
    var duration;
    for (index = 0; index < streams.length; index += 1) {
      if (!video && streams[index].codec_type === "video") {
        video = streams[index];
      }
      if (!audio && streams[index].codec_type === "audio") {
        audio = streams[index];
      }
    }
    if (!video) {
      throw new Error("영상 스트림을 찾지 못했습니다.");
    }
    duration = Number(format.duration || video.duration || 0);
    if (!(duration > 0)) {
      throw new Error("영상 길이를 확인하지 못했습니다.");
    }
    return {
      durationSeconds: Math.round(duration * 1000) / 1000,
      formatName: String(format.format_name || ""),
      bitRate: Number(format.bit_rate || 0),
      videoCodec: String(video.codec_name || ""),
      width: Number(video.width || 0),
      height: Number(video.height || 0),
      frameRate: Math.round(parseFraction(video.avg_frame_rate || video.r_frame_rate) * 1000) / 1000,
      hasAudio: !!audio,
      audioCodec: audio ? String(audio.codec_name || "") : "",
      sampleRate: audio ? Number(audio.sample_rate || 0) : 0,
      channels: audio ? Number(audio.channels || 0) : 0
    };
  }

  function buildChunkSchema() {
    return {
      type: "object",
      additionalProperties: false,
      required: ["summary", "tags", "scenes"],
      properties: {
        summary: { type: "string" },
        tags: { type: "array", maxItems: 12, items: { type: "string" } },
        scenes: {
          type: "array",
          maxItems: 24,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["startSeconds", "endSeconds", "title", "description", "tags", "confidence"],
            properties: {
              startSeconds: { type: "number", minimum: 0 },
              endSeconds: { type: "number", minimum: 0 },
              title: { type: "string" },
              description: { type: "string" },
              tags: { type: "array", maxItems: 12, items: { type: "string" } },
              confidence: { type: "number", minimum: 0, maximum: 1 }
            }
          }
        }
      }
    };
  }

  function buildReducerSchema() {
    var schema = buildChunkSchema();
    schema.required = ["title", "summary", "tags", "scenes"];
    schema.properties.title = { type: "string" };
    return schema;
  }

  function buildChunkPrompt(task, model) {
    var chunk = task.chunk || {};
    var frames = (chunk.frames || []).slice(0, 12);
    var frameLines = frames.map(function (frame, index) {
      return "Frame " + String(index + 1) + " = " + model.formatTimecode(frame.timeSeconds) + " (" + String(frame.timeSeconds) + " seconds)";
    });
    return [
      "Analyze only the attached frames from one ordered video time range.",
      "Return Korean scene titles and concise but concrete Korean descriptions as structured JSON.",
      "Detail policy: " + JSON.stringify(ANALYSIS_DETAIL_POLICY),
      "Use absolute source-video seconds. Do not infer identity, private traits, or dialogue that is not visible.",
      "Keep every scene inside " + String(chunk.startSeconds) + ".." + String(chunk.endSeconds) + " seconds.",
      "Source file: " + String(task.sourceName || "video"),
      frameLines.join("\n")
    ].join("\n");
  }

  function buildReducerPrompt(prepared, chunkResults) {
    var orderedChunkResults = (chunkResults || []).slice().sort(function (left, right) {
      return Number(left && left.startSeconds || 0) - Number(right && right.startSeconds || 0) ||
        String(left && left.chunkId || "").localeCompare(String(right && right.chunkId || ""));
    });
    return [
      "Merge ordered chunk analyses for one video into one Korean semantic index.",
      "Remove duplicate or overlapping scenes, keep absolute seconds, and preserve chronological order.",
      "Detail policy: " + JSON.stringify(ANALYSIS_DETAIL_POLICY),
      "Do not add facts that are absent from the chunk results.",
      JSON.stringify({
        sourceName: prepared.source && prepared.source.name,
        durationSeconds: prepared.metadata && prepared.metadata.durationSeconds,
        chunks: orderedChunkResults
      })
    ].join("\n");
  }

  function create(deps) {
    deps = deps || {};
    var fs = deps.fs;
    var path = deps.path;
    var os = deps.os;
    var crypto = deps.crypto;
    var childProcess = deps.childProcess;
    var processRef = deps.process;
    var BufferRef = deps.Buffer || (typeof Buffer !== "undefined" ? Buffer : null);
    var model = deps.model;
    var codexAdapter = deps.codexAdapter;

    function requireCapabilities() {
      if (!fs || !path || !crypto || !childProcess || !BufferRef || !model) {
        throw new Error("영상 분석에는 CEP Node 파일 시스템과 프로세스 연동이 필요합니다.");
      }
    }

    function cacheRootPath() {
      var rootPath = typeof deps.cacheRoot === "function" ? deps.cacheRoot() : deps.cacheRoot;
      if (!rootPath) {
        throw new Error("영상 분석 캐시 경로를 확인하지 못했습니다.");
      }
      return path.join(rootPath, "video-analysis");
    }

    function ensureDirectory(directory) {
      fs.mkdirSync(directory, { recursive: true });
      return directory;
    }

    function cacheDirectoryFor(source) {
      var fingerprint = String(source && source.fingerprintInput || source && source.path || "");
      var digest = crypto.createHash("sha1").update(fingerprint).digest("hex");
      return ensureDirectory(path.join(cacheRootPath(), digest));
    }

    function sourceFingerprint(source) {
      var fingerprint = String(source && source.fingerprintInput || source && source.path || "");
      return crypto.createHash("sha256").update(fingerprint).digest("hex");
    }

    function preparationFingerprint(source, framePlan) {
      var payload = {
        sourceFingerprint: sourceFingerprint(source),
        framePlan: (framePlan || []).map(function (frame) { return Number(frame.timeSeconds || 0); })
      };
      return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
    }

    function writeJson(filePath, value) {
      var temporary = filePath + ".tmp-" + String(Date.now()) + "-" + String(Math.floor(Math.random() * 1000000));
      ensureDirectory(path.dirname(filePath));
      fs.writeFileSync(temporary, JSON.stringify(value, null, 2), "utf8");
      try {
        fs.renameSync(temporary, filePath);
      } catch (error) {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          fs.renameSync(temporary, filePath);
        } else {
          throw error;
        }
      }
    }

    function readJson(filePath) {
      if (!filePath || !fs.existsSync(filePath)) {
        return null;
      }
      try {
        return JSON.parse(fs.readFileSync(filePath, "utf8"));
      } catch (_) {
        return null;
      }
    }

    function appendLimited(chunks, chunk, maximumBytes) {
      var buffer = BufferRef.isBuffer(chunk) ? chunk : BufferRef.from(chunk || "");
      var total = chunks.reduce(function (sum, item) { return sum + item.length; }, 0);
      var remaining = maximumBytes - total;
      if (remaining > 0) {
        chunks.push(buffer.length > remaining ? buffer.subarray(0, remaining) : buffer);
      }
    }

    function removeChild(token, child) {
      var index;
      if (!token || !Array.isArray(token.children)) {
        return;
      }
      index = token.children.indexOf(child);
      if (index >= 0) {
        token.children.splice(index, 1);
      }
    }

    function killChild(child) {
      if (!child) {
        return;
      }
      if (child.pid && processRef && processRef.platform === "win32" && childProcess.spawnSync) {
        try {
          childProcess.spawnSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"], {
            windowsHide: true,
            stdio: "ignore"
          });
        } catch (_) {}
      }
      try {
        child.kill();
      } catch (_) {}
    }

    function runProcess(command, args, options, cancelToken) {
      options = options || {};
      assertNotCancelled(cancelToken);
      return new Promise(function (resolve, reject) {
        var child;
        var stdout = [];
        var stderr = [];
        var done = false;
        var timer;
        function finish(error, code) {
          if (done) {
            return;
          }
          done = true;
          clearTimeout(timer);
          removeChild(cancelToken, child);
          if (error) {
            reject(error);
            return;
          }
          if (code !== 0) {
            reject(new Error("미디어 프로세스가 종료 코드 " + String(code) + "로 실패했습니다: " + BufferRef.concat(stderr).toString("utf8").slice(-2000)));
            return;
          }
          resolve({
            code: code,
            stdout: BufferRef.concat(stdout),
            stderr: BufferRef.concat(stderr).toString("utf8")
          });
        }
        try {
          child = childProcess.spawn(command, args, {
            cwd: options.cwd || undefined,
            windowsHide: true,
            shell: false,
            stdio: ["ignore", "pipe", "pipe"]
          });
        } catch (error) {
          reject(error);
          return;
        }
        if (cancelToken) {
          cancelToken.children = Array.isArray(cancelToken.children) ? cancelToken.children : [];
          cancelToken.children.push(child);
        }
        if (child.stdout) {
          child.stdout.on("data", function (chunk) {
            appendLimited(stdout, chunk, options.maximumStdoutBytes || 64 * 1024 * 1024);
          });
        }
        if (child.stderr) {
          child.stderr.on("data", function (chunk) {
            appendLimited(stderr, chunk, options.maximumStderrBytes || 1024 * 1024);
          });
        }
        child.on("error", function (error) { finish(error); });
        child.on("close", function (code) {
          if (cancelToken && cancelToken.cancelled) {
            finish(new CancellationError());
            return;
          }
          finish(null, code);
        });
        timer = setTimeout(function () {
          killChild(child);
          finish(new Error("미디어 처리 시간이 초과되었습니다."));
        }, options.timeoutMs || DEFAULT_PROCESS_TIMEOUT_MS);
      });
    }

    function ffmpegPath() {
      var value = typeof deps.getFfmpegPath === "function" ? deps.getFfmpegPath() : deps.getFfmpegPath;
      if (!value) {
        throw new Error("FFmpeg 실행 파일을 찾지 못했습니다.");
      }
      value = String(value);
      if (!path.isAbsolute(value)) {
        throw new Error("FFmpeg 실행 파일은 검증된 절대 경로여야 합니다.");
      }
      return path.resolve(value);
    }

    function ffprobePath() {
      var ffmpeg = ffmpegPath();
      var extension = path.extname(ffmpeg);
      var sibling = path.join(path.dirname(ffmpeg), "ffprobe" + extension);
      if (fs.existsSync(sibling)) {
        return sibling;
      }
      throw new Error("FFprobe 실행 파일을 FFmpeg와 같은 폴더에서 찾지 못했습니다.");
    }

    async function probePath(sourcePath, cancelToken) {
      var run = await runProcess(ffprobePath(), [
        "-v", "error", "-show_format", "-show_streams", "-of", "json", sourcePath
      ], { timeoutMs: 60 * 1000, maximumStdoutBytes: 8 * 1024 * 1024 }, cancelToken);
      return parseProbeJson(run.stdout.toString("utf8"));
    }

    async function probeSource(source, cancelToken) {
      var directory;
      var metadataPath;
      var cached;
      var metadata;
      requireCapabilities();
      assertNotCancelled(cancelToken);
      directory = cacheDirectoryFor(source);
      metadataPath = path.join(directory, "metadata.json");
      cached = readJson(metadataPath);
      if (cached && cached.sourceFingerprint === sourceFingerprint(source) && cached.metadata) {
        return cached.metadata;
      }
      metadata = await probePath(source.path, cancelToken);
      writeJson(metadataPath, { sourceFingerprint: sourceFingerprint(source), metadata: metadata });
      return metadata;
    }

    async function ensureSourcePoster(source, metadata, cancelToken) {
      var directory = cacheDirectoryFor(source);
      var posterPath = path.join(directory, "poster.jpg");
      var manifestPath = path.join(directory, "poster.json");
      var fingerprint = sourceFingerprint(source);
      var manifest = readJson(manifestPath);
      requireCapabilities();
      assertNotCancelled(cancelToken);
      if (manifest && manifest.sourceFingerprint === fingerprint && fs.existsSync(posterPath)) {
        return posterPath;
      }
      if (fs.existsSync(posterPath)) {
        fs.unlinkSync(posterPath);
      }
      await runProcess(ffmpegPath(), buildPosterArgs(source.path, posterPath, metadata && metadata.durationSeconds), {
        timeoutMs: 60 * 1000,
        maximumStdoutBytes: 1024 * 1024
      }, cancelToken);
      if (!fs.existsSync(posterPath)) {
        throw new Error("영상 미리보기 이미지를 만들지 못했습니다.");
      }
      writeJson(manifestPath, { sourceFingerprint: fingerprint });
      return posterPath;
    }

    async function extractFrames(source, metadata, framePlan, directory, cancelToken) {
      var framesDirectory = ensureDirectory(path.join(directory, "frames"));
      var pattern = path.join(framesDirectory, "frame-%04d.jpg");
      var manifestPath = path.join(directory, "frames.json");
      var plannedTimes = framePlan.map(function (frame) { return Number(frame.timeSeconds || 0); });
      var manifest = readJson(manifestPath);
      var existing = fs.readdirSync(framesDirectory).filter(function (name) {
        return /^frame-\d{4}\.jpg$/i.test(name);
      }).sort();
      var files;
      var cacheMatches = manifest &&
        manifest.sourceFingerprint === sourceFingerprint(source) &&
        JSON.stringify(manifest.framePlan || []) === JSON.stringify(plannedTimes) &&
        existing.length >= framePlan.length;
      if (!cacheMatches) {
        existing.forEach(function (name) {
          fs.unlinkSync(path.join(framesDirectory, name));
        });
        await runProcess(ffmpegPath(), buildFrameExtractionArgs(source.path, pattern, metadata.durationSeconds, framePlan.length), {
          timeoutMs: DEFAULT_PROCESS_TIMEOUT_MS,
          maximumStdoutBytes: 1024 * 1024
        }, cancelToken);
        writeJson(manifestPath, {
          sourceFingerprint: sourceFingerprint(source),
          framePlan: plannedTimes
        });
      }
      files = fs.readdirSync(framesDirectory).filter(function (name) {
        return /^frame-\d{4}\.jpg$/i.test(name);
      }).sort().slice(0, framePlan.length);
      if (!files.length) {
        throw new Error("분석 프레임을 추출하지 못했습니다.");
      }
      return files.map(function (name, index) {
        var planned = framePlan[Math.min(index, framePlan.length - 1)];
        return { index: index, timeSeconds: planned.timeSeconds, path: path.join(framesDirectory, name) };
      });
    }

    async function extractWaveform(source, metadata, directory, cancelToken) {
      var waveformPath = path.join(directory, "waveform.json");
      var cached = readJson(waveformPath);
      var run;
      var waveform;
      if (cached && Array.isArray(cached.bins)) {
        return cached.bins;
      }
      if (!metadata.hasAudio) {
        writeJson(waveformPath, { bins: [] });
        return [];
      }
      run = await runProcess(ffmpegPath(), [
        "-hide_banner", "-loglevel", "error", "-i", source.path,
        "-map", "0:a:0?", "-vn", "-ac", "1", "-ar", "200", "-f", "s16le", "pipe:1"
      ], { timeoutMs: DEFAULT_PROCESS_TIMEOUT_MS, maximumStdoutBytes: 64 * 1024 * 1024 }, cancelToken);
      waveform = pcmToWaveform(run.stdout, 320);
      writeJson(waveformPath, { bins: waveform });
      return waveform;
    }

    async function prepareSource(source, metadata, framePlan, cancelToken, onProgress) {
      var directory = cacheDirectoryFor(source);
      var plan = framePlan && framePlan.length ? framePlan : model.createFramePlan(metadata.durationSeconds, 48);
      var expectedPreparationFingerprint = preparationFingerprint(source, plan);
      var frames;
      var waveform;
      var chunks;
      var extracted;
      var cachedResult = readJson(path.join(directory, "result.json"));
      assertNotCancelled(cancelToken);
      if (typeof onProgress === "function") {
        onProgress({ stage: "extracting", percent: 12 });
      }
      extracted = await Promise.all([
        extractFrames(source, metadata, plan, directory, cancelToken),
        extractWaveform(source, metadata, directory, cancelToken)
      ]);
      frames = extracted[0];
      if (typeof onProgress === "function") {
        onProgress({ stage: "extracting", percent: 58 });
      }
      waveform = extracted[1];
      chunks = model.partitionFrames(frames, 12);
      if (typeof onProgress === "function") {
        onProgress({ stage: "ready", percent: 100 });
      }
      return {
        source: source,
        metadata: metadata,
        cacheDirectory: directory,
        frames: frames,
        waveform: waveform,
        chunks: chunks,
        preparationFingerprint: expectedPreparationFingerprint,
        posterPath: frames.length ? frames[0].path : "",
        proxyPath: fs.existsSync(path.join(directory, "proxy.mp4")) ? path.join(directory, "proxy.mp4") : "",
        cachedResult: cachedResult &&
          cachedResult.sourceFingerprint === sourceFingerprint(source) &&
          cachedResult.preparationFingerprint === expectedPreparationFingerprint &&
          cachedResult.promptVersion === PROMPT_VERSION &&
          cachedResult.model === (codexAdapter && codexAdapter.CODEX_MODEL || "codex")
          ? cachedResult
          : null
      };
    }

    async function detectSceneSegments(source, metadata, cancelToken) {
      var directory = cacheDirectoryFor(source);
      var cachePath = path.join(directory, "scene-segments.json");
      var cached = readJson(cachePath);
      var fingerprint = sourceFingerprint(source);
      var run;
      var segments;
      if (cached && cached.sourceFingerprint === fingerprint &&
          cached.detectorVersion === SCENE_DETECTOR_VERSION &&
          Array.isArray(cached.segments)) {
        return cached.segments;
      }
      assertNotCancelled(cancelToken);
      run = await runProcess(ffmpegPath(), buildSceneDetectionArgs(source.path), {
        timeoutMs: DEFAULT_PROCESS_TIMEOUT_MS,
        maximumStdoutBytes: 1024 * 1024,
        maximumStderrBytes: 16 * 1024 * 1024
      }, cancelToken);
      segments = model.createSceneSegments(
        parseSceneCutTimes(run.stderr),
        metadata.durationSeconds,
        metadata.frameRate
      );
      writeJson(cachePath, {
        sourceFingerprint: fingerprint,
        detectorVersion: SCENE_DETECTOR_VERSION,
        segments: segments
      });
      return segments;
    }

    function expectedSceneThumbnailNames(count) {
      var result = [];
      var index;
      for (index = 1; index <= count; index += 1) {
        result.push("scene-" + ("0000" + String(index)).slice(-4) + ".jpg");
      }
      return result;
    }

    function usableSceneThumbnail(filePath) {
      var handle = null;
      var header = BufferRef.alloc(2);
      var footer = BufferRef.alloc(2);
      var size;
      try {
        size = fs.statSync(filePath).size;
        if (size < 4) return false;
        handle = fs.openSync(filePath, "r");
        fs.readSync(handle, header, 0, 2, 0);
        fs.readSync(handle, footer, 0, 2, size - 2);
        return header[0] === 0xff && header[1] === 0xd8 && footer[0] === 0xff && footer[1] === 0xd9;
      } catch (_) {
        return false;
      } finally {
        if (handle !== null) {
          try { fs.closeSync(handle); } catch (_) {}
        }
      }
    }

    async function ensureSceneThumbnails(source, segments, cancelToken) {
      var directory = ensureDirectory(path.join(cacheDirectoryFor(source), "scene-thumbnails"));
      var pattern = path.join(directory, "scene-%04d.jpg");
      var manifestPath = path.join(directory, "manifest.json");
      var segmentIds = (segments || []).map(function (segment) { return String(segment.id || ""); });
      var expectedFiles = expectedSceneThumbnailNames(segmentIds.length);
      var manifest = readJson(manifestPath);
      var files = fs.readdirSync(directory).filter(function (name) { return /^scene-\d{4}\.jpg$/i.test(name); }).sort();
      var cacheMatches = manifest &&
        manifest.sourceFingerprint === sourceFingerprint(source) &&
        manifest.detectorVersion === SCENE_DETECTOR_VERSION &&
        JSON.stringify(manifest.segmentIds || []) === JSON.stringify(segmentIds) &&
        expectedFiles.every(function (name) { return usableSceneThumbnail(path.join(directory, name)); });
      if (!segmentIds.length) return [];
      assertNotCancelled(cancelToken);
      if (!cacheMatches) {
        files.forEach(function (name) { fs.unlinkSync(path.join(directory, name)); });
        await runProcess(ffmpegPath(), buildSceneThumbnailArgs(source.path, pattern, segments), {
          timeoutMs: DEFAULT_PROCESS_TIMEOUT_MS,
          maximumStdoutBytes: 1024 * 1024,
          maximumStderrBytes: 4 * 1024 * 1024
        }, cancelToken);
        if (!expectedFiles.every(function (name) { return usableSceneThumbnail(path.join(directory, name)); })) {
          throw new Error("장면 카드 썸네일을 모두 만들지 못했습니다.");
        }
        writeJson(manifestPath, {
          sourceFingerprint: sourceFingerprint(source),
          detectorVersion: SCENE_DETECTOR_VERSION,
          segmentIds: segmentIds
        });
      }
      return expectedFiles.map(function (name) { return path.join(directory, name); });
    }

    function codexDeps() {
      return {
        childProcess: childProcess,
        fs: fs,
        path: path,
        os: os,
        process: processRef
      };
    }

    async function runCodexTask(parentToken, runner, prompt, options) {
      var childToken = createCancelToken();
      var childTokens;
      var jobOptions = {};
      Object.keys(options || {}).forEach(function (key) {
        jobOptions[key] = options[key];
      });
      if (parentToken) {
        childTokens = Array.isArray(parentToken.codexTokens) ? parentToken.codexTokens : [];
        parentToken.codexTokens = childTokens;
        childToken.cancelled = !!parentToken.cancelled;
        childTokens.push(childToken);
      }
      assertNotCancelled(childToken);
      jobOptions.cancelToken = childToken;
      try {
        return await codexAdapter.runCodexCli(runner, prompt, jobOptions, codexDeps());
      } finally {
        if (parentToken && Array.isArray(parentToken.codexTokens)) {
          parentToken.codexTokens = parentToken.codexTokens.filter(function (token) {
            return token !== childToken;
          });
        }
      }
    }

    function readCodexJson(outputPath, runResult) {
      var text = fs.existsSync(outputPath) ? fs.readFileSync(outputPath, "utf8") : String(runResult && runResult.stdout || "");
      try {
        return JSON.parse(text);
      } catch (_) {
        throw new Error("Codex가 올바른 JSON 분석 결과를 반환하지 않았습니다.");
      }
    }

    async function analyzeChunk(task, options) {
      var chunk = task.chunk || {};
      var directory = ensureDirectory(path.join(task.cacheDirectory, "chunks"));
      var schemaPath = path.join(directory, chunk.id + ".schema.json");
      var outputPath = path.join(directory, chunk.id + ".output.json");
      var imagePaths = (chunk.frames || []).map(function (frame) { return frame.path; }).filter(Boolean).slice(0, 12);
      var runner;
      var runResult;
      var raw;
      var scenes;
      options = options || {};
      assertNotCancelled(options.cancelToken);
      if (!codexAdapter || typeof codexAdapter.runCodexCli !== "function") {
        throw new Error("Codex 실행 어댑터를 사용할 수 없습니다.");
      }
      runner = typeof deps.getCodexRunner === "function" ? deps.getCodexRunner() : deps.getCodexRunner;
      if (!runner || !runner.command) {
        throw new Error("Codex CLI가 설치되어 있고 로그인되어 있는지 확인하세요.");
      }
      writeJson(schemaPath, buildChunkSchema());
      runResult = await runCodexTask(options.cancelToken, runner, buildChunkPrompt(task, model), {
        cwd: task.cacheDirectory,
        outputSchema: schemaPath,
        outputFile: outputPath,
        imagePaths: imagePaths,
        untrustedMedia: true,
        timeoutMs: CODEX_HARD_TIMEOUT_MS,
        softTimeoutMs: CODEX_SOFT_TIMEOUT_MS,
        onSoftTimeout: options.onSoftTimeout
      });
      assertNotCancelled(options.cancelToken);
      raw = readCodexJson(outputPath, runResult);
      scenes = model.normalizeScenes((raw.scenes || []).map(function (scene) {
        return {
          startSeconds: Math.max(Number(chunk.startSeconds || 0), Number(scene.startSeconds || 0)),
          endSeconds: Math.min(Number(chunk.endSeconds || task.durationSeconds), Number(scene.endSeconds || 0)),
          title: scene.title,
          description: scene.description,
          tags: scene.tags,
          confidence: scene.confidence,
          sourceChunkIds: [chunk.id]
        };
      }), task.durationSeconds);
      return {
        chunkId: chunk.id,
        startSeconds: chunk.startSeconds,
        endSeconds: chunk.endSeconds,
        summary: String(raw.summary || ""),
        tags: model.uniqueText(raw.tags, 12),
        scenes: scenes
      };
    }

    async function reduceSource(prepared, chunkResults, options) {
      var directory = ensureDirectory(path.join(prepared.cacheDirectory, "reduce"));
      var schemaPath = path.join(directory, "result.schema.json");
      var outputPath = path.join(directory, "result.output.json");
      var runner;
      var runResult;
      var raw;
      var result;
      options = options || {};
      assertNotCancelled(options.cancelToken);
      if ((chunkResults || []).length === 1) {
        raw = model.mergeChunkResults(chunkResults, prepared.metadata.durationSeconds);
      } else {
        runner = typeof deps.getCodexRunner === "function" ? deps.getCodexRunner() : deps.getCodexRunner;
        if (!runner || !runner.command) {
          throw new Error("Codex CLI가 설치되어 있고 로그인되어 있는지 확인하세요.");
        }
        writeJson(schemaPath, buildReducerSchema());
        runResult = await runCodexTask(options.cancelToken, runner, buildReducerPrompt(prepared, chunkResults), {
          cwd: prepared.cacheDirectory,
          outputSchema: schemaPath,
          outputFile: outputPath,
          untrustedMedia: true,
          timeoutMs: CODEX_HARD_TIMEOUT_MS,
          softTimeoutMs: CODEX_SOFT_TIMEOUT_MS,
          onSoftTimeout: options.onSoftTimeout
        });
        raw = readCodexJson(outputPath, runResult);
      }
      (raw.scenes || []).forEach(function (scene) {
        var provenance = [];
        (chunkResults || []).forEach(function (chunkResult) {
          (chunkResult.scenes || []).forEach(function (chunkScene) {
            if (Number(chunkScene.endSeconds || 0) >= Number(scene.startSeconds || 0) &&
                Number(chunkScene.startSeconds || 0) <= Number(scene.endSeconds || 0)) {
              provenance = provenance.concat(chunkScene.sourceChunkIds || [chunkResult.chunkId]);
            }
          });
        });
        scene.sourceChunkIds = model.uniqueText(provenance, 24);
      });
      result = {
        sourceId: prepared.source.id,
        sourceFingerprint: sourceFingerprint(prepared.source),
        preparationFingerprint: prepared.preparationFingerprint,
        durationSeconds: prepared.metadata.durationSeconds,
        title: String(raw.title || prepared.source.name || "영상 분석"),
        summary: String(raw.summary || ""),
        tags: model.uniqueText(raw.tags, 20),
        scenes: prepared.sceneSegments && prepared.sceneSegments.length
          ? model.alignScenesToSegments(raw.scenes || [], prepared.sceneSegments, prepared.metadata.durationSeconds)
          : model.normalizeScenes(raw.scenes || [], prepared.metadata.durationSeconds),
        model: codexAdapter.CODEX_MODEL || "codex",
        promptVersion: PROMPT_VERSION,
        analyzedAt: new Date().toISOString()
      };
      writeJson(path.join(prepared.cacheDirectory, "result.json"), result);
      return result;
    }

    async function ensurePlaybackProxy(prepared, cancelToken) {
      var proxyPath = path.join(prepared.cacheDirectory, "proxy.mp4");
      var temporary = path.join(prepared.cacheDirectory, "proxy-" + String(Date.now()) + ".tmp.mp4");
      var proxyMetadata;
      if (fs.existsSync(proxyPath)) {
        return proxyPath;
      }
      try {
        await runProcess(ffmpegPath(), buildProxyArgs(prepared.source.path, temporary), {
          timeoutMs: DEFAULT_PROCESS_TIMEOUT_MS,
          maximumStdoutBytes: 1024 * 1024
        }, cancelToken);
        proxyMetadata = await probePath(temporary, cancelToken);
        if (Math.abs(proxyMetadata.durationSeconds - prepared.metadata.durationSeconds) > 0.12) {
          throw new Error("재생 프록시의 길이가 원본과 일치하지 않습니다.");
        }
        if (fs.existsSync(proxyPath)) {
          fs.unlinkSync(temporary);
          return proxyPath;
        }
        fs.renameSync(temporary, proxyPath);
        return proxyPath;
      } catch (error) {
        if (fs.existsSync(temporary)) {
          try {
            fs.unlinkSync(temporary);
          } catch (_) {}
        }
        throw error;
      }
    }

    function collectFolderSources(folderPath, options) {
      var maximum = Math.max(1, Math.floor(Number(options && options.maximumFiles || DEFAULT_FOLDER_FILE_LIMIT)));
      var maximumEntries = Math.max(1, Math.floor(Number(options && options.maximumEntries || DEFAULT_FOLDER_ENTRY_LIMIT)));
      var maximumDirectories = Math.max(1, Math.floor(Number(options && options.maximumDirectories || DEFAULT_FOLDER_DIRECTORY_LIMIT)));
      var configuredDepth = options && options.maximumDepth !== undefined ? options.maximumDepth : DEFAULT_FOLDER_DEPTH_LIMIT;
      var maximumDepth = Math.max(0, Math.floor(Number(configuredDepth)));
      var stack = [{ directory: folderPath, depth: 0 }];
      var result = [];
      var current;
      var names;
      var index;
      var fullPath;
      var stat;
      var examinedEntries = 0;
      var visitedDirectories = 0;
      var truncated = false;
      var cacheRoot = path.resolve(cacheRootPath());
      var resolved;
      var relative;
      var directoryRecord;
      requireCapabilities();
      while (stack.length && result.length < maximum && examinedEntries < maximumEntries && visitedDirectories < maximumDirectories) {
        directoryRecord = stack.pop();
        current = directoryRecord.directory;
        if (directoryRecord.depth > maximumDepth) {
          truncated = true;
          continue;
        }
        resolved = path.resolve(current);
        relative = path.relative(cacheRoot, resolved);
        if (!relative || (relative.indexOf("..") !== 0 && !path.isAbsolute(relative))) {
          continue;
        }
        visitedDirectories += 1;
        try {
          names = fs.readdirSync(current).sort();
        } catch (_) {
          truncated = true;
          continue;
        }
        for (index = 0; index < names.length && result.length < maximum; index += 1) {
          if (examinedEntries >= maximumEntries) {
            truncated = true;
            break;
          }
          examinedEntries += 1;
          if (!names[index] || names[index].charAt(0) === ".") {
            continue;
          }
          fullPath = path.join(current, names[index]);
          try {
            stat = fs.lstatSync(fullPath);
          } catch (_) {
            truncated = true;
            continue;
          }
          if (stat.isSymbolicLink()) {
            continue;
          }
          if (stat.isDirectory()) {
            if (directoryRecord.depth < maximumDepth && visitedDirectories + stack.length < maximumDirectories) {
              stack.push({ directory: fullPath, depth: directoryRecord.depth + 1 });
            } else {
              truncated = true;
            }
          } else if (stat.isFile() && model.VIDEO_EXTENSIONS.indexOf(model.extensionOf(fullPath)) >= 0) {
            result.push({ path: fullPath, name: names[index], size: stat.size, modifiedAt: stat.mtimeMs });
          }
        }
      }
      truncated = truncated || stack.length > 0 || result.length >= maximum ||
        examinedEntries >= maximumEntries || visitedDirectories >= maximumDirectories;
      return {
        files: result,
        truncated: truncated,
        examinedEntries: examinedEntries,
        visitedDirectories: visitedDirectories
      };
    }

    function exportResults(items, destinationPath, includePaths) {
      var payload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        files: (items || []).filter(function (item) { return item && item.result; }).map(function (item) {
          var safeResult = {};
          Object.keys(item.result || {}).forEach(function (key) {
            safeResult[key] = item.result[key];
          });
          safeResult.sourceFingerprint = sourceFingerprint(item);
          return {
            sourceId: item.id,
            name: item.name,
            extension: item.extension,
            path: includePaths ? item.path : undefined,
            metadata: item.metadata,
            result: safeResult
          };
        })
      };
      writeJson(destinationPath, payload);
      return destinationPath;
    }

    function cancel(cancelToken) {
      var children;
      var codexTokens;
      var index;
      if (!cancelToken) {
        return false;
      }
      cancelToken.cancelled = true;
      children = Array.isArray(cancelToken.children) ? cancelToken.children.slice() : [];
      for (index = 0; index < children.length; index += 1) {
        killChild(children[index]);
      }
      cancelToken.children = [];
      codexTokens = Array.isArray(cancelToken.codexTokens) ? cancelToken.codexTokens.slice() : [];
      if (codexAdapter && typeof codexAdapter.cancelRun === "function") {
        for (index = 0; index < codexTokens.length; index += 1) {
          codexTokens[index].cancelled = true;
          codexAdapter.cancelRun(codexTokens[index]);
        }
      }
      cancelToken.codexTokens = [];
      return true;
    }

    return {
      cacheDirectoryFor: cacheDirectoryFor,
      collectFolderSources: collectFolderSources,
      probeSource: probeSource,
      ensureSourcePoster: ensureSourcePoster,
      prepareSource: prepareSource,
      detectSceneSegments: detectSceneSegments,
      ensureSceneThumbnails: ensureSceneThumbnails,
      analyzeChunk: analyzeChunk,
      reduceSource: reduceSource,
      ensurePlaybackProxy: ensurePlaybackProxy,
      exportResults: exportResults,
      createCancelToken: createCancelToken,
      cancel: cancel,
      runPool: runPool
    };
  }

  return {
    PROMPT_VERSION: PROMPT_VERSION,
    ANALYSIS_DETAIL_POLICY: ANALYSIS_DETAIL_POLICY,
    CancellationError: CancellationError,
    isCancellationError: isCancellationError,
    createCancelToken: createCancelToken,
    runPool: runPool,
    pcmToWaveform: pcmToWaveform,
    buildProxyArgs: buildProxyArgs,
    buildFrameExtractionArgs: buildFrameExtractionArgs,
    buildPosterArgs: buildPosterArgs,
    buildSceneDetectionArgs: buildSceneDetectionArgs,
    buildSceneThumbnailArgs: buildSceneThumbnailArgs,
    parseSceneCutTimes: parseSceneCutTimes,
    parseProbeJson: parseProbeJson,
    buildChunkSchema: buildChunkSchema,
    buildReducerSchema: buildReducerSchema,
    buildChunkPrompt: buildChunkPrompt,
    buildReducerPrompt: buildReducerPrompt,
    create: create
  };
});
