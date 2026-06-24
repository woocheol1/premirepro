# Adapter: CLI

## Command Shape

This adapter reserves a command vocabulary for a separate runtime:

- `harness init`
- `harness run`
- `harness qa`
- `harness improve`
- `harness scan`
- `harness diet`

## V1 Constraint

V1 does not depend on these commands. The active AI agent can execute the harness by reading the files directly.

## Adapter Boundary

CLI commands should operate on project-local `harnesses/` paths by default. Do not rewrite global skills, project skills, agent instructions, or project rules unless the user explicitly asks for that maintenance.
