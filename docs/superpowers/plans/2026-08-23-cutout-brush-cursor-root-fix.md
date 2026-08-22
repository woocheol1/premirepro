# Cutout Brush Cursor And Runtime Root Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the cutout runtime `root is not defined` failure and make brush placement visible without obscuring the source image.

**Architecture:** Keep the full-opacity hidden selection mask independent from the visible overlay. Add a presentation-only cursor element whose diameter is calculated from the canvas display scale, and inject the browser root into the runtime factory explicitly.

**Tech Stack:** Vanilla JavaScript UMD modules, HTML canvas, CSS, Node test runner, Playwright Chrome harness.

---

### Task 1: Runtime Root Regression

**Files:**
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `client/cutout-runtime.js`

- [ ] Add a test that creates the runtime without `extensionRoot`, calls `paths()`, and asserts it resolves a worker without throwing `ReferenceError`.
- [ ] Run `node --test tests/cutout-worker-contract.test.js` and observe the failing `root is not defined` result.
- [ ] Change the UMD factory call from `factory()` to `factory(root)` and accept `root` in the factory callback.
- [ ] Re-run the test and confirm it passes.

### Task 2: Brush Cursor And Source Visibility

**Files:**
- Modify: `client/index.html`
- Modify: `client/cutout.css`
- Modify: `client/cutout-mask-editor.js`
- Modify: `tests/cutout_ui_harness.py`

- [ ] Add a presentation-only `cutoutBrushCursor` element inside the editor stage.
- [ ] Position the cursor from pointer coordinates and calculate its CSS diameter as `brushSize * canvasBounds.width / canvas.width`.
- [ ] Switch cursor styling between brush and eraser, and hide it on pointer leave, source reset, or disabled state.
- [ ] Change the visible green overlay to `rgba(74, 222, 128, 0.5)` while retaining opaque white strokes on the hidden export mask.
- [ ] Extend the Playwright harness to assert cursor position, cursor diameter, 50% overlay alpha, eraser state, and source visibility.

### Task 3: Verification And Installation

**Files:**
- Sync focused cutout files to the installed CEP extension.

- [ ] Run Node syntax and targeted unit tests.
- [ ] Run the Playwright browser harness at desktop and narrow viewports and inspect its screenshots.
- [ ] Confirm the installed files match source hashes.
- [ ] Remove the debug journal and its local exclude entry.
