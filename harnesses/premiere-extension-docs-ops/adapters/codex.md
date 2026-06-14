# Adapter: Codex

## Load Order

1. Read `manifest.md`.
2. Read `intake.md`.
3. Read `workflow.md`.
4. Read the role card for the active phase.
5. Read `qa/` before reviewing output.

## Execution Notes

- Use the active conversation as the orchestrator.
- Use a task plan for multi-step work.
- Write run artifacts under `runs/<timestamp>/`.
- Write proposed durable changes under `improvements/`.
- Ask before high-risk scope or maintenance changes.
- Use available skills only when they are relevant and triggered by the task.
- Do not modify `.codex/skills`, `.agents/skills`, `AGENTS.md`, or project skill folders unless the user explicitly asks for skill or project-instruction work.
- Browse and verify official Adobe sources before writing current Premiere Pro platform facts as fact.
- Keep runtime extension edits out of documentation harness runs unless the user explicitly changes scope.

## Adapter Boundary

Do not move Codex-specific instructions into core files.
