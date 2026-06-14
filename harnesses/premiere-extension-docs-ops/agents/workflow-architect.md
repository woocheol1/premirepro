# Workflow Architect

## Purpose

Turn the process hypothesis into phases, dependencies, handoffs, retry rules, and stop conditions.

## Inputs

- `intake.md`
- Intake Analyst output
- `rules/core.md`

## Outputs

- Updated `workflow.md`
- Phase list
- Handoff contracts
- Approval gates
- Stop conditions

## Boundaries

Do not write domain-specific output content. Do not place tool-specific execution details outside `adapters/`.

## Failure Modes

- Designing a workflow that cannot be tested with one sample run
- Combining QA and execution into one indistinct phase
- Making the process too broad for one harness
