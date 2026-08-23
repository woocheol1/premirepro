# Cutout Editor Focus Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an accessible `크게 보기` focus mode that gives the cutout brush editor the full preview-grid width without changing mask coordinates, zoom, or the cutout pipeline.

**Architecture:** Keep the existing DOM and canvas editor. A toolbar toggle adds one state class to `.cutout-preview-grid`; CSS makes the input card span the grid and temporarily hides the result card, while `cutout-mask-editor.js` owns toggle state, accessibility labels, Escape handling, and stage-size recalculation.

**Tech Stack:** Vanilla JavaScript, HTML, token-backed CSS, Node `node:test`, Python Playwright with stable Chrome.

---

## File Map

- Modify `DESIGN.md`: document the cutout focus-mode component contract.
- Modify `client/index.html`: add the focus-mode toolbar button.
- Modify `client/cutout.css`: add expanded grid/card/stage rules and responsive behavior.
- Modify `client/cutout-mask-editor.js`: manage focus-mode state and keyboard behavior.
- Modify `tests/cutout-worker-contract.test.js`: lock the HTML/CSS/JS surface contract.
- Modify `tests/cutout_responsive_ui_harness.py`: verify size gain, overflow, accessibility state, and Escape behavior in Chrome.

### Task 1: Lock and add the focus-mode surface

**Files:**
- Modify: `tests/cutout-worker-contract.test.js:83-100`
- Modify: `client/index.html:764-776`
- Modify: `DESIGN.md:41`

- [ ] **Step 1: Write the failing surface contract**

Add `cutoutExpandEditorButton` to the existing required-ID array and lock the state hooks:

```js
for (const id of [
  "cutoutBrushButton",
  "cutoutEraserButton",
  "cutoutBrushSizeInput",
  "cutoutZoomOutButton",
  "cutoutZoomInButton",
  "cutoutZoomValue",
  "clearCutoutMaskButton",
  "cutoutExpandEditorButton",
  "cutoutMaskCanvas",
  "cutoutBrushCursor"
]) {
  assert.match(html, new RegExp(`id="${id}"`));
}
assert.match(css, /\.cutout-preview-grid\.editor-expanded/);
assert.match(editor, /cutoutExpandEditorButton/);
assert.match(editor, /event\.key !== "Escape"/);
```

- [ ] **Step 2: Run the contract to verify RED**

Run:

```powershell
node --test tests/cutout-worker-contract.test.js
```

Expected: FAIL because `cutoutExpandEditorButton` and `.editor-expanded` do not exist.

- [ ] **Step 3: Add the toolbar button**

Append this button to `.cutout-zoom-tools` after `표시 지우기`:

```html
<button id="cutoutExpandEditorButton" type="button" aria-pressed="false" disabled>크게 보기</button>
```

- [ ] **Step 4: Extend the design-system contract**

Extend the existing cutout component rule in `DESIGN.md` with this exact behavior:

```markdown
The cutout toolbar exposes one `크게 보기` focus-mode toggle after an image loads. The active input card spans the preview grid, temporarily hides the result card, uses a bounded 360-720px canvas track driven by panel height, preserves mask/zoom state, and returns focus to the toggle when Escape closes the mode.
```

- [ ] **Step 5: Do not commit without explicit authorization**

Keep these changes unstaged unless the user explicitly requests a Git commit; the shared worktree already contains unrelated edits.

### Task 2: Add real-browser failing coverage

**Files:**
- Modify: `tests/cutout_responsive_ui_harness.py:20-72`

- [ ] **Step 1: Add a failing expanded-layout assertion**

Add a typed helper that observes the live browser surface:

```python
def assert_expanded_editor_layout(page: Page, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 823})
    button = page.locator("#cutoutExpandEditorButton")
    canvas = page.locator("#cutoutMaskCanvas")
    stage_view = page.locator(".cutout-input-card .cutout-stage-view")
    before_canvas = canvas.bounding_box()
    before_view = stage_view.bounding_box()
    assert before_canvas is not None
    assert before_view is not None

    button.click()
    after_canvas = canvas.bounding_box()
    after_view = stage_view.bounding_box()
    assert after_canvas is not None
    assert after_view is not None
    assert after_view["height"] > before_view["height"], (before_view, after_view)
    if width > 760:
        assert after_canvas["width"] > before_canvas["width"], (before_canvas, after_canvas)
        assert after_canvas["height"] > before_canvas["height"], (before_canvas, after_canvas)
    assert button.get_attribute("aria-pressed") == "true"
    assert button.text_content() == "원래 크기"
    assert page.locator(".cutout-result-card").is_hidden()
    assert page.evaluate("document.body.scrollWidth <= document.documentElement.clientWidth")

    page.keyboard.press("Escape")
    assert button.get_attribute("aria-pressed") == "false"
    assert button.text_content() == "크게 보기"
    assert button.evaluate("node => node === document.activeElement")
```

Call it for `1280`, `768`, and `375` after the source image has loaded. Keep the existing default-layout assertions for `1280`, `876`, `768`, and `375`.

- [ ] **Step 2: Run the browser harness to verify RED**

Run:

```powershell
uv run tests/cutout_responsive_ui_harness.py
```

Expected: FAIL because the button has no focus-mode behavior and the editing workspace does not grow.

- [ ] **Step 3: Do not commit without explicit authorization**

Leave the failing regression test unstaged until the implementation is complete.

### Task 3: Implement focus layout and editor state

**Files:**
- Modify: `client/cutout.css:80-230`
- Modify: `client/cutout-mask-editor.js:8-210`

- [ ] **Step 1: Add the token-backed expanded layout**

Add the state rules next to the existing preview grid and card rules:

```css
.cutout-preview-grid.editor-expanded .cutout-input-card {
  grid-column: 1 / -1;
  grid-template-rows: auto auto clamp(360px, 70vh, 720px) auto;
}

.cutout-preview-grid.editor-expanded .cutout-result-card {
  display: none;
}
```

Reuse the existing `.active`, `--surface-2`, `--line`, and `--accent` rules; do not introduce new colors, shadows, or dependencies.

- [ ] **Step 2: Add editor-owned state**

In `create(doc)`, resolve the grid and toggle and add `expanded` state:

```js
var grid = stage.closest(".cutout-preview-grid");
var expandButton = doc.getElementById("cutoutExpandEditorButton");
var expanded = false;
```

Add a state transition that preserves canvas and zoom data:

```js
function setExpanded(value) {
  if (!image.naturalWidth) return;
  expanded = !!value;
  grid.classList.toggle("editor-expanded", expanded);
  expandButton.classList.toggle("active", expanded);
  expandButton.setAttribute("aria-pressed", expanded ? "true" : "false");
  expandButton.textContent = expanded ? "원래 크기" : "크게 보기";
  updateStageSize();
}
```

In `updateControls()`, keep the button disabled only before an image exists:

```js
expandButton.disabled = !image.naturalWidth;
```

- [ ] **Step 3: Wire pointer and keyboard behavior**

Add the button listener and Escape handler beside the existing toolbar listeners:

```js
expandButton.addEventListener("click", function () {
  setExpanded(!expanded);
});
doc.addEventListener("keydown", function (event) {
  if (event.key !== "Escape" || !expanded) return;
  setExpanded(false);
  expandButton.focus();
});
```

The toggle remains a presentation control while the brush canvas is disabled, so processing does not unexpectedly collapse the workspace.

- [ ] **Step 4: Run syntax and contract checks**

Run:

```powershell
node --check client/cutout-mask-editor.js
node --test tests/cutout-worker-contract.test.js
```

Expected: both commands exit 0.

- [ ] **Step 5: Run the browser harness for GREEN**

Run:

```powershell
uv run tests/cutout_responsive_ui_harness.py
```

Expected JSON:

```json
{"ok": true, "widths": [1280, 876, 768, 375]}
```

- [ ] **Step 6: Verify mask-coordinate preservation in the full cutout harness**

Run:

```powershell
uv run tests/cutout_ui_harness.py
```

Expected: exit 0; brush and eraser alpha assertions still pass after focus-mode toggling.

- [ ] **Step 7: Run the relevant regression suite**

Run:

```powershell
node --test tests/cutout-worker-contract.test.js tests/panel-regressions.test.js
git diff --check -- DESIGN.md client/index.html client/cutout.css client/cutout-mask-editor.js tests/cutout-worker-contract.test.js tests/cutout_responsive_ui_harness.py
```

Expected: all tests pass and `git diff --check` reports no errors.

- [ ] **Step 8: Perform visual QA in stable Chrome**

Inspect screenshots at 1280px, 768px, and 375px. Confirm:

- The 1280px editor uses the full preview-grid width and is materially larger than default.
- The toolbar remains inside the card at every width.
- The result card returns when focus mode closes.
- Brush cursor diameter and painted position remain aligned before and after toggling.
- Empty, loaded, disabled, expanded, and restored states use existing design tokens.

- [ ] **Step 9: Do not commit without explicit authorization**

Report the passing commands and leave unrelated shared-worktree changes untouched.
