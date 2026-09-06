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
