# Latest Status

Use this file only for long-running, multi-session, or Goal-driven runs. Short runs can leave it unchanged and record status in the timestamped run artifact.

## Current Goal

Validate and publish the TF-agent 0.1.11 installer candidate as one complete no-download ZIP containing an Inno setup EXE and all adjacent numbered BIN slices.

## Completed

- Retained the complete runtime pack: 26,544 files and 9,607,729,534 installed bytes.
- Verified every runtime file against pack ID `ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e`.
- Passed the 47-test installer/runtime contract suite, the 50-test Premiere effects/preset suite, and PowerShell parsing for all 18 root scripts.
- Corrected the package secret scanner so safe `mask-*` and `task-*` identifiers are not mistaken for standalone OpenAI keys; added a regression test and reverified the staging package.
- Built `dist/release/TF-agent-0.1.11-offline-setup.zip` as the only public artifact with a 2,100,000,000-byte Inno slice ceiling.
- Verified the ZIP contains exactly one setup EXE and three required BIN slices.
- Extracted the public ZIP and reverified all four files against `installer-set-manifest.json`.
- Probed the retained bundled Codex, FFmpeg, ffprobe, Python, WhisperX, Supertonic, cloud compression dependencies, and actual U2Net Cutout processing.
- Recorded the full run in `runs/2026-08-29-0.1.11-offline-spanned-build/run-artifact.md`.

## Remaining

- Run the setup on a clean Windows profile with networking disabled.
- Observe final installed component state and run the installed panel/native, WhisperX transcribe/align, and Supertonic synthesis surfaces.
- Perform reinstall settings-preservation and uninstall data-preservation QA.

## Blocked

- The build workstation has an active Premiere project with unsaved changes and an existing development installation, so running the installer, reinstall, or uninstall here would mutate the user's live environment.
- The setup EXE is not Authenticode-signed, so Windows may show an unknown-publisher warning.
- The bundled ONNX runtime advertised CUDA but could not load `cublasLt64_12.dll` during Cutout smoke; it automatically fell back and produced a valid RGBA result. GPU-specific deployment remains a clean-install QA item.

## Validation Status

- Public ZIP: 5,597,737,417 bytes; SHA-256 `23de0fd8e2d6c0451673eb143273f7a56fae35924691533e0fb387d51175024a`.
- ZIP contents: setup EXE 4,750,903 bytes; BIN slices 2,095,248,640, 2,100,000,000, and 1,396,883,041 bytes.
- Runtime pack ID: `ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e`.
- Runtime manifest verification: 26,544/26,544 files matched size and SHA-256.
- Post-extraction installer part verification: 4/4 files matched size and SHA-256.
- Public release directory contains exactly one ZIP and no raw payload folders or standalone BIN files.
- Installer/runtime contracts: 47/47 passed.
- Premiere effects/preset regressions: 50/50 passed.
- Cutout artifact smoke: exit 0, RGBA 1586x992, alpha range 0-255.
- Verdict: `BUILD PASS / INTEGRITY PASS / INSTALL QA BLOCKED`.

## Next Action

On a clean disconnected Windows profile, extract the whole ZIP, keep the setup EXE and all three BIN files together, run only `TF-agent-0.1.11-offline-setup.exe`, approve UAC, and record install/reinstall/uninstall results before calling the candidate a full public release pass.

## 2026-09-09 follow-up: localized runtime notices

- Source now explains GPU/runtime failures in Korean, English, and Japanese at subtitle/TTS execution, preserves original diagnostics, and avoids an automatic installer launch for a missing GPU.
- Codex authentication-only status is separated from installation failure with explicit user-action instructions.
- Current bundled Supertonic Korean synthesis and WhisperX Korean transcription/alignment passed with process networking blocked and bundled FFmpeg PATH.
- Actual Cutout CPU fallback produced a valid RGBA PNG. Fixed source reporting that incorrectly labelled it CUDA; source now reports the bound provider and displays successful CPU fallback guidance. GPU DLL loading itself remains unresolved for this path.
- Evidence and limitations: runs/2026-09-09-runtime-notices/run-artifact.md.
- No public candidate was rebuilt. The existing 0.1.11 ZIP does not contain these changes. Clean disconnected installation/lifecycle QA and existing contract failures remain release blockers.

## 2026-09-09 latest-source candidate rebuilt (supersedes old ZIP)

- Latest source SHA: 582cf858b2e874644ffa868fd704d3a40bf82cc5.
- Rebuilt dist/release/TF-agent-0.1.11-offline-setup.zip with licensing bridge and all latest panel changes.
- ZIP: 5,597,488,577 bytes; SHA-256 89888e6bed6ce3ecc5b1af0130b1f9e9d5e95246e2429249156c9810d4d7c208.
- 46/46 installer contracts, 163/163 selected feature contracts; 26,544 runtime file hashes; four extracted installer part hashes; ZIP64 verified.
- Sole public artifact retained; duplicate generated installer/audit folders cleaned.
- Evidence: runs/2026-09-09-latest-dist/run-artifact.md and installer-set-manifest.json.
- Verdict: BUILD PASS / INTEGRITY PASS / INSTALL QA BLOCKED. Clean disconnected install, installed feature smoke, reinstall/uninstall remain unverified. No full release-pass claim.
- User raised size concern: measured PyTorch/CUDA 3.753GB plus ASR/alignment models 2.889GB dominate. No distribution architecture change authorized in this run.
