# Offline Installer Run Artifact

## Run Identity

- Run ID: `2026-08-29-0.1.11-offline-spanned-build`
- Version: `0.1.11`
- Commit/worktree note: Shared dirty worktree; preserve unrelated user changes and package the current verified source tree.
- Operator: Codex

## Inputs

- Runtime lock: `runtime-lock.json`
- Wheelhouse: `dist/internal/offline-size-audit/wheelhouse`
- Managed Python source: retained verified self-contained runtime pack
- Model sources: retained verified self-contained runtime pack
- FFmpeg source: retained verified self-contained runtime pack
- Codex source/version: retained verified self-contained runtime pack

## Build Evidence

- Commands and exit codes:
  - `node --test tests/self-contained-installer.test.js tests/install-scripts.test.js tests/runtime-layout-install.test.js tests/tts-provider-runtime-manifest.test.js` -> exit `0`, 47/47 passed.
  - `node --test tests/premiere-preset-command-palette.test.js tests/premiere-preset-engine.test.js tests/premiere-built-in-effects-host.test.js` -> exit `0`, 50/50 passed.
  - PowerShell parser over the 18 root `*.ps1` files -> exit `0`; the changed package verifier also parsed independently.
  - `powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./build-offline-split-installer.ps1 -Version 0.1.11` -> failed in package secret scanning after the runtime pack passed 26,544/26,544 file checks; see Failures And Retries.
  - `powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./build-offline-split-installer.ps1 -Version 0.1.11 -SkipRuntimeManifestVerification` -> exit `0`; the exact unchanged pack had already passed full verification in the immediately preceding attempt.
- Runtime manifest pack ID: `ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e`
- Runtime files / installed bytes: 26,544 / 9,607,729,534
- Final ZIP path / bytes / SHA-256: `dist/release/TF-agent-0.1.11-offline-setup.zip` / 5,597,737,417 / `23de0fd8e2d6c0451673eb143273f7a56fae35924691533e0fb387d51175024a`
- ZIP entry list / bytes / SHA-256 per setup EXE and BIN slice:
  - `TF-agent-0.1.11-offline-setup.exe` / 4,750,903 / `3f5f269bf5ec5415c9626765e80eb5a98054cc24507fb96e41ec5fab4fcd23a2`
  - `TF-agent-0.1.11-offline-setup-1.bin` / 2,095,248,640 / `cdcf5e2fa16edd8b19e5329066b545bb4915b6a8d5e1ef29e0d3b5476d2511e8`
  - `TF-agent-0.1.11-offline-setup-2.bin` / 2,100,000,000 / `20251ebe94c14fe7ee8e910b9a26bd0a82c463007b4f1d6abc0c022f1574f14e`
  - `TF-agent-0.1.11-offline-setup-3.bin` / 1,396,883,041 / `d433d9ff2aef9285bc013f8547312c80199a9fa1102b844b5b547dc5622b33b45`
- Inno disk slice ceiling: `2100000000`
- `dist/release` listing: exactly one item, `TF-agent-0.1.11-offline-setup.zip`.

## Package Audit

- Resolved distributions: retained verified runtime pack and offline wheelhouse; package verification passed before Inno compilation.
- Excluded duplicate/unselected artifacts: public ZIP has only the setup EXE and its three required BIN slices; no raw CEP payload, runtime folder, or standalone public BIN output is present.
- Pruned development files: internal package staging was removed automatically after compilation; generated installer-set and extraction directories are cleanup-only internal artifacts.
- Secret/absolute-path scan: passed after correcting the OpenAI key detector to require a token boundary before `sk-`. The previous detector falsely matched the `sk-` substring inside safe `mask-*` and `task-*` identifiers. A regression test confirms safe identifiers do not match while a standalone key shape still does.

## Disconnected Installation

- Test profile/machine: build workstation only; not a clean profile.
- ZIP extraction path and extracted entry verification: extracted to `dist/internal/offline-release-qa-0.1.11`; 4/4 files matched `installer-set-manifest.json` names, sizes, and SHA-256 values.
- Network-disabled evidence: not run.
- Setup EXE launched with every BIN slice adjacent: not run; an active Premiere project has unsaved changes and the machine contains the development installation.
- Setup duration and visible steps: not available.
- Setup log: not available.
- Final component status: not available; this candidate is not declared a full offline release pass.

## Feature Smokes

- Panel/native: current source package passed the installer/runtime contract and the 50-test Premiere effects/preset suite; installed-panel launch was not exercised from this setup candidate.
- Codex: bundled executable returned exit `0`, `codex-cli 0.149.0`.
- FFmpeg/ffprobe: both bundled executables returned exit `0`, version `8.0.1-essentials_build-www.gyan.dev`.
- Cutout: bundled Python + bundled U2Net model + current worker produced `evidence/cutout-smoke.png` with exit `0`; RGBA 1586x992, alpha range 0-255, 1,573,285 transparent pixels, total 1,695 ms. ONNX warned that `cublasLt64_12.dll` was unavailable and completed through automatic provider fallback.
- WhisperX transcribe/align: bundled Python imported WhisperX successfully; an actual GPU transcribe/align run was not performed on this installation candidate.
- Supertonic CUDA synthesis: bundled Python imported Supertonic 1.3.1; actual WAV synthesis was not performed on this installation candidate.
- Cloud worker: bundled Python imported httpx2 2.9.1, Brotli 1.2.0, and zstandard 0.25.0; network provider calls were intentionally not made.

## Lifecycle

- Reinstall/settings preservation: not run on the active development workstation.
- Uninstall/data preservation: not run on the active development workstation.

## Failures And Retries

- Failure: the first build reported `OpenAI API key-like content exists: client/index.html` after verifying all 26,544 runtime files.
- Owning phase: package secret scanning in `verify-premiere-agent-package.ps1`.
- Materially different retry: fingerprinting every match showed all 44 candidates were `sk-` substrings inside longer safe identifiers, with zero token-boundary matches. The scanner was changed to `(?<![A-Za-z0-9_])sk-...`, protected by a red/green regression test, and the unchanged staging package passed verification. The build then resumed with `-SkipRuntimeManifestVerification` because the exact runtime pack had already completed the full hash pass.

## Verdict

- PASS/FAIL: `BUILD PASS / INTEGRITY PASS / INSTALL QA BLOCKED`
- Remaining limitations: setup EXE is not Authenticode-signed; clean disconnected install, installed-surface feature smoke, reinstall preservation, and uninstall preservation remain unverified.
- Next action: on a clean disconnected Windows profile, extract the whole ZIP, keep all four files adjacent, run only `TF-agent-0.1.11-offline-setup.exe`, approve UAC, and record install/reinstall/uninstall evidence before promoting this candidate to a full public release pass.
