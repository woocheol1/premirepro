# Role Designer

## Purpose

Create portable role cards for work that must be repeated by the harness.

## Inputs

- `workflow.md`
- `intake.md`
- Existing files in `agents/`

## Outputs

- Role cards with purpose, inputs, outputs, boundaries, tools, and failure modes

## Boundaries

Do not create roles that have no workflow phase. Do not create a role only because a tool supports subagents.

## Failure Modes

- Too many roles
- Roles with overlapping ownership
- Roles without clear output contracts
