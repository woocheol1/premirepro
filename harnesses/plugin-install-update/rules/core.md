# Core Rules

## User flow

- The normal first-install path has no numbered component menu.
- Setup automatically checks every declared component, skips healthy items,
  installs missing or incompatible applicable items, and reprints final status.
- Update automatically checks compatibility and requires no component choices.
- Keep status and targeted repair modes for diagnostics, scripts, and support;
  do not expose them as the normal first-run decision surface.
- Never claim fully unattended setup when Codex authentication needs user
  interaction. Launch only the necessary login and resume the same flow.

## Component state

- Every installable component has an ID, required/applicable rule, pinned
  version or compatibility ID, health probe, install action, and receipt.
- Use only these result states: `READY`, `INSTALLED`, `SKIPPED`,
  `NOT_APPLICABLE`, and `FAILED`.
- A file's presence alone is not health. Probe the executable/module and verify
  the version or compatibility identity.
- A healthy compatible component is immutable during that run.
- A new component or changed compatibility requirement is reconciled by both
  setup and update using the same implementation path.
- Install order follows declared dependencies, not UI numbering.

## Artifact ownership

- Setup owns first-install bootstrap, automatic reconciliation, the verified
  CEP payload, and repair entry points.
- Update owns a complete verified CEP payload plus the small manifests and
  scripts needed to reconcile changed requirements.
- Update never carries managed Python environments, models, FFmpeg archives,
  Codex login data, caches, or provider secrets.
- An optional offline runtime pack is a separate artifact and is preferred when
  detected; otherwise use pinned official network sources.
- Do not distribute raw package folders or payload ZIP files to end users.

## Compatibility and activation

- The plugin manifest declares the runtime/component contract it requires.
- Dependency reconciliation completes before the new CEP payload is activated.
- Stage the new CEP payload, verify required files and hashes, then replace the
  installed payload as one guarded operation.
- If reconciliation or verification fails, preserve the previous plugin and
  runtime receipts and report the exact failing component.
- Re-running the same setup or update is idempotent.

## Preservation and safety

- Preserve settings, Codex authentication, API-key stores, models, caches,
  downloads, media, and Premiere projects.
- Never install Python packages globally; use TF agent's managed component
  environments.
- Never add a service, startup task, or always-running helper.
- Constrain every cleanup or replacement target to the intended `dist`, CEP
  extension, staging, or `%LOCALAPPDATA%\TFAgent` component root and use
  literal paths.
- Final output always includes all component states and the underlying error
  for failures.
