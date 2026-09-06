# Subtitle Partial Text Styling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add fast drag-selection formatting for subtitle text and preserve that formatting through a separate graphic-subtitle delivery path.

**Architecture:** Plain subtitle text and timing remain authoritative. A focused rich-text model stores normalized style ranges beside each entry, the existing contenteditable preview captures one-entry selections, a canvas renderer produces transparent PNGs, and one host batch action inserts those PNGs on a dedicated video track without mutating native captions.

**Tech Stack:** CEP HTML/CSS/ES5 JavaScript, Canvas 2D, Node filesystem access already embedded in the panel, Premiere ExtendScript host API, Node test runner, Playwright Chrome QA.

---

### Task 1: Rich-text range model

**Files:**
- Create: `client/subtitle-rich-text-model.js`
- Create: `tests/subtitle-rich-text-model.test.js`
- Modify: `client/index.html:10-25`

- [ ] **Step 1: Write failing normalization and formatting tests**

Cover default removal, clipping, overlap resolution, adjacent merging, bold toggle, italic toggle, font replacement, size replacement, and clear formatting with assertions against exact normalized arrays.

```js
test("applying bold to a partial selection preserves surrounding styles", () => {
  const result = model.applyStyle("가나다라마바사", [], 2, 5, { bold: true });
  assert.deepEqual(result, [{ start: 2, end: 5, bold: true }]);
});

test("clearing a middle selection splits an existing style run", () => {
  const result = model.clearStyle("abcdef", [{ start: 0, end: 6, italic: true }], 2, 4);
  assert.deepEqual(result, [
    { start: 0, end: 2, italic: true },
    { start: 4, end: 6, italic: true }
  ]);
});
```

- [ ] **Step 2: Run the new model tests and confirm the missing-module failure**

Run: `node --test tests/subtitle-rich-text-model.test.js`

Expected: FAIL because `client/subtitle-rich-text-model.js` does not exist.

- [ ] **Step 3: Implement the ES5 model boundary**

Expose a browser global and CommonJS export with these exact methods:

```js
{
  normalizeRuns: normalizeRuns,
  applyStyle: applyStyle,
  clearStyle: clearStyle,
  styleAtRange: styleAtRange,
  splitRuns: splitRuns,
  mergeRuns: mergeRuns,
  segmentsForText: segmentsForText
}
```

Every public method accepts plain text plus style runs and returns newly allocated data. Only catalog values are accepted for `fontFamily`; `fontScale` is restricted to `0.8`, `1`, `1.2`, `1.5`, or `2`.

- [ ] **Step 4: Load the model before `index.js` and run tests**

Add `<script defer src="./subtitle-rich-text-model.js"></script>` next to the other subtitle models.

Run: `node --test tests/subtitle-rich-text-model.test.js`

Expected: all rich-text model tests PASS.

### Task 2: Formatting toolbar and selection capture

**Files:**
- Modify: `client/index.html:1563-1578`
- Modify: `client/styles.css:39-74, 8940-9340`
- Modify: `client/index.js:450-540, 1250-1730, 3020-3090, 33860-34570`
- Modify: `tests/subtitle-timeline-caption-editor.test.js`

- [ ] **Step 1: Add failing UI contract tests**

Assert that edit mode owns a hidden toolbar with `subtitleFormatBoldButton`, `subtitleFormatItalicButton`, `subtitleFormatFontInput`, `subtitleFormatSizeInput`, and `clearSubtitleFormatButton`; the editor wires `selectionchange`, toolbar pointer preservation, and Korean invalid-selection copy.

```js
assert.match(review, /id="subtitleTextFormatToolbar"[^>]*hidden/);
assert.match(js, /function captureSubtitleTextSelection\(\)/);
assert.match(js, /한 자막 안에서 글자를 선택하세요/);
```

- [ ] **Step 2: Confirm the UI contract test fails**

Run: `node --test tests/subtitle-timeline-caption-editor.test.js`

Expected: FAIL on the missing toolbar.

- [ ] **Step 3: Add the dense toolbar markup and token-driven CSS**

Place the toolbar after `subtitlePreviewModeSwitch`. Use existing subtitle editor tokens, `aria-pressed` on toggles, labels on both selects, and `aria-live="polite"` selection status. Below 620px, render toggles and clear action on one row with selectors wrapping below.

- [ ] **Step 4: Add selection state and toolbar events**

Add one state object with this exact shape:

```js
subtitleTextSelection: {
  entryIndex: -1,
  start: 0,
  end: 0,
  renderVersion: 0
}
```

Capture only non-collapsed selections whose start and end resolve to the same `[data-subtitle-preview-text]`. Toolbar `pointerdown` prevents the contenteditable selection from collapsing. Every apply action validates the render version, calls `subtitleRichTextModel`, commits the entry array, rerenders, restores selection, and persists history.

- [ ] **Step 5: Render safe style spans and serialize edits**

Replace direct `caption.textContent` rendering in text mode with model segments and DOM-created spans. Store only catalog identifiers in `data-subtitle-style-*`. Serialize the edited DOM into plain text plus normalized runs without reading arbitrary inline CSS or HTML.

- [ ] **Step 6: Preserve style ranges through split and merge**

Before committing a split, use `splitRuns`; before committing a merge, offset the next entry with `mergeRuns`. Keep `formatSrtEntries` unchanged so exported/native captions remain plain.

- [ ] **Step 7: Run focused editor tests**

Run: `node --check client/index.js && node --test tests/subtitle-rich-text-model.test.js tests/subtitle-timeline-caption-editor.test.js`

Expected: syntax check and all focused tests PASS.

### Task 3: Canvas graphic renderer

**Files:**
- Create: `client/subtitle-rich-text-renderer.js`
- Create: `tests/subtitle-rich-text-renderer.test.js`
- Modify: `client/index.html:10-30`

- [ ] **Step 1: Add failing renderer layout tests**

Use a recording canvas fake and assert run order, font strings, centered line placement, scale conversion, fallback reporting, safe-zone width, and transparent output.

```js
assert.deepEqual(draws.map((draw) => draw.text), ["빠른 ", "부분", " 서식"]);
assert.match(draws[1].font, /italic 700/);
assert.equal(result.width, 1920);
assert.equal(result.height, 1080);
```

- [ ] **Step 2: Confirm the renderer module is missing**

Run: `node --test tests/subtitle-rich-text-renderer.test.js`

Expected: FAIL because the renderer module does not exist.

- [ ] **Step 3: Implement deterministic mixed-run layout**

Expose `renderEntry(canvas, entry, options)` and `layoutEntry(context, entry, options)`. Defaults are bottom-center alignment, 80% safe width, 10% bottom margin, 64px base size at 1080p scaled by frame height, two-line maximum, white fill, and black outline. The renderer accepts only normalized model segments and the fixed font catalog.

- [ ] **Step 4: Load the renderer and run its tests**

Run: `node --test tests/subtitle-rich-text-renderer.test.js`

Expected: all renderer tests PASS.

### Task 4: Batch still insertion host action

**Files:**
- Modify: `host/index.jsx:9300-9485, 16750-16810`
- Create: `tests/subtitle-graphic-caption-host.test.js`

- [ ] **Step 1: Add failing host contract tests**

Assert one `createSubtitleGraphicTrack` dispatch action, full payload preflight before insertion, an empty/new video track policy, exact `start` and `duration` use, `setProjectItemDuration`, `setClipDuration`, track naming, and partial-failure counts.

- [ ] **Step 2: Confirm the host contract fails**

Run: `node --test tests/subtitle-graphic-caption-host.test.js`

Expected: FAIL because the host action is missing.

- [ ] **Step 3: Implement `createSubtitleGraphicTrack(action)`**

Validate every PNG path, positive duration, ordered non-overlapping timing, active sequence identity, and video-track availability before importing. Insert each prepared PNG with exact start/duration. Return:

```js
{
  type: "createSubtitleGraphicTrack",
  trackName: "TF 자막 그래픽",
  videoTrackIndex: 3,
  requested: 42,
  completed: 42,
  failedIndex: -1
}
```

- [ ] **Step 4: Add dispatch and run host tests**

Run: `node --test tests/subtitle-graphic-caption-host.test.js tests/tts-timeline-captions.test.js`

Expected: focused host tests PASS.

### Task 5: Graphic delivery workflow

**Files:**
- Modify: `client/index.html:1705-1755`
- Modify: `client/styles.css:8800-8960`
- Modify: `client/index.js:1680-1740, 23090-23220, 31160-31500, 33400-33860`
- Modify: `tests/subtitle-timeline-caption-editor.test.js`

- [ ] **Step 1: Add failing delivery workflow tests**

Assert explicit plain-caption and styled-graphic descriptions, the `applySubtitleGraphicsButton`, timeline fingerprint verification, sequence-dimension query, preparation of all PNGs before the host mutation, and Korean partial-failure status.

- [ ] **Step 2: Confirm the delivery test fails**

Run: `node --test tests/subtitle-timeline-caption-editor.test.js`

Expected: FAIL on the missing graphic action.

- [ ] **Step 3: Add graphic delivery UI and availability state**

Keep the native caption button unchanged. Add `서식 그래픽 적용` as a separate cyan follow-up action with plain copy explaining that it creates a video track. Disable it when no result exists, work is busy, the current variant is bilingual, or the sequence link is stale.

- [ ] **Step 4: Prepare managed PNG assets**

Create a unique run directory under the existing subtitle history root. Query the active sequence dimensions, render one full-frame transparent PNG per entry, write via the existing Node `Buffer`, and return payload items shaped as `{ path, start, duration, entryIndex }`.

- [ ] **Step 5: Revalidate and call the host once**

Reuse active-sequence validation and `verifyTimelineCaptionSourceUnchanged`. Call `hostJsonCall("createSubtitleGraphicTrack", payload)` only after every PNG write succeeds. Report substituted fonts, track name, completed count, and failing entry in Korean.

- [ ] **Step 6: Preserve styles in history and backup JSON**

Ensure entry cloning copies normalized `styleRuns`; SRT serialization remains unchanged. Restoring a history/backup entry must render its styles immediately.

- [ ] **Step 7: Run all subtitle-focused tests**

Run: `node --check client/index.js && node --test tests/subtitle-rich-text-model.test.js tests/subtitle-rich-text-renderer.test.js tests/subtitle-graphic-caption-host.test.js tests/subtitle-timeline-caption-editor.test.js tests/subtitle-source-model.test.js tests/subtitle-reference-script-ui.test.js`

Expected: all selected tests PASS.

### Task 6: Browser and Premiere verification

**Files:**
- Create evidence: `harnesses/premiere-agent-runtime-qa/runs/subtitle-rich-text-latest/`

- [ ] **Step 1: Run real Chrome QA at three widths**

At 375, 768, and 1280 pixels, open edit mode with one styled result and exercise drag selection, bold, italic, font, size, clear, keyboard focus, empty selection, cross-row rejection, and source switching. Save screenshots and assert zero horizontal overflow.

- [ ] **Step 2: Run relevant regression tests**

Run the targeted subtitle tests plus `node --test tests/panel-regressions.test.js --test-name-pattern='subtitle'` using the repository-supported argument order.

Expected: changed-path tests PASS; unrelated existing failures are reported without modification.

- [ ] **Step 3: Verify in Premiere**

Apply the same styled result through both buttons. Confirm native captions contain correct plain text/timing, graphic delivery creates a separate `TF 자막 그래픽` video track, the partial styles match the preview, and the original caption track remains unchanged.

- [ ] **Step 4: Record limitations**

Report that the panel cannot read or write native caption range styles through the public API and that graphic subtitles are video clips rather than searchable caption items.
