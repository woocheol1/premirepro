const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");

const model = require("../client/video-analysis-model.js");

function loadRuntime() {
  return require("../client/video-analysis-runtime.js");
}

function fakeChildProcess(onSpawn) {
  return {
    spawn(command, args, options) {
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.kill = () => true;
      queueMicrotask(() => onSpawn({ command, args, options, child }));
      return child;
    }
  };
}

function emitSuccess(child, stdout, stderr) {
  if (stdout) child.stdout.end(stdout);
  else child.stdout.end();
  if (stderr) child.stderr.end(stderr);
  else child.stderr.end();
  child.emit("close", 0);
}

function createRuntime(overrides = {}) {
  const cacheDirectory = overrides.cacheDirectory || fs.mkdtempSync(path.join(os.tmpdir(), "tf-video-runtime-"));
  const processCalls = overrides.processCalls || [];
  const childProcess = overrides.childProcess || fakeChildProcess(({ command, args, options, child }) => {
    processCalls.push({ command, args, options });
    emitSuccess(child, JSON.stringify({
      format: { duration: "42.5", format_name: "mov,mp4", bit_rate: "1200000" },
      streams: [
        { index: 0, codec_type: "video", codec_name: "prores", width: 1920, height: 1080, avg_frame_rate: "30000/1001", duration: "42.5" },
        { index: 1, codec_type: "audio", codec_name: "pcm_s16le", sample_rate: "48000", channels: 2 }
      ]
    }));
  });
  const codexCalls = overrides.codexCalls || [];
  const codexAdapter = overrides.codexAdapter || {
    MAX_CODEX_IMAGE_ATTACHMENTS: 12,
    async runCodexCli(runner, prompt, options) {
      codexCalls.push({ runner, prompt, options });
      const response = {
        summary: "야시장 장면",
        tags: ["시장", "야간"],
        scenes: [{
          startSeconds: 0,
          endSeconds: 12,
          title: "시장 입구",
          description: "시장으로 들어갑니다.",
          tags: ["시장"],
          confidence: 0.91
        }]
      };
      fs.writeFileSync(options.outputFile, JSON.stringify(response), "utf8");
      return { stdout: JSON.stringify(response), stderr: "", code: 0 };
    },
    cancelRun() {
      return true;
    }
  };
  return {
    cacheDirectory,
    processCalls,
    codexCalls,
    runtime: loadRuntime().create({
      fs,
      path,
      os,
      crypto,
      childProcess,
      process,
      model,
      codexAdapter,
      getFfmpegPath: () => path.join(cacheDirectory, "ffmpeg.exe"),
      getCodexRunner: () => ({ command: "codex.cmd", version: "codex-cli 0.149.0" }),
      cacheRoot: () => cacheDirectory
    })
  };
}

test("probeSource uses ffprobe JSON without a shell and parses technical metadata", async () => {
  // Given
  const processCalls = [];
  const fixture = createRuntime({ processCalls });
  fs.writeFileSync(path.join(fixture.cacheDirectory, "ffprobe.exe"), "", "utf8");

  // When
  const metadata = await fixture.runtime.probeSource({
    id: "video-a",
    path: "C:/Media/a.mov",
    fingerprintInput: "c:/media/a.mov|10|20"
  }, {});

  // Then
  assert.equal(processCalls.length, 1);
  assert.equal(processCalls[0].command, path.join(fixture.cacheDirectory, "ffprobe.exe"));
  assert.deepEqual(processCalls[0].args.slice(0, 4), ["-v", "error", "-show_format", "-show_streams"]);
  assert.equal(processCalls[0].options.shell, false);
  assert.equal(metadata.durationSeconds, 42.5);
  assert.equal(metadata.videoCodec, "prores");
  assert.equal(metadata.audioCodec, "pcm_s16le");
  assert.equal(metadata.frameRate, 29.97);
  assert.equal(metadata.width, 1920);
});

test("analyzeChunk attaches at most twelve images and validates structured output", async () => {
  // Given
  const codexCalls = [];
  const fixture = createRuntime({ codexCalls });
  const frames = Array.from({ length: 15 }, (_, index) => ({
    index,
    timeSeconds: index,
    path: path.join(fixture.cacheDirectory, `frame-${index}.jpg`)
  }));

  // When
  const result = await fixture.runtime.analyzeChunk({
    sourceId: "video-a",
    sourceName: "a.mov",
    durationSeconds: 30,
    cacheDirectory: fixture.cacheDirectory,
    chunk: { id: "chunk-0", startSeconds: 0, endSeconds: 14, frames }
  }, { cancelToken: {} });

  // Then
  assert.equal(codexCalls.length, 1);
  assert.equal(codexCalls[0].options.imagePaths.length, 12);
  assert.equal(codexCalls[0].options.untrustedMedia, true);
  assert.match(codexCalls[0].options.outputSchema, /chunk-0\.schema\.json$/);
  assert.match(codexCalls[0].options.outputFile, /chunk-0\.output\.json$/);
  assert.equal(result.scenes[0].sourceChunkIds[0], "chunk-0");
  assert.equal(result.scenes[0].title, "시장 입구");
});

test("untrusted media Codex runs ignore user config and disable agent tools", () => {
  // Given
  const adapter = require("../client/codex-adapter.js");

  // When
  const args = adapter.buildCodexExecArgs({ untrustedMedia: true });

  // Then
  assert.ok(args.includes("--ignore-user-config"));
  assert.ok(args.includes("--strict-config"));
  ["shell_tool", "unified_exec", "code_mode_host", "apps", "plugins", "browser_use", "computer_use", "multi_agent", "view_image"].forEach((feature) => {
    const index = args.findIndex((value, position) => value === feature && args[position - 1] === "--disable");
    assert.ok(index > 0, `${feature} must be disabled`);
  });
});

test("parallel Codex chunks own independent child tokens and cancel every active process", async () => {
  // Given
  const activeTokens = [];
  const cancelledTokens = [];
  const codexAdapter = {
    runCodexCli(runner, prompt, options) {
      activeTokens.push(options.cancelToken);
      return new Promise(() => {});
    },
    cancelRun(token) {
      cancelledTokens.push(token);
      return true;
    }
  };
  const fixture = createRuntime({ codexAdapter });
  const parentToken = fixture.runtime.createCancelToken();
  const tasks = [0, 1, 2].map((index) => ({
    sourceId: "video-a",
    sourceName: "a.mov",
    durationSeconds: 30,
    cacheDirectory: fixture.cacheDirectory,
    chunk: {
      id: `chunk-${index}`,
      startSeconds: index * 10,
      endSeconds: index * 10 + 9,
      frames: [{ index, timeSeconds: index * 10, path: path.join(fixture.cacheDirectory, `frame-${index}.jpg`) }]
    }
  }));

  // When
  tasks.forEach((task) => {
    fixture.runtime.analyzeChunk(task, { cancelToken: parentToken });
  });
  await new Promise((resolve) => setImmediate(resolve));
  fixture.runtime.cancel(parentToken);

  // Then
  assert.equal(activeTokens.length, 3);
  assert.equal(new Set(activeTokens).size, 3);
  assert.equal(cancelledTokens.length, 3);
  assert.ok(activeTokens.every((token) => token.cancelled));
});

test("runPool never exceeds concurrency and preserves rejected tasks", async () => {
  // Given
  const runtimeApi = loadRuntime();
  let active = 0;
  let maximum = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });

  // When
  const pending = runtimeApi.runPool([1, 2, 3, 4, 5], 3, async (value) => {
    active += 1;
    maximum = Math.max(maximum, active);
    await gate;
    active -= 1;
    if (value === 4) throw new Error("four failed");
    return value * 2;
  }, {});
  await new Promise((resolve) => setImmediate(resolve));
  release();
  const results = await pending;

  // Then
  assert.equal(maximum, 3);
  assert.equal(results[0].status, "fulfilled");
  assert.equal(results[0].value, 2);
  assert.equal(results[3].status, "rejected");
  assert.match(results[3].reason.message, /four failed/);
});

test("single-chunk semantic results finalize without a redundant Codex reducer call", async () => {
  // Given
  const codexCalls = [];
  const fixture = createRuntime({ codexCalls });
  const prepared = {
    source: { id: "video-a", name: "short.mov", fingerprintInput: "c:/media/short.mov|10|20" },
    metadata: { durationSeconds: 30 },
    cacheDirectory: fixture.cacheDirectory,
    preparationFingerprint: "prepared"
  };
  const chunkResults = [{
    chunkId: "chunk-0",
    startSeconds: 0,
    endSeconds: 30,
    summary: "한 장면으로 구성된 짧은 영상입니다.",
    tags: ["짧은 영상"],
    scenes: [{
      startSeconds: 0,
      endSeconds: 30,
      title: "전체 장면",
      description: "영상 전체를 보여줍니다.",
      tags: ["전체"],
      confidence: 0.9,
      sourceChunkIds: ["chunk-0"]
    }]
  }];

  // When
  const result = await fixture.runtime.reduceSource(prepared, chunkResults, { cancelToken: {} });

  // Then
  assert.equal(codexCalls.length, 0, "one chunk has no cross-chunk merge work and must not launch Codex again");
  assert.equal(result.title, "short.mov");
  assert.equal(result.summary, chunkResults[0].summary);
  assert.deepEqual(result.scenes[0].sourceChunkIds, ["chunk-0"]);
});

test("frame and waveform extraction start together during semantic preparation", async () => {
  // Given
  const spawned = [];
  const childProcess = fakeChildProcess(({ args, child }) => {
    spawned.push({ args, child });
  });
  const fixture = createRuntime({ childProcess });
  const source = { id: "video-a", name: "parallel.mov", path: "C:/Media/parallel.mov", fingerprintInput: "c:/media/parallel.mov|10|20" };
  const metadata = { durationSeconds: 12, hasAudio: true };
  const framePlan = [
    { index: 0, timeSeconds: 0, path: "" },
    { index: 1, timeSeconds: 12, path: "" }
  ];

  // When
  const pending = fixture.runtime.prepareSource(source, metadata, framePlan, fixture.runtime.createCancelToken());
  await new Promise((resolve) => setImmediate(resolve));

  // Then
  const simultaneousJobCount = spawned.length;
  if (spawned.length === 1) {
    const firstJob = spawned[0];
    const firstOutputPattern = firstJob.args.at(-1);
    fs.mkdirSync(path.dirname(firstOutputPattern), { recursive: true });
    fs.writeFileSync(firstOutputPattern.replace("%04d", "0001"), "frame-1");
    fs.writeFileSync(firstOutputPattern.replace("%04d", "0002"), "frame-2");
    emitSuccess(firstJob.child);
    await new Promise((resolve) => setImmediate(resolve));
  }
  const frameJob = spawned.find((job) => job.args.includes("-frames:v"));
  const waveformJob = spawned.find((job) => job.args.includes("pipe:1"));
  const outputPattern = frameJob.args.at(-1);
  fs.mkdirSync(path.dirname(outputPattern), { recursive: true });
  fs.writeFileSync(outputPattern.replace("%04d", "0001"), "frame-1");
  fs.writeFileSync(outputPattern.replace("%04d", "0002"), "frame-2");
  if (simultaneousJobCount > 1) emitSuccess(frameJob.child);
  emitSuccess(waveformJob.child, Buffer.from([0, 0, 1, 0, 2, 0, 3, 0]));
  const prepared = await pending;
  assert.equal(simultaneousJobCount, 2, "frame sampling and audio waveform extraction must not wait on each other");
  assert.equal(prepared.frames.length, 2);
  assert.ok(prepared.waveform.length > 0);
});

test("pcmToWaveform creates bounded normalized amplitude bins", () => {
  // Given
  const runtimeApi = loadRuntime();
  const pcm = Buffer.alloc(200 * 2);
  for (let index = 0; index < 200; index += 1) {
    pcm.writeInt16LE(index % 2 ? 32767 : -16384, index * 2);
  }

  // When
  const waveform = runtimeApi.pcmToWaveform(pcm, 20);

  // Then
  assert.equal(waveform.length, 20);
  assert.ok(waveform.every((value) => value >= 0 && value <= 1));
  assert.ok(waveform.every((value) => Number.isFinite(value)));
});

test("buildProxyArgs produces a time-preserving H264 AAC preview", () => {
  // Given
  const runtimeApi = loadRuntime();

  // When
  const args = runtimeApi.buildProxyArgs("C:/Media/a.mov", "C:/Cache/a.mp4");

  // Then
  assert.ok(args.includes("libx264"));
  assert.ok(args.includes("yuv420p"));
  assert.ok(args.includes("aac"));
  assert.ok(args.includes("+faststart"));
  assert.equal(args.at(-1), "C:/Cache/a.mp4");
});

test("frame extraction pads one sampling interval so the final planned frame is emitted", () => {
  // Given
  const runtimeApi = loadRuntime();

  // When
  const args = runtimeApi.buildFrameExtractionArgs("input.mov", "frame-%04d.jpg", 24, 6);
  const filter = args[args.indexOf("-vf") + 1];

  // Then
  assert.match(filter, /fps=0\.20833333333333334/);
  assert.match(filter, /tpad=stop_mode=clone:stop_duration=4\.8/);
  assert.equal(args[args.indexOf("-frames:v") + 1], "6");
});

test("poster extraction seeks away from the opening frame and emits one bounded JPEG", () => {
  // Given
  const runtimeApi = loadRuntime();

  // When
  const args = runtimeApi.buildPosterArgs("C:/Media/a.mov", "C:/Cache/poster.jpg", 90);

  // Then
  assert.equal(args[args.indexOf("-ss") + 1], "2");
  assert.equal(args[args.indexOf("-frames:v") + 1], "1");
  assert.match(args[args.indexOf("-vf") + 1], /scale=640:640:force_original_aspect_ratio=decrease/);
  assert.equal(args.at(-1), "C:/Cache/poster.jpg");
});

test("scene detection uses full-frame FFmpeg scoring and parses cut timestamps", () => {
  // Given
  const runtimeApi = loadRuntime();

  // When
  const args = runtimeApi.buildSceneDetectionArgs("C:/Media/a.mov");
  const cuts = runtimeApi.parseSceneCutTimes([
    "[Parsed_showinfo_1] n:0 pts:30030 pts_time:1.001 pos:123",
    "[Parsed_showinfo_1] n:1 pts:60060 pts_time:2.002 pos:456"
  ].join("\n"));

  // Then
  assert.equal(args[args.indexOf("-vf") + 1], "select='gt(scene,0.32)',showinfo");
  assert.deepEqual(cuts, [1.001, 2.002]);
});

test("scene thumbnail extraction selects the midpoint frame of every exact segment", () => {
  // Given
  const runtimeApi = loadRuntime();
  const segments = model.createSceneSegments([2, 4], 6, 30);

  // When
  const args = runtimeApi.buildSceneThumbnailArgs("C:/Media/a.mov", "C:/Cache/scene-%04d.jpg", segments);
  const filter = args[args.indexOf("-vf") + 1];

  // Then
  assert.match(filter, /eq\(n\\,29\)/);
  assert.match(filter, /eq\(n\\,89\)/);
  assert.match(filter, /eq\(n\\,149\)/);
  assert.match(filter, /scale=640:360:force_original_aspect_ratio=decrease/);
  assert.equal(args[args.indexOf("-frames:v") + 1], "3");
  assert.equal(args.at(-1), "C:/Cache/scene-%04d.jpg");
});

test("scene thumbnail cache regenerates an expected JPEG that is corrupt", async () => {
  // Given
  let thumbnailRuns = 0;
  const fixture = createRuntime({
    childProcess: fakeChildProcess(({ args, child }) => {
      const pattern = args.at(-1);
      thumbnailRuns += 1;
      [1, 2].forEach((index) => {
        const filename = pattern.replace("%04d", String(index).padStart(4, "0"));
        fs.writeFileSync(filename, Buffer.from([0xff, 0xd8, index, 0xff, 0xd9]));
      });
      emitSuccess(child, "", "");
    })
  });
  const source = { id: "video-a", path: "C:/Media/a.mov", fingerprintInput: "c:/media/a.mov|10|20" };
  const segments = model.createSceneSegments([1], 2, 30);
  const first = await fixture.runtime.ensureSceneThumbnails(source, segments, {});
  fs.writeFileSync(first[0], "corrupt", "utf8");

  // When
  const second = await fixture.runtime.ensureSceneThumbnails(source, segments, {});

  // Then
  assert.equal(thumbnailRuns, 2);
  assert.deepEqual(second, first);
  assert.deepEqual(Array.from(fs.readFileSync(second[0]).subarray(0, 2)), [0xff, 0xd8]);
});

test("detectSceneSegments returns frame-aligned cached segments", async () => {
  // Given
  const fixture = createRuntime({
    childProcess: fakeChildProcess(({ child }) => {
      emitSuccess(child, "", "[Parsed_showinfo_1] n:0 pts:30 pts_time:1.01\n[Parsed_showinfo_1] n:1 pts:60 pts_time:2.02");
    })
  });
  const source = { id: "video-a", path: "C:/Media/a.mov", fingerprintInput: "c:/media/a.mov|10|20" };

  // When
  const segments = await fixture.runtime.detectSceneSegments(source, {
    durationSeconds: 3,
    frameRate: 30
  }, {});
  const cached = await fixture.runtime.detectSceneSegments(source, {
    durationSeconds: 3,
    frameRate: 30
  }, {});

  // Then
  assert.deepEqual(segments.map((segment) => [segment.startFrame, segment.endFrame]), [[0, 30], [30, 61], [61, 90]]);
  assert.deepEqual(cached, segments);
});

test("reducer preserves one semantic scene across unrelated detected cuts", async () => {
  // Given
  const fixture = createRuntime();
  const prepared = {
    source: { id: "video-a", name: "a.mov", fingerprintInput: "c:/media/a.mov|10|20" },
    metadata: { durationSeconds: 6 },
    cacheDirectory: fixture.cacheDirectory,
    preparationFingerprint: "prepared",
    sceneSegments: model.createSceneSegments([2, 4], 6, 30)
  };

  // When
  const result = await fixture.runtime.reduceSource(prepared, [], { cancelToken: {} });

  // Then
  assert.deepEqual(result.scenes.map((scene) => [scene.startSeconds, scene.endSeconds]), [[0, 6]]);
});

test("analysis prompt detail policy asks for concise but concrete Korean scene information", () => {
  // Given
  const runtimeApi = loadRuntime();
  const chunkPrompt = runtimeApi.buildChunkPrompt({
    sourceName: "sample.mov",
    durationSeconds: 30,
    chunk: { startSeconds: 0, endSeconds: 12, frames: [] }
  }, model);
  const reducerPrompt = runtimeApi.buildReducerPrompt({
    source: { name: "sample.mov" },
    metadata: { durationSeconds: 30 }
  }, []);

  // When / Then
  assert.deepEqual(runtimeApi.ANALYSIS_DETAIL_POLICY.summarySentences, [2, 3]);
  assert.deepEqual(runtimeApi.ANALYSIS_DETAIL_POLICY.sceneDescriptionSentences, [1, 2]);
  assert.ok(runtimeApi.ANALYSIS_DETAIL_POLICY.visibleDetails.includes("화면에서 확인되는 주요 행동"));
  assert.match(chunkPrompt, /sceneDescriptionSentences/);
  assert.match(reducerPrompt, /summarySentences/);
});

test("reducer prompt orders parallel chunk results chronologically", () => {
  // Given
  const runtimeApi = loadRuntime();
  const prepared = {
    source: { name: "sample.mov" },
    metadata: { durationSeconds: 30 }
  };

  // When
  const prompt = runtimeApi.buildReducerPrompt(prepared, [
    { chunkId: "chunk-2", startSeconds: 20, endSeconds: 30, scenes: [] },
    { chunkId: "chunk-0", startSeconds: 0, endSeconds: 10, scenes: [] },
    { chunkId: "chunk-1", startSeconds: 10, endSeconds: 20, scenes: [] }
  ]);

  // Then
  assert.ok(prompt.indexOf('"chunkId":"chunk-0"') < prompt.indexOf('"chunkId":"chunk-1"'));
  assert.ok(prompt.indexOf('"chunkId":"chunk-1"') < prompt.indexOf('"chunkId":"chunk-2"'));
});

test("path-free export replaces raw source fingerprints with an opaque digest", () => {
  // Given
  const fixture = createRuntime();
  const destination = path.join(fixture.cacheDirectory, "export.json");
  const fingerprintInput = "c:/private/client-a/launch.mov|123|456";

  // When
  fixture.runtime.exportResults([{
    id: "video-a",
    name: "launch.mov",
    extension: "mov",
    path: "C:/Private/Client-A/launch.mov",
    fingerprintInput,
    metadata: { durationSeconds: 30 },
    result: { sourceId: "video-a", sourceFingerprint: fingerprintInput, title: "Launch", scenes: [] }
  }], destination, false);
  const text = fs.readFileSync(destination, "utf8");
  const payload = JSON.parse(text);

  // Then
  assert.doesNotMatch(text, /C:[\\/]Private/i);
  assert.doesNotMatch(text, /client-a/i);
  assert.equal(payload.files[0].result.sourceFingerprint, crypto.createHash("sha256").update(fingerprintInput).digest("hex"));
});

test("cached semantic results require the current source, prompt, and model", async () => {
  // Given
  const fixture = createRuntime();
  const source = { id: "video-a", path: "C:/Media/a.mov", name: "a.mov", fingerprintInput: "c:/media/a.mov|10|20" };
  const directory = fixture.runtime.cacheDirectoryFor(source);
  const framesDirectory = path.join(directory, "frames");
  fs.mkdirSync(framesDirectory, { recursive: true });
  fs.writeFileSync(path.join(framesDirectory, "frame-0001.jpg"), "frame", "utf8");
  fs.writeFileSync(path.join(directory, "frames.json"), JSON.stringify({
    sourceFingerprint: crypto.createHash("sha256").update(source.fingerprintInput).digest("hex"),
    framePlan: [0]
  }), "utf8");
  const initial = await fixture.runtime.prepareSource(source, {
    durationSeconds: 1,
    hasAudio: false
  }, [{ index: 0, timeSeconds: 0 }], {}, null);
  fs.writeFileSync(path.join(directory, "result.json"), JSON.stringify({
    sourceFingerprint: crypto.createHash("sha256").update(source.fingerprintInput).digest("hex"),
    preparationFingerprint: initial.preparationFingerprint,
    promptVersion: "video-analysis-v3",
    model: "codex"
  }), "utf8");

  // When
  const prepared = await fixture.runtime.prepareSource(source, {
    durationSeconds: 1,
    hasAudio: false
  }, [{ index: 0, timeSeconds: 0 }], {}, null);

  // Then
  assert.equal(prepared.cachedResult, null);
});

test("changed frame plans invalidate extracted frame timestamps", async () => {
  // Given
  const processCalls = [];
  const fixture = createRuntime({
    processCalls,
    childProcess: fakeChildProcess(({ command, args, options, child }) => {
      processCalls.push({ command, args, options });
      const pattern = args.at(-1);
      fs.writeFileSync(pattern.replace("%04d", "0001"), "one", "utf8");
      fs.writeFileSync(pattern.replace("%04d", "0002"), "two", "utf8");
      emitSuccess(child, "");
    })
  });
  const source = { id: "video-a", path: "C:/Media/a.mov", name: "a.mov", fingerprintInput: "c:/media/a.mov|10|20" };
  const directory = fixture.runtime.cacheDirectoryFor(source);
  const framesDirectory = path.join(directory, "frames");
  fs.mkdirSync(framesDirectory, { recursive: true });
  fs.writeFileSync(path.join(framesDirectory, "frame-0001.jpg"), "old", "utf8");
  fs.writeFileSync(path.join(directory, "frames.json"), JSON.stringify({
    sourceFingerprint: crypto.createHash("sha256").update(source.fingerprintInput).digest("hex"),
    framePlan: [0]
  }), "utf8");
  const oldPrepared = await fixture.runtime.prepareSource(source, {
    durationSeconds: 10,
    hasAudio: false
  }, [{ index: 0, timeSeconds: 0 }], {}, null);
  fs.writeFileSync(path.join(directory, "result.json"), JSON.stringify({
    sourceFingerprint: crypto.createHash("sha256").update(source.fingerprintInput).digest("hex"),
    preparationFingerprint: oldPrepared.preparationFingerprint,
    promptVersion: "video-analysis-v1",
    model: "codex"
  }), "utf8");

  // When
  const prepared = await fixture.runtime.prepareSource(source, {
    durationSeconds: 10,
    hasAudio: false
  }, [{ index: 0, timeSeconds: 0 }, { index: 1, timeSeconds: 10 }], {}, null);

  // Then
  assert.equal(processCalls.length, 1);
  assert.deepEqual(prepared.frames.map((frame) => frame.timeSeconds), [0, 10]);
  assert.equal(prepared.cachedResult, null);
});

test("reducer restores source chunk provenance by scene overlap", async () => {
  // Given
  const fixture = createRuntime();
  const prepared = {
    source: { id: "video-a", name: "a.mov", fingerprintInput: "c:/media/a.mov|10|20" },
    metadata: { durationSeconds: 30 },
    cacheDirectory: fixture.cacheDirectory
  };
  const chunkResults = [{
    chunkId: "chunk-7",
    scenes: [{ startSeconds: 0, endSeconds: 12, sourceChunkIds: ["chunk-7"] }]
  }];

  // When
  const result = await fixture.runtime.reduceSource(prepared, chunkResults, { cancelToken: {} });

  // Then
  assert.deepEqual(result.scenes[0].sourceChunkIds, ["chunk-7"]);
});

test("ffprobe must be the verified sibling of the configured FFmpeg binary", async () => {
  // Given
  const fixture = createRuntime();

  // When / Then
  await assert.rejects(fixture.runtime.probeSource({
    id: "video-a",
    path: "C:/Media/a.mov",
    fingerprintInput: "c:/media/a.mov|10|20"
  }, {}), /FFprobe.*같은 폴더/);
  assert.equal(fixture.processCalls.length, 0);
});

test("configured FFmpeg and FFprobe executables must use absolute paths", async () => {
  // Given
  const fixture = createRuntime();
  fixture.runtime = loadRuntime().create({
    fs,
    path,
    os,
    crypto,
    childProcess: fakeChildProcess(() => {}),
    process,
    model,
    codexAdapter: {},
    getFfmpegPath: () => "ffmpeg.exe",
    cacheRoot: () => fixture.cacheDirectory
  });

  // When / Then
  await assert.rejects(fixture.runtime.probeSource({
    id: "video-a",
    path: "C:/Media/a.mov",
    fingerprintInput: "c:/media/a.mov|10|20"
  }, {}), /FFmpeg.*절대 경로/);
});

test("folder collection stops at bounded entry and depth budgets", () => {
  // Given
  const fixture = createRuntime();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tf-video-folder-"));
  fs.mkdirSync(path.join(root, "deep", "nested"), { recursive: true });
  fs.writeFileSync(path.join(root, "01.txt"), "x", "utf8");
  fs.writeFileSync(path.join(root, "02.txt"), "x", "utf8");
  fs.writeFileSync(path.join(root, "deep", "nested", "clip.mp4"), "x", "utf8");

  // When
  const collected = fixture.runtime.collectFolderSources(root, {
    maximumFiles: 250,
    maximumEntries: 2,
    maximumDirectories: 2,
    maximumDepth: 1
  });
  const depthZero = fixture.runtime.collectFolderSources(root, {
    maximumFiles: 250,
    maximumEntries: 100,
    maximumDirectories: 100,
    maximumDepth: 0
  });

  // Then
  assert.equal(collected.truncated, true);
  assert.equal(collected.files.length, 0);
  assert.ok(collected.examinedEntries <= 2);
  assert.equal(depthZero.files.length, 0);
  assert.equal(depthZero.truncated, true);
});

test("failed playback proxy creation removes its partial temporary file", async () => {
  // Given
  const fixture = createRuntime({
    childProcess: fakeChildProcess(({ args, child }) => {
      fs.writeFileSync(args.at(-1), "partial", "utf8");
      child.stderr.end("encode failed");
      child.stdout.end();
      child.emit("close", 1);
    })
  });
  const prepared = {
    source: { path: "C:/Media/a.mov" },
    metadata: { durationSeconds: 30 },
    cacheDirectory: fixture.cacheDirectory
  };

  // When / Then
  await assert.rejects(fixture.runtime.ensurePlaybackProxy(prepared, {}), /encode failed/);
  assert.deepEqual(fs.readdirSync(fixture.cacheDirectory).filter((name) => /^proxy-.*\.tmp\.mp4$/.test(name)), []);
});
