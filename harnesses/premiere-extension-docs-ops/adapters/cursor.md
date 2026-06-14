# Adapter: Cursor

## Load Order

1. Read `manifest.md`.
2. Read `intake.md`.
3. Read `workflow.md`.
4. Apply only the rules needed for the active task.

## Execution Notes

- Map durable behavior to project rules only when it is repeated.
- Keep one-time run feedback out of durable rules.
- Save run artifacts and QA output as files when possible.
- Use project rules and skills as inputs to execution, not as files to rewrite from a harness run.
- Do not modify editor rules, project rules, or skill folders unless the user explicitly asks for that maintenance.

## Adapter Boundary

Do not copy the full harness into global editor rules.
