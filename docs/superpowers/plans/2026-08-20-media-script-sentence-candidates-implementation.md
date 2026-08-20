# Media Script Sentence Candidates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn each analyzed narration sentence into one short Korean stock-media keyword, independently retrieve and visually rank four real candidates, and let the user select one candidate per sentence with observable progress.

**Architecture:** Keep the existing manual media search untouched. `media-script-model.js` owns strict analysis/ranking contracts, while `index.js` owns a parallel sentence-workflow state that searches providers without replacing the manual result grid. Sentence cards render their own candidate lists and selection state; the existing Codex image comparison remains the final relevance gate.

**Tech Stack:** Premiere CEP HTML/CSS/ES5-compatible JavaScript, Node test runner, Codex CLI adapter, Pexels/Pixabay/Unsplash provider adapters, Playwright Python harness via `uv`.

---

### Task 1: Singular short Korean keyword contract

**Files:**
- Modify: `client/media-script-model.js`
- Modify: `tests/media-script-model.test.js`

- [ ] **Step 1: Write failing model tests**

Assert that the prompt requests exactly one Korean 1–3 eojeol `keyword`, validation returns a singular string, rejects four-eojeol phrases, and preserves sentence order.

- [ ] **Step 2: Run the focused model test**

Run: `node --test tests/media-script-model.test.js`
Expected: FAIL because the current contract returns `keywords[]` and accepts long phrases.

- [ ] **Step 3: Implement the singular keyword boundary**

Replace the `keywords` array schema with `keyword`, add a Korean 1–3 eojeol boundary, and update the ranking prompt to include the singular search term.

- [ ] **Step 4: Re-run the focused model test**

Run: `node --test tests/media-script-model.test.js`
Expected: PASS.

### Task 2: Sentence workflow state and real progress

**Files:**
- Modify: `client/index.html`
- Modify: `client/index.js`
- Modify: `tests/media-script-ui.test.js`

- [ ] **Step 1: Write failing UI contract tests**

Assert that the panel exposes one progress element, an `전체 클립 찾기` action, non-button keyword output, and per-sentence candidate selection hooks while the existing manual search handler remains unchanged.

- [ ] **Step 2: Run the focused UI test**

Run: `node --test tests/media-script-ui.test.js`
Expected: FAIL because progress, whole-script search, and candidate selection do not exist.

- [ ] **Step 3: Add explicit progress and isolated workflow state**

Add `mediaScriptProgressCurrent`, `mediaScriptProgressTotal`, `mediaScriptProgressLabel`, and `mediaScriptSentenceWorkflows`. Initialize one workflow per analyzed sentence with `idle`, empty candidates, and no selection.

- [ ] **Step 4: Render actual analysis stages**

Drive the progress element through `1/3 문장 분리`, `2/3 Codex 검색 키워드 생성`, and `3/3 분석 결과 검증`. Keep the completed state visible until a new operation starts.

- [ ] **Step 5: Re-run the focused UI test**

Run: `node --test tests/media-script-ui.test.js`
Expected: PASS.

### Task 3: Per-sentence provider search and visual shortlist

**Files:**
- Modify: `client/index.js`
- Modify: `tests/media-script-ui.test.js`
- Modify: `tests/media-script-model.test.js`

- [ ] **Step 1: Write failing workflow tests**

Assert that keyword chips no longer dispatch raw manual search, individual search updates only one sentence workflow, full search processes sentences sequentially, and every ready workflow keeps at most four ranked candidates.

- [ ] **Step 2: Run the focused tests**

Run: `node --test tests/media-script-model.test.js tests/media-script-ui.test.js`
Expected: FAIL on the old global-result search path.

- [ ] **Step 3: Implement isolated sentence search**

For one sentence, call every enabled provider supported by the current media type using the sentence keyword and the provider's Korean locale (`ko-KR` for Pexels, `ko` for Pixabay), deduplicate results, select up to nine provider-balanced thumbnail candidates, attach those thumbnails to Codex, rank them, and store only the top four in that sentence workflow.

- [ ] **Step 4: Implement sequential whole-script search**

Process sentence workflows one at a time. Show overall `문장 n/total` progress and per-sentence stages `공급자 검색`, `후보 정리`, `썸네일 준비`, `화면 비교`. Catch errors per sentence so later sentences continue.

- [ ] **Step 5: Re-run focused tests**

Run: `node --test tests/media-script-model.test.js tests/media-script-ui.test.js tests/media-script-codex.test.js tests/media-search-model.test.js`
Expected: PASS.

### Task 4: Candidate boards and direct user selection

**Files:**
- Modify: `client/index.js`
- Modify: `client/styles.css`
- Modify: `tests/media-script-ui.test.js`

- [ ] **Step 1: Write failing candidate rendering tests**

Assert that each sentence owns a candidate region, every candidate exposes score and Korean reason, and selection uses sentence and candidate indices without mutating another sentence.

- [ ] **Step 2: Run the focused UI test**

Run: `node --test tests/media-script-ui.test.js`
Expected: FAIL because sentence-local candidate boards do not exist.

- [ ] **Step 3: Render four sentence-local candidates**

Render compact real thumbnail cards below the owning sentence. Add a dedicated `선택` action, selected styling, `선택됨` state, accessible pressed state, and a separate source action.

- [ ] **Step 4: Add responsive token-backed styling**

Use the existing surface, line, cyan, accent, green, text, and muted tokens. Render four columns on wide panels, two columns on medium panels, and one column on narrow panels; keep Korean copy word-safe and candidate lists scrollable.

- [ ] **Step 5: Re-run the focused UI test**

Run: `node --test tests/media-script-ui.test.js`
Expected: PASS.

### Task 5: Browser workflow and regression gate

**Files:**
- Modify: `tests/media_script_search_ui_harness.py`
- Update evidence: `.omo/evidence/media-script-search-20260820/`

- [ ] **Step 1: Extend the browser scenario**

Use the real panel DOM with HTTP fakes at the provider and Codex boundaries. Assert one keyword per sentence, observable analysis progress, individual search isolation, full sequential search, four candidates per sentence, independent selection, source action, error recovery, and unchanged manual search.

- [ ] **Step 2: Run the browser scenario**

Run: `uv run tests/media_script_search_ui_harness.py`
Expected: PASS with screenshots at 1280, 768, and 375 widths.

- [ ] **Step 3: Run JavaScript syntax and targeted regression tests**

Run: `node --check client/index.js && node --check client/media-script-model.js && node --test tests/media-script-model.test.js tests/media-script-codex.test.js tests/media-script-ui.test.js tests/media-search-model.test.js tests/ai-edit-panel.test.js`
Expected: all targeted tests PASS.

- [ ] **Step 4: Run panel regression and classify unrelated failures**

Run: `node --test tests/panel-regressions.test.js`
Expected: new media-search contracts PASS; any failures outside the media-script scope are reported without modifying unrelated user work.

- [ ] **Step 5: Inspect the actual responsive artifact**

Verify loading, ready, selected, partial-error, and manual-search states at 1280, 768, and 375 pixels. Confirm no horizontal document overflow and that selected candidates remain visible and keyboard operable.
