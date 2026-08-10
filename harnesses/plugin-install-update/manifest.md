# Harness Manifest

## Identity

- Name: plugin-install-update
- Version: 0.1.0
- Status: active implementation contract
- Target: Windows 10/11, Adobe Premiere Pro CEP extension

## Purpose

Guide and verify the transition from a numbered setup menu and one monolithic
release artifact to:

- one automatic first-install/repair executable;
- one lightweight plugin update executable;
- one shared, state-driven dependency reconciliation path;
- optional offline runtime packs kept separate from public installers.

## Sources of truth

- `AGENTS.md`
- `CSXS/manifest.xml`
- `runtime-lock.json`
- `runtime-common.ps1`
- `setup-tf-agent.ps1`
- `install-premiere-agent.ps1`
- `install-ffmpeg.ps1`
- `install-whisperx.ps1`
- `install-supertone3-tts.ps1`
- `install-cloud-tts.ps1`
- `package-premiere-agent.ps1`
- `verify-premiere-agent-package.ps1`
- `build-windows-installer.ps1`
- `installer/TF-agent.iss`
- `tests/install-scripts.test.js`
- `tests/runtime-layout-install.test.js`

## Required public artifacts

- `dist/release/TF-agent-<version>-setup.exe`
- `dist/release/TF-agent-<version>-update.exe`

No extracted CEP payload or raw payload ZIP is public. An explicitly requested
offline pack belongs under `dist/optional-runtime-pack` and is not embedded in
either executable.

## Required evidence

- A fresh-machine simulation shows one automatic flow with no numbered
  component menu.
- A ready-machine simulation reports `SKIP` for every healthy component.
- A plugin-only update changes the CEP payload without changing runtime
  receipts, models, login state, settings, or caches.
- A new dependency version or component in `runtime-lock.json` is detected and
  reconciled before the new plugin becomes active.
- A failed dependency reconciliation leaves the previous plugin usable.
- Both artifacts are verified, versioned, and produced in separate lanes.
- Final status lists `READY`, `INSTALLED`, `SKIPPED`, `NOT_APPLICABLE`, or
  `FAILED` for every declared component and includes the exact failed step.
- Supertonic is not considered ready until the managed venv has working pip,
  CUDAExecutionProvider is visible, all Supertonic sessions bind to CUDA, and
  the fixed voice sample manifest is usable.

## Protected areas

- Codex credentials and login state
- provider API keys and paid TTS license files
- `%LOCALAPPDATA%\TFAgent` models, caches, media, and unrelated user data
- Premiere projects and source media
- runtimes that pass the new manifest's health and compatibility checks
