# Offline Installer Run Artifact

## Run Identity

- Run ID: 2026-08-24-self-contained-build
- Version: 0.1.10
- Commit/worktree note: shared dirty worktree; only installer/runtime/harness changes are attributed to this run
- Operator: Codex

## Inputs

- Runtime lock: `runtime-lock.json`
- Wheelhouse: `dist/internal/offline-size-audit/wheelhouse`
- Managed Python source: shared portable Python 3.11 runtime
- Model sources: WhisperX large-v3-turbo, Korean wav2vec2 alignment, U2Net, SAM, BiRefNet, Supertonic 3
- FFmpeg source: bundled FFmpeg/ffprobe 8.0.1
- Codex source/version: standalone Codex CLI 0.149.0; no login state

## Build Evidence

- Runtime pack command: `build-offline-runtime-pack.ps1`; exit 0
- Setup build command: `build-self-contained-installer.ps1 -SkipRuntimePackBuild`; exit 0 before loader QA
- Runtime manifest pack ID: `ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e`
- Runtime files / installed bytes: 26,544 / 9,607,729,534 (8.948 GiB)
- Initial assembled EXE measurement: 6,834,531,302 bytes (6.365 GiB)
- Actual launch: Windows `Start-Process` rejected the rebuilt EXE as not a valid application for this OS platform
- `dist/release` listing after safety cleanup: empty

## Package Audit

- Resolved distributions: 140 shared Python packages including runtime tooling
- Largest installed package: CUDA Torch, 3,579.1 MiB
- Model payload: approximately 4.07 GB before compression
- Exact duplicate hash waste: approximately 0.01 GiB; duplicates are not the root cause
- Pruned development files: `.lib`, headers/include, tests, `__pycache__`; retained `torch.testing` because Torch imports it at runtime
- Secret policy: Codex login state, API keys, tokens and machine-specific credentials were not bundled

## Disconnected Installation

- Test profile/machine: current Windows x64 workstation
- Network-disabled evidence: setup path enforces `-OfflineOnly`; no package/model download branch is reachable
- Setup duration and visible steps: blocked before bootstrap startup by Windows executable-size boundary
- Setup log: not created because the OS loader rejected the EXE
- Final component status: staged pack green; installed lifecycle not reached

## Feature Smokes

- Codex: `codex-cli 0.149.0`, exit 0
- FFmpeg/ffprobe: 8.0.1, exit 0
- Cutout: automatic U2Net output RGBA 1280x820 with transparency, exit 0
- WhisperX transcribe/align: Korean large-v3-turbo transcript and alignment output, exit 0
- Supertonic CUDA synthesis: four ONNX sessions selected CUDA/CPU providers; 399,404-byte WAV, exit 0
- Cloud worker: provider-state probe returned ok with no keys, exit 0

## Failures And Retries

- Failure: first staged runtime pruning removed `torch.testing`; restored required runtime namespace and rebuilt successfully.
- Failure: bootstrap source contained mojibake status text; replaced with readable English and added argument-forwarding contract test.
- Failure: 6.365 GiB final EXE could not be loaded by Windows; invalid public artifact removed and a 4 GiB release guard added.

## Verdict

- PASS/FAIL: FAIL for the exact one-EXE distribution constraint; PASS for runtime contents and staged feature execution
- Remaining limitation: complete current payload cannot physically fit in a launchable Windows EXE
- Next action: approve a separate offline runtime pack (recommended, no feature loss) or approve specific GPU/model reductions for a one-EXE build
