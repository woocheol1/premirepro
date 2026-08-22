# Cutout Brush Selection and Edge Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add foreground keep-brush selection, erasing, 50–400% zoom, and real-time 0–20px alpha-edge contraction to the Premiere cutout tab.

**Architecture:** Split the oversized cutout controller by moving runtime path discovery, brush editing, and result refinement into focused browser modules. The controller exports the full-resolution keep mask to the managed cutout run directory, the Python worker keeps only U2Net foreground components touched by that mask, and the edge refiner previews alpha contraction in a full-resolution canvas before saving the final timeline PNG.

**Tech Stack:** Premiere CEP HTML/CSS/JavaScript, Canvas 2D, Node filesystem APIs, Python 3.11, Pillow, rembg/U2Net, Node test runner, Python unittest, browser QA.

---

### Task 1: Lock file and prompt contracts

**Files:**
- Modify: `tests/cutout-model.test.js`
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `client/cutout-model.js`

- [ ] Add failing assertions that `buildOutputPaths` returns `keepMaskPath` and `refinedOutputPath` beside the original output.
- [ ] Add a failing prompt assertion for `--keep-mask '<managed path>'`.
- [ ] Run `node --test tests/cutout-model.test.js tests/cutout-worker-contract.test.js` and confirm the new assertions fail.
- [ ] Extend `buildOutputPaths` and `buildCodexPrompt` with the exact managed paths and keep-mask argument.
- [ ] Run the same command and confirm all cutout model and contract tests pass.

### Task 2: Select marked U2Net foreground

**Files:**
- Modify: `client/cutout-worker.py`
- Create: `tests/test_cutout_worker_selection.py`

- [ ] Write a synthetic test image with two disconnected opaque subjects and a keep mask touching only the right subject.
- [ ] Assert `select_marked_foreground` removes the left alpha, preserves the right alpha, and rejects an empty or non-overlapping keep mask.
- [ ] Run `C:/Users/PC/AppData/Local/TFAgent/envs/cutout/.venv/Scripts/python.exe -m unittest tests/test_cutout_worker_selection.py` and confirm it fails because the selector is absent.
- [ ] Implement Pillow-only connected-region selection: threshold the U2Net alpha, resize the work mask to at most 1024px, flood-fill every touched component, scale the selected component mask back, and multiply it with the original soft alpha.
- [ ] Add required `--keep-mask`, validate dimensions and non-empty marks, and include marked/selected pixel counts in the JSON sidecar.
- [ ] Re-run the Python unittest and the Node worker contract tests.

### Task 3: Split runtime path discovery

**Files:**
- Create: `client/cutout-runtime.js`
- Modify: `client/cutout-controller.js`
- Modify: `client/index.html`
- Modify: `tests/cutout-worker-contract.test.js`

- [ ] Add source-contract assertions that the runtime module owns local root, Python, model, and worker discovery.
- [ ] Move the existing path-resolution functions into `TFAgentCutoutRuntime.create(options)` without changing candidate order or fallback behavior.
- [ ] Load `cutout-runtime.js` before `cutout-controller.js` and inject the resolver from `client/index.js` initialization.
- [ ] Reduce the controller below 250 pure lines while preserving capture, status, Codex, and timeline behavior.
- [ ] Run cutout contract tests and `node --check` on both modules.

### Task 4: Build the foreground brush editor

**Files:**
- Create: `client/cutout-mask-editor.js`
- Modify: `client/index.html`
- Modify: `client/cutout.css`
- Modify: `client/cutout-controller.js`
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `tests/cutout_ui_harness.py`

- [ ] Add failing UI contract assertions for brush, eraser, 10–150px size, clear, 50–400% zoom controls, overlay canvas, and disabled run without marks.
- [ ] Replace the original image stage with a scrollable image/canvas stack and a compact token-backed toolbar.
- [ ] Implement `TFAgentCutoutMaskEditor.create(document)` with full-resolution hidden mask canvas, green overlay strokes, destination-out erasing, source-coordinate pointer mapping, zoom buttons, Ctrl-wheel zoom, clear/reset, and mask PNG base64 export.
- [ ] Keep `누끼 만들기` disabled until both a source and at least one mask pixel exist; preserve marks after processing failure and reset them only when the source changes or the user clears.
- [ ] Save the mask atomically to `keepMaskPath` before invoking Codex and add its directory to the existing allowed roots.
- [ ] Extend browser harness interactions to paint, erase, zoom, and verify the run-button state.

### Task 5: Add real-time edge contraction

**Files:**
- Create: `client/cutout-edge-refiner.js`
- Modify: `client/index.html`
- Modify: `client/cutout.css`
- Modify: `client/cutout-controller.js`
- Modify: `tests/cutout-model.test.js`
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `tests/cutout_ui_harness.py`

- [ ] Add failing assertions for a `0–20px` range, `0px` default, current-value output, warning state at `8px`, and result canvas.
- [ ] Implement `TFAgentCutoutEdgeRefiner.create(document)` that loads a trusted base64 PNG, computes a full-resolution chessboard distance map once, and updates alpha through `requestAnimationFrame` while the slider moves.
- [ ] Preserve original RGBA pixels at `0px`, remove boundary pixels up to the selected distance, and soften the next one-pixel transition without changing RGB values.
- [ ] Save the refined canvas as `refinedOutputPath` only when the value is greater than zero; otherwise keep the verified worker output path.
- [ ] Use the active output path for manual or automatic timeline insertion and surface save failures instead of silently falling back.
- [ ] Verify `1px`, `8px`, and `20px` each reduce foreground alpha area while leaving transparent and opaque pixels.

### Task 6: Package and verify the complete surface

**Files:**
- Modify: `package-premiere-agent.ps1`
- Modify: `verify-premiere-agent-package.ps1`
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `tests/install-scripts.test.js`
- Evidence: `.omo/evidence/cutout-brush-refinement-20260822/`

- [ ] Include and verify `cutout-runtime.js`, `cutout-mask-editor.js`, and `cutout-edge-refiner.js` in internal package contracts.
- [ ] Run JavaScript syntax checks, Python compile/unittest, cutout model/contract tests, and targeted installer/package tests.
- [ ] Drive the cutout tab in a real browser at desktop and narrow widths: load a fixture, paint only one subject, erase part of a stroke, zoom, run, move the edge slider through `0`, `8`, and `20`, and confirm no document overflow or console errors.
- [ ] Run the installed U2Net runtime against a multi-subject fixture and verify the marked component alone remains with valid RGBA alpha.
- [ ] Hot-sync only changed cutout files to the installed CEP extension, reload the panel, repeat the real run, and remove generated QA artifacts after evidence capture.

## Completion Gate

- Every requirement in `docs/superpowers/specs/2026-08-22-cutout-brush-refinement-design.md` maps to a task above.
- No touched source file exceeds 250 pure lines; CSS may exceed it only if existing responsive rules remain indivisible.
- Targeted tests and syntax checks exit zero; unrelated pre-existing failures are reported without modification.
- Browser QA shows painting, erasing, zooming, and real-time `0–20px` edge contraction.
- A real U2Net run proves only the painted subject remains and the final refined PNG retains both transparent and opaque pixels.
