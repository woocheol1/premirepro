# Video Semantic Analysis Timeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a main `분석` tool that accepts files or folders, probes and samples videos with FFmpeg, runs bounded parallel Codex CLI semantic analysis, and connects scene results to a read-only timeline and in-panel player.

**Architecture:** Keep `client/index.js` as the tool-router only. Put deterministic source/result/timeline logic in `video-analysis-model.js`, Node/FFmpeg/Codex work in `video-analysis-runtime.js`, and DOM/state/playback orchestration in `video-analysis-controller.js`. The controller receives all filesystem, process, host-dialog, cache-root, Codex, and FFmpeg capabilities from the existing panel bootstrap so tests can replace them without invoking the host.

**Tech Stack:** Vanilla ES5-compatible browser JavaScript, CEP Node integration, FFmpeg/FFprobe, Codex CLI structured output, HTML/CSS, Node `node:test`, Python Playwright browser harness.

---

### Task 1: Deterministic video-analysis model

**Files:**
- Create: `client/video-analysis-model.js`
- Create: `tests/video-analysis-model.test.js`

- [ ] **Step 1: Write failing model tests**

```js
const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../client/video-analysis-model.js");

test("normalizes and deduplicates Windows video source paths", () => {
  const sources = model.normalizeSources([
    { path: "C:\\Media\\A.MOV", size: 10, modifiedAt: 20 },
    { path: "c:/media/a.mov", size: 10, modifiedAt: 20 }
  ]);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].extension, "mov");
});

test("partitions no more than 12 frames per Codex chunk", () => {
  const frames = model.createFramePlan(240, 48);
  const chunks = model.partitionFrames(frames, 12);
  assert.equal(chunks.length, 4);
  assert.ok(chunks.every((chunk) => chunk.frames.length <= 12));
});

test("clamps and orders structured scenes", () => {
  const scenes = model.normalizeScenes([
    { startSeconds: -3, endSeconds: 7, title: "입구", confidence: 2 },
    { startSeconds: 60, endSeconds: 50, title: "역전" }
  ], 55);
  assert.deepEqual(scenes.map((scene) => [scene.startSeconds, scene.endSeconds, scene.confidence]), [[0, 7, 1]]);
});

test("round robin tasks do not let one source monopolize the queue", () => {
  const tasks = model.roundRobinChunkTasks([
    { sourceId: "a", chunks: [{ id: "a1" }, { id: "a2" }, { id: "a3" }] },
    { sourceId: "b", chunks: [{ id: "b1" }, { id: "b2" }] }
  ]);
  assert.deepEqual(tasks.map((task) => task.chunk.id), ["a1", "b1", "a2", "b2", "a3"]);
});
```

- [ ] **Step 2: Verify the tests fail**

Run: `node --test tests/video-analysis-model.test.js`

Expected: FAIL because `client/video-analysis-model.js` does not exist.

- [ ] **Step 3: Implement the UMD model API**

```js
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TFAgentVideoAnalysisModel = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  var VIDEO_EXTENSIONS = ["mp4", "mov", "m4v", "avi", "mxf", "mkv", "webm", "ogv"];
  function normalizeSources(items) {
    var seen = {};
    return (items || []).reduce(function (result, item) {
      var sourcePath = String(item && item.path || "").replace(/\\/g, "/");
      var key = sourcePath.toLowerCase();
      var extension = (sourcePath.match(/\.([^.\/]+)$/) || ["", ""])[1].toLowerCase();
      if (!sourcePath || seen[key] || VIDEO_EXTENSIONS.indexOf(extension) < 0) return result;
      seen[key] = true;
      result.push({ id: key, path: sourcePath, extension: extension,
        size: Number(item.size || 0), modifiedAt: Number(item.modifiedAt || 0) });
      return result;
    }, []);
  }
  function createFramePlan(durationSeconds, maximumFrames) {
    var duration = Math.max(0, Number(durationSeconds || 0));
    var count = duration > 0 ? Math.max(6, Math.min(48, Number(maximumFrames || 48))) : 0;
    return Array.from({ length: count }, function (_, index) {
      return { index: index, timeSeconds: count === 1 ? 0 : duration * index / (count - 1) };
    });
  }
  function partitionFrames(frames, maximumPerChunk) {
    var result = [];
    var size = Math.max(1, Math.min(12, Number(maximumPerChunk || 12)));
    for (var index = 0; index < (frames || []).length; index += size) {
      result.push({ id: "chunk-" + result.length, frames: frames.slice(index, index + size) });
    }
    return result;
  }
  function normalizeScenes(items, durationSeconds) {
    var duration = Math.max(0, Number(durationSeconds || 0));
    return (items || []).map(function (item) {
      var start = Math.max(0, Math.min(duration, Number(item.startSeconds || 0)));
      var end = Math.max(0, Math.min(duration, Number(item.endSeconds || 0)));
      return end > start ? { startSeconds: start, endSeconds: end,
        title: String(item.title || "장면"), confidence: Math.max(0, Math.min(1, Number(item.confidence || 0))) } : null;
    }).filter(Boolean).sort(function (a, b) { return a.startSeconds - b.startSeconds; });
  }
  function mergeChunkResults(results, durationSeconds) {
    return normalizeScenes((results || []).reduce(function (all, result) {
      return all.concat(result && result.scenes || []);
    }, []), durationSeconds);
  }
  function roundRobinChunkTasks(sources) {
    var queues = (sources || []).map(function (source) { return { source: source, chunks: (source.chunks || []).slice() }; });
    var result = [];
    while (queues.some(function (queue) { return queue.chunks.length; })) {
      queues.forEach(function (queue) {
        if (queue.chunks.length) result.push({ sourceId: queue.source.sourceId, chunk: queue.chunks.shift() });
      });
    }
    return result;
  }
  function timelinePercent(seconds, durationSeconds) {
    var duration = Number(durationSeconds || 0);
    return duration > 0 ? Math.max(0, Math.min(100, Number(seconds || 0) / duration * 100)) : 0;
  }
  return { VIDEO_EXTENSIONS, normalizeSources, createFramePlan, partitionFrames,
    normalizeScenes, mergeChunkResults, roundRobinChunkTasks, timelinePercent };
});
```

- [ ] **Step 4: Verify model tests pass**

Run: `node --test tests/video-analysis-model.test.js`

Expected: PASS with source, frame, scene, merge, queue, and timeline cases green.

- [ ] **Step 5: Commit the model boundary if Git history mutation is authorized**

```bash
git add client/video-analysis-model.js tests/video-analysis-model.test.js
git commit -m "Add video analysis data model"
```

### Task 2: FFmpeg and Codex runtime

**Files:**
- Create: `client/video-analysis-runtime.js`
- Create: `tests/video-analysis-runtime.test.js`

- [ ] **Step 1: Write failing runtime tests with fake processes**

```js
test("probe uses ffprobe JSON arguments without a shell", async () => {
  const calls = [];
  const runtime = runtimeApi.create(fakeDeps(calls));
  await runtime.probeSource({ path: "C:\\Media\\a.mov" }, {});
  assert.equal(calls[0].command.endsWith("ffprobe.exe"), true);
  assert.deepEqual(calls[0].args.slice(0, 4), ["-v", "error", "-show_format", "-show_streams"]);
  assert.equal(calls[0].options.shell, false);
});

test("Codex chunk jobs attach at most 12 images and use output schema", async () => {
  const observed = [];
  const runtime = runtimeApi.create(fakeDeps([], observed));
  await runtime.analyzeChunk(chunkWithFrames(15), { cancelToken: {} });
  assert.equal(observed[0].options.imagePaths.length, 12);
  assert.ok(observed[0].options.outputSchema.endsWith(".schema.json"));
});

test("bounded pool never exceeds configured concurrency", async () => {
  let active = 0;
  let maximum = 0;
  await runtimeApi.runPool([1, 2, 3, 4, 5], 3, async () => {
    active += 1;
    maximum = Math.max(maximum, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
  }, {});
  assert.equal(maximum, 3);
});
```

- [ ] **Step 2: Verify runtime tests fail**

Run: `node --test tests/video-analysis-runtime.test.js`

Expected: FAIL because the runtime module does not exist.

- [ ] **Step 3: Implement the runtime factory and cancellable process boundary**

```js
var runtime = create({
  fs, path, os, crypto, childProcess, process,
  codexAdapter, getFfmpegPath, getCodexRunner, cacheRoot
});

runtime.collectFolderSources(folderPath, { maximumFiles: 1000 });
runtime.probeSource(source, cancelToken);
runtime.prepareSource(source, metadata, framePlan, cancelToken, onProgress);
runtime.analyzeChunk(chunkTask, { cancelToken, onSoftTimeout });
runtime.reduceSource(preparedSource, chunkResults, { cancelToken });
runtime.ensurePlaybackProxy(preparedSource, cancelToken);
runtime.exportResults(results, destinationPath);
```

Every external command uses `childProcess.spawn(command, args, { shell: false, windowsHide: true })`. The cache layout is `<cacheRoot>/video-analysis/<sha1 fingerprint>/` with `metadata.json`, `frames/`, `waveform.json`, `proxy.mp4`, `chunks/`, and `result.json`. FFmpeg extracts at most 48 scaled frames in one invocation and downsamples mono PCM to 200 Hz for a bounded waveform. Codex chunk schemas require absolute `startSeconds`, `endSeconds`, `title`, `description`, `tags`, and `confidence`; reducer schemas require the file title, summary, tags, and normalized scenes.

- [ ] **Step 4: Verify runtime tests pass**

Run: `node --test tests/video-analysis-runtime.test.js`

Expected: PASS with no shell invocation, 12-image cap, schema/output paths, cache reuse, cancellation, and concurrency limits verified.

- [ ] **Step 5: Commit the runtime boundary if authorized**

```bash
git add client/video-analysis-runtime.js tests/video-analysis-runtime.test.js
git commit -m "Add FFmpeg and Codex video analysis runtime"
```

### Task 3: Analysis tab contract and localization

**Files:**
- Modify: `client/index.html`
- Modify: `client/i18n.js`
- Modify: `DESIGN.md`
- Create: `tests/video-analysis-ui.test.js`

- [ ] **Step 1: Write failing markup and localization tests**

```js
test("analysis tool is ordered between Library and Project Media", () => {
  assert.ok(html.indexOf('id="libraryToolButton"') < html.indexOf('id="videoAnalysisToolButton"'));
  assert.ok(html.indexOf('id="videoAnalysisToolButton"') < html.indexOf('id="projectMediaToolButton"'));
});

test("analysis surface exposes source, player, timeline and status contracts", () => {
  ["videoAnalysisDetail", "videoAnalysisSourceList", "videoAnalysisPlayer",
   "videoAnalysisTimeline", "videoAnalysisStatusDock", "videoAnalysisFileInput"]
    .forEach((id) => assert.match(html, new RegExp(`id="${id}"`)));
  assert.match(html, /분석 타임라인/);
  assert.match(html, /읽기 전용/);
});

test("all locales include analysis navigation labels", () => {
  ["ko", "en", "ja"].forEach((locale) => {
    assert.ok(dictionaries[locale]["nav.videoAnalysis.title"]);
    assert.ok(dictionaries[locale]["nav.videoAnalysis.description"]);
  });
});
```

- [ ] **Step 2: Verify the UI contract test fails**

Run: `node --test tests/video-analysis-ui.test.js`

Expected: FAIL because the navigation button, panel, and keys are absent.

- [ ] **Step 3: Add the approved semantic HTML**

```html
<button id="videoAnalysisToolButton" class="tool-nav-button" type="button" aria-pressed="false">
  <span class="tool-nav-icon" aria-hidden="true">AI</span>
  <span class="tool-nav-copy"><strong>분석</strong><small>영상 의미</small></span>
</button>
<div id="videoAnalysisDetail" class="tool-detail video-analysis-detail" aria-busy="false">
  <div class="video-analysis-workspace">
    <header class="video-analysis-header"><h2>분석</h2><p>영상의 장면과 의미를 찾고 원하는 구간을 바로 재생합니다.</p></header>
    <section class="video-analysis-sources"><strong>분석 목록</strong><div id="videoAnalysisSourceList"></div></section>
    <section class="video-analysis-preview"><video id="videoAnalysisPlayer" controls></video><aside id="videoAnalysisSceneInspector"></aside></section>
    <section id="videoAnalysisTimeline" class="video-analysis-timeline"><h3>분석 타임라인</h3><span>읽기 전용</span><div id="videoAnalysisTracks"></div></section>
    <footer id="videoAnalysisStatusDock" class="video-analysis-status-dock"><progress id="videoAnalysisProgress" max="100" value="0"></progress><button id="cancelVideoAnalysisButton" type="button">작업 취소</button></footer>
  </div>
</div>
```

The file picker is hidden, accepts the full model extension list, and uses `multiple`. Folder selection remains a host-dialog button. All scene elements rendered later have button semantics; the static panel includes empty, progress, and error status owners.

- [ ] **Step 4: Add Korean, English, and Japanese keys and DESIGN.md component contract**

Add `nav.videoAnalysis.*` plus the visible static labels to each dictionary. Append a `.video-analysis-*` contract to `DESIGN.md` describing the source strip, read-only V1/AI/A1 tracks, responsive stack, internal scrolling, selected-scene sync, and no automatic work on tab open.

- [ ] **Step 5: Verify UI contract tests pass**

Run: `node --test tests/video-analysis-ui.test.js tests/panel-regressions.test.js`

Expected: PASS without changing neighboring tool contracts.

### Task 4: Controller state, queue, and media playback

**Files:**
- Create: `client/video-analysis-controller.js`
- Create: `tests/video-analysis-controller.test.js`

- [ ] **Step 1: Write failing controller tests**

```js
test("open is presentation-only", async () => {
  const calls = [];
  const controller = controllerApi.create(fakeControllerDeps(calls));
  controller.init();
  controller.open();
  assert.deepEqual(calls, []);
});

test("analyze starts only after the explicit command", async () => {
  const deps = fakeControllerDeps([]);
  const controller = controllerApi.create(deps);
  controller.init();
  await controller.addSources([{ path: "C:\\Media\\a.mp4", size: 10, modifiedAt: 20 }]);
  assert.equal(deps.runtime.probeCalls, 1);
  assert.equal(deps.runtime.analyzeCalls, 0);
  await controller.startAnalysis();
  assert.equal(deps.runtime.analyzeCalls, 1);
});

test("scene playback seeks and stops at the selected end", () => {
  const controller = controllerApi.create(fakeControllerDeps([]));
  controller.playScene({ startSeconds: 12, endSeconds: 18 });
  assert.equal(controller.getState().selectedScene.startSeconds, 12);
});
```

- [ ] **Step 2: Verify controller tests fail**

Run: `node --test tests/video-analysis-controller.test.js`

Expected: FAIL because the controller module does not exist.

- [ ] **Step 3: Implement the injected controller**

```js
var controller = api.create({
  document, window, model, runtime,
  chooseFolder, chooseExportPath, fileUrl,
  onStateChange
});

controller.init();
controller.open();
controller.addSources(items);
controller.addFolder(path);
controller.startAnalysis();
controller.cancelAnalysis();
controller.selectSource(sourceId);
controller.selectScene(sceneId, { play: false });
controller.playScene(scene);
controller.setTimelineZoom("fit" | "in" | "out");
controller.exportCompletedResults();
controller.destroy();
```

The controller stores source states independently, probes on explicit source addition, prepares ready sources, interleaves chunk jobs through the three-slot pool, renders partial scenes as chunks complete, reduces each source after its final chunk, and ignores late results through a monotonically increasing run ID. Playback updates only the playhead transform and time label on `timeupdate`; reaching the selected scene end pauses the player.

- [ ] **Step 4: Verify controller tests pass**

Run: `node --test tests/video-analysis-controller.test.js`

Expected: PASS for presentation-only open, explicit analysis, state transitions, cancellation, partial success, scene navigation, and end-guard playback.

### Task 5: Load modules and integrate the tool router

**Files:**
- Modify: `client/index.html`
- Modify: `client/index.js`
- Modify: `tests/video-analysis-ui.test.js`

- [ ] **Step 1: Add script-order assertions**

```js
assert.ok(html.indexOf("video-analysis-model.js") < html.indexOf("video-analysis-runtime.js"));
assert.ok(html.indexOf("video-analysis-runtime.js") < html.indexOf("video-analysis-controller.js"));
assert.ok(html.indexOf("video-analysis-controller.js") < html.indexOf("index.js"));
```

- [ ] **Step 2: Load modules before `index.js` and cache new elements**

Add the three script tags before `codex-adapter.js`/`index.js` as required by their dependencies. Cache `videoAnalysisToolButton` and `videoAnalysisDetail` in the established element list.

- [ ] **Step 3: Create the controller with existing capabilities**

```js
videoAnalysisController = videoAnalysisControllerApi.create({
  document: document,
  window: window,
  model: videoAnalysisModel,
  runtime: videoAnalysisRuntimeApi.create({
    fs: node.fs, path: node.path, os: node.os, crypto: node.crypto,
    childProcess: node.childProcess, process: typeof process !== "undefined" ? process : null,
    codexAdapter: codexAdapter,
    getFfmpegPath: function () { return assertFfmpegReadyForFeature("영상 분석"); },
    getCodexRunner: detectCodexRunner,
    cacheRoot: function () { return agentLocalRoot(); }
  }),
  chooseFolder: chooseVideoAnalysisFolder,
  fileUrl: localFileUrl
});
```

`openVideoAnalysisWorkflow()` closes settings, selects the tools workspace, calls `setToolDetail("videoAnalysis")`, initializes the controller once, and calls `open()` without probing or analyzing. Add the new button and detail to `setToolDetail` toggles.

- [ ] **Step 4: Verify router tests and syntax**

Run: `node --check client/index.js && node --check client/video-analysis-controller.js && node --test tests/video-analysis-ui.test.js`

Expected: all commands exit 0.

### Task 6: Token-driven timeline visual implementation

**Files:**
- Modify: `client/styles.css`
- Modify: `tests/video-analysis-ui.test.js`

- [ ] **Step 1: Add failing style-contract assertions**

```js
assert.match(css, /\.video-analysis-source-strip/);
assert.match(css, /\.video-analysis-track\[data-track="scenes"\]/);
assert.match(css, /@media[^}]*max-width:\s*980px/s);
assert.match(css, /@media[^}]*max-width:\s*620px/s);
assert.doesNotMatch(css, /\.video-analysis[^\{]*\{[^}]*#[0-9a-f]{3,8}/i);
```

- [ ] **Step 2: Implement the approved v2 layout with existing tokens**

```css
.video-analysis-workspace { display:grid; grid-template-rows:auto auto minmax(0,1fr) auto; gap:8px; }
.video-analysis-source-strip { display:flex; min-width:0; overflow-x:auto; }
.video-analysis-preview-grid { display:grid; grid-template-columns:minmax(0,1.38fr) minmax(280px,1fr); }
.video-analysis-track-row { display:grid; grid-template-columns:72px minmax(0,1fr); }
.video-analysis-track-lane { position:relative; overflow:hidden; border:1px solid var(--line); background:var(--bg); }
.video-analysis-scene { position:absolute; top:3px; bottom:3px; border:1px solid var(--bg); background:var(--surface-3); }
.video-analysis-scene[aria-pressed="true"] { border-color:var(--accent); color:var(--text); }
@media all and (max-width:980px) { .video-analysis-preview-grid { grid-template-columns:minmax(0,1fr); } }
@media all and (max-width:620px) { .video-analysis-command-row, .video-analysis-status-dock { grid-template-columns:minmax(0,1fr); } }
```

Use only `DESIGN.md` tokens, preserve a single internal scroll owner, keep the source strip and zoomed timeline internally scrollable, and ensure the document has no horizontal overflow at 360px.

- [ ] **Step 3: Verify style and neighboring regression contracts**

Run: `node --test tests/video-analysis-ui.test.js tests/panel-regressions.test.js`

Expected: PASS with no raw analysis colors and responsive contracts present.

### Task 7: Real media and browser QA harness

**Files:**
- Create: `tests/video_analysis_ui_harness.py`
- Create: `.omo/evidence/video-analysis-timeline/` artifacts during verification

- [ ] **Step 1: Implement the browser harness**

```python
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True)
    for width in (375, 768, 1280):
        page.set_viewport_size({"width": width, "height": 800})
        page.goto(f"{base_url}/client/index.html", wait_until="networkidle")
        page.click("#videoAnalysisToolButton")
        page.evaluate("payload => window.__tfVideoAnalysisController.hydrateForQa(payload)", fixture)
        assert page.locator("body").evaluate("el => el.scrollWidth <= el.clientWidth")
        page.screenshot(path=str(evidence / f"complete-{width}.png"), full_page=True)
```

The fixture includes eight sources, two active jobs, a completed night-market source, six scenes, frame thumbnails, waveform bins, and a selected scene. The harness also exercises empty, loading, partial, complete, error, keyboard next-scene, timeline zoom, and player seek/end states.

- [ ] **Step 2: Generate and probe real MP4 and MOV fixtures**

Run managed FFmpeg to create a short H.264 MP4 and ProRes MOV under a temporary directory, then invoke the runtime's probe/frame/waveform/proxy methods. Verify both sources report a video stream, frame files exist, waveform bins are bounded, and the MOV proxy duration differs from the original by no more than 0.12 seconds.

- [ ] **Step 3: Run targeted tests and browser QA**

```bash
node --test tests/video-analysis-model.test.js tests/video-analysis-runtime.test.js tests/video-analysis-controller.test.js tests/video-analysis-ui.test.js
uv run --with playwright python tests/video_analysis_ui_harness.py --evidence-dir .omo/evidence/video-analysis-timeline
```

Expected: all tests pass; screenshots exist for 375, 768, and 1280; no document-level horizontal overflow; source selection, timeline selection, keyboard navigation, and seek/end behavior are observed.

### Task 8: Final verification and review

**Files:**
- Verify all files changed by Tasks 1–7

- [ ] **Step 1: Run syntax and focused regression suites**

```bash
node --check client/video-analysis-model.js
node --check client/video-analysis-runtime.js
node --check client/video-analysis-controller.js
node --check client/index.js
node --test tests/video-analysis-*.test.js tests/panel-regressions.test.js tests/ai-edit-panel.test.js
```

Expected: all syntax checks and tests exit 0.

- [ ] **Step 2: Compare the 1280 screenshot to the approved v2 reference**

Run the visual diff tool against `.omo/evidence/analysis-tab-design/analysis-tab-timeline-compromise-v2.png` and `.omo/evidence/video-analysis-timeline/complete-1280.png`. Inspect layout rather than generated photographic pixels: source strip order, player/inspector ratio, full-width V1/AI/A1 timeline, selected scene alignment, and bottom status dock.

- [ ] **Step 3: Inspect dirty work and retain only task-owned changes**

```bash
git status --short
git diff -- client/index.html client/index.js client/i18n.js client/styles.css DESIGN.md client/video-analysis-model.js client/video-analysis-runtime.js client/video-analysis-controller.js tests/video-analysis-model.test.js tests/video-analysis-runtime.test.js tests/video-analysis-controller.test.js tests/video-analysis-ui.test.js tests/video_analysis_ui_harness.py
```

Do not revert or stage unrelated user edits. Do not create a commit unless the user explicitly authorizes Git history mutation.
