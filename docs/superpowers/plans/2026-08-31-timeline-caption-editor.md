# Timeline Caption Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let editors switch between WhisperX-generated subtitles and existing Premiere caption tracks, edit either source in the current subtitle editor, and create a preserved-original edited caption track.

**Architecture:** Extend the existing `readSequenceCaptions` bridge with per-track metadata while preserving its flattened response. Add a small pure client model that owns the two independent review-source caches, then adapt the existing `state.subtitleResult`-based editor by switching only the active result pointer. Timeline-caption apply re-reads the source fingerprint and uses the existing SRT/create-caption-track path, never mutating or deleting the original track.

**Tech Stack:** Adobe CEP HTML/CSS/ES5 client, ExtendScript host bridge, Node.js built-in test runner, existing Python/Playwright UI harness.

---

## File map

- Create `client/subtitle-source-model.js`: pure review-source normalization, cache keys, result storage, and active-result selection.
- Create `tests/subtitle-source-model.test.js`: unit coverage for source isolation and track-cache selection.
- Create `tests/subtitle-timeline-caption-editor.test.js`: focused UI/client contract coverage.
- Create `tests/subtitle_timeline_caption_editor_ui_harness.py`: responsive browser scenario and screenshots.
- Modify `host/index.jsx:10740-10964`: return caption tracks, labels, fingerprints, and the existing flattened list.
- Modify `client/index.html:15-18,1467-1471,1495-1551`: load the model, remove the create-stage recognition button, and add review-source controls.
- Modify `client/styles.css:4980-5140`: source selector, track toolbar, states, and narrow-layout rules using existing tokens.
- Modify `client/index.js:430-500,1590-1720,2960-3030,23040-23125,31300-31730,32380-32560,33720-34540,36080-37220`: source state, wiring, loading, switching, rendering, persistence guards, and apply safety.
- Modify `tests/ai-edit-panel.test.js:1000-1060`: host multi-track response and compatibility coverage.
- Modify `tests/panel-regressions.test.js:5030-5180`: replace the old recognition-button contract with source-switch and apply-safety contracts.
- Modify `tests/fixtures/dev-preview-cep-mock.js:180-240`: deterministic multi-track caption response for browser QA.

### Task 1: Track-aware Premiere caption response

**Files:**
- Modify: `tests/ai-edit-panel.test.js:1000-1060`
- Modify: `host/index.jsx:10740-10964`

- [ ] **Step 1: Write the failing host response test**

Extend the subtitle host sandbox to accept two caption tracks, then add:

```javascript
test("Given multiple caption tracks When captions are read Then tracks stay separate and flattened captions remain compatible", () => {
  // Given
  const { sandbox } = createSubtitleHostSandbox({
    captionTracks: [
      { name: "한국어", items: [{ text: "첫 자막", start: { seconds: 1 }, end: { seconds: 2 } }] },
      { name: "English", items: [{ text: "First caption", start: { seconds: 1 }, end: { seconds: 2 } }] }
    ]
  });

  // When
  const data = parsePremiereAgentResult(sandbox.PremiereAgent.readSequenceCaptions("{}"));

  // Then
  assert.equal(data.tracks.length, 2);
  assert.deepEqual(data.tracks.map((track) => track.name), ["한국어", "English"]);
  assert.deepEqual(data.tracks.map((track) => track.captions.map((caption) => caption.text)), [["첫 자막"], ["First caption"]]);
  assert.deepEqual(data.captions.map((caption) => caption.text), ["첫 자막", "First caption"]);
  assert.match(data.tracks[0].fingerprint, /^1:/);
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `node --test --test-name-pattern="multiple caption tracks" tests/ai-edit-panel.test.js`

Expected: FAIL because `readSequenceCaptions` has no `tracks` response.

- [ ] **Step 3: Add deterministic track labels and fingerprints**

Add immediately before `readSequenceCaptions`:

```javascript
function captionTrackLabel(track, index) {
  var name = safeValue(function () {
    if (track && track.getName) {
      return String(track.getName() || "");
    }
    return track && track.name !== undefined ? String(track.name || "") : "";
  }, "");
  return trimText(name) || ("Caption " + String(index + 1));
}

function captionEntriesFingerprint(entries) {
  var source = isArray(entries) ? entries : [];
  var hash = 2166136261;
  var text = "";
  var i;
  var j;
  for (i = 0; i < source.length; i += 1) {
    text += String(source[i].start) + "|" + String(source[i].end) + "|" + String(source[i].text || "") + "\u001e";
  }
  for (j = 0; j < text.length; j += 1) {
    hash ^= text.charCodeAt(j);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return String(source.length) + ":" + String(hash >>> 0);
}
```

Inside `readSequenceCaptions`, collect each track independently and return it without removing the top-level compatibility fields:

```javascript
tracks.push({
  index: i,
  name: captionTrackLabel(track, i),
  captionCount: trackCaptions.length,
  fingerprint: captionEntriesFingerprint(trackCaptions),
  captions: trackCaptions
});
```

Apply the optional target filter to `trackCaptions` before computing its count and fingerprint. Keep the existing global sort and indexing for top-level `captions`.

- [ ] **Step 4: Run host tests and verify GREEN**

Run: `node --test --test-name-pattern="sequence caption recognition|multiple caption tracks" tests/ai-edit-panel.test.js`

Expected: PASS with the old selected-range test and the new multi-track test both green.

- [ ] **Step 5: Commit the host contract**

```bash
git add host/index.jsx tests/ai-edit-panel.test.js
git commit -m "feat: expose Premiere caption tracks"
```

### Task 2: Independent generated and timeline result caches

**Files:**
- Create: `client/subtitle-source-model.js`
- Create: `tests/subtitle-source-model.test.js`
- Modify: `client/index.html:15-18`

- [ ] **Step 1: Write failing source-model tests**

```javascript
const assert = require("node:assert/strict");
const test = require("node:test");
const model = require("../client/subtitle-source-model.js");

test("Given generated and timeline edits When sources switch Then each result reference is preserved", () => {
  // Given
  let store = model.createStore();
  const generated = { id: "generated", entries: [{ text: "생성 수정" }] };
  const timeline = { id: "timeline", entries: [{ text: "타임라인 수정" }] };
  store = model.rememberGenerated(store, generated);
  store = model.rememberTimeline(store, "seq-1", 2, timeline);

  // When
  store = model.activate(store, "timeline", "seq-1", 2);
  const activeTimeline = model.activeResult(store);
  store = model.activate(store, "generated", "seq-1", 2);
  const activeGenerated = model.activeResult(store);

  // Then
  assert.equal(activeTimeline, timeline);
  assert.equal(activeGenerated, generated);
});

test("Given cached captions from another sequence When timeline source activates Then stale data is not returned", () => {
  // Given
  let store = model.rememberTimeline(model.createStore(), "seq-1", 0, { id: "old" });

  // When
  store = model.activate(store, "timeline", "seq-2", 0);

  // Then
  assert.equal(model.activeResult(store), null);
});
```

- [ ] **Step 2: Run the model tests and verify RED**

Run: `node --test tests/subtitle-source-model.test.js`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement the pure source store**

Create the UMD module with these exact exports and immutable store updates:

```javascript
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TFAgentSubtitleSourceModel = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function normalizeSource(value) {
    return value === "timeline" ? "timeline" : "generated";
  }

  function timelineKey(sequenceKey, trackIndex) {
    var key = String(sequenceKey || "").trim();
    var index = Number(trackIndex);
    return key && isFinite(index) && index >= 0 ? key + "::track:" + String(Math.floor(index)) : "";
  }

  function createStore() {
    return { activeSource: "generated", activeTimelineKey: "", generated: null, timelines: {} };
  }

  function rememberGenerated(store, result) {
    return Object.assign({}, store || createStore(), { generated: result || null });
  }

  function rememberTimeline(store, sequenceKey, trackIndex, result) {
    var current = store || createStore();
    var key = timelineKey(sequenceKey, trackIndex);
    var timelines = Object.assign({}, current.timelines || {});
    if (key) timelines[key] = result || null;
    return Object.assign({}, current, { timelines: timelines });
  }

  function activate(store, source, sequenceKey, trackIndex) {
    var current = store || createStore();
    var activeSource = normalizeSource(source);
    return Object.assign({}, current, {
      activeSource: activeSource,
      activeTimelineKey: activeSource === "timeline" ? timelineKey(sequenceKey, trackIndex) : ""
    });
  }

  function activeResult(store) {
    var current = store || createStore();
    return current.activeSource === "timeline"
      ? ((current.timelines || {})[current.activeTimelineKey] || null)
      : (current.generated || null);
  }

  return {
    normalizeSource: normalizeSource,
    timelineKey: timelineKey,
    createStore: createStore,
    rememberGenerated: rememberGenerated,
    rememberTimeline: rememberTimeline,
    activate: activate,
    activeResult: activeResult
  };
}));
```

Load `subtitle-source-model.js` after `subtitle-history-model.js` and before `index.js`.

- [ ] **Step 4: Run model and syntax checks and verify GREEN**

Run: `node --check client/subtitle-source-model.js && node --test tests/subtitle-source-model.test.js`

Expected: syntax exit 0 and both tests PASS.

- [ ] **Step 5: Commit the source model**

```bash
git add client/subtitle-source-model.js client/index.html tests/subtitle-source-model.test.js
git commit -m "feat: preserve subtitle review sources"
```

### Task 3: Review-source selector and timeline-track loading

**Files:**
- Create: `tests/subtitle-timeline-caption-editor.test.js`
- Modify: `client/index.html:1467-1551`
- Modify: `client/styles.css:4980-5140`
- Modify: `client/index.js:430-500,1590-1720,2960-3030,23040-23125,31300-31730,32380-32560,36080-37220`
- Modify: `tests/panel-regressions.test.js:5030-5180`

- [ ] **Step 1: Write the failing UI and controller contract tests**

The focused test reads the three client files and asserts:

```javascript
test("Given the subtitle review stage When it renders Then generated and timeline sources are distinct", () => {
  // Given
  const html = read("client/index.html");

  // When
  const review = html.slice(html.indexOf('data-subtitle-stage-panel="review"'), html.indexOf('data-subtitle-stage-panel="deliver"'));

  // Then
  assert.match(review, /id="subtitleReviewSourceSwitch"/);
  assert.match(review, /data-subtitle-review-source="generated"[^>]*>분석 생성 자막/);
  assert.match(review, /data-subtitle-review-source="timeline"[^>]*>타임라인 캡션/);
  assert.match(review, /id="subtitleTimelineTrackSelect"/);
  assert.match(review, /id="refreshTimelineCaptionsButton"/);
  assert.doesNotMatch(html, /id="recognizeSequenceCaptionsButton"/);
});

test("Given timeline captions When they load Then selected track is cached without reflow or history persistence", () => {
  // Given
  const js = read("client/index.js");
  const load = js.match(/async function loadTimelineCaptionSource\(options\) \{([\s\S]*?)\n  function handleTimelineCaptionTrackChange/);

  // When / Then
  assert.ok(load);
  assert.match(load[1], /hostJsonCall\("readSequenceCaptions",\s*\{\}/);
  assert.match(load[1], /captionResultFromSequence/);
  assert.match(load[1], /rememberTimeline/);
  assert.doesNotMatch(load[1], /applySubtitleReflowToResult|saveSubtitleHistoryRecord/);
});
```

- [ ] **Step 2: Run focused tests and verify RED**

Run: `node --test tests/subtitle-timeline-caption-editor.test.js`

Expected: FAIL because the source controls and loader do not exist.

- [ ] **Step 3: Add review-source markup and responsive styles**

Insert before the existing review subtabs:

```html
<section id="subtitleReviewSourcePanel" class="subtitle-review-source-panel" aria-label="검수할 자막 소스">
  <div id="subtitleReviewSourceSwitch" class="subtitle-review-source-switch" role="group" aria-label="자막 소스 선택">
    <button class="active" type="button" aria-pressed="true" data-subtitle-review-source="generated">분석 생성 자막</button>
    <button type="button" aria-pressed="false" data-subtitle-review-source="timeline">타임라인 캡션</button>
  </div>
  <div id="subtitleTimelineSourceTools" class="subtitle-timeline-source-tools" hidden>
    <label class="field compact-field" for="subtitleTimelineTrackSelect">
      <span>캡션 트랙</span>
      <select id="subtitleTimelineTrackSelect"></select>
    </label>
    <button id="refreshTimelineCaptionsButton" type="button">타임라인 캡션 새로고침</button>
  </div>
  <p id="subtitleReviewSourceStatus" class="subtitle-review-source-status" role="status" aria-live="polite">분석으로 만든 자막을 검수합니다.</p>
</section>
```

Use existing surface, border, accent, focus-ring, radius, and spacing variables. At `max-width: 620px`, stack the track selector and refresh button; do not introduce new literal colors or fonts.

- [ ] **Step 4: Wire source state and generated-result ownership**

Add `subtitleSourceModel = window.TFAgentSubtitleSourceModel` beside the other subtitle models, initialize:

```javascript
subtitleReviewStore: subtitleSourceModel.createStore(),
subtitleReviewSource: "generated",
subtitleTimelineTracks: [],
subtitleTimelineTrackIndex: -1,
subtitleTimelineBusy: false,
subtitleTimelineLoadPromise: null,
```

Add helpers:

```javascript
function rememberGeneratedSubtitleResult(result) {
  state.subtitleReviewStore = subtitleSourceModel.rememberGenerated(state.subtitleReviewStore, result);
  if (state.subtitleReviewSource === "generated") state.subtitleResult = result || null;
}

function activateSubtitleReviewSource(source) {
  var normalized = subtitleSourceModel.normalizeSource(source);
  state.subtitleReviewStore = subtitleSourceModel.activate(
    state.subtitleReviewStore,
    normalized,
    state.subtitleSelectedSequenceKey,
    state.subtitleTimelineTrackIndex
  );
  state.subtitleReviewSource = normalized;
  state.subtitleResult = subtitleSourceModel.activeResult(state.subtitleReviewStore);
  state.subtitlePreviewVariant = "processed";
  state.subtitlePreviewDisplayMode = "single";
  renderSubtitleReviewSourceControls();
  renderSubtitlePreviewForSelectedVariant();
  refreshSubtitleActionAvailability();
}
```

Replace generated/history result assignments with `rememberGeneratedSubtitleResult(...)`. Sequence invalidation clears the generated slot only when the existing behavior already cleared `state.subtitleResult`. Add this guard to `persistCurrentSubtitleHistoryRecord`:

```javascript
if (state.subtitleReviewSource === "timeline") return null;
```

- [ ] **Step 5: Replace recognition with explicit full-sequence timeline loading**

Rename the old controller to `loadTimelineCaptionSource(options)`. It must validate the connected/active sequence, call `readSequenceCaptions` with `{}`, retain `data.tracks`, select one track, and build a result from only that track:

```javascript
selectedTrack = timelineCaptionTrackByIndex(state.subtitleTimelineTrackIndex) || data.tracks[0];
timelineResult = captionResultFromSequence(Object.assign({}, data, {
  captions: selectedTrack.captions,
  target: null
}), context, createSubtitleRunDir());
timelineResult.sourceCaptionTrack = {
  index: selectedTrack.index,
  name: selectedTrack.name,
  fingerprint: selectedTrack.fingerprint
};
state.subtitleReviewStore = subtitleSourceModel.rememberTimeline(
  state.subtitleReviewStore,
  data.sequenceKey,
  selectedTrack.index,
  timelineResult
);
activateSubtitleReviewSource("timeline");
```

Do not call `applySubtitleReflowToResult`, `createSubtitleHistoryRecord`, or `saveSubtitleHistoryRecord`. Track changes repeat the conversion from the already-read `state.subtitleTimelineTracks`, preserving a cached edited result when one exists.

- [ ] **Step 6: Run focused and regression tests and verify GREEN**

Run: `node --check client/index.js && node --test tests/subtitle-source-model.test.js tests/subtitle-timeline-caption-editor.test.js tests/panel-regressions.test.js`

Expected: all tests PASS; old recognition-button assertions have been replaced by source-selector assertions.

- [ ] **Step 7: Commit the review-source UI**

```bash
git add client/index.html client/styles.css client/index.js tests/subtitle-timeline-caption-editor.test.js tests/panel-regressions.test.js
git commit -m "feat: edit timeline captions in subtitle review"
```

### Task 4: Stale-source guard and edited-copy naming

**Files:**
- Modify: `tests/subtitle-timeline-caption-editor.test.js`
- Modify: `client/index.js:36820-37220`

- [ ] **Step 1: Write failing apply-safety tests**

```javascript
test("Given a timeline caption result When apply starts Then the source fingerprint is revalidated", () => {
  // Given
  const js = read("client/index.js");
  const guard = js.match(/async function ensureTimelineCaptionSourceFresh\(result\) \{([\s\S]*?)\n  async function createCaptionTrackFromSubtitleResult/);

  // When / Then
  assert.ok(guard);
  assert.match(guard[1], /hostJsonCall\("readSequenceCaptions",\s*\{\}/);
  assert.match(guard[1], /sourceCaptionTrack\.fingerprint/);
  assert.match(guard[1], /타임라인 캡션이 변경되었습니다/);
});

test("Given timeline-source edits When a caption track is created Then the original is preserved and the copy is named", () => {
  // Given
  const js = read("client/index.js");

  // When / Then
  assert.match(js, /TF agent Captions - " \+ sourceName \+ " 수정본/);
  assert.doesNotMatch(js, /removeCaptionItem|deleteCaptionTrack|setMute/);
  assert.match(js, /수정본 캡션 트랙 생성/);
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test --test-name-pattern="fingerprint|original is preserved" tests/subtitle-timeline-caption-editor.test.js`

Expected: FAIL because the apply guard and source-specific naming are absent.

- [ ] **Step 3: Implement source revalidation**

```javascript
async function ensureTimelineCaptionSourceFresh(result) {
  var sourceTrack = result && result.sourceCaptionTrack;
  var parsed;
  var tracks;
  var current;
  if (state.subtitleReviewSource !== "timeline") return;
  if (!sourceTrack) throw new Error("원본 캡션 트랙 정보를 찾지 못했습니다. 다시 불러오세요.");
  parsed = parseHostResult(await hostJsonCall("readSequenceCaptions", {}, SUBTITLE_RESOLVE_TIMEOUT_MS));
  if (!parsed || !parsed.ok) throw new Error(parsed && parsed.error ? parsed.error : "원본 캡션 트랙을 확인하지 못했습니다.");
  tracks = parsed.data && parsed.data.tracks ? parsed.data.tracks : [];
  current = tracks.filter(function (track) { return Number(track.index) === Number(sourceTrack.index); })[0];
  if (!current || current.fingerprint !== sourceTrack.fingerprint) {
    throw new Error("타임라인 캡션이 변경되었습니다. 새로고침한 뒤 수정 내용을 다시 확인하세요.");
  }
}
```

Call it after sequence-identity validation and before `applyActions`. For timeline results, `subtitleCaptionTrackName` returns `TF agent Captions - <source name> 수정본`. Generated results retain their current names.

- [ ] **Step 4: Render source-specific delivery copy**

In `renderSubtitleReviewSourceControls`, set the delivery button and description from the active source:

```javascript
els.applySubtitleCaptionButton.textContent = state.subtitleReviewSource === "timeline"
  ? "수정본 캡션 트랙 생성"
  : "자막 캡션 적용";
els.subtitleDeliveryCaptionDescription.textContent = state.subtitleReviewSource === "timeline"
  ? "원본 트랙을 유지하고 현재 수정본을 새 캡션 트랙으로 만듭니다."
  : "현재 검수 결과 적용";
```

Add `id="subtitleDeliveryCaptionDescription"` to the existing delivery card description span.

- [ ] **Step 5: Run targeted tests and verify GREEN**

Run: `node --test tests/subtitle-timeline-caption-editor.test.js tests/panel-regressions.test.js tests/ai-edit-panel.test.js`

Expected: all targeted tests PASS.

- [ ] **Step 6: Commit apply safety**

```bash
git add client/index.html client/index.js tests/subtitle-timeline-caption-editor.test.js
git commit -m "feat: preserve original caption tracks"
```

### Task 5: Responsive browser QA and final verification

**Files:**
- Create: `tests/subtitle_timeline_caption_editor_ui_harness.py`
- Modify: `tests/fixtures/dev-preview-cep-mock.js:180-240`

- [ ] **Step 1: Add deterministic CEP caption fixtures**

Return two tracks from the dev-preview `readSequenceCaptions` command: `한국어` with three captions and `English` with two captions. Preserve the existing top-level `captions` field.

- [ ] **Step 2: Add the browser scenario**

The harness must:

```python
# Given: open the subtitle tool, connect the fixture sequence, and enter review.
# When: select Timeline Captions, load tracks, choose Korean, edit the first row,
#       switch to Generated Subtitles and back, then open Deliver.
# Then: the timeline edit remains, the generated text is unchanged, and the CTA reads
#       "수정본 캡션 트랙 생성" with the original-preservation explanation.
```

Capture screenshots at 375, 768, and 1280 pixels under `.omo/evidence/timeline-caption-editor-20260831/`. Exercise focus-visible keyboard navigation, the empty state, and a mocked active-sequence change error.

- [ ] **Step 3: Run syntax and focused suites**

Run:

```bash
node --check client/subtitle-source-model.js
node --check client/index.js
node --check tests/subtitle-source-model.test.js
node --check tests/subtitle-timeline-caption-editor.test.js
node --test tests/subtitle-source-model.test.js tests/subtitle-timeline-caption-editor.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/subtitle-ng-model.test.js tests/subtitle-codex-model.test.js tests/subtitle-history-model.test.js
```

Expected: every command exits 0 with zero failing tests.

- [ ] **Step 4: Run the full Node regression suite**

Run: `node --test tests`

Expected: all Node tests PASS. Record any pre-existing failure with its exact test name and confirm it also occurs without this feature diff before treating it as unrelated.

- [ ] **Step 5: Run responsive UI QA**

Run: `python tests/subtitle_timeline_caption_editor_ui_harness.py`

Expected: exit 0 and three screenshots showing usable source controls, track selection, preserved edits, and source-specific delivery copy.

- [ ] **Step 6: Run diff and scope checks**

Run:

```bash
git diff --check -- host/index.jsx client/subtitle-source-model.js client/index.html client/styles.css client/index.js tests/subtitle-source-model.test.js tests/subtitle-timeline-caption-editor.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/fixtures/dev-preview-cep-mock.js tests/subtitle_timeline_caption_editor_ui_harness.py
git diff --stat -- host/index.jsx client/subtitle-source-model.js client/index.html client/styles.css client/index.js tests/subtitle-source-model.test.js tests/subtitle-timeline-caption-editor.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/fixtures/dev-preview-cep-mock.js tests/subtitle_timeline_caption_editor_ui_harness.py
```

Expected: no whitespace errors; no installer, runtime, release, or unrelated feature files changed.

- [ ] **Step 7: Commit QA coverage**

```bash
git add tests/fixtures/dev-preview-cep-mock.js tests/subtitle_timeline_caption_editor_ui_harness.py
git commit -m "test: cover timeline caption editor UI"
```
