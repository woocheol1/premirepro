const test = require("node:test");
const assert = require("node:assert/strict");

const model = require("../client/video-analysis-model.js");
const runtimeApi = require("../client/video-analysis-runtime.js");
const splitModel = require("../client/video-scene-split-model.js");
const controllerApi = require("../client/video-scene-split-controller.js");

function createController(runtimeOverrides, licenseGuard) {
  const hostCalls = [];
  const detectionOrder = [];
  let activeDetections = 0;
  let maximumActiveDetections = 0;
  const runtime = {
    async probeSource() { return { durationSeconds: 6, frameRate: 30 }; },
    async ensureSourcePoster() { return "poster.jpg"; },
    async detectSceneSegments(source) {
      detectionOrder.push(source.path);
      activeDetections += 1;
      maximumActiveDetections = Math.max(maximumActiveDetections, activeDetections);
      await Promise.resolve();
      activeDetections -= 1;
      return model.createSceneSegments([2, 4], 6, 30);
    },
    async ensureSceneThumbnails(source, segments) {
      return segments.map((segment, index) => `${source.id}-scene-${index + 1}.jpg`);
    },
    runPool: runtimeApi.runPool,
    createCancelToken() { return {}; },
    cancel() { return true; }
  };
  Object.assign(runtime, runtimeOverrides || {});
  return {
    hostCalls,
    detectionOrder,
    getMaximumActiveDetections: () => maximumActiveDetections,
    controller: controllerApi.create({
      model,
      licenseGuard: licenseGuard || require("../client/license-feature-guard").create({ request: async () => ({ ok: true, status: { allowed: true, state: "ACTIVE_ONLINE" } }) }),
      splitModel,
      runtime,
      fileUrl: (value) => value,
      async hostCall(name, payload) {
        hostCalls.push({ name, payload });
        const duration = payload.segments.reduce((total, segment) => total + segment.endSeconds - segment.startSeconds, 0);
        return { ok: true, data: { applied: payload.segments.length, failed: 0, results: [], endTime: Number(payload.time || 0) + duration } };
      }
    })
  };
}

test("scene split detection preserves every exact cut segment", async () => {
  // Given
  const fixture = createController();
  await fixture.controller.addSource({ path: "C:/media/source.mp4", name: "source.mp4", size: 10, modifiedAt: 20 });

  // When
  await fixture.controller.detect();

  // Then
  assert.deepEqual(fixture.controller.getState().segments.map((segment) => [segment.startSeconds, segment.endSeconds]), [
    [0, 2], [2, 4], [4, 6]
  ]);
});

test("checked scene insertion keeps source order even when selection order differs", async () => {
  // Given
  const fixture = createController();
  await fixture.controller.addSource({ path: "C:/media/source.mp4", name: "source.mp4", size: 10, modifiedAt: 20 });
  await fixture.controller.detect();
  const segments = fixture.controller.getState().segments;
  fixture.controller.setChecked(segments[1].id, true);
  fixture.controller.setChecked(segments[0].id, true);
  fixture.controller.setChecked(segments[2].id, false);

  // When
  await fixture.controller.apply("checked");

  // Then
  assert.equal(fixture.hostCalls[0].name, "insertSceneSplitSegments");
  assert.deepEqual(fixture.hostCalls[0].payload.segments.map((segment) => segment.segmentId), ["segment-0-60", "segment-60-120"]);
});

test("selected and all scene insertion use distinct scopes", async () => {
  // Given
  const fixture = createController();
  await fixture.controller.addSource({ path: "C:/media/source.mp4", name: "source.mp4", size: 10, modifiedAt: 20 });
  await fixture.controller.detect();
  fixture.controller.selectSegment(fixture.controller.getState().segments[1].id, false);

  // When
  await fixture.controller.apply("selected");
  await fixture.controller.apply("all");

  // Then
  assert.deepEqual(fixture.hostCalls[0].payload.segments.map((segment) => segment.segmentId), ["segment-60-120"]);
  assert.equal(fixture.hostCalls[1].payload.segments.length, 3);
});

test("multiple originals are detected sequentially and expose only the selected source scenes", async () => {
  // Given
  const fixture = createController();

  // When
  await fixture.controller.addSources([
    { path: "C:/media/a.mp4", name: "a.mp4", size: 10, modifiedAt: 20 },
    { path: "C:/media/b.mp4", name: "b.mp4", size: 30, modifiedAt: 40 }
  ]);
  await fixture.controller.detect();

  // Then
  const state = fixture.controller.getState();
  assert.equal(state.sources.length, 2);
  assert.equal(state.segments.length, 6);
  assert.equal(fixture.getMaximumActiveDetections(), 1);
  assert.deepEqual(fixture.detectionOrder, ["C:/media/a.mp4", "C:/media/b.mp4"]);
  assert.deepEqual(fixture.controller.getVisibleSegments().map((segment) => segment.sourceName), ["a.mp4", "a.mp4", "a.mp4"]);
  assert.equal(new Set(state.segments.map((segment) => segment.id)).size, 6);
  assert.match(state.segments[0].thumbnailPath, /scene-1\.jpg$/);
  assert.equal(state.segments[0].sourcePosterPath, "poster.jpg");

  fixture.controller.selectSource(state.sources[1].id);
  assert.deepEqual(fixture.controller.getVisibleSegments().map((segment) => segment.sourceName), ["b.mp4", "b.mp4", "b.mp4"]);
});

test("all insertion applies only the scenes of the selected original", async () => {
  // Given
  const fixture = createController();
  await fixture.controller.addSources([
    { path: "C:/media/a.mp4", name: "a.mp4", size: 10, modifiedAt: 20 },
    { path: "C:/media/b.mp4", name: "b.mp4", size: 30, modifiedAt: 40 }
  ]);
  await fixture.controller.detect();
  fixture.controller.selectSource(fixture.controller.getState().sources[1].id);

  // When
  await fixture.controller.apply("all");

  // Then
  assert.equal(fixture.hostCalls.length, 1);
  assert.equal(fixture.hostCalls[0].payload.path, "C:/media/b.mp4");
  assert.equal(fixture.hostCalls[0].payload.segments.length, 3);
});

test("one card can be inserted directly and card size follows the library step", async () => {
  // Given
  const fixture = createController();
  await fixture.controller.addSource({ path: "C:/media/source.mp4", name: "source.mp4", size: 10, modifiedAt: 20 });
  await fixture.controller.detect();
  const sceneId = fixture.controller.getState().segments[2].id;

  // When
  fixture.controller.setCardSize(337);
  await fixture.controller.applyScene(sceneId);

  // Then
  assert.equal(fixture.controller.getState().cardSize, 340);
  assert.equal(fixture.hostCalls.length, 1);
  assert.equal(fixture.hostCalls[0].payload.segments[0].id, sceneId);
});

test("scene detection exposes active and completed progress", async () => {
  // Given
  let releaseDetection;
  let markStarted;
  const detectionStarted = new Promise(resolve => { markStarted = resolve; });
  const detectionGate = new Promise((resolve) => { releaseDetection = resolve; });
  const fixture = createController({
    async detectSceneSegments() {
      markStarted();
      await detectionGate;
      return model.createSceneSegments([2, 4], 6, 30);
    }
  });
  await fixture.controller.addSource({ path: "C:/media/source.mp4", name: "source.mp4", size: 10, modifiedAt: 20 });

  // When
  const detection = fixture.controller.detect();
  await detectionStarted;

  // Then
  assert.equal(fixture.controller.getState().progress.phase, "detecting");
  assert.equal(fixture.controller.getState().progress.current, 1);
  assert.equal(fixture.controller.getState().progress.total, 1);
  assert.ok(fixture.controller.getState().progress.percent > 0);
  assert.ok(fixture.controller.getState().progress.percent < 100);

  releaseDetection();
  await detection;
  assert.deepEqual(fixture.controller.getState().progress, {
    phase: "complete",
    current: 1,
    total: 1,
    percent: 100,
    label: "분석 완료 · 1 / 1"
  });
});

test("denied scene detection starts no FFmpeg work and preserves prepared browsing sources", async () => {
  let thumbnailCalls = 0;
  const guard = require("../client/license-feature-guard").create({ request: async () => ({ ok: true, status: { allowed: false, state: "REVOKED" } }) });
  const fixture = createController({ async ensureSceneThumbnails() { thumbnailCalls++; return []; } }, guard);
  await fixture.controller.addSource({ path: "C:/media/source.mp4", name: "source.mp4", size: 10, modifiedAt: 20 });
  assert.equal(fixture.controller.getState().sources[0].state, "ready");
  const result = await fixture.controller.detect();
  assert.deepEqual(result, []);
  assert.deepEqual(fixture.detectionOrder, []);
  assert.equal(thumbnailCalls, 0);
  assert.equal(fixture.controller.getState().sources[0].state, "ready");
  assert.match(fixture.controller.getState().error, /계정/);
});

test("concurrent detect requests authorize only one scene detection batch", async () => {
  let resolveAuthorization;
  let authorizations = 0;
  const guard = { authorize() { authorizations++; return new Promise(resolve => { resolveAuthorization = resolve; }); } };
  const fixture = createController({}, guard);
  await fixture.controller.addSource({ path: "C:/media/source.mp4", name: "source.mp4", size: 10, modifiedAt: 20 });
  const first = fixture.controller.detect();
  await fixture.controller.detect();
  assert.equal(authorizations, 1);
  resolveAuthorization();
  await first;
  assert.equal(fixture.detectionOrder.length, 1);
});
