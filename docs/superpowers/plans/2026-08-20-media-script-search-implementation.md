# Media Script Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an explicitly activated script-analysis workflow to the Photo/Media tab that generates sentence-level search terms, searches without changing the existing manual workflow, and visually recommends the closest candidates.

**Architecture:** Keep provider search and manual controls unchanged. A new pure `media-script-model.js` owns script sentence contracts, Codex prompts, validation, candidate sampling, and ranking normalization; `index.js` only coordinates opt-in UI state, existing provider search, thumbnail downloads, and Codex execution. Candidate thumbnails are attached to one bounded Codex run and rankings decorate the existing result cards without changing download, archive, edit, or timeline actions.

**Tech Stack:** Adobe CEP, vanilla HTML/CSS/JavaScript, Node.js built-in test runner, Codex CLI, Playwright Python harness.

---

### Task 1: Script analysis and ranking model

**Files:**
- Create: `client/media-script-model.js`
- Create: `tests/media-script-model.test.js`

- [ ] **Step 1: Write failing model tests**

Cover sentence splitting, exact source-sentence preservation, English query validation, invalid JSON rejection, provider-balanced candidate sampling, ranking prompt image-order mapping, and deterministic ranked output.

- [ ] **Step 2: Verify the tests fail for the missing module**

Run: `node --test tests/media-script-model.test.js`

Expected: FAIL because `client/media-script-model.js` does not exist.

- [ ] **Step 3: Implement the pure model**

Expose `splitScriptSentences`, `buildScriptAnalysisPrompt`, `validateScriptAnalysisOutput`, `selectVisualRankingCandidates`, `buildCandidateRankingPrompt`, `validateCandidateRankingOutput`, and `rankMediaResults` from a browser/CommonJS wrapper. Cap scripts, sentences, keywords, exclusions, candidates, and reason lengths at the model boundary.

- [ ] **Step 4: Verify model tests pass**

Run: `node --test tests/media-script-model.test.js`

Expected: PASS with zero failures.

### Task 2: Codex image attachment contract

**Files:**
- Modify: `client/codex-adapter.js`
- Create: `tests/media-script-codex.test.js`

- [ ] **Step 1: Write a failing adapter test**

Assert that `buildCodexExecArgs({ imagePaths: [...] })` emits one `--image` group before the stdin prompt marker while `buildCodexExecArgs({})` remains byte-for-byte compatible with existing calls.

- [ ] **Step 2: Verify the test fails because image paths are ignored**

Run: `node --test tests/media-script-codex.test.js`

Expected: FAIL on the missing `--image` arguments.

- [ ] **Step 3: Add bounded image-path support**

Normalize non-empty string paths, cap the attachment count to the media-script candidate limit, and append them before `-`. Do not alter sandbox, model, reasoning, approval, or output-file behavior.

- [ ] **Step 4: Verify adapter tests pass**

Run: `node --test tests/media-script-codex.test.js tests/ai-edit-panel.test.js`

Expected: PASS with zero failures.

### Task 3: Opt-in Media tab workflow

**Files:**
- Modify: `client/index.html`
- Modify: `client/index.js`
- Modify: `client/styles.css`
- Create: `tests/media-script-ui.test.js`

- [ ] **Step 1: Write failing UI contract tests**

Assert the new model loads before `index.js`, the script panel starts hidden, its toggle uses `aria-expanded`/`aria-controls`, the textarea and analysis button are independent of `searchMediaButton`, and the existing manual search IDs and handlers remain present.

- [ ] **Step 2: Verify the UI tests fail on missing controls**

Run: `node --test tests/media-script-ui.test.js`

Expected: FAIL because the opt-in panel and controller functions are absent.

- [ ] **Step 3: Add the hidden script workbench**

Add a secondary `대본으로 찾기` activation button, hidden textarea/analysis/status/result list, sentence cards, keyword buttons, and a `검색·추천` command. Reuse existing design tokens, 4px spacing rhythm, compact typography, primary-action treatment, native focus behavior, and responsive single-column rules.

- [ ] **Step 4: Coordinate analysis and sentence search**

Add isolated media-script state and handlers. Analysis runs only after the explicit analysis command. `검색·추천` copies the first sentence keyword into the existing search input, calls the unchanged provider search, downloads a provider-balanced set of thumbnails under the managed TF Agent data root, attaches them to one Codex run, validates scores, and renders the existing results in recommendation order with score/reason badges.

- [ ] **Step 5: Preserve manual search behavior**

Manual search, media type switching, provider filtering, pagination, archive mode, card/list display, edit, archive, source, and timeline actions continue to use their current functions. Any normal manual search clears only the transient script ranking, never the script analysis.

- [ ] **Step 6: Verify UI contract tests pass**

Run: `node --test tests/media-script-ui.test.js tests/media-search-model.test.js tests/panel-regressions.test.js`

Expected: PASS with zero failures.

### Task 4: Browser workflow and regression QA

**Files:**
- Create: `tests/media_script_search_ui_harness.py`
- Create: `.omo/evidence/media-script-search-20260820/*` through the harness only

- [ ] **Step 1: Write the browser scenario before implementation completion**

The harness opens the real `client/index.html`, confirms the script panel is hidden, confirms manual search remains usable, opens the script panel, injects a validated analysis fixture through the public model/controller seam, selects a sentence, renders ranked media fixtures, and checks recommendation score/reason plus card actions.

- [ ] **Step 2: Exercise responsive and accessibility states**

Capture 1280px, 768px, and 375px screenshots. Check no horizontal overflow, Korean text is not clipped, toggle state is announced, focus remains reachable, and loading/error/empty states render inside the script panel without replacing the manual search UI.

- [ ] **Step 3: Run targeted browser QA**

Run: `uv run tests/media_script_search_ui_harness.py`

Expected: exit 0 and screenshots/JSON evidence written beneath `.omo/evidence/media-script-search-20260820/`.

- [ ] **Step 4: Run the final regression set**

Run: `node --test tests/media-script-model.test.js tests/media-script-codex.test.js tests/media-script-ui.test.js tests/media-search-model.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js`

Expected: PASS with zero failures.

- [ ] **Step 5: Inspect the final working tree**

Run: `git status --short` and `git diff -- client/media-script-model.js client/codex-adapter.js client/index.html client/index.js client/styles.css tests/media-script-model.test.js tests/media-script-codex.test.js tests/media-script-ui.test.js tests/media_script_search_ui_harness.py`

Expected: only the requested feature changes in these paths; pre-existing unrelated edits remain untouched and uncommitted.
