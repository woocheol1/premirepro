# Library Search Scope Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persisted Library search-scope popover whose default searches the open folder and all descendants while retaining an explicit current-folder option.

**Architecture:** Keep normal folder browsing backed by `state.libraryAssets` and add a separate descendant-search cache keyed by the open folder path. The existing synchronous recursive walker fills that cache only when a descendant query needs it; input changes reuse the cache, while navigation and refresh invalidate it. The visible control follows the existing anchored popover pattern and stores its choice in Library local view settings.

**Tech Stack:** CEP HTML/CSS, browser-compatible ES5-style JavaScript, Node filesystem access inside CEP, Node built-in test runner, Playwright browser QA.

---

### Task 1: Lock the search-scope contract

**Files:**
- Modify: `tests/panel-regressions.test.js`
- Create: `tests/library_search_scope_ui_harness.py`

- [ ] **Step 1: Write the failing contract test**

Add a test that asserts `client/index.html` contains `librarySearchScopeButton`, a hidden `librarySearchScopeMenu`, and two `menuitemradio` choices with `data-library-search-scope="descendants"` and `"current"`. Assert `client/index.js` defaults `librarySearchScope` to `"descendants"`, persists `searchScope` through `libraryViewSettingsPayload()`, chooses recursive results only for a non-empty descendant query, and installs Escape/outside-click handlers.

- [ ] **Step 2: Run the focused test and confirm the feature is absent**

Run: `node --test --test-name-pattern="library search scope" tests/panel-regressions.test.js`

Expected: FAIL because the scope button, state, and handlers do not exist.

- [ ] **Step 3: Add a browser QA scenario**

The harness must open the dev preview, select the Library tool, inject a current-folder asset and a nested-only recursive asset through the harness state, then assert:

```python
expect(page.locator("#librarySearchScopeButton")).to_have_text("하위 폴더 전체")
page.locator("#librarySearchInput").fill("nested")
expect(page.locator("#libraryAssetGrid")).to_contain_text("nested-only.mp4")
page.locator("#librarySearchScopeButton").click()
page.locator('[data-library-search-scope="current"]').click()
expect(page.locator("#libraryAssetGrid")).not_to_contain_text("nested-only.mp4")
```

It must also record screenshots at 375px and 768px widths and verify Escape, outside-click dismissal, and local-storage persistence after reload.

### Task 2: Add the anchored two-choice scope control

**Files:**
- Modify: `client/index.html:861-866`
- Modify: `client/styles.css:12133-12175`
- Modify: `DESIGN.md:67-75`

- [ ] **Step 1: Add accessible control markup**

Wrap the input and scope button in `.library-search-control`. The visible button uses `aria-haspopup="menu"`, `aria-expanded="false"`, and `aria-controls="librarySearchScopeMenu"`. The absolutely positioned menu contains the two mutually exclusive buttons and starts with `hidden`.

- [ ] **Step 2: Style the compact anchored menu**

Use existing `--surface`, `--surface-3`, `--line-strong`, `--accent`, `--text`, `--muted`, `--shadow`, and `--z-popover` tokens. Keep the trigger/input on one row where possible, stack the two menu choices vertically, and mark the active choice with an inset accent outline. At 620px and below, keep the search group within the toolbar width without document overflow.

- [ ] **Step 3: Document the component contract**

Add a Library component bullet to `DESIGN.md` covering the single trigger, two-option popover, descendant default, persistent selection, and no-query current-folder browsing behavior.

### Task 3: Persist selection and drive the recursive cache

**Files:**
- Modify: `client/index.js:242-275`
- Modify: `client/index.js:1360-1382`
- Modify: `client/index.js:2709-2732`
- Modify: `client/index.js:11450-11700`
- Modify: `client/index.js:12369-12510`
- Modify: `client/index.js:12852-12962`
- Modify: `client/index.js:13145-13400`

- [ ] **Step 1: Add state and persistence**

Add `librarySearchScope: "descendants"`, `librarySearchAssets: []`, `librarySearchPath: ""`, `librarySearchTimer: 0`, and `librarySearchMenuOpen: false`. Normalize persisted values with:

```js
function librarySearchScopeValue(value) {
  return value === "current" ? "current" : "descendants";
}
```

Read `stored.searchScope` in `loadLibraryViewSettings()` and write `searchScope` in `libraryViewSettingsPayload()`.

- [ ] **Step 2: Implement menu state and keyboard dismissal**

Add `renderLibrarySearchScope()`, `toggleLibrarySearchScopeMenu()`, `setLibrarySearchScope(scope)`, `handleLibrarySearchScopeKeydown(event)`, and `handleLibrarySearchScopeOutsidePointer(event)`. Choosing an item resets the page and selection, saves view settings, updates ARIA/text, closes the menu, and schedules a scan when the active query needs descendants.

- [ ] **Step 3: Add cache invalidation and deferred recursive scan**

Add `clearLibrarySearchAssets()`, `scheduleLibrarySearchAssets()`, and `refreshLibrarySearchAssets()`. The scan walks from `state.libraryCurrentPath`, sorts results, records the normalized path key, updates extension options, and renders. Folder connection, source switching, folder navigation, and explicit refresh call the invalidator. Search input uses a short timer so composition/input bursts do not trigger repeated filesystem walks.

- [ ] **Step 4: Select the correct filtering source**

Update `currentLibraryAssetSource()` so favorites keep priority, a non-empty descendant query uses the valid recursive cache, and every other state uses `state.libraryAssets`. A query with zero recursive matches must render the existing “조건에 맞는 항목이 없습니다” state instead of claiming the folder is empty.

- [ ] **Step 5: Run focused tests**

Run: `node --test --test-name-pattern="library search|library catalog" tests/panel-regressions.test.js`

Expected: PASS.

### Task 4: Verify the complete surface

**Files:**
- Verify: `client/index.html`
- Verify: `client/index.js`
- Verify: `client/styles.css`
- Evidence: `.omo/evidence/library-search-scope-20260821/`

- [ ] **Step 1: Run all relevant Library tests**

Run: `node --test tests/library-*.test.js tests/panel-regressions.test.js`

Expected: all tests pass; any unrelated pre-existing failure is recorded with its exact test name.

- [ ] **Step 2: Run browser QA**

Run `powershell -File .\start-dev-preview.ps1 -Serve -NoBrowser -Port 4173`, then run `uv run tests/library_search_scope_ui_harness.py --url http://127.0.0.1:4173/index.html --evidence-dir .omo/evidence/library-search-scope-20260821 --headless`.

Expected: exit 0, screenshots show the menu and both result scopes at 375px and 768px, and browser event output contains no console or page errors.

- [ ] **Step 3: Review changed files**

Check changed-file diffs, pure line counts, single-responsibility boundaries, accessibility attributes, and the absence of `@ts-ignore`, `@ts-expect-error`, broad filesystem deletion, or machine-specific paths.
