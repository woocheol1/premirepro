# Cutout Precision Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a precision-first cutout workflow with an optional fast path, optional brush guidance, adaptive multi-region processing, conditional alpha matting, and worker-backed progress that is visible in the CEP panel.

**Architecture:** Keep `cutout-worker.py` as the deterministic CLI boundary, move pure selection/refinement policy into importable Python modules, and preserve Codex CLI as the existing local process orchestrator. The controller owns mode selection, cancellation, and 250 ms progress-sidecar polling; rembg owns U2Net, SAM, and BiRefNet ONNX sessions. Runtime setup downloads models into the per-user cache and packaging includes code only, never model binaries.

**Tech Stack:** Vanilla CEP HTML/CSS/JavaScript, Node built-in test runner, Python 3.11, Pillow, rembg 2.0.81, ONNX Runtime, Typer, PowerShell setup scripts, Playwright with installed Chrome.

---

## Task 1: Lock the mode and progress command contract

**Files:**
- Modify: `tests/cutout-model.test.js`
- Modify: `client/cutout-model.js`

- [ ] Add a failing Given/When/Then-style test that `buildOutputPaths` returns `progressPath` ending in `cutout-progress.json`.
- [ ] Run `node --test tests/cutout-model.test.js` and confirm the new assertion fails because `progressPath` is absent.
- [ ] Add failing table-driven assertions for `precision/fast` crossed with `brush/automatic`, including omission of `--keep-mask` and `--keep-regions` for automatic selection.
- [ ] Run the test and confirm the generated prompt lacks the new `--quality`, `--selection`, and `--progress` arguments.
- [ ] Update `buildCodexPrompt` to parse only the two approved quality values and two approved selection values, emit the exact worker arguments, and retain the existing deterministic/no-image-generation instructions.
- [ ] Update the timeline source identifier from U2Net-specific copy to the quality-neutral `utility-cutout` contract and adjust its exact test.
- [ ] Run `node --test tests/cutout-model.test.js` and confirm all model tests pass.

## Task 2: Add pure precision-pipeline policy with test-first boundaries

**Files:**
- Add: `client/cutout_selection.py`
- Add: `client/cutout_pipeline.py`
- Modify: `tests/test_cutout_worker_selection.py`
- Add: `tests/test_cutout_precision_pipeline.py`

- [ ] Move the existing keep-mask channel, region metadata, crop expansion, and marked-component selection expectations into tests that import `cutout_selection.py`; preserve the multi-person overlapping-stroke regression.
- [ ] Run `python tests/test_cutout_worker_selection.py` and confirm imports/functions fail before the new module exists.
- [ ] Implement typed selection helpers and version 2 region parsing with stable order, representative positive points, overlap counts, and skip-on-fully-erased semantics; retain version 1 reading for the already-produced brush metadata.
- [ ] Run the selection tests and confirm they pass.
- [ ] Add failing tests for SAM prompt coordinate conversion, artificial-boundary detection, doubled-context retries capped at two plus full-image fallback, and max-alpha composition for overlapping regions.
- [ ] Add failing tests for conditional matting decisions at 0.5% and 35%, rollback on greater than 15% opaque-area loss, rollback on greater than 2% bounding-box shrink, and exception fallback.
- [ ] Add failing tests for a progress writer that never decreases percent, reaches 100 at completion, and emits the approved JSON version/stage/mode fields.
- [ ] Run `python tests/test_cutout_precision_pipeline.py` and confirm failures name the missing policy functions.
- [ ] Implement the minimum pure helpers in `cutout_pipeline.py`, using Pillow/rembg alpha-matting primitives only at the refinement boundary and atomic JSON replacement for progress.
- [ ] Run both Python test files and confirm all policy and regression tests pass.

## Task 3: Implement the four real worker pipelines

**Files:**
- Add: `client/cutout_engine.py`
- Modify: `client/cutout-worker.py`
- Modify: `tests/test_cutout_precision_pipeline.py`
- Modify: `tests/cutout-worker-contract.test.js`

- [ ] Add failing integration-style tests with lightweight deterministic session fakes proving the dispatch matrix: precision+brush uses SAM and BiRefNet, precision+automatic uses only BiRefNet, fast+brush uses region U2Net, and fast+automatic uses one full-image U2Net pass.
- [ ] Add failing tests that a precision-region SAM miss and a SAM/BiRefNet non-overlap fail the whole run with the region number instead of silently returning partial success.
- [ ] Add failing tests that success reports contain `qualityMode`, `selectionMode`, `selectionModel`, `refinementModel`, `executionProvider`, `cropExpansions`, `fullImageFallbacks`, `alphaMattingApplied`, `alphaMattingFallbackReason`, `stageDurationsMs`, and `totalDurationMs`.
- [ ] Run `python tests/test_cutout_precision_pipeline.py` and confirm the worker dispatch/report tests fail for the missing behavior.
- [ ] Refactor `cutout-worker.py` into a small typed CLI/orchestration boundary that creates only required rembg sessions, generates one SAM prompt per surviving brush region, applies adaptive crop retries, intersects SAM object masks with BiRefNet alpha, conditionally mattes precision alpha, and max-composites regions.
- [ ] Preserve a legacy command without explicit mode flags as `fast + brush`, while new controller calls always pass explicit values.
- [ ] Emit `cancelled` only when interrupted, `error` with the exact current stage/detail for processing failures, and remove partial PNGs in every non-success path.
- [ ] Update source-contract tests to inspect all three Python modules and verify the three official rembg model names, progress/report schemas, no fast fallback in precision mode, and the legacy default.
- [ ] Run `python tests/test_cutout_worker_selection.py`, `python tests/test_cutout_precision_pipeline.py`, and `node --test tests/cutout-worker-contract.test.js`; confirm all pass.

## Task 4: Extend brush metadata without losing existing masks

**Files:**
- Modify: `client/cutout-mask-editor.js`
- Modify: `tests/cutout-worker-contract.test.js`

- [ ] Add failing source/real-browser assertions that saved metadata is version 2 and each surviving stroke contains `bounds`, a representative positive `point`, and `markedPixels`.
- [ ] Add a failing browser assertion that disabling then re-enabling brush editing preserves `exportMaskBase64()` and the saved region order.
- [ ] Run the targeted Node test and `python tests/cutout_ui_harness.py`; confirm the new assertions fail against version 1/no editability API.
- [ ] Track a representative painted point per brush stroke, compute current mask overlap during save, omit fully erased strokes, and write the version 2 payload atomically.
- [ ] Add `setSelectionEnabled(enabled)` to disable pointer editing and tool controls without clearing canvas pixels, stroke regions, zoom, or active tool.
- [ ] Re-run the targeted Node and browser harness tests and confirm they pass.

## Task 5: Add precision/fast, brush/automatic, cancellation, and real progress UI

**Files:**
- Modify: `client/index.html`
- Modify: `client/cutout.css`
- Modify: `client/cutout-controller.js`
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `tests/cutout_ui_harness.py`
- Modify: `tests/cutout_responsive_ui_harness.py`

- [ ] Add failing contract assertions for `cutoutQualityPrecisionButton`, `cutoutQualityFastButton`, checked `cutoutUseBrushCheck`, `cutoutProgressBar`, `cutoutProgressPercent`, `cutoutProgressMessage`, and accessible progressbar attributes.
- [ ] Add failing browser scenarios proving precision is default, automatic mode enables run without paint, brush mode still requires paint, toggling either setting clears only the prior result, and the mask survives brush toggling.
- [ ] Add failing browser progress scenarios that feed successive sidecar states and assert monotonic percent, region counts, completed 100%, exact error stage/detail, and cancelled-not-error presentation.
- [ ] Run the targeted Node tests and both cutout browser harnesses; confirm the new controls/scenarios fail because the UI is absent.
- [ ] Add the compact mode row and progress meter using existing cutout tokens, semantic buttons/checkbox labels, `role=progressbar`, `aria-valuenow`, and `aria-live=polite`.
- [ ] Update controller availability rules for brush versus automatic mode, preserve source/mask on mode changes, change the run button to `취소` while processing, and call `codexAdapter.cancelRun` with the active cancel token.
- [ ] Pass explicit quality/selection/progress arguments, save masks only for brush mode, and poll `cutout-progress.json` every 250 ms while the Codex run is active; retain the last valid state across missing/partially replaced reads.
- [ ] Map worker stages to the existing file/process/alpha/timeline cards and keep the progress bar visible on success, cancellation, and error.
- [ ] Update header/status copy from U2Net-only wording to precision-first wording and identify missing precision models by name.
- [ ] Run the targeted Node tests and both Chrome harnesses at 375, 768, and 1280 px; confirm keyboard focus, labels, busy/cancel states, progress, and no horizontal overflow.

## Task 6: Make runtime setup model-aware and installer-safe

**Files:**
- Modify: `client/cutout-runtime.js`
- Modify: `install-background-removal.ps1`
- Modify: `setup-tf-agent.ps1`
- Modify: `verify-premiere-agent-package.ps1`
- Modify: `tests/cutout-runtime.test.js`
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `tests/install-scripts.test.js`

- [ ] Add failing runtime tests for distinct U2Net, SAM encoder, SAM decoder, and BiRefNet General Lite paths under the per-user rembg model cache.
- [ ] Add failing installer/packaging assertions that status checks all four files, optional runtime-pack lookup supports each file, all Python code modules are packaged, and no `.onnx`/model binary enters the public payload.
- [ ] Run `node --test tests/cutout-runtime.test.js tests/cutout-worker-contract.test.js tests/install-scripts.test.js` and confirm the new model-aware assertions fail.
- [ ] Return a `models` object plus `missingModels` from runtime paths while retaining `model` as the U2Net path used by existing callers.
- [ ] Extend worker `--status` and `--install-model` to accept `--quality precision|fast|all`, report individual model readiness, and download only required official rembg sessions.
- [ ] Update `install-background-removal.ps1` to prefer local optional-runtime-pack files, then download/verify U2Net, SAM ViT-B encoder/decoder, and BiRefNet General Lite; keep ONNX Runtime GPU opportunistic rather than auto-installed.
- [ ] Update setup copy to `누끼 엔진`/`정밀 누끼` and preserve state-driven ready/missing/final-status behavior.
- [ ] Add the new Python modules to package verification and explicit rejection of model binary extensions.
- [ ] Re-run the three Node suites and `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-background-removal.ps1 -Mode Status`; confirm contracts pass and status accurately lists any still-missing model.

## Task 7: Run real model and package QA

**Files:**
- Modify only if a test exposes a defect in the files above.
- Evidence: `.omo/evidence/cutout-precision-20260823/`

- [ ] Run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-background-removal.ps1 -Mode Install` once and observe package install, model download/hash verification, session creation, and final per-model ready status.
- [ ] Run the worker directly in all four mode combinations on the existing two-person QA input, using two brush regions for guided modes and no mask arguments for automatic modes; assert PNG/report/progress files and record model/provider/duration fields.
- [ ] Inspect the four PNG alpha results and confirm the guided result retains both painted people; compare precision and fast edges at hair/overlap boundaries.
- [ ] Run `node --test tests/cutout-model.test.js tests/cutout-runtime.test.js tests/cutout-worker-contract.test.js tests/install-scripts.test.js` and both Python suites.
- [ ] Run `python tests/cutout_ui_harness.py` and `python tests/cutout_responsive_ui_harness.py` with real Chrome; capture default, automatic, in-progress, cancellation, error, and completed states at 375, 768, and 1280 px.
- [ ] Run JavaScript syntax checks for changed JS, basedpyright diagnostics for changed Python, and the repository packaging verifier against an internal QA payload.
- [ ] Verify any generated package/smoke paths resolve inside `dist`, then remove only generated internal QA output with PowerShell `Remove-Item -LiteralPath`; do not touch user-authored or public release artifacts.
- [ ] Review `git diff --check`, changed-file diagnostics, and the final diff for accidental unrelated edits; document pre-existing dirty files without reverting them.
