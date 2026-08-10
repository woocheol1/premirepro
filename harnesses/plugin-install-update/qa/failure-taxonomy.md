# Failure Taxonomy

- `FLOW_MENU_REGRESSION`: normal setup/update still asks for component numbers.
- `STATE_FALSE_READY`: component is skipped without a successful versioned
  health probe.
- `VENV_UNSEEDED`: a new or partial managed venv lacks pip and cannot repair
  itself before a Python installer calls `python -m pip`.
- `TTS_FALSE_READY`: package imports pass but CUDA provider/session binding or
  the fixed sample manifest is missing.
- `STATE_UNNECESSARY_REINSTALL`: healthy compatible runtime is reinstalled.
- `CONTRACT_DRIFT`: setup and update use different component requirements or
  reconciliation logic.
- `UPDATE_RUNTIME_BLOAT`: update embeds managed environments, models, archives,
  caches, or credentials.
- `NEW_DEPENDENCY_MISSED`: a new/changed requirement is not reconciled by update.
- `PARTIAL_ACTIVATION`: failed reconciliation or verification leaves a partial
  new CEP payload active.
- `ROLLBACK_DATA_LOSS`: rollback removes settings, auth, models, cache, media,
  projects, or valid runtime receipts.
- `APPLICABILITY_ERROR`: unsupported hardware is treated as ready or a genuine
  supported-machine failure is hidden as `NOT_APPLICABLE`.
- `ARTIFACT_LANE_COLLISION`: building/cleaning setup removes or overwrites update,
  or vice versa.
- `PUBLIC_PAYLOAD_EXPOSURE`: raw payload folder/ZIP is treated as public output.
- `VERSION_OR_HASH_DRIFT`: artifact, manifest, receipt, or payload identity
  disagrees.
- `ERROR_OBSCURED`: the exact component, step, and underlying error are absent.
- `MANUAL_GATE_MISSING`: release is approved without fresh-install and update
  observation through Premiere.
