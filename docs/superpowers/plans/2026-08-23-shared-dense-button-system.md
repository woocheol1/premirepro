# Shared Dense Button System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply one Analysis-style compact button hierarchy to Folder Organization, Audio, Photo/Media, Frame AI, and Paste without changing their behavior.

**Architecture:** Add one opt-in `client/button-system.css` loaded after feature CSS, then assign semantic `.tf-button-*` roles only to true command controls. Preserve card buttons and list-row geometry by excluding them from the shared baseline. Protect the contract with a dedicated Node test and the existing real-Chrome harnesses for each surface.

**Tech Stack:** Vanilla HTML/CSS/JavaScript, Node test runner, Python Playwright harnesses using Chrome stable.

---

### Task 1: Define the shared contract before implementation

**Files:**
- Create: `tests/shared-button-system.test.js`

- [ ] **Step 1: Add the failing shared contract**

Create the test with these exact assertions:

```js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
const design = fs.readFileSync(path.join(repoRoot, "DESIGN.md"), "utf8");
const buttonCssPath = path.join(repoRoot, "client", "button-system.css");

function assertButtonClasses(id, classes) {
  const match = html.match(new RegExp(`id="${id}"[^>]*class="([^"]*)"`));
  assert.ok(match, `${id} button class contract is missing`);
  for (const className of classes) assert.ok(match[1].split(/\s+/).includes(className), `${id} is missing ${className}`);
}

test("shared dense button stylesheet exposes token-backed roles", () => {
  assert.equal(fs.existsSync(buttonCssPath), true);
  const css = fs.readFileSync(buttonCssPath, "utf8");
  assert.match(html, /button-system\.css\?v=20260823-1/);
  assert.match(css, /--tf-button-height:\s*30px/);
  assert.match(css, /--tf-button-compact-height:\s*28px/);
  assert.match(css, /--tf-button-motion-fast:\s*140ms/);
  for (const role of ["segment", "input", "input-primary", "primary", "followup", "secondary", "danger", "icon"]) {
    assert.match(css, new RegExp(`\\.tf-button-${role}`));
  }
  assert.match(css, /\.tf-button:focus-visible/);
  assert.match(design, /Shared dense command buttons/);
});

test("folder and audio commands opt into semantic button roles", () => {
  assertButtonClasses("openUtilityOrganizationMethodButton", ["tf-button", "tf-button-secondary"]);
  assertButtonClasses("scanUtilityProjectButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("utilityFolderCriteriaTabButton", ["tf-button", "tf-button-segment"]);
  assertButtonClasses("previewUtilityOrganizationButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("applyUtilityOrganizationButton", ["tf-button", "tf-button-danger"]);
  assertButtonClasses("refreshAudioSequencesButton", ["tf-button", "tf-button-secondary"]);
  assertButtonClasses("applyAudioSequenceButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("applyAudioSpeedPitchButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("toggleAudioPitchGuideButton", ["tf-button", "tf-button-secondary"]);
});

test("Frame AI, media, and Paste commands use shared roles without flattening cards", () => {
  assertButtonClasses("addFrameAiReferenceButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("generateFrameAiImageButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("captureFrameAiSourceButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("addFrameAiImageButton", ["tf-button", "tf-button-followup"]);
  assertButtonClasses("mediaManualWorkspaceTab", ["tf-button", "tf-button-segment"]);
  assertButtonClasses("searchMediaButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("mediaCardViewButton", ["tf-button", "tf-button-segment"]);
  assertButtonClasses("refreshPasteImageCandidatesButton", ["tf-button", "tf-button-input"]);
  assertButtonClasses("addSelectedPasteImageButton", ["tf-button", "tf-button-primary"]);
  assert.match(js, /frame-ai-reference-remove tf-button tf-button-secondary tf-button-icon/);
  assert.match(js, /paste-image-candidate-preview tf-button tf-button-secondary tf-button-compact/);
  assert.match(js, /media-archive-add-button tf-button tf-button-followup/);
  assert.match(js, /tf-button tf-button-input-primary/);
  assert.doesNotMatch(js, /frame-ai-result-option tf-button/);
});
```

- [ ] **Step 2: Verify RED**

Run:

```powershell
node --test tests/shared-button-system.test.js
```

Expected: FAIL because `client/button-system.css` and the `.tf-button-*` role classes do not exist.

- [ ] **Step 3: Keep the test uncommitted**

Do not commit; the branch contains unrelated user changes and no commit was requested.

### Task 2: Create the shared CSS and style Folder Organization and Audio

**Files:**
- Create: `client/button-system.css`
- Modify: `client/index.html:8-50,500-710,2629-2640`
- Modify: `client/index.js:17230-17285`
- Modify: `DESIGN.md:20-55`

- [ ] **Step 1: Load the new stylesheet last**

Add after `cutout.css`:

```html
<link rel="stylesheet" href="./button-system.css?v=20260823-1" />
```

- [ ] **Step 2: Create the token-backed role stylesheet**

Create `client/button-system.css`:

```css
:root {
  --tf-button-space-1: 4px;
  --tf-button-space-2: 6px;
  --tf-button-space-3: 8px;
  --tf-button-space-4: 10px;
  --tf-button-height: 30px;
  --tf-button-compact-height: 28px;
  --tf-button-radius-compact: 4px;
  --tf-button-radius-control: 6px;
  --tf-button-radius-panel: 8px;
  --tf-button-font-control: 10.5px;
  --tf-button-motion-fast: 140ms;
  --tf-button-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}

button.tf-button {
  box-sizing: border-box;
  min-height: var(--tf-button-height) !important;
  height: var(--tf-button-height);
  padding: 0 var(--tf-button-space-4);
  border: 1px solid var(--line-strong);
  border-radius: var(--tf-button-radius-control);
  background: var(--surface);
  color: var(--text);
  font-size: var(--tf-button-font-control);
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
  word-break: keep-all;
  transition: background-color var(--tf-button-motion-fast) var(--tf-button-ease-out),
    border-color var(--tf-button-motion-fast) var(--tf-button-ease-out),
    color var(--tf-button-motion-fast) var(--tf-button-ease-out),
    transform var(--tf-button-motion-fast) var(--tf-button-ease-out);
}

button.tf-button-compact {
  min-height: var(--tf-button-compact-height) !important;
  height: var(--tf-button-compact-height);
  padding-inline: var(--tf-button-space-3);
}

button.tf-button-segment { border-color: transparent; background: transparent; color: var(--muted); }
button.tf-button-segment.active,
button.tf-button-segment[aria-selected="true"],
button.tf-button-segment[aria-pressed="true"] { border-color: var(--accent); background: var(--surface-2); color: var(--text); }
button.tf-button-input { background: var(--surface-2); color: var(--text); }
button.tf-button-input-primary { border-color: var(--accent); background: var(--surface-2); color: var(--text); }
button.tf-button-primary { min-height: var(--tf-button-height) !important; border-color: var(--accent) !important; background: var(--surface-2) !important; color: var(--text) !important; }
button.tf-button-followup { border-color: var(--cyan); background: var(--surface-2); color: var(--cyan); }
button.tf-button-secondary { border-color: var(--line-strong); background: var(--surface); color: var(--muted); }
button.tf-button-danger { border-color: var(--danger); background: var(--surface); color: var(--danger); }
button.tf-button-icon { width: var(--tf-button-height); padding: 0; }

button.tf-button:not(:disabled):hover { border-color: var(--line-strong); background: var(--surface-3); color: var(--text); }
button.tf-button-input-primary:not(:disabled):hover,
button.tf-button-primary:not(:disabled):hover,
button.tf-button-segment.active:not(:disabled):hover,
button.tf-button-segment[aria-selected="true"]:not(:disabled):hover,
button.tf-button-segment[aria-pressed="true"]:not(:disabled):hover { border-color: var(--accent) !important; background: var(--surface-3) !important; }
button.tf-button-followup:not(:disabled):hover { border-color: var(--cyan); color: var(--cyan); }
button.tf-button-danger:not(:disabled):hover { border-color: var(--danger); color: var(--danger); }
button.tf-button:focus-visible { outline: 1px solid var(--cyan) !important; outline-offset: 2px; }
button.tf-button:disabled { cursor: not-allowed; opacity: 0.5; }

.utility-folder-panel .utility-actions button.tf-button {
  min-height: var(--tf-button-height) !important;
  height: var(--tf-button-height);
}

@media (prefers-reduced-motion: reduce) {
  button.tf-button { transition-duration: 0.01ms; }
}
```

- [ ] **Step 3: Add the design-system contract**

Add this component rule to `DESIGN.md`:

```markdown
- Shared dense command buttons use `.tf-button` with opt-in semantic roles. They reuse the Analysis 4/6/8/10px rhythm, 28/30px heights, 4/6/8px radii, 10.5px control type, and 140ms ease-out motion. Segment, input, primary, cyan follow-up, quiet secondary, and danger roles preserve workflow meaning; card-shaped buttons and list rows never inherit the compact command geometry.
```

- [ ] **Step 4: Assign Folder Organization roles**

Apply these class values without changing IDs or order:

```text
openUtilityOrganizationMethodButton = tf-button tf-button-secondary tf-button-compact
scanUtilityProjectButton = secondary-action tf-button tf-button-input tf-button-input-primary
utilityFolderCriteriaTabButton = utility-folder-tab active tf-button tf-button-segment tf-button-compact
utilityFolderPreviewTabButton = utility-folder-tab tf-button tf-button-segment tf-button-compact
previewUtilityOrganizationButton = primary-action tf-button tf-button-primary
utilityCreatedFoldersPreviewTabButton = utility-preview-tab active tf-button tf-button-segment tf-button-compact
utilityPlannedMovesPreviewTabButton = utility-preview-tab tf-button tf-button-segment tf-button-compact
applyUtilityOrganizationButton = danger-outline-action tf-button tf-button-danger
closeUtilityOrganizationMethodButton = tf-button tf-button-secondary tf-button-compact
```

In `showUtilityApplyConfirmModal`, set:

```js
cancelButton.className = "tf-button tf-button-secondary";
applyButton.className = "danger-outline-action tf-button tf-button-danger";
```

- [ ] **Step 5: Assign Audio roles**

```text
refreshAudioSequencesButton = secondary tf-button tf-button-secondary
applyAudioSequenceButton = tf-button tf-button-input tf-button-input-primary
each .audio-speed-preset = audio-speed-preset tf-button tf-button-segment tf-button-compact
applyAudioSpeedPitchButton = primary-action tf-button tf-button-primary
audioPitchCopyButton = audio-pitch-guide-expanded-action tf-button tf-button-secondary tf-button-compact
toggleAudioPitchGuideButton = tf-button tf-button-secondary tf-button-compact
```

- [ ] **Step 6: Run the contract and existing utility browser harness**

```powershell
node --test tests/shared-button-system.test.js
uv run tests/utility_folder_ui_harness.py
```

Expected: the utility harness exits 0; the shared contract still fails only for Frame AI, Media, and Paste roles not yet assigned.

### Task 3: Style Frame AI and Paste commands

**Files:**
- Modify: `client/index.html:205-285,2715-2760`
- Modify: `client/index.js:9882-9910,16666-16690`
- Modify: `client/button-system.css`

- [ ] **Step 1: Assign Frame AI static roles**

```text
addFrameAiReferenceButton = tf-button tf-button-input tf-button-input-primary
generateFrameAiImageButton = frame-ai-generate-button tf-button tf-button-primary
frameAiSourcePreviewButton = frame-ai-preview-zoom tf-button tf-button-secondary tf-button-compact
frameAiGeneratedPreviewButton = frame-ai-preview-zoom tf-button tf-button-secondary tf-button-compact
captureFrameAiSourceButton = tf-button tf-button-input tf-button-input-primary
addFrameAiImageButton = tf-button tf-button-followup
```

Remove `primary-action` from `captureFrameAiSourceButton`; capture is an input command, not the generation command.

- [ ] **Step 2: Assign Frame AI dynamic roles without touching result cards**

Change only the remove control:

```js
remove.className = "frame-ai-reference-remove tf-button tf-button-secondary tf-button-icon";
```

Keep `frame-ai-result-option` unchanged because it is a selectable image card.

- [ ] **Step 3: Assign Paste modal roles**

```text
closePasteImageModalButton = paste-image-modal-close tf-button tf-button-secondary tf-button-compact
refreshPasteImageCandidatesButton = tf-button tf-button-input
addSelectedPasteImageButton = primary-action tf-button tf-button-primary
closePasteImagePreviewButton = paste-image-modal-close tf-button tf-button-secondary tf-button-compact
```

Change the dynamic candidate action:

```js
previewButton.className = "paste-image-candidate-preview tf-button tf-button-secondary tf-button-compact";
```

- [ ] **Step 4: Tokenize the Paste sidebar special state**

Append to `button-system.css`:

```css
.paste-action-button { border-color: var(--line); }
.paste-action-button .tool-nav-icon { background: var(--surface-2); color: var(--green); }
.paste-action-button:hover { border-color: var(--line-strong); }
.paste-action-button.paste-action-running { border-color: var(--accent); background: var(--surface-2); }
```

These later rules replace the earlier raw rgba visual result without changing state classes.

- [ ] **Step 5: Run Frame AI and Paste checks**

```powershell
node --test tests/shared-button-system.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js
uv run tests/subtitle_frame_ai_ui_harness.py
uv run tests/paste_ui_harness.py
```

Expected: shared and Frame/Paste contracts pass. If the broad panel test retains unrelated baseline failures, record them without editing those features.

### Task 4: Style Photo/Media and dynamic card actions

**Files:**
- Modify: `client/index.html:2130-2225`
- Modify: `client/index.js:4368-4425`
- Modify: `client/button-system.css`

- [ ] **Step 1: Assign workspace and manual-search roles**

```text
mediaManualWorkspaceTab = tf-button tf-button-segment tf-button-compact
mediaSentenceWorkspaceTab = tf-button tf-button-segment tf-button-compact
mediaSearchViewButton = media-view-button active tf-button tf-button-segment tf-button-compact
mediaArchiveViewButton = media-view-button tf-button tf-button-segment tf-button-compact
each .media-type-button = existing classes + tf-button tf-button-segment tf-button-compact
each #mediaOrientationFilter button = tf-button tf-button-segment tf-button-compact
searchMediaButton = primary-action media-search-button tf-button tf-button-primary
mediaLoadMoreButton = tf-button tf-button-secondary
mediaCardViewButton = tf-button tf-button-segment tf-button-compact
mediaListViewButton = tf-button tf-button-segment tf-button-compact
```

- [ ] **Step 2: Assign sentence-search roles**

```text
searchSentenceClipsButton = primary-action sentence-clip-search-button tf-button tf-button-primary
each [data-sentence-clip-type] = existing classes + tf-button tf-button-segment tf-button-compact
each [data-sentence-clip-orientation-choice] = tf-button tf-button-segment tf-button-compact
```

- [ ] **Step 3: Assign dynamic media card command roles**

In the media card renderer:

```js
addButton.className = "tf-button tf-button-input tf-button-input-primary";
archiveButton.className = "media-archive-add-button tf-button tf-button-followup";
archiveRemoveButton.className = "media-archive-remove-button tf-button tf-button-danger";
editButton.className = "tf-button tf-button-secondary";
sourceButton.className = "tf-button tf-button-secondary";
```

Do not add `.tf-button` to `.media-card`, hover media, seek range controls, or list rows.

- [ ] **Step 4: Run media contracts and Chrome harnesses**

```powershell
node --test tests/shared-button-system.test.js tests/sentence-clip-ui.test.js
uv run tests/media_search_hover_ui_harness.py
uv run tests/media_archive_remove_ui_harness.py
```

Expected: all commands exit 0, card/list state persists, video/GIF hover playback still works, and 1280/768/375 layouts have no document overflow.

### Task 5: Add cross-surface browser assertions and perform visual QA

**Files:**
- Modify: `tests/utility_folder_ui_harness.py`
- Modify: `tests/subtitle_frame_ai_ui_harness.py`
- Modify: `tests/media_search_hover_ui_harness.py`
- Modify: `tests/paste_ui_harness.py`

- [ ] **Step 1: Add one reusable assertion per harness**

Each helper must inspect its own page and assert:

```python
def assert_dense_button(button) -> None:
    metrics = button.evaluate(
        "node=>{const css=getComputedStyle(node);return {height:parseFloat(css.height),outline:css.outlineStyle,opacity:parseFloat(css.opacity)}}"
    )
    assert 28 <= metrics["height"] <= 30, metrics
```

Use surface-specific selectors so card buttons are not included accidentally:

```text
utility: #scanUtilityProjectButton, #previewUtilityOrganizationButton, #applyAudioSpeedPitchButton
Frame AI: #addFrameAiReferenceButton, #generateFrameAiImageButton, #captureFrameAiSourceButton, #addFrameAiImageButton
media: #mediaSearchViewButton, #searchMediaButton, #mediaCardViewButton, .media-card-actions .tf-button
Paste: #closePasteImageModalButton, #refreshPasteImageCandidatesButton, #addSelectedPasteImageButton, .paste-image-candidate-preview
```

- [ ] **Step 2: Verify selected, hover, focus, and disabled states**

For each surface:

- selected segment background differs from an unselected peer;
- enabled neutral/input button background changes after hover and a 180ms wait;
- a focused `.tf-button` has a non-none outline at least 1px wide;
- a disabled primary/follow-up retains opacity below 1 and does not gain hover emphasis.

- [ ] **Step 3: Capture and inspect 1280/768/375 screenshots**

Run the four harnesses, then inspect their screenshots for:

- consistent 28/30px control density;
- no raw green/orange filled buttons outside semantic state;
- clear input, primary, follow-up, secondary, and danger hierarchy;
- no clipped Korean labels or buttons outside their panels;
- Frame AI result cards and media result cards retain their original geometry;
- Paste modal remains operable at 375px.

- [ ] **Step 4: Run final targeted verification**

```powershell
node --test tests/shared-button-system.test.js tests/ai-edit-panel.test.js tests/sentence-clip-ui.test.js
uv run tests/utility_folder_ui_harness.py
uv run tests/subtitle_frame_ai_ui_harness.py
uv run tests/media_search_hover_ui_harness.py
uv run tests/media_archive_remove_ui_harness.py
uv run tests/paste_ui_harness.py
git diff --check -- DESIGN.md client/index.html client/index.js client/button-system.css tests/shared-button-system.test.js tests/utility_folder_ui_harness.py tests/subtitle_frame_ai_ui_harness.py tests/media_search_hover_ui_harness.py tests/paste_ui_harness.py
```

Expected: all targeted checks exit 0. Do not commit without explicit user authorization.
