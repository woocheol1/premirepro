# Latest Status

Date: 2026-08-09

## Harness status

The 0.1.10 installer/update flow is built and verified on Windows.

## Current product baseline

- PASS: component-specific status probes and state-driven `SKIP`/`INSTALL`
  behavior already exist in `setup-tf-agent.ps1`.
- PASS: managed Python environments and shared FFmpeg are isolated under
  `%LOCALAPPDATA%\TFAgent` and runtime downloads are pinned in
  `runtime-lock.json`.
- PASS: public packaging excludes raw source/development folders and produces a
  verified Inno Setup executable.
- PASS: 0.1.10 default setup runs full state-driven reconciliation without a
  numbered menu.
- PASS: setup and update executables were built from the same verified payload.
- PASS: the update executable completed a silent install with exit code 0 and
  installed the 0.1.10 CEP payload byte-for-byte.
- PASS: new and partial component venvs seed/repair pip.
- PASS: installed Supertonic synthesized a 1.463-second Korean voice sample on
  an NVIDIA GeForce RTX 3070 Ti; all four ONNX sessions used
  `CUDAExecutionProvider`.
- PASS: installer/runtime regression suite passed (33/33), changed PowerShell
  files parsed successfully, and the packaged worker directory had no nested
  duplicate.
- NOTE: the full repository test command still reports unrelated, pre-existing
  UI markup assertion failures in subtitle/silence tests.
- GAP: component receipts do not yet form a general manifest-driven contract
  that automatically covers newly added components.
- GAP: update staging/activation rollback scenarios are not implemented.

## Release artifacts

- `dist/release/TF-agent-0.1.10-setup.exe`
- `dist/release/TF-agent-0.1.10-update.exe`
- SHA-256 (both):
  `45E2438322B428CBC797E71109468A7F6165EDF9E6234D563A5EE4CC2498EF8D`
