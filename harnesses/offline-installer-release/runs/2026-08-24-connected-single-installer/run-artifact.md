# Installer Run Artifact

## Run Identity

- Run ID: `2026-08-24-connected-single-installer`
- Version: `0.1.10`
- Commit/worktree note: `dd49c42`; shared dirty worktree, only files listed under Fixes are attributed to this run
- Distribution mode: one connected, state-driven Windows setup EXE
- Public artifact: `dist/release/TF-agent-0.1.10-setup.exe`

## Confirmed Distribution Decision

- `auto_movie2` currently builds separate Runtime Setup and App Setup installers; its large Runtime Setup also enables Inno `DiskSpanning`, which requires adjacent BIN slices.
- TF agent does not use either split. Its standard installer embeds the CEP panel, native plug-in, setup center and component installers in one EXE.
- Missing optional runtimes are installed by the state-driven setup flow. Ready components are skipped.
- The complete no-download runtime remains unsuitable for one EXE: the prior full payload produced a 6,834,531,302-byte executable and failed the Windows loader boundary.

## Source Gates

- Harness-required suite before changes: 41/41 passed.
- Failing-first Windows path test: returned `runtime\\shared-python\\bin\\python3` when `OS` was absent.
- Failing-first PEP 668 tests: 3 failures for missing `--break-system-packages` / uv system flags.
- Failing-first platform-path test: detected remaining `$env:OS` / `$IsWindows` branches.
- Final affected Node suite: 96/96 passed.
- Final PowerShell parser gate: 14/14 installer/runtime scripts passed.
- Package folder verifier: passed twice during the final build.
- JavaScript LSP diagnostics did not return within its 3-second freshness window; Node syntax and behavioral execution passed in the 96-test suite.

## Fixes

- `runtime-common.ps1`: detect Windows from the runtime platform, independent of inherited shell variables; reuse the predicate for shared Python.
- `setup-tf-agent.ps1`: use the same platform predicate for registry Codex discovery and legacy Python paths.
- `install-whisperx.ps1`: allow direct pip mutation of the uv-managed shared Python.
- `install-supertone3-tts.ps1`: allow direct pip mutation and use the correct Windows sample root.
- `install-cloud-tts.ps1`: use uv `--system --break-system-packages` for the shared interpreter.
- `tests/runtime-layout-install.test.js`, `tests/tts-cloud-runtime-install.test.js`: lock Windows-no-OS and PEP 668 behavior.

## Runtime QA

- Initial `SetupAll` reproduced three exact failures: WhisperX, Supertonic and Cloud TTS were rejected by PEP 668 as an externally managed environment. Evidence: `setup-all-red-pep668.log`.
- Corrected `SetupAll` installed and verified:
  - WhisperX package, CUDA PyTorch, runner and prefetched Korean models.
  - Supertonic 1.3.1; all four ONNX sessions included `CUDAExecutionProvider`; ten Korean WAV samples were generated.
  - Cloud TTS worker requirements; status returned ready without requiring provider secrets.
- Final idempotent `SetupAll`: exit 0; all seven component steps reported `SKIP ... already ready`; every final status row reported `OK`. Evidence: `setup-all-idempotent.log`.
- Existing panel, Premiere Pro, Codex CLI 0.149.1, FFmpeg 8.0.1, cutout models and NVIDIA GPU also reported `OK`.
- The pre-fix TTS probe created 11 regenerable QA samples (about 2.3 MB) under `<USERPROFILE>/.local/share/TFAgent/tts/samples`. Exact-target cleanup was attempted after the Windows path fix, but workspace policy blocked deletion outside the repository; the normal `%LOCALAPPDATA%` samples were not modified.

## Elevated Installer QA

- Windows recognized and launched the final setup surface through the UAC boundary.
- The interactive `runas` attempt was canceled at UAC (`The operation was canceled by the user`) before Inno created an install log.
- Therefore candidate-driven native plug-in copy, reinstall preservation and uninstall lifecycle were not completed in this run.
- No claim is made that this is a full public release pass. The artifact is a verified build candidate pending an approved elevated lifecycle run.

## Final Artifact

- Path: `dist/release/TF-agent-0.1.10-setup.exe`
- Bytes: `4,158,396` (3.966 MiB)
- SHA-256: `d2fceb5e7f2680051b027a4a76104eb70fbe6f1ee79f7a01b121e532e8edbc7c`
- Product version: `0.1.10`
- Authenticode: `NotSigned`
- Release folder: exactly one EXE; no BIN or ZIP files; installer staging removed

## Verdict

- Single-file build and package gates: PASS
- State-driven runtime install and idempotent rerun: PASS
- Full offline one-EXE gate: NOT APPLICABLE to this connected candidate; still physically blocked for the complete payload
- Elevated install/reinstall/uninstall gate: NOT PASSED because UAC approval was canceled
- Public release verdict: NOT A RELEASE PASS until elevated lifecycle QA completes
