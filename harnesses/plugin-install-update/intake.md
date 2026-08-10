# Intake

## Original request

The installation UI exposes too many numbered choices. First installation
should automatically install every applicable feature, skip components already
ready, and show a final result. Frequent patches should use a lighter update
artifact instead of forcing a full reinstall. If a later plugin version adds or
changes a dependency, either first-install or update execution must detect and
install only that requirement.

## Repeated output

- release-boundary analysis
- setup/update artifact plan
- component inventory and compatibility decision
- automated first-install and update test evidence
- release checklist and QA score

## Current process hypothesis

1. Treat `runtime-lock.json` plus component health probes as the dependency
   source of truth.
2. Replace the default menu with an automatic reconciliation entry point.
3. Keep repair/status actions as command-line recovery operations, not primary
   user choices.
4. Build a setup lane and an update lane from one versioned CEP source.
5. Preserve a complete CEP payload in the update artifact while excluding
   managed runtime payloads; this keeps updates safe and comparatively light.
6. Stage dependency and CEP changes before activation so failure preserves the
   previous working installation.

## Constraints

- Public output is installer-first and remains under `dist/release`.
- Optional runtime packs remain separate and contain no secrets.
- Existing healthy dependencies are never reinstalled merely because the
  plugin version changed.
- User authentication may require one unavoidable interactive Codex login;
  this is not exposed as a numbered setup choice.
- GPU-only components are `NOT_APPLICABLE` when compatible NVIDIA hardware or
  drivers are absent. This must not hide a failure on a machine that is meant
  to support those components.
- Runtime/model downloads may be large, so exact progress and failure details
  are required.
- Normal uninstall/update preserves managed runtime and model data.

## Baseline observations

- `setup-tf-agent.ps1` already implements component status checks and
  `SKIP`/`INSTALL` behavior.
- Its default `Menu` mode still shows ten choices.
- `SetupAll` already installs applicable optional engines sequentially, but it
  is not the default public setup path.
- `build-windows-installer.ps1` currently produces only the setup artifact.
- `installer/TF-agent.iss` installs the base panel and launches the menu-based
  Setup Center after installation.
