# Latest Status

Use this file only for long-running, multi-session, or Goal-driven runs. Short runs can leave it unchanged and record status in the timestamped run artifact.

## Current Goal

Use one distributable offline ZIP containing a complete no-download Inno setup set as the default for TF-agent 0.1.10 and all future public installer runs.

## Completed

- Retained the complete runtime pack: 26,544 files and 9,607,729,534 installed bytes.
- Added Inno DiskSpanning support with a 2,100,000,000-byte slice ceiling.
- Added a split offline installer builder that verifies every runtime file, builds the installer set, creates a ZIP64 archive, and checks all entry names, sizes, and hashes.
- Passed the 45-test installer/runtime contract suite and parsed all four changed PowerShell entry points.
- Built `dist/release/TF-agent-0.1.10-offline-setup.zip` as the only public artifact.
- Verified the ZIP contains exactly one setup EXE and three BIN slices.
- Extracted the public ZIP and reverified all four files against `installer-set-manifest.json`.
- Removed duplicate internal installer/QA outputs and obsolete size-audit slices, reclaiming 17,643,554,371 bytes; retained the runtime pack, wheelhouse, native output, and public ZIP.
- Updated `AGENTS.md` and the complete offline-installer harness so future standard builds run `build-offline-split-installer.ps1` and publish only `TF-agent-<version>-offline-setup.zip`.
- Updated README/distribution guidance and regression tests to require whole-ZIP extraction, adjacent BIN slices, and setup-EXE-only execution.

## Remaining

- Approve UAC and complete the elevated install.
- Observe final component state after setup, then perform reinstall-preservation and uninstall lifecycle QA.
- Prove no-download behavior with an actually disconnected-machine run before declaring a full offline release pass.

## Blocked

- The elevated setup attempt was canceled at UAC before Inno created its install log.
- The setup EXE is not Authenticode-signed, so Windows may show an unknown-publisher warning.

## Validation Status

- Public ZIP: 5,598,409,756 bytes; SHA-256 `9b39eb27d7ce2e7b187f092a8b10fb7545cc60e8514b0463e23a3320fbbdd921`.
- ZIP contents: setup EXE 4,748,523 bytes; BIN slices 2,095,251,200, 2,100,000,000, and 1,397,555,100 bytes.
- Runtime pack ID: `ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e`.
- Runtime manifest verification: 26,544/26,544 files matched size and SHA-256.
- Post-extraction installer part verification: 4/4 files matched size and SHA-256.
- Public release directory contains exactly one ZIP and no raw payload folders or standalone BIN files.
- Verdict: `BUILD PASS / INTEGRITY PASS / INSTALL QA BLOCKED`.
- Harness default-contract validation: 46/46 installer/runtime tests passed; portable harness structure passed.

## Next Action

Extract the ZIP, keep all four files together, run `TF-agent-0.1.10-offline-setup.exe`, approve UAC, and record install/reinstall/uninstall results in `runs/2026-08-24-offline-spanned-build/run-artifact.md` before calling it a public release pass.
