# Bundled runtime verification, 2026-09-09

Scope: local staged runtime feature execution, no installer invocation, no downloads, no paid APIs, no environment installation. Evidence files are intentionally retained QA artifacts. Process-only environment variables terminate with each probe; bytecode writes disabled.

Hypotheses: GPU hardware/driver absence; bundled CUDA DLL search-path failure; missing or incompatible model/worker. Current machine inference refutes hardware absence and model incompatibility. Supertonic torch-first loading binds CUDA successfully; this does not resolve the separate historical Cutout DLL path issue.

## Commands

From repository root, run each command separately:

```bash
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader
PYTHONDONTWRITEBYTECODE=1 PYTHONUTF8=1 dist/internal/self-contained-runtime-pack/runtime-root/TFAgent/runtime/shared-python/python.exe harnesses/offline-installer-release/runs/2026-09-09-runtime-notices/evidence/runtime-probe.py tts
PYTHONDONTWRITEBYTECODE=1 PYTHONUTF8=1 dist/internal/self-contained-runtime-pack/runtime-root/TFAgent/runtime/shared-python/python.exe harnesses/offline-installer-release/runs/2026-09-09-runtime-notices/evidence/runtime-probe.py whisperx
```

All final commands exited 0. Probe sets HF_HUB_OFFLINE and TRANSFORMERS_OFFLINE, blocks Python socket.connect, disables Supertonic auto_download, and uses only the bundled FFmpeg directory plus Windows System32 on PATH. This is process-level no-download evidence, not a physically disconnected clean-PC test.

## Observed results

- NVIDIA GeForce RTX 3070 Ti, driver 610.62, 8192 MiB.
- Bundled Python 3.11.15, Torch 2.8.0+cu126, CUDA 12.6, torch.cuda.is_available True; actual CUDA tensor reduction produced 16.0.
- Supertonic: all four real ONNX sessions bound CUDAExecutionProvider and CPUExecutionProvider; synthesized Korean WAV at 44100 Hz. See runtime-tts.log and runtime-supertonic-ko.wav. Native ONNX warnings in log concern node assignments/memcpy performance; no CUDA DLL loading failure occurred. Some native stderr is UTF-16 interspersed with UTF-8.
- Actual client/whisperx-worker.py WhisperxWorker.transcribe: GPU large-v3-turbo transcription followed by CPU Korean word alignment, 2 segments, exit 0. SRT and JSON include the correct sentence and nonempty word timestamps. See runtime-whisperx-isolated.log and runtime-whisperx/.
- Korean transcript: 안녕하세요. 설치 후 음성 생성 기능을 확인하고 있습니다.

## Probe corrections and limitations

An evidence-script edit initially failed from the host Python default cp949 decoding; explicit UTF-8 fixed it. First isolated PATH probe used an incorrect bin suffix and correctly raised WinError 2 at ffmpeg. Correct directory is tools/ffmpeg/8.0.1, after which inference passed. These were test-harness mistakes, not product failures. The original inherited-PATH pass remains in runtime-whisperx.log; rely on runtime-whisperx-isolated.log for portability evidence.

No clean Windows installation/reinstallation/uninstallation was performed; workstation has an existing development environment. Existing Windows driver/system DLL availability remains a clean-PC variable. Panel/Premiere import and user-visible notifications are outside this probe. Languages other than Korean and GPU-less hardware were not inferred as supported from this run. No source or bundled runtime files changed by this subtask; only this evidence directory was written.

## Cutout follow-up

Command: same bundled Python/env prefix with `runtime-cutout-probe.py`. Exit 0. Real `client/cutout-worker.py` process_image with fast/automatic U2Net used repository image.png; no downloads and isolated PATH as above. A read-only wrapper observes session.inner_session.get_providers without changing provider selection. Output runtime-cutout.png verified RGBA 914x279, alpha min/max 0/255, 251649 transparent pixels and 3357 opaque pixels.

The actual session ran CPUExecutionProvider only. The worker report incorrectly said CUDAExecutionProvider because cutout_engine._provider_name uses advertised provider availability rather than the active session. Evidence runtime-cutout-result.json records both values. The GPU loading warning is nonfatal to this background removal operation, but GPU status reporting is inaccurate and should show the CPU fallback to the user. Runtime log retained in runtime-cutout.log.

## Cutout provider fix and final rerun

The above incorrect CUDA label was reproduced before editing; regression failure is preserved in cutout-provider-red.log. Fixed client/cutout_engine.py to read refinement_session.inner_session.get_providers()[0], preserving successful CPU inference. Adds gpuFallback boolean and gpuFallbackReason factual diagnostic only when CUDA was requested by rembg's automatic provider policy but CPU actually bound. Intentional CPU operation produces false and an empty reason.

Final real rerun overwrites runtime-cutout-result.json and runtime-cutout.log with corrected behavior: executionProvider CPUExecutionProvider, actualSessionProviders CPUExecutionProvider, gpuFallback true, reason "CUDAExecutionProvider was requested, but the model session bound to CPUExecutionProvider." RGBA and alpha verification still pass; native DLL error remains nonfatal.

Focused regression plus existing Cutout suites: 22 tests passed (cutout-provider-green.log). Updated existing fake sessions to provide the real session provider API. Changed files: client/cutout_engine.py, tests/test_cutout_precision_pipeline.py, tests/test_cutout_worker_selection.py. LSP diagnostics requested for all three files but each timed out waiting for fresh diagnostics; no clean diagnostic claim is made.
