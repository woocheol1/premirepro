# TF-agent 0.1.10 Offline Spanned Installer Run

## Candidate

- Public artifact: `dist/release/TF-agent-0.1.10-offline-setup.zip`
- ZIP bytes: `5,598,409,756`
- ZIP SHA-256: `9b39eb27d7ce2e7b187f092a8b10fb7545cc60e8514b0463e23a3320fbbdd921`
- Runtime pack ID: `ed698c49ec33104f19c730f4699ef4a327801d044df607fb00dbcf13b3470d0e`
- Runtime manifest files: `26,544`
- Runtime installed bytes: `9,607,729,534`

## ZIP Contents

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `TF-agent-0.1.10-offline-setup.exe` | 4,748,523 | `0fd3db716f6082135a720158949c2497378794ae52b29f5f5763288dd1d0cdad` |
| `TF-agent-0.1.10-offline-setup-1.bin` | 2,095,251,200 | `22dcb6d2e52b2cf2506a2dd07eb963f0306480c30c221aa7ac8e8b2f4e164b89` |
| `TF-agent-0.1.10-offline-setup-2.bin` | 2,100,000,000 | `d56c6cd5c84ac8298e7c0f42097e9b6872dbf2fa3da91c5162edded109abc0cd` |
| `TF-agent-0.1.10-offline-setup-3.bin` | 1,397,555,100 | `31725b86e1336e2b7e52f277902e1f0f0b5a4f927784a5086d6e44d5c55ab65f` |

The end user distributes one ZIP, extracts all four files into one directory, and runs only the setup EXE. The BIN slices are opaque Inno installer data and are not run separately.

## Evidence

- Source contract suite: 45 tests passed, 0 failed.
- PowerShell parsing: `build-windows-installer.ps1`, `build-offline-split-installer.ps1`, `install-bundled-runtime.ps1`, and `setup-tf-agent.ps1` passed.
- Runtime manifest verification: all 26,544 files matched declared size and SHA-256 before compilation.
- Inno DiskSpanning build: passed with a 2,100,000,000-byte slice ceiling.
- ZIP structure verification: exactly one setup EXE and three BIN slices; no extracted CEP payload or raw runtime folder.
- Post-extraction verification: all four extracted files matched the installer-set manifest size and SHA-256.
- `dist/release` cleanup: exactly one public ZIP remains.
- Internal cleanup: removed the extracted QA copy, duplicate split-installer set, obsolete size-audit Inno output, and empty build folder; reclaimed `17,643,554,371` bytes (`16.432 GiB`). The runtime pack, wheelhouse, native output, and public ZIP remain.
- Authenticode: setup EXE is not signed.
- Elevated install attempt: UAC was canceled before Inno created its install log, so installation, reinstall, uninstall, and disconnected-machine behavior are not release-passed in this run.

## Verdict

`BUILD PASS / INTEGRITY PASS / INSTALL QA BLOCKED`

This is a valid public candidate artifact, but not a full release pass until an elevated install is completed and final component status, reinstall preservation, uninstall behavior, and offline execution are observed.
