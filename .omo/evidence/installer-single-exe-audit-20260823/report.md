# Installer single-exe audit handoff

Status: DONE

## Scope and confirmed gap

- Audited `installer/TF-agent.iss`, `build-windows-installer.ps1`, `setup-tf-agent.ps1`, `runtime-common.ps1`, all owned runtime installers, panel/package installers, verifier, and distribution docs.
- Confirmed and fixed three review gaps: WhisperX status previously treated a module import as ready; TTS status did not load the Supertonic engine sessions; and the payload verifier omitted the cloud worker requirements file.
- `install-whisperx.ps1 -Mode Status` is non-mutating and checks the managed interpreter/imports, NVIDIA/CUDA, shared managed FFmpeg, worker, runner, and prefetched ASR/alignment snapshots before exit 0.
- `setup-tf-agent.ps1` runs WhisperX and TTS status in isolated `powershell.exe -NoProfile -ExecutionPolicy Bypass -File ... -Mode Status` children through `Invoke-CaptureResult`; nonzero child exits are classified as `NEEDS SETUP` without aborting the parent.
- `Test-TtsEngineReady` now loads `TTS(model="supertonic-3")`, verifies all four ONNX sessions bind to `CUDAExecutionProvider`, and sets `HF_HUB_OFFLINE=1`; status checks samples but does not generate or rewrite them.
- TTS status executes the probe through a direct encoded `python -c` call, takes the component mutex, and skips state writes; live hashes confirm no fixed probe file, sample, or runtime-state mutation.
- WhisperX status runs one real `client\whisperx-worker.py` `action=prepare` request with offline environment flags and verifies a successful worker protocol result; live hashes confirm no state, runner, or install-log mutation.
- WhisperX Install mode now distinguishes package compatibility from `find_spec`; broken imports/CUDA use `--force-reinstall`, while compatible environments avoid package reinstall.
- Partial WhisperX repair now force-reinstalls WhisperX before `Ensure-CudaPyTorchForWhisperX`, then verifies imports/CUDA so dependency resolution cannot replace the pinned CUDA Torch runtime.
- `verify-premiere-agent-package.ps1` now requires `client\tts-provider-worker\requirements.txt`.
- `verify-premiere-agent-package.ps1` now also requires `client\whisperx-worker.py`.

## Evidence

| Criterion | Scenario / invocation | Binary observable | Artifact |
|---|---|---|---|
| WhisperX full health and child isolation | `powershell.exe ... -File .\setup-tf-agent.ps1 -Mode Status` with healthy and empty-`LOCALAPPDATA` scenarios | Healthy exit 0; empty runtime reports `WhisperX NEEDS SETUP` and parent continues to `AFTER_SETUP_STATUS` | `validation-output.txt` |
| TTS engine health | `powershell.exe ... -File .\install-supertone3-tts.ps1 -Mode Status` | Exit 0 after actual Supertonic engine load and four CUDA ONNX session probes; no sample generation code in the status probe | `validation-output.txt` |
| Payload completeness | `node --test tests/install-scripts.test.js` contract with requirements removal represented by absence from `$requiredFiles` | Contract fails in red before adding the required entry and passes in green; verifier list includes `client\tts-provider-worker\requirements.txt` | `tests/install-scripts.test.js`, `validation-output.txt` |
| Full installer/runtime contracts | `node --test tests/install-scripts.test.js tests/runtime-layout-install.test.js tests/tts-engine-install.test.js tests/tts-cloud-runtime-install.test.js tests/subtitle-engine-install.test.js` | 48 tests passed, 0 failed, including all four review-blocker contracts | `validation-output.txt` |
| PowerShell syntax | Windows PowerShell parser over all owned `.ps1` files | `PASS` for all 11 owned scripts | `validation-output.txt` |
| Runtime status path | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\setup-tf-agent.ps1 -Mode Status` | exit `0`; table prints WhisperX OK and `TTS engine OK Supertonic engine, CUDA provider, and samples are ready.` | `validation-output.txt` |
| Unhealthy runtime path | Setup status with `LOCALAPPDATA` redirected to an empty temp root | wrapper exit `0`, full status table continues, both child statuses are `NEEDS SETUP` with exact `MISSING` details, and `AFTER_SETUP_STATUS` is printed | `validation-output.txt` |
| Baseline installer contracts | `node --test tests/install-scripts.test.js` before the new contracts | 21/21 passed | `validation-output.txt` |

## Final validation

- TDD red: four review-blocker failures plus the later repair-order assertion were observed before their fixes; green: relevant installer/runtime suite 48 passed, 0 failed.
- Windows PowerShell parser: all 11 owned PowerShell files passed.
- Healthy WhisperX and TTS status invocations: exit 0 with the full runtime probes and no observed mutation.
- Empty-runtime status invocation: wrapper exit 0 and Setup Center continued through the full status table.
- `git diff --check`: exit 0.

Changed source surfaces in the shared worktree: `setup-tf-agent.ps1`, `install-whisperx.ps1`, `install-supertone3-tts.ps1`, `verify-premiere-agent-package.ps1`, `tests/install-scripts.test.js`, `docs/DISTRIBUTION_GUIDE.md`, and `README.md`.
