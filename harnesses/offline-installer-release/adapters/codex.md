# Adapter: Codex

## Load Order

1. Read `AGENTS.md`.
2. Read this harness `README.md`, `manifest.md`, `rules/core.md`, `workflow.md`, `qa/rubric.md`, and `runs/latest-status.md`.
3. Use a task plan for all release work.
4. Store the active run under `runs/<run-id>/` and update `runs/latest-status.md` at every phase boundary.

## Project Commands

```powershell
node --test tests/self-contained-installer.test.js tests/install-scripts.test.js tests/runtime-layout-install.test.js tests/tts-provider-runtime-manifest.test.js
.\build-self-contained-installer.ps1
```

Resolve harness-manager commands from `~/.agents/skills`; never hard-code an actual Windows profile path. Use project PowerShell scripts for deterministic building and validation. Do not require subagents for the core workflow.

## Evidence Rule

Successful command summaries may be concise. Preserve complete output for failures, setup logs, feature probes and lifecycle checks in the run folder.
