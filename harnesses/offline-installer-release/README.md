# Offline Installer Release

Use this harness when changing TF agent packaging, the Windows installer, shared Python paths, bundled models/tools, offline repair, release cleanup, or installer size. Also use it when a user reports that setup downloads files, stalls without a visible step, produces extra public artifacts, or works only on the build PC.

## How To Use

1. Read `manifest.md`, `rules/core.md`, and `runs/latest-status.md`.
2. Complete `intake.md` for the requested release.
3. Follow `workflow.md` without skipping the clean-install phase.
4. Save commands, byte counts, hashes, screenshots/logs, and failures with `templates/run-artifact.md`.
5. Score the release with `qa/rubric.md`.
6. Publish only `dist/release/TF-agent-<version>-setup.exe` after every required gate passes.

## Core Rule

An installer is not accepted because it compiled. It is accepted only after payload verification, disconnected installation, post-install feature probes, release-folder inspection, and uninstall/reinstall checks are recorded.
