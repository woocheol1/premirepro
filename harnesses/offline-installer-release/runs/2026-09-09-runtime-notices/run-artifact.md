# Runtime notice and portability verification — 2026-09-09

## Scope and public artifact

User requested localized explanations at feature execution and further dependency verification. This run changes source and tests; it does not assemble, publish, install, reinstall, or uninstall a public candidate.

Existing public ZIP remains dist/release/TF-agent-0.1.11-offline-setup.zip, 5,597,737,417 bytes, SHA-256 23de0fd8e2d6c0451673eb143273f7a56fae35924691533e0fb387d51175024a (rechecked in preceding audit). It contains none of this run's source changes until rebuilt. Retained runtime pack ID: ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e.

## Changes

- Subtitle and TTS runtime failures explain missing GPU/driver, CUDA DLL loading, insufficient GPU memory, missing library, and missing model in Korean, English, and Japanese. Original diagnostics remain visible; changing language preserves the failure. Status is announced as an alert and long paths wrap.
- Missing-GPU TTS generation stops before installer execution. Failed subtitle GPU probes retain their original error instead of triggering automatic repair or collapsing into a generic retry message.
- Cutout reports the actual bound provider after inference. A verified CPU fallback remains a successful PNG result and displays a localized explanation, including slower processing and driver/runtime checks.
- Automatic setup distinguishes installed-but-unauthenticated Codex as USER_ACTION_REQUIRED. It prints explicit login instructions in the Windows UI language, including final status, while preserving failures for missing binaries and unknown authentication checks.

## Verification evidence

- contracts.log: 97 Node checks, 96 pass; one existing failure in tests/install-scripts.test.js:39 because install-premiere-agent.cmd is present. No failing check removed or weakened.
- panel-contracts.log: 245/251 pass. panel-baseline.log reproduces exactly the same six failures with only this task's changed index.js functions replaced in memory by their pre-change versions (baseline-check.cjs). Failures concern paste, subtitle correction language, Library track insertion, silence review, tick-string ranges, and Project Media overflow contracts. Unrelated working-tree changes preserved.
- New runtime notice cases demonstrate the original red failure (generic subtitle error and installer invocation without GPU) then pass for classification, original diagnostic retention, all three locales, and both generation guards.
- setup-evidence.md and setup-auth-green.log: actual PowerShell functions with synthetic component states; four states, three languages, final table and parser pass. No live login or installation performed.
- evidence/runtime-verification.md: real bundled Supertonic Korean WAV, GPU WhisperX Korean transcription and word alignment, and Cutout RGBA output. Python networking blocked, local model download disabled, PATH restricted to bundled FFmpeg and Windows System32. This is process isolation, not a disconnected clean machine.
- Cutout provider reporting reproduced red, then 22 Python tests pass (evidence/cutout-provider-green.log). Actual corrected worker returns CPUExecutionProvider and gpuFallback=true with valid RGBA 914x279, alpha 0–255. The original GPU DLL loading issue remains nonfatal; it is now accurately reported.
- JavaScript syntax checks and changed-file whitespace checks pass. LSP requests timed out or lost the daemon connection; no clean LSP claim.
- UI details and fixture boundaries: ui-evidence/report.json. Actual TTS generation click uses a synthetic no-GPU Node/CEP backend in real Chrome. Subtitle and Cutout notices are renderer-level injected diagnostics, not Premiere end-to-end runs. Korean narrow-screen TTS screenshot inspected directly.

## Release verdict and limits

SOURCE NOTICE FIXES / LOCAL FEATURE SMOKE VERIFIED; PUBLIC RELEASE NOT PROMOTED.

Clean Windows disconnected installation, installed Premiere panel/native behavior, reinstall/settings preservation, and uninstall/data preservation remain unavailable in this run. Existing source-contract failures also block installer promotion. Current GPU successes rely on this machine's NVIDIA driver and Windows system libraries and do not prove every other PC works. Public ZIP was deliberately left unchanged.
