# plugin-install-update

This harness governs TF agent's Windows first-install and update experience.
It turns the current component menu into a state-driven automatic flow and
keeps frequent plugin updates independent from unchanged managed runtimes.

## Product contract

Public Windows releases have two user-facing lanes:

1. `TF-agent-<version>-setup.exe` for a first install or complete repair.
2. `TF-agent-<version>-update.exe` for an existing installation.

Both lanes use the same component inventory and health probes. Setup checks
every applicable component and installs only what is missing or stale. Update
refreshes the plugin payload and runs the same dependency reconciliation only
when the new plugin requires a missing or changed component.

"Lightweight update" means no unchanged Python environment, model, FFmpeg,
Codex CLI, login state, or cache is bundled, downloaded, or reinstalled. It
does not require a binary-delta patch: a complete, verified CEP payload is
small enough to replace safely and avoids version-fragile file patching.

## How to use

1. Read `manifest.md` and `intake.md`.
2. Follow `workflow.md`.
3. Apply `rules/core.md`.
4. Use the active phase role from `agents/` when role-based execution is
   available; a single active agent may execute every phase in order.
5. Record the release classification with
   `templates/release-boundary-analysis.md`.
6. Run the gates in `templates/install-update-checklist.md` and score the
   result with `qa/rubric.md`.
7. Save evidence under `runs/<timestamp>/`.

The harness is an implementation and release contract. It does not claim that
the current installer already satisfies the contract; `runs/latest-status.md`
records the current baseline.
