# Workflow

## Phase 1: classify the release

Read the changed-file set and complete
`templates/release-boundary-analysis.md`.

- `plugin-only`: CEP HTML/JS/CSS/ExtendScript, small worker code, or docs that
  do not change a runtime requirement.
- `runtime-contract`: a component, version, native tool, Python package, model,
  health probe, install order, or compatibility rule changed.
- `installer-contract`: setup/update orchestration, staging, rollback,
  packaging, signing, or output lanes changed.

A release may have more than one class. Do not infer runtime impact from file
size alone.

## Phase 2: update the component contract

For a runtime-contract change, define or update the component entry before
changing orchestration. Record its ID, applicability rule, required version or
compatibility ID, dependencies, probe, installer, receipt, source hash, and
estimated download size. Reject ambiguous or unpinned downloads.

## Phase 3: implement one reconciler

Setup and update must call the same ordered reconciliation implementation.

1. Acquire the existing runtime mutation lock.
2. Load and validate the component contract.
3. Detect hardware and installed state.
4. Topologically order applicable components.
5. Emit `SKIPPED` for healthy compatible items.
6. Install only missing or stale items, preferring a valid local runtime pack.
7. Re-run each health probe and write its receipt only after success.
8. Reprint the complete final status table.

The public entry point starts this flow directly. It must not call
`Show-SetupMenu` or wait for a component-number choice.

## Phase 4: implement the setup lane

Build `TF-agent-<version>-setup.exe` with the verified CEP payload,
reconciler, component contract, installers, and support documentation. Setup is
valid on both a fresh machine and an existing machine used for complete repair.
It skips everything already compatible.

## Phase 5: implement the update lane

Build `TF-agent-<version>-update.exe` from the complete current CEP payload and
small dependency metadata/scripts only. Before activation:

1. verify an existing installation and installed receipt;
2. compare the new component contract to installed receipts and live probes;
3. reconcile only newly required or incompatible components;
4. stage and verify the complete CEP payload;
5. activate it while preserving user state;
6. write the new plugin receipt.

If no existing installation is found, stop with guidance to use setup. Do not
silently turn update into an untracked first install.

## Phase 6: package and verify

- Produce setup and update in separate staging/output lanes so cleaning or
  rebuilding one cannot remove the other.
- Verify required files, forbidden runtime payloads, version agreement,
  content hashes, secret absence, and machine-path absence.
- Confirm `dist/release` contains only explicitly public installer artifacts.
- Record artifact byte size and SHA-256. Size is evidence, not the release
  boundary: runtime ownership is determined by manifests.

## Phase 7: automated scenario matrix

Run all scenarios against isolated temporary APPDATA/LOCALAPPDATA/CEP roots;
never use the developer's live extension or runtime directories.

1. Fresh machine: all applicable components install automatically.
2. Ready machine: all components skip and receipts remain unchanged.
3. Plugin-only update: CEP changes; runtime receipts and protected data do not.
4. Added component: update installs only the new component, then activates CEP.
5. Changed component version: update changes only that component.
6. No NVIDIA: GPU engines are `NOT_APPLICABLE`; the rest succeeds.
7. Dependency failure: previous CEP remains active and exact error is shown.
8. Corrupt update payload: hash verification blocks activation.
9. Update without base install: update stops and points to setup.
10. Re-run after success: no component is reinstalled.
11. Empty Supertonic venv: automatic setup seeds or repairs pip, installs the
    pinned stack, binds model sessions to CUDAExecutionProvider, and produces
    or reuses all fixed voice samples.

## Phase 8: manual QA

On a disposable Windows profile or VM, run setup without selecting components,
open `Window > Extensions (Legacy) > TF agent`, then run a plugin-only update
and reopen Premiere. In the TTS tab, run status and require the local engine to
report ready, then synthesize one short sample through the same managed Python
used by the panel. Confirm settings and Codex login remain available. A
release claim requires this surface evidence; automated simulation alone is
implementation evidence, not final distribution approval.

## Stop conditions

- Setup or update exposes the old numbered component menu.
- A healthy runtime is reinstalled during a plugin-only update.
- New requirements can be installed only by rerunning setup manually.
- Failure can leave the CEP payload partially replaced.
- Protected data is deleted, packaged, or logged.
- Artifact or scenario evidence is missing.
