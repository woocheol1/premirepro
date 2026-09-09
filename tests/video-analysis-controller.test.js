const test = require("node:test");
const assert = require("node:assert/strict");

const model = require("../client/video-analysis-model.js");
const runtimeApi = require("../client/video-analysis-runtime.js");

function loadController() {
  return require("../client/video-analysis-controller.js");
}

function sourceCandidate(name) {
  return { path: `C:/Media/${name}`, name, size: 100, modifiedAt: 20 };
}

function createFakeRuntime(options = {}) {
  const calls = [];
  return {
    calls,
    createCancelToken: runtimeApi.createCancelToken,
    cancel(token) {
      calls.push("cancel");
      token.cancelled = true;
      return true;
    },
    runPool: runtimeApi.runPool,
    async probeSource(source) {
      calls.push(`probe:${source.name}`);
      if (options.failProbe === source.name) throw new Error("probe failed");
      return { durationSeconds: 30, width: 1920, height: 1080, frameRate: 30, videoCodec: "h264", hasAudio: true, audioCodec: "aac" };
    },
    async ensureSourcePoster(source) {
      calls.push(`poster:${source.name}`);
      return "C:/Cache/" + source.id + "/poster.jpg";
    },
    async prepareSource(source, metadata) {
      calls.push(`prepare:${source.name}`);
      return {
        source,
        metadata,
        cacheDirectory: "C:/Cache/" + source.id,
        frames: [
          { index: 0, timeSeconds: 0, path: "C:/Cache/frame-1.jpg" },
          { index: 1, timeSeconds: 15, path: "C:/Cache/frame-2.jpg" }
        ],
        waveform: [0.1, 0.8, 0.2],
        chunks: [{ id: "chunk-0", startSeconds: 0, endSeconds: 30, frames: [{ index: 0, timeSeconds: 0, path: "C:/Cache/frame-1.jpg" }] }],
        posterPath: "C:/Cache/frame-1.jpg",
        proxyPath: "",
        cachedResult: null
      };
    },
    async analyzeChunk(task) {
      calls.push(`analyze:${task.sourceName}`);
      if (options.failAnalyze === task.sourceName) throw new Error("analysis failed");
      return {
        chunkId: "chunk-0",
        summary: "시장 장면",
        tags: ["시장"],
        scenes: [{
          id: "scene-1",
          startSeconds: 4,
          endSeconds: 12,
          title: "시장 입구",
          description: "시장에 들어갑니다.",
          tags: ["시장"],
          confidence: 0.9,
          sourceChunkIds: ["chunk-0"]
        }]
      };
    },
    async reduceSource(prepared) {
      calls.push(`reduce:${prepared.source.name}`);
      return {
        sourceId: prepared.source.id,
        sourceFingerprint: prepared.source.fingerprintInput,
        durationSeconds: 30,
        title: "시장 산책",
        summary: "야시장을 걷는 영상입니다.",
        tags: ["시장", "야간"],
        scenes: [{
          id: "scene-1",
          startSeconds: 4,
          endSeconds: 12,
          title: "시장 입구",
          description: "시장에 들어갑니다.",
          tags: ["시장"],
          confidence: 0.9,
          sourceChunkIds: ["chunk-0"]
        }]
      };
    },
    collectFolderSources() {
      calls.push("folder");
      return { files: [sourceCandidate("folder.mp4")], truncated: false };
    },
    exportResults() {
      calls.push("export");
      return "C:/Export/results.json";
    }
  };
}

function createController(runtime, player, overrides = {}) {
  return loadController().create({
    document: null,
    window: null,
    licenseGuard: require("../client/license-feature-guard").create({ request: async () => ({ ok: true, status: { allowed: true, state: "ACTIVE_ONLINE" } }) }),
    model,
    runtime,
    player: player || null,
    fileUrl: (value) => "file:///" + value.replace(/\\/g, "/"),
    ...overrides
  });
}

test("Codex readiness badge distinguishes failed and partial runs", () => {
  // Given
  const controllerApi = loadController();

  // When / Then
  assert.deepEqual(controllerApi.codexBadgePresentation("error", false, true), {
    state: "error",
    text: "Codex 분석 오류"
  });
  assert.deepEqual(controllerApi.codexBadgePresentation("partial", false, true), {
    state: "ready",
    text: "Codex 부분 완료"
  });
});

test("browser folder selection is bounded before metadata probing", () => {
  // Given
  const controllerApi = loadController();
  const fileList = [
    { name: "a.mp4", path: "C:/Batch/a.mp4", size: 1, lastModified: 1, webkitRelativePath: "Batch/a.mp4" },
    { name: "notes.txt", path: "C:/Batch/notes.txt", size: 1, lastModified: 1, webkitRelativePath: "Batch/notes.txt" },
    { name: "b.mov", path: "C:/Batch/deep/b.mov", size: 1, lastModified: 1, webkitRelativePath: "Batch/deep/b.mov" },
    { name: "c.webm", path: "C:/Batch/c.webm", size: 1, lastModified: 1, webkitRelativePath: "Batch/c.webm" }
  ];

  // When
  const result = controllerApi.collectBrowserFolderSources(fileList, model, {
    maximumFiles: 2,
    maximumEntries: 3,
    maximumDirectories: 1,
    maximumDepth: 1
  });

  // Then
  assert.deepEqual(result.files.map((file) => file.name), ["a.mp4"]);
  assert.equal(result.examinedEntries, 3);
  assert.equal(result.truncated, true);
});

test("open is presentation-only and does not inspect the runtime", () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);

  // When
  controller.init();
  controller.open();

  // Then
  assert.deepEqual(runtime.calls, []);
  assert.equal(controller.getState().runState, "idle");
});

test("source addition probes metadata but analysis starts only on command", async () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);

  // When
  await controller.addSources([sourceCandidate("walk.mp4")]);

  // Then
  assert.deepEqual(runtime.calls, ["probe:walk.mp4", "poster:walk.mp4"]);
  assert.equal(controller.getState().sources[0].state, "ready");
  assert.equal(controller.getState().sources[0].metadata.durationSeconds, 30);
  assert.match(controller.getState().sources[0].posterPath, /poster\.jpg$/);
  assert.equal(runtime.calls.some((call) => call.startsWith("analyze:")), false);
});

test("removing a source cancels its in-flight probe and ignores the late result", async () => {
  // Given
  const runtime = createFakeRuntime();
  let releaseProbe;
  runtime.probeSource = (source) => {
    runtime.calls.push(`probe:${source.name}`);
    return new Promise((resolve) => { releaseProbe = resolve; });
  };
  const controller = createController(runtime);
  const pending = controller.addSources([sourceCandidate("slow.mov")]);
  await new Promise((resolve) => setImmediate(resolve));
  const sourceId = controller.getState().sources[0].id;

  // When
  const removed = controller.removeSource(sourceId);
  releaseProbe({ durationSeconds: 30, videoCodec: "h264" });
  await pending;

  // Then
  assert.equal(removed, true);
  assert.ok(runtime.calls.includes("cancel"));
  assert.equal(controller.getState().sources.length, 0);
});

test("destroy cancels in-flight source probes before late completion", async () => {
  // Given
  const runtime = createFakeRuntime();
  let releaseProbe;
  runtime.probeSource = (source) => {
    runtime.calls.push(`probe:${source.name}`);
    return new Promise((resolve) => { releaseProbe = resolve; });
  };
  const controller = createController(runtime);
  const pending = controller.addSources([sourceCandidate("destroy.mov")]);
  await new Promise((resolve) => setImmediate(resolve));

  // When
  controller.destroy();
  releaseProbe({ durationSeconds: 30, videoCodec: "h264" });
  await pending;

  // Then
  assert.ok(runtime.calls.includes("cancel"));
  assert.equal(controller.getState().sources[0].state, "validating");
});

test("startAnalysis completes prepared sources and stores semantic scenes", async () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);
  await controller.addSources([sourceCandidate("walk.mp4")]);

  // When
  await controller.startAnalysis();

  // Then
  const state = controller.getState();
  assert.deepEqual(runtime.calls, [
    "probe:walk.mp4",
    "poster:walk.mp4",
    "prepare:walk.mp4",
    "analyze:walk.mp4",
    "reduce:walk.mp4"
  ]);
  assert.equal(state.sources[0].state, "complete");
  assert.equal(state.sources[0].result.title, "시장 산책");
  assert.equal(state.sources[0].result.scenes[0].startSeconds, 4);
  assert.equal(state.runState, "complete");
  assert.equal(state.busy, false);
});

test("semantic preparation starts scene detection without waiting for frame and waveform preparation", async () => {
  // Given
  const runtime = createFakeRuntime();
  const originalPrepareSource = runtime.prepareSource;
  let releasePreparation;
  let detectionStarted = false;
  runtime.prepareSource = async (...args) => {
    await new Promise((resolve) => { releasePreparation = resolve; });
    return originalPrepareSource(...args);
  };
  runtime.detectSceneSegments = async () => {
    detectionStarted = true;
    return [];
  };
  const controller = createController(runtime);
  await controller.addSources([sourceCandidate("parallel-prep.mp4")]);

  // When
  const pending = controller.startAnalysis();
  await new Promise((resolve) => setImmediate(resolve));

  // Then
  assert.equal(detectionStarted, true, "full-video scene detection must overlap independent media preparation");
  releasePreparation();
  await pending;
});

test("only checked ready sources are included in an analysis run", async () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);
  await controller.addSources([sourceCandidate("include.mp4"), sourceCandidate("skip.mov")]);
  const skipped = controller.getState().sources.find((source) => source.name === "skip.mov");

  // When
  controller.setSourceAnalysisSelected(skipped.id, false);
  await controller.startAnalysis();

  // Then
  const state = controller.getState();
  assert.equal(state.sources.find((source) => source.name === "include.mp4").state, "complete");
  assert.equal(state.sources.find((source) => source.name === "skip.mov").state, "ready");
  assert.equal(runtime.calls.includes("analyze:skip.mov"), false);
  assert.deepEqual(state.lastRunSourceIds, [state.sources.find((source) => source.name === "include.mp4").id]);
});

test("select all analysis sources restores every queued candidate", async () => {
  // Given
  const controller = createController(createFakeRuntime());
  await controller.addSources([sourceCandidate("one.mp4"), sourceCandidate("two.mov")]);
  controller.setAllSourcesSelected(false);

  // When
  const changed = controller.setAllSourcesSelected(true);

  // Then
  assert.equal(changed, true);
  assert.ok(controller.getState().sources.every((source) => source.selectedForAnalysis));
});

test("folder selection reports activity and adds supported files", async () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime, null, { chooseFolder: async () => "C:/Media/Batch" });

  // When
  const added = await controller.chooseFolder();

  // Then
  assert.equal(added.length, 1);
  assert.ok(runtime.calls.includes("folder"));
  assert.equal(controller.getState().sources[0].name, "folder.mp4");
});

test("one failed source leaves completed sources available as a partial result", async () => {
  // Given
  const runtime = createFakeRuntime({ failAnalyze: "broken.mov" });
  const controller = createController(runtime);
  await controller.addSources([sourceCandidate("walk.mp4"), sourceCandidate("broken.mov")]);

  // When
  await controller.startAnalysis();

  // Then
  const state = controller.getState();
  assert.equal(state.runState, "partial");
  assert.equal(state.sources.find((source) => source.name === "walk.mp4").state, "complete");
  assert.equal(state.sources.find((source) => source.name === "broken.mov").state, "error");
  assert.match(state.sources.find((source) => source.name === "broken.mov").error, /analysis failed/);
});

test("playScene seeks the panel player and stops at the selected range end", async () => {
  // Given
  let playCount = 0;
  let pauseCount = 0;
  const player = {
    currentTime: 0,
    play() { playCount += 1; return Promise.resolve(); },
    pause() { pauseCount += 1; }
  };
  const controller = createController(createFakeRuntime(), player);
  const scene = { id: "scene-1", startSeconds: 4, endSeconds: 12, title: "시장 입구" };

  // When
  await controller.playScene(scene);
  player.currentTime = 12.01;
  controller.handlePlayerTimeUpdate();

  // Then
  assert.equal(player.currentTime, 12);
  assert.equal(playCount, 1);
  assert.equal(pauseCount, 1);
  assert.equal(controller.getState().selectedSceneId, "scene-1");
});

test("selecting another scene clears the previous playback range guard", () => {
  // Given
  let pauseCount = 0;
  const player = { currentTime: 0, pause() { pauseCount += 1; } };
  const controller = createController(createFakeRuntime(), player);
  const source = {
    ...model.normalizeSources([sourceCandidate("walk.mp4")])[0],
    state: "complete",
    metadata: { durationSeconds: 30 },
    result: {
      scenes: [
        { id: "scene-1", startSeconds: 4, endSeconds: 12, title: "하나" },
        { id: "scene-2", startSeconds: 18, endSeconds: 24, title: "둘" }
      ]
    }
  };
  controller.hydrateForQa({ sources: [source], selectedSourceId: source.id, selectedSceneId: "scene-1", playbackEndSeconds: 12 });

  // When
  controller.selectScene("scene-2");
  player.currentTime = 20;
  controller.handlePlayerTimeUpdate();

  // Then
  assert.equal(controller.getState().playbackEndSeconds, null);
  assert.equal(player.currentTime, 20);
  assert.equal(pauseCount, 0);
});

test("scene selection made before metadata loads reapplies the exact start time", () => {
  // Given
  const listeners = {};
  let scheduledSeek;
  let currentTime = 0;
  const player = {
    readyState: 0,
    get currentTime() { return currentTime; },
    set currentTime(value) { currentTime = value; },
    addEventListener(type, handler) { listeners[type] = handler; },
    removeEventListener() {},
    pause() {}
  };
  const controller = createController(createFakeRuntime(), player, {
    window: {
      setTimeout(handler) { scheduledSeek = handler; return 1; },
      clearTimeout() {}
    }
  });
  const source = {
    ...model.normalizeSources([sourceCandidate("metadata-loading.mp4")])[0],
    state: "complete",
    metadata: { durationSeconds: 30 },
    result: { scenes: [{ id: "scene-late", startSeconds: 18, endSeconds: 24, title: "둘" }] }
  };
  controller.init();
  controller.hydrateForQa({ sources: [source], selectedSourceId: source.id });

  // When
  controller.selectScene("scene-late");
  currentTime = 0;
  player.readyState = 4;
  listeners.loadedmetadata();
  currentTime = 0;
  listeners.canplay();
  scheduledSeek();
  const recoveredTime = player.currentTime;

  // Then
  assert.equal(recoveredTime, 18);
  assert.equal(controller.getState().pendingSeekSeconds, null);
});

test("removing the selected source cancels a pending metadata seek", () => {
  // Given
  const listeners = {};
  let clearedTimer = 0;
  const player = {
    currentTime: 0,
    readyState: 0,
    addEventListener(type, handler) { listeners[type] = handler; },
    removeEventListener() {},
    pause() {}
  };
  const controller = createController(createFakeRuntime(), player, {
    window: {
      setTimeout() { return 17; },
      clearTimeout(timer) { clearedTimer = timer; }
    }
  });
  const source = {
    ...model.normalizeSources([sourceCandidate("remove-pending.mp4")])[0],
    state: "complete",
    metadata: { durationSeconds: 30 },
    result: { scenes: [{ id: "scene-pending", startSeconds: 18, endSeconds: 24, title: "둘" }] }
  };
  controller.init();
  controller.hydrateForQa({ sources: [source], selectedSourceId: source.id });
  controller.selectScene("scene-pending");
  listeners.canplay();

  // When
  controller.removeSource(source.id);

  // Then
  assert.equal(controller.getState().pendingSeekSeconds, null);
  assert.equal(clearedTimer, 17);
});

test("timeline seeking moves the player and clears scene range playback", () => {
  // Given
  const player = { currentTime: 0, pause() {} };
  const controller = createController(createFakeRuntime(), player);
  const source = {
    ...model.normalizeSources([sourceCandidate("seek.mp4")])[0],
    state: "complete",
    metadata: { durationSeconds: 30 },
    result: { scenes: [] }
  };
  controller.hydrateForQa({ sources: [source], selectedSourceId: source.id, playbackEndSeconds: 12 });

  // When
  const seconds = controller.seekTimelineAt(250, 100, 600);

  // Then
  assert.equal(seconds, 7.5);
  assert.equal(player.currentTime, 7.5);
  assert.equal(controller.getState().playbackEndSeconds, null);
});

test("scene inspector can switch between selected detail and the full scene list", () => {
  // Given
  const controller = createController(createFakeRuntime());

  // When / Then
  assert.equal(controller.getState().scenePanelTab, "list");
  assert.equal(controller.setScenePanelTab("list"), "list");
  assert.equal(controller.getState().scenePanelTab, "list");
  assert.equal(controller.setScenePanelTab("unknown"), "detail");
});

test("cancelled sources can be started again without re-adding files", async () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);
  const source = {
    ...model.normalizeSources([sourceCandidate("retry.mp4")])[0],
    state: "cancelled",
    progress: 20,
    metadata: { durationSeconds: 30 }
  };
  controller.hydrateForQa({ sources: [source], selectedSourceId: source.id });

  // When
  await controller.startAnalysis();

  // Then
  assert.equal(controller.getState().sources[0].state, "complete");
  assert.ok(runtime.calls.includes("prepare:retry.mp4"));
});

test("a source that failed probing is probed again before analysis", async () => {
  // Given
  const runtime = createFakeRuntime();
  let probeAttempts = 0;
  runtime.probeSource = async (source) => {
    runtime.calls.push(`probe:${source.name}`);
    probeAttempts += 1;
    if (probeAttempts === 1) throw new Error("temporary probe failure");
    return { durationSeconds: 30, width: 1920, height: 1080, frameRate: 30, videoCodec: "h264", hasAudio: true, audioCodec: "aac" };
  };
  const controller = createController(runtime);
  await controller.addSources([sourceCandidate("retry-probe.mov")]);

  // When
  await controller.startAnalysis();

  // Then
  assert.equal(probeAttempts, 2);
  assert.equal(controller.getState().sources[0].state, "complete");
});

test("source removal is blocked during an active analysis run", () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);
  const source = { ...model.normalizeSources([sourceCandidate("busy.mp4")])[0], state: "analyzing" };
  controller.hydrateForQa({ sources: [source], selectedSourceId: source.id, busy: true, runState: "running" });

  // When
  const removed = controller.removeSource(source.id);

  // Then
  assert.equal(removed, false);
  assert.equal(controller.getState().sources.length, 1);
});

test("destroy cancels an in-flight playback proxy", async () => {
  // Given
  const runtime = createFakeRuntime();
  runtime.ensurePlaybackProxy = () => new Promise(() => {});
  const controller = createController(runtime);
  const source = {
    ...model.normalizeSources([sourceCandidate("proxy.mov")])[0],
    state: "complete",
    prepared: { source: { path: "C:/Media/proxy.mov" }, cacheDirectory: "C:/Cache/proxy" },
    metadata: { durationSeconds: 30 },
    result: { scenes: [] }
  };
  controller.hydrateForQa({ sources: [source], selectedSourceId: source.id });

  // When
  controller.handlePlayerError();
  await new Promise((resolve) => setImmediate(resolve));
  controller.destroy();

  // Then
  assert.equal(runtime.calls.at(-1), "cancel");
});

test("one analysis command processes at most ten queued videos", async () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);
  const candidates = Array.from({ length: 12 }, (_, index) => sourceCandidate(`batch-${index}.mp4`));
  await controller.addSources(candidates);

  // When
  await controller.startAnalysis();

  // Then
  assert.equal(controller.getState().sources.filter((source) => source.state === "complete").length, 10);
  assert.equal(controller.getState().sources.filter((source) => source.state === "ready").length, 2);
});

test("cancelAnalysis invalidates the active run and keeps completed results", async () => {
  // Given
  const runtime = createFakeRuntime();
  const controller = createController(runtime);
  controller.hydrateForQa({
    sources: [{
      ...model.normalizeSources([sourceCandidate("done.mp4")])[0],
      state: "complete",
      metadata: { durationSeconds: 30 },
      result: { title: "완료", summary: "완료 결과", tags: [], scenes: [] }
    }],
    busy: true,
    runState: "running"
  });

  // When
  controller.cancelAnalysis();

  // Then
  assert.equal(runtime.calls.at(-1), "cancel");
  assert.equal(controller.getState().sources[0].result.title, "완료");
  assert.equal(controller.getState().runState, "cancelling");
});

test("denied license stops video analysis before frames or Codex start", async () => {
  const runtime = createFakeRuntime();
  const controller = createController(runtime, null, {
    licenseGuard: require("../client/license-feature-guard").create({ request: async () => ({ ok: true, status: { allowed: false, state: "REVOKED" } }) })
  });
  await controller.addSources([sourceCandidate("denied.mp4")]);
  runtime.calls.length = 0;
  await controller.startAnalysis();
  assert.deepEqual(runtime.calls, []);
  assert.equal(controller.getState().busy, false);
});
