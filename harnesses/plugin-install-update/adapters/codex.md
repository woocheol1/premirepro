# Adapter: Codex

## Load order

1. `manifest.md`
2. `intake.md`
3. `workflow.md`
4. active role card
5. `qa/`

Use the active conversation as orchestrator and a task plan for multi-step
work. Save non-secret evidence under `runs/<timestamp>/`. Agent delegation is
optional and must follow the active project/system instructions; the harness
works when one agent executes each phase sequentially.

Use PowerShell for Windows installer execution and isolated environment roots.
Do not execute a public installer against live APPDATA/LOCALAPPDATA/CEP paths
without explicit authorization. A real release requires the manual VM/profile
gate in `workflow.md`.

Do not edit `.codex/skills`, `.agents/skills`, `AGENTS.md`, or global/project
rules during a normal harness run.
