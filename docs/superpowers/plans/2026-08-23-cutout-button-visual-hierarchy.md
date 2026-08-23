# Cutout Button Visual Hierarchy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every button in `유틸리티 > 누끼` follow the Analysis tab's compact, token-backed visual hierarchy without changing cutout behavior.

**Architecture:** Preserve the existing cutout DOM order and controller bindings, adding only semantic classes for tool, input, secondary, primary, and follow-up actions. Scope copied Analysis design values to `.utility-cutout-panel` as cutout component tokens so Analysis CSS remains untouched. Protect the visual contract with static assertions and real Chrome checks at desktop, tablet, and narrow CEP widths.

**Tech Stack:** Vanilla HTML/CSS/JavaScript, Node test runner, Python Playwright harness with Chrome stable.

---

### Task 1: Lock the button hierarchy contract

**Files:**
- Modify: `tests/cutout-worker-contract.test.js:83-104`
- Modify: `tests/cutout_responsive_ui_harness.py:20-105`

- [ ] **Step 1: Add static failing assertions**

Extend the foreground editor contract with the role classes and component tokens:

```js
for (const className of [
  "cutout-tool-segment",
  "cutout-tool-button",
  "cutout-icon-button",
  "cutout-quiet-button",
  "cutout-focus-button",
  "cutout-action-secondary",
  "cutout-action-input",
  "cutout-action-input-primary",
  "cutout-action-run",
  "cutout-action-timeline"
]) {
  assert.match(html, new RegExp(`class="[^"]*${className}`));
}
assert.match(css, /--cutout-control-height:\s*30px/);
assert.match(css, /--cutout-compact-control-height:\s*28px/);
assert.match(css, /--cutout-motion-fast:\s*140ms/);
assert.match(css, /\.cutout-tool-segment/);
assert.match(css, /\.cutout-action-input-primary/);
assert.match(css, /\.cutout-action-timeline/);
assert.match(css, /button:focus-visible/);
```

- [ ] **Step 2: Add a browser-state helper**

Add this helper beside `assert_expanded_editor_layout`:

```python
def assert_cutout_button_hierarchy(page: Page, width: int) -> None:
    page.set_viewport_size({"width": width, "height": 823})
    metrics = page.evaluate("""() => {
      const style=id=>getComputedStyle(document.getElementById(id));
      const values=id=>{const css=style(id);return {
        height:parseFloat(css.height),
        background:css.backgroundColor,
        border:css.borderColor,
        color:css.color,
        opacity:parseFloat(css.opacity)
      };};
      return {
        brush:values('cutoutBrushButton'),
        eraser:values('cutoutEraserButton'),
        choose:values('chooseCutoutFileButton'),
        capture:values('captureCutoutFrameButton'),
        run:values('runCutoutButton'),
        timeline:values('addCutoutToTimelineButton')
      };
    }""")
    assert 28 <= metrics["brush"]["height"] <= 30, metrics
    assert metrics["brush"]["background"] != metrics["eraser"]["background"], metrics
    assert metrics["choose"]["border"] != metrics["capture"]["border"], metrics
    assert metrics["run"]["opacity"] < 1, metrics
    assert metrics["timeline"]["opacity"] < 1, metrics
    page.locator("#cutoutExpandEditorButton").focus()
    focus = page.locator("#cutoutExpandEditorButton").evaluate(
        "node=>{const css=getComputedStyle(node);return {style:css.outlineStyle,width:parseFloat(css.outlineWidth)}}"
    )
    assert focus["style"] != "none" and focus["width"] >= 1, focus
```

Call it for `1280`, `768`, and `375` after the cutout image has loaded.

- [ ] **Step 3: Verify RED**

Run:

```powershell
node --test tests/cutout-worker-contract.test.js
uv run tests/cutout_responsive_ui_harness.py
```

Expected: the Node contract fails on the missing role classes/tokens, and the Chrome harness fails because the selected tool and command roles still have indistinct computed styles.

- [ ] **Step 4: Keep the failing tests uncommitted**

Do not create a commit. The shared branch already contains unrelated user changes and no commit was requested.

### Task 2: Apply Analysis-style button roles

**Files:**
- Modify: `DESIGN.md:38-43`
- Modify: `client/index.html:764-825`
- Modify: `client/cutout.css:1-430`

- [ ] **Step 1: Document the reusable cutout hierarchy**

Extend the existing cutout component rule in `DESIGN.md`:

```markdown
Cutout controls reuse the Analysis component's 4/6/8/10px spacing, 28/30px control heights, 4/6/8px radii, 10.5px control type, and 140ms ease-out motion through cutout-scoped tokens. Brush and eraser form one active segment; image sources use input-button surfaces; engine setup stays quiet; cutout execution remains the orange primary command; and timeline insertion uses a cyan follow-up state. Every state preserves a complete keyboard focus outline and disabled controls never gain hover emphasis.
```

- [ ] **Step 2: Add semantic classes without changing IDs or order**

Use these exact class assignments:

```html
<div class="cutout-tool-group cutout-tool-segment">
  <button id="cutoutBrushButton" class="cutout-tool-button active" ...>브러시</button>
  <button id="cutoutEraserButton" class="cutout-tool-button" ...>지우개</button>
</div>
<button id="cutoutZoomOutButton" class="cutout-icon-button" ...>−</button>
<button id="cutoutZoomInButton" class="cutout-icon-button" ...>+</button>
<button id="clearCutoutMaskButton" class="cutout-quiet-button" ...>표시 지우기</button>
<button id="cutoutExpandEditorButton" class="cutout-focus-button" ...>크게 보기</button>
<button id="installCutoutRuntimeButton" class="secondary-action cutout-action-secondary" ...>설정에서 엔진 확인</button>
<button id="chooseCutoutFileButton" class="cutout-action-input cutout-action-input-primary" ...>이미지 선택</button>
<button id="captureCutoutFrameButton" class="cutout-action-input" ...>현재 프레임 가져오기</button>
<button id="runCutoutButton" class="primary-action cutout-action-run" ...>누끼 만들기</button>
<button id="addCutoutToTimelineButton" class="cutout-action-timeline" ...>타임라인에 추가</button>
```

- [ ] **Step 3: Add cutout-scoped Analysis tokens**

Extend `.utility-cutout-panel`:

```css
.utility-cutout-panel {
  --cutout-space-1: 4px;
  --cutout-space-2: 6px;
  --cutout-space-3: 8px;
  --cutout-space-4: 10px;
  --cutout-control-height: 30px;
  --cutout-compact-control-height: 28px;
  --cutout-radius-compact: 4px;
  --cutout-radius-control: 6px;
  --cutout-radius-panel: 8px;
  --cutout-font-control: 10.5px;
  --cutout-motion-fast: 140ms;
  --cutout-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
}
```

- [ ] **Step 4: Style the toolbar states**

Add these scoped rules after the current toolbar block:

```css
.utility-cutout-panel button {
  transition: background-color var(--cutout-motion-fast) var(--cutout-ease-out),
    border-color var(--cutout-motion-fast) var(--cutout-ease-out),
    color var(--cutout-motion-fast) var(--cutout-ease-out),
    transform var(--cutout-motion-fast) var(--cutout-ease-out);
}

.cutout-editor-toolbar button,
.cutout-actions button {
  min-height: var(--cutout-control-height);
  border-radius: var(--cutout-radius-control);
  font-size: var(--cutout-font-control);
  font-weight: 800;
}

.cutout-tool-segment {
  gap: var(--cutout-space-1);
  padding: var(--cutout-space-1);
  border: 1px solid var(--line);
  border-radius: var(--cutout-radius-panel);
  background: var(--surface);
}

.cutout-tool-segment .cutout-tool-button {
  min-height: var(--cutout-compact-control-height);
  border-color: transparent;
  background: transparent;
  color: var(--muted);
}

.cutout-tool-segment .cutout-tool-button.active {
  border-color: var(--accent);
  background: var(--surface-2);
  color: var(--text);
}

.cutout-icon-button {
  flex: 0 0 var(--cutout-control-height);
  width: var(--cutout-control-height);
  padding: 0;
}

.cutout-quiet-button { color: var(--muted); }
.cutout-focus-button.active { border-color: var(--accent); background: var(--surface-2); color: var(--text); }
```

- [ ] **Step 5: Style action hierarchy and interaction states**

```css
.cutout-action-secondary { border-color: var(--line-strong); color: var(--muted); }
.cutout-action-input { border-color: var(--line-strong); background: var(--surface-2); color: var(--text); }
.cutout-action-input-primary { border-color: var(--accent); }
.cutout-action-run { border-color: var(--accent); }
.cutout-action-timeline { border-color: var(--cyan); color: var(--cyan); }

.utility-cutout-panel button:not(:disabled):hover {
  border-color: var(--line-strong);
  background: var(--surface-3);
  color: var(--text);
}

.utility-cutout-panel .cutout-action-input-primary:not(:disabled):hover,
.utility-cutout-panel .cutout-action-run:not(:disabled):hover,
.utility-cutout-panel .cutout-tool-button.active:not(:disabled):hover,
.utility-cutout-panel .cutout-focus-button.active:not(:disabled):hover {
  border-color: var(--accent);
}

.utility-cutout-panel .cutout-action-timeline:not(:disabled):hover {
  border-color: var(--cyan);
  color: var(--cyan);
}

.utility-cutout-panel button:focus-visible {
  outline: 1px solid var(--cyan);
  outline-offset: 2px;
}
```

Do not add raw colors, shadows, layout animation, icons, or controller changes.

- [ ] **Step 6: Verify GREEN**

Run:

```powershell
node --test tests/cutout-worker-contract.test.js
uv run tests/cutout_responsive_ui_harness.py
```

Expected: 8 Node tests pass and the Chrome harness reports `{"ok": true, "widths": [1280, 876, 768, 375]}`.

- [ ] **Step 7: Keep implementation uncommitted**

Do not create a commit without explicit user authorization.

### Task 3: Verify interaction and visual quality

**Files:**
- Modify: `tests/cutout_ui_harness.py:170-235`

- [ ] **Step 1: Extend real interaction coverage**

After the source loads, assert the initial and toggled tool states:

```python
expect(page.locator("#cutoutBrushButton")).to_have_class("cutout-tool-button active")
page.locator("#cutoutEraserButton").click()
expect(page.locator("#cutoutEraserButton")).to_have_class("cutout-tool-button active")
expect(page.locator("#cutoutBrushButton")).to_have_class("cutout-tool-button")
page.locator("#cutoutBrushButton").click()
expect(page.locator("#cutoutBrushButton")).to_have_class("cutout-tool-button active")
```

Keep the existing brush, eraser, zoom, expanded-editor, alpha, runtime, and timeline assertions unchanged.

- [ ] **Step 2: Run the full cutout browser scenario**

Run:

```powershell
uv run tests/cutout_ui_harness.py
```

Expected: exit 0 with the evidence path and no page errors.

- [ ] **Step 3: Inspect real Chrome screenshots**

Use the responsive and interaction harness evidence at `1280`, `768`, and `375` to verify:

- active brush/eraser reads as one segmented control;
- zoom controls stay square and aligned;
- image selection is stronger than frame capture;
- engine setup is visually quiet;
- disabled run/timeline buttons remain legible but subdued;
- focus outline is complete on all four sides;
- no toolbar or action button crosses its card or panel edge.

- [ ] **Step 4: Run final targeted checks**

```powershell
node --check client/cutout-mask-editor.js
node --test tests/cutout-worker-contract.test.js
git diff --check -- DESIGN.md client/index.html client/cutout.css tests/cutout-worker-contract.test.js tests/cutout_responsive_ui_harness.py tests/cutout_ui_harness.py
```

Expected: every command exits 0. If the broader panel suite still has failures from unrelated dirty files, report those separately and do not modify them.
