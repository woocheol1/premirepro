# Cutout Frame Capture and Runtime Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Premiere playhead-frame capture as a cutout input and centralize U2Net installation in the installer/settings runtime center.

**Architecture:** Reuse the existing `captureCurrentFrameImage` ExtendScript host API from the Frame AI workflow. Keep cutout input orchestration inside `cutout-controller.js`, expose a narrow settings-navigation callback from `index.js`, and make Inno Setup run the existing state-driven `SetupAll` mode as a required step.

**Tech Stack:** Premiere CEP HTML/JavaScript, ExtendScript host bridge, PowerShell setup center, Inno Setup, Node test runner, Playwright browser harness.

---

### Task 1: Lock the new contracts with failing tests

**Files:**
- Modify: `tests/cutout-model.test.js`
- Modify: `tests/cutout-worker-contract.test.js`
- Modify: `tests/runtime-settings-ui.test.js`
- Modify: `tests/install-scripts.test.js`
- Modify: `tests/cutout_ui_harness.py`

- [ ] Assert the cutout model builds a managed `cutouts/captures` PNG path.
- [ ] Assert the controller calls `captureCurrentFrameImage`, consumes the returned actual PNG path, and routes runtime repair to settings.
- [ ] Assert the cutout tab no longer invokes `install-background-removal.ps1` directly.
- [ ] Assert the Inno installer runs `SetupAll` as a required synchronous step without `postinstall`, `nowait`, or `skipifsilent`.
- [ ] Run the targeted tests and observe failures for the missing contracts.

### Task 2: Add managed playhead-frame capture

**Files:**
- Modify: `client/cutout-model.js`
- Modify: `client/cutout-controller.js`
- Modify: `client/index.html`
- Modify: `client/cutout.css`

- [ ] Add `buildCapturePath(localRoot, stamp)` returning a unique PNG under `cutouts/captures`.
- [ ] Add a `현재 프레임 가져오기` control and bind it to the controller.
- [ ] Call `hostJsonCall("captureCurrentFrameImage", { outputPath })`, parse the host result, verify the returned file, and pass it to `selectSource`.
- [ ] Preserve the existing two-step capture-then-cutout flow and responsive action layout.
- [ ] Run the model/controller and browser tests to green.

### Task 3: Route runtime repair to Settings

**Files:**
- Modify: `client/cutout-controller.js`
- Modify: `client/index.js`
- Modify: `client/index.html`
- Modify: `client/cutout.css`

- [ ] Replace direct installer execution with an `openRuntimeSettings` callback.
- [ ] Open the Settings `setup` tab, scroll/highlight the `data-runtime-component="cutout"` row, and focus the unified repair action.
- [ ] Change missing-runtime copy to instruct users to check Settings.
- [ ] Run runtime settings and cutout UI tests to green.

### Task 4: Make U2Net a required installer step

**Files:**
- Modify: `installer/TF-agent.iss`
- Modify: `tests/install-scripts.test.js`

- [ ] Replace the optional post-install SetupAll launch with a required synchronous installer execution.
- [ ] Keep `setup-tf-agent.ps1` as the single state-driven installer so ready components are skipped.
- [ ] Run PowerShell/Inno contract tests and package verification contracts.

### Task 5: Verify the complete surface

**Files:**
- Modify: `tests/cutout_ui_harness.py`
- Evidence: `.omo/evidence/cutout-frame-runtime-20260821/`

- [ ] Run JavaScript syntax checks and PowerShell parser checks.
- [ ] Run all cutout, setup, installer, and host capture tests.
- [ ] Drive the cutout tab at 1280, 768, and 375 pixels; verify capture success/error and settings navigation.
- [ ] Run the existing real Codex/U2Net sample once and validate RGBA alpha output.
- [ ] Report unrelated pre-existing suite failures separately without modifying them.

