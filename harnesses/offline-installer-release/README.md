# Offline Installer Release

Use this harness when changing TF agent packaging, the Windows installer, shared Python paths, bundled models/tools, offline repair, release cleanup, or installer size. Also use it when a user reports that setup downloads files, stalls without a visible step, produces extra public artifacts, or works only on the build PC.

The default public artifact is `dist/release/TF-agent-<version>-offline-setup.zip`. It contains one launchable Inno setup EXE plus adjacent numbered BIN slices so the complete runtime can be delivered without crossing the Windows executable boundary. A connected or direct single-EXE release is an explicit exception and must not replace this default without a new user request.

## How To Use

1. Read `manifest.md`, `rules/core.md`, and `runs/latest-status.md`.
2. Complete `intake.md` for the requested release.
3. Follow `workflow.md` without skipping the clean-install phase.
4. Save commands, byte counts, hashes, screenshots/logs, and failures with `templates/run-artifact.md`.
5. Score the release with `qa/rubric.md`.
6. Build the default public candidate with `build-offline-split-installer.ps1` and publish only `TF-agent-<version>-offline-setup.zip` after every required gate passes.

## Default Build

```powershell
.\build-offline-split-installer.ps1
```

The recipient extracts the whole ZIP, keeps the setup EXE and every BIN slice in one directory, and runs only the setup EXE. The setup must use the embedded verified runtime pack and perform no install-time downloads.

## Core Rule

An installer is not accepted because it compiled. It is accepted only after payload verification, disconnected installation, post-install feature probes, release-folder inspection, and uninstall/reinstall checks are recorded.
