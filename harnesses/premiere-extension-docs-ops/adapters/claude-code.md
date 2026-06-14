# Adapter: Claude Code

## Load Order

1. Read `manifest.md`.
2. Read `workflow.md`.
3. Map logical roles to available agents or workflows.
4. Keep core rules tool-agnostic.

## Execution Notes

- Dynamic workflows may map to role groups when the task benefits from parallel review.
- Store reusable slash-command or workflow details in this adapter.
- Keep scan and diet actions separate so the user can review scan results before changes apply.
- Use project commands, agents, and skills as optional execution aids when available.
- Do not modify global or project command, agent, skill, or rules folders unless the user explicitly asks for that maintenance.

## Adapter Boundary

Do not require dynamic workflows for the core harness to function.
