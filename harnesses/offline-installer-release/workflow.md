# Workflow

Primary pattern: pipeline with a producer-reviewer gate.

## Phase 1: Release Intake

Owner: Release Packager  
Input: user request, `CSXS/manifest.xml`, `runtime-lock.json`, `runs/latest-status.md`  
Output: completed run artifact sections for version, feature scope, source assets and target paths  
Validation: version and required feature list are explicit; missing source models/tools are named  
Retry: repair missing local build inputs or stop before creating a partial pack

## Phase 2: Source Contract Gate

Owner: Release Packager  
Input: installer/runtime sources and project tests  
Output: parser and contract-test evidence  
Validation: run `node --test tests/self-contained-installer.test.js tests/install-scripts.test.js tests/runtime-layout-install.test.js tests/tts-provider-runtime-manifest.test.js` and parse every changed PowerShell file  
Retry: patch the smallest source or contract test; do not package a red tree

## Phase 3: Offline Runtime Pack

Owner: Release Packager  
Input: verified wheelhouse, managed Python 3.11 source, approved models, FFmpeg/ffprobe, standalone local agent CLI  
Output: `dist/internal/self-contained-runtime-pack` with `manifest.json`  
Validation: one shared Python path; exact package roots resolve locally; `.lib`, headers and tests are excluded; duplicate Whisper ASR cache is absent; every file has size and SHA-256  
Retry: rebuild the entire pack from clean staging after correcting the named source; never hand-edit a completed pack

## Phase 4: Approved Installer Assembly

Owner: Release Packager  
Input: verified core Inno installer and offline runtime pack  
Output: `dist/release/TF-agent-<version>-offline-setup.zip` or a recorded build blocker
Command: `.\build-offline-split-installer.ps1`
Validation: the ZIP opens as Zip64, contains one launchable setup EXE plus every required BIN slice, contains no raw CEP/runtime folder, and `dist/release` contains only that ZIP
Retry: distinguish bootstrap, archive, core installer and payload failures; retry only the failing phase

A connected or direct single-EXE release is outside the default workflow and requires a new explicit user request. Never replace the default ZIP by silently reducing runtimes or models.

## Phase 5: Skeptical Package Review

Owner: Installer Reviewer  
Input: runtime manifest, final ZIP, installer-set manifest, package graph and run artifact
Output: pass/fail review recorded in the run artifact  
Validation: all required feature roots are present; no unselected duplicate wheels/raw pack/public ZIP/BIN files; no secrets or absolute developer paths; byte totals reconcile  
Retry: classify as source, harness or scope defect and return to the owning phase; maximum two review retries

## Phase 6: Disconnected Install

Owner: Runtime QA Executor  
Input: final ZIP and clean Windows test profile
Output: setup log, installed manifest/status, installed byte count  
Validation: extract the whole ZIP, keep every BIN slice adjacent, disable networking, run only the setup EXE, observe visible progress, verify `-OfflineOnly` final status and zero download attempts
Retry: preserve the exact failing step and log; fix the installer instead of manually repairing the test profile

## Phase 7: Feature Smoke

Owner: Runtime QA Executor  
Input: disconnected installed system and real sample media  
Output: component evidence for panel/native plug-in, local agent CLI, FFmpeg, Cutout, WhisperX, Supertonic and Cloud worker  
Validation: follow `qa/rubric.md`; every applicable feature produces an observable output, not only an import success  
Retry: one targeted repair attempt followed by a clean reinstall; recurring failures block release

## Phase 8: Lifecycle And Handoff

Owner: Installer Reviewer  
Input: passing feature evidence and installed profile  
Output: reinstall/uninstall result, final run artifact and updated `runs/latest-status.md`  
Validation: reinstall skips healthy items and preserves settings; uninstall removes installed binaries without deleting user projects/settings; public folder still contains one ZIP
Retry: any data-loss or public-artifact failure blocks handoff

## Handoff Contract

- Producer: Release Packager
- Consumer: Installer Reviewer and Runtime QA Executor
- Artifact: `templates/run-artifact.md` instantiated under `runs/<run-id>/run-artifact.md`
- Required fields: source hashes, manifest ID, compressed/installed bytes, commands, setup log, manual scenarios, failures, final artifact SHA-256
- Validation: no unchecked required gate and no unsupported completion claim
- Retry: return to the earliest phase that can correct the failure

## Approval Gates

- Ask before removing a previously supported runtime feature or model.
- Ask before changing public release shape away from the default offline spanned ZIP.
- Ask before deleting user settings, projects, media or authentication state.

## Stop Conditions

- Required model/tool license prohibits redistribution.
- A required source asset or clean Windows QA surface is unavailable.
- Networking is observed during the self-contained install.
- Any required feature or lifecycle gate fails after two materially different fixes.
