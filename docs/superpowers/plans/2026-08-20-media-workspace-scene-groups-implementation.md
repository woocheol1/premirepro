# Media Workspace Scene Groups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve the current manual and sentence-level media workflows while adding an isolated script workspace that automatically groups adjacent sentences into scenes and lets users regroup them directly.

**Architecture:** Add a pure scene-group model beside the existing sentence analysis model, then let the panel controller own independent manual, sentence, and scene workflow state. The Photo/Media surface gets primary workspace tabs; the script workspace gets scene and legacy sentence result views so neither result surface pushes or overwrites the other.

**Tech Stack:** CEP HTML/CSS, ES5-compatible browser JavaScript, Node test runner, Python Playwright harness with `uv`.

---

## File map

- Create `client/media-script-scene-model.js`: validate automatic scene output and perform contiguous merge/split operations without DOM state.
- Modify `client/media-script-model.js`: request scene recommendations together with the existing sentence analysis while preserving the existing sentence schema.
- Modify `client/index.html`: add primary media workspace tabs and script result-view controls; load the scene model before `index.js`.
- Modify `client/index.js`: keep manual and sentence workflows intact, add isolated scene state, actions, rendering, and automatic scene search.
- Modify `client/styles.css`: token-backed tab, scene editor, selection, and responsive candidate layout styles.
- Modify `DESIGN.md`: document primary tab isolation and scene grouping behavior.
- Modify `tests/media-script-model.test.js`: lock scene-analysis validation and ranking input.
- Create `tests/media-script-scene-model.test.js`: lock contiguous grouping, replacement, splitting, and edited keywords.
- Modify `tests/media-script-ui.test.js`: lock workspace tab semantics and separate scene/sentence event paths.
- Modify `tests/media_script_search_ui_fixtures.py`: return deterministic automatic scene groups and scene ranking output.
- Modify `tests/media_script_search_ui_harness.py`: exercise both workspaces, auto search, direct grouping, split, retry, and responsive states.

### Task 1: Scene analysis contract

**Files:**
- Modify: `client/media-script-model.js`
- Test: `tests/media-script-model.test.js`

- [ ] **Step 1: Write the failing scene-output tests**

Add tests that pass three analyzed sentences and assert that validated output includes contiguous `scenes` covering every sentence exactly once. Add separate failures for missing coverage, duplicate sentence indexes, non-contiguous indexes, and a Korean keyword longer than three eojeol.

```js
assert.deepEqual(result.scenes[0].sentenceIndexes, [1, 2]);
assert.equal(result.scenes[0].keyword, "여행용 소분");
assert.throws(() => validate(outputWithGap, script), /모든 문장/);
assert.throws(() => validate(outputWithNonContiguousScene, script), /인접/);
```

- [ ] **Step 2: Run the model test and confirm RED**

Run: `node --test tests/media-script-model.test.js`

Expected: FAIL because `scenes` is not requested or validated.

- [ ] **Step 3: Extend the analysis prompt and validator**

Keep `sentences` unchanged and add this output contract:

```json
{"scenes":[{"index":1,"sentenceIndexes":[1,2],"visualIntent":"one concrete visible shot","keyword":"1-3 Korean words","exclude":[]}]}
```

Validate that scene indexes are ordered, every `sentenceIndexes` array contains adjacent integers, and the flattened indexes equal `1..sentenceCount` exactly once. Normalize each scene with joined source `text` for reuse by the current candidate ranking prompt.

- [ ] **Step 4: Run the model test and confirm GREEN**

Run: `node --test tests/media-script-model.test.js`

Expected: all tests PASS.

- [ ] **Step 5: Commit the model contract**

```bash
git add client/media-script-model.js tests/media-script-model.test.js
git commit -m "feat: add media script scene analysis contract"
```

### Task 2: Direct contiguous grouping model

**Files:**
- Create: `client/media-script-scene-model.js`
- Create: `tests/media-script-scene-model.test.js`

- [ ] **Step 1: Write failing merge and split tests**

Cover these behaviors using Given/When/Then blocks: selecting `[2, 3, 4]` creates one scene, selecting `[1, 3]` returns a Korean adjacency error, replacement preserves scenes outside the selected range, and splitting a merged scene creates one scene per original sentence.

```js
var result = model.groupSelectedSentences({
  sentences: sentences,
  scenes: scenes,
  selectedIndexes: [2, 3]
});
assert.deepEqual(result.scenes.map(scene => scene.sentenceIndexes), [[1], [2, 3], [4]]);
```

- [ ] **Step 2: Run the scene-model test and confirm RED**

Run: `node --test tests/media-script-scene-model.test.js`

Expected: FAIL because the scene model does not exist.

- [ ] **Step 3: Implement the pure scene model**

Expose an ES5-compatible frozen API with these operations:

```js
window.TFAgentMediaScriptSceneModel = {
  createScenes: createScenes,
  groupSelectedSentences: groupSelectedSentences,
  splitScene: splitScene,
  updateSceneKeyword: updateSceneKeyword
};
```

All operations return new scene arrays. Preserve candidate identity only for unchanged scenes; changed scene ranges receive a new stable range id such as `scene-2-4` and their workflow is reset by the controller.

- [ ] **Step 4: Run the scene-model test and confirm GREEN**

Run: `node --test tests/media-script-scene-model.test.js`

Expected: all tests PASS.

- [ ] **Step 5: Commit the pure model**

```bash
git add client/media-script-scene-model.js tests/media-script-scene-model.test.js
git commit -m "feat: add direct media scene grouping model"
```

### Task 3: Isolated workspace and result tabs

**Files:**
- Modify: `client/index.html`
- Modify: `client/styles.css`
- Modify: `client/index.js`
- Modify: `tests/media-script-ui.test.js`

- [ ] **Step 1: Write failing static UI tests**

Assert a `mediaWorkspaceTabs` tablist with `mediaManualWorkspaceTab` and `mediaScriptWorkspaceTab`, matching manual/script tabpanels, and a nested script result selector containing `장면 추천` and `문장별 찾기`. Assert that the old manual search button still calls `searchMedia(true)`.

```js
assert.match(html, /id="mediaManualWorkspaceTab"[^>]*role="tab"/);
assert.match(html, /id="mediaScriptWorkspacePanel"[^>]*role="tabpanel"[^>]*hidden/);
assert.match(js, /on\(els\.searchMediaButton, "click", function \(\) \{ searchMedia\(true\); \}\);/);
```

- [ ] **Step 2: Run the UI contract test and confirm RED**

Run: `node --test tests/media-script-ui.test.js`

Expected: FAIL because the primary workspace tabs do not exist.

- [ ] **Step 3: Implement semantic workspace tabs**

Move the existing search/archive toolbar and `mediaResultGrid` unchanged into the manual tabpanel. Move the existing script controls into the script tabpanel. Add `mediaWorkspaceMode: "manual"` and render only the active panel while preserving both state objects.

Inside the script panel, add a compact result-view tablist:

```html
<button role="tab" data-media-script-view="scenes" aria-selected="true">장면 추천</button>
<button role="tab" data-media-script-view="sentences" aria-selected="false">문장별 찾기</button>
```

The sentence view reuses the existing `mediaScriptResultList` and all existing sentence actions without changing their meaning.

- [ ] **Step 4: Add token-backed layout styles**

Use existing surface, border, cyan, accent, text, muted, spacing, and radius tokens. Primary tabs occupy one compact row above either workspace; inactive panels use the native `hidden` attribute. Do not set fixed page heights or absolute positioning.

- [ ] **Step 5: Run the UI contract test and confirm GREEN**

Run: `node --test tests/media-script-ui.test.js`

Expected: all tests PASS.

- [ ] **Step 6: Commit workspace isolation**

```bash
git add client/index.html client/styles.css client/index.js tests/media-script-ui.test.js
git commit -m "feat: isolate manual and script media workspaces"
```

### Task 4: Scene editor and independent workflows

**Files:**
- Modify: `client/index.js`
- Modify: `client/styles.css`
- Modify: `tests/media-script-ui.test.js`

- [ ] **Step 1: Write failing scene interaction contracts**

Lock dedicated handlers for sentence checkbox selection, `groupSelectedMediaScriptSentences`, `splitMediaScriptScene`, `updateMediaScriptSceneKeyword`, `searchMediaScriptScene`, and `selectMediaScriptSceneCandidate`. Assert these operate on `mediaScriptSceneWorkflows`, not `mediaScriptSentenceWorkflows`.

- [ ] **Step 2: Run the UI contract test and confirm RED**

Run: `node --test tests/media-script-ui.test.js`

Expected: FAIL because scene handlers and state do not exist.

- [ ] **Step 3: Render the scene editor**

Render a compact selectable sentence strip above scene cards. `선택 문장 묶기` is enabled only for two or more selected adjacent sentences. Each scene card displays its sentence range, combined narration, editable Korean keyword, `분리`, `다시 찾기`, its own progress, candidates, and one selected candidate.

- [ ] **Step 4: Preserve unchanged scene workflows**

Key workflows by stable scene range id. When grouping or splitting, reuse workflow objects for unchanged ids and initialize only new ids. Never mutate `mediaScriptSentenceWorkflows` from scene handlers.

- [ ] **Step 5: Run the UI contract test and confirm GREEN**

Run: `node --test tests/media-script-ui.test.js`

Expected: all tests PASS.

- [ ] **Step 6: Commit scene editing**

```bash
git add client/index.js client/styles.css tests/media-script-ui.test.js
git commit -m "feat: add editable media script scene groups"
```

### Task 5: Automatic scene search and retry isolation

**Files:**
- Modify: `client/index.js`
- Modify: `tests/media-script-ui.test.js`

- [ ] **Step 1: Write failing automatic-search contracts**

Assert analysis creates scene workflows and awaits `searchAllMediaScriptScenes()`. Assert scene search uses the scene keyword and combined narration, stores four candidates in only the owning scene, continues after one failed scene, and does not mutate the manual result grid or sentence workflows.

- [ ] **Step 2: Run the UI contract test and confirm RED**

Run: `node --test tests/media-script-ui.test.js`

Expected: FAIL because scene search is not wired.

- [ ] **Step 3: Add the automatic scene pipeline**

After validated analysis, create scene state and search scenes sequentially. Reuse the existing provider search, thumbnail preparation, Codex pixel ranking, and four-candidate limit through a scene-specific orchestration path. Use actual stage counts for analysis, scene creation, provider search, thumbnail preparation, and comparison.

- [ ] **Step 4: Add isolated retry behavior**

On failure, set only the owning scene workflow to `error`, retain its previous candidates and selected candidate, render `재시도`, and continue the batch. Edited keywords reset only the edited scene's error/progress state.

- [ ] **Step 5: Run targeted JavaScript tests and confirm GREEN**

Run: `node --test tests/media-script-model.test.js tests/media-script-scene-model.test.js tests/media-script-ui.test.js tests/media-search-model.test.js`

Expected: all tests PASS.

- [ ] **Step 6: Commit scene search**

```bash
git add client/index.js tests/media-script-ui.test.js
git commit -m "feat: search media candidates by script scene"
```

### Task 6: Browser QA and design contract

**Files:**
- Modify: `tests/media_script_search_ui_fixtures.py`
- Modify: `tests/media_script_search_ui_harness.py`
- Modify: `DESIGN.md`

- [ ] **Step 1: Extend deterministic browser fixtures**

Return automatic scenes `[[1,2],[3]]`, four provider clips per search, and ordered pixel-ranking output without relying on network credentials.

- [ ] **Step 2: Add failing end-to-end scenarios**

In a real Playwright Chromium session, assert:

1. General search is the default and retains the current result geometry.
2. Script workspace hides the manual grid.
3. Analysis automatically creates scenes and candidates.
4. Selecting adjacent sentences and grouping them changes only the affected scene list.
5. Splitting restores sentence scenes.
6. Edited keyword causes only one scene request.
7. Scene and legacy sentence selections remain independent.
8. Workspace tab round trips preserve both result sets.
9. A failed scene retry preserves other and previous candidates.
10. 1280/768/375 widths render 4/2/1 candidate columns with no horizontal overflow.

- [ ] **Step 3: Run the browser harness and confirm RED**

Run: `uv run tests/media_script_search_ui_harness.py`

Expected: FAIL at the first missing workspace or scene assertion.

- [ ] **Step 4: Complete responsive states and DESIGN.md**

Add the primary workspace tab, scene editor, candidate layout, focus, loading, empty, selected, and error contracts to `DESIGN.md`. Fix only failures caused by this feature.

- [ ] **Step 5: Run all targeted checks**

```bash
node --check client/media-script-model.js
node --check client/media-script-scene-model.js
node --check client/index.js
node --test tests/media-script-model.test.js tests/media-script-scene-model.test.js tests/media-script-ui.test.js tests/media-search-model.test.js
uvx ruff check tests/media_script_search_ui_fixtures.py tests/media_script_search_ui_harness.py
uv run tests/media_script_search_ui_harness.py
git diff --check
```

Expected: every command exits 0 and screenshots exist for 1280, 768, 375, loading, selected, and error states.

- [ ] **Step 6: Run the full panel regression suite**

Run: `node --test tests/panel-regressions.test.js`

Expected: no new failures; any previously recorded unrelated failures remain named and untouched.

- [ ] **Step 7: Commit QA and documentation**

```bash
git add DESIGN.md tests/media_script_search_ui_fixtures.py tests/media_script_search_ui_harness.py
git commit -m "test: cover media scene grouping workflow"
```

