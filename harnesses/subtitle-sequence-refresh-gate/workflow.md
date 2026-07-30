# Workflow

## Pattern

Pipeline plus producer-reviewer. Sequence state mapping comes first, implementation follows, QA reviews the observable workflow.

## Phase 1: Sequence State Map

Owner: `agents/sequence-state-mapper.md`

Input: User request, `intake.md`, and current source files.

Output: `runs/<run-id>/sequence-state-map.md`

Validation: The map names every sequence identity source, every cached sequence field, refresh entry point, generation entry point, and host bridge call that can affect subtitle target freshness.

Retry: If any generation path is not traced, reread `client/index.js` call sites for subtitle generation, sequence-caption recognition, import, and history restore.

## Phase 2: Gate Design Decision

Owner: `agents/ui-gate-implementer.md`

Input: `runs/<run-id>/sequence-state-map.md`

Output: `runs/<run-id>/gate-design.md`

Validation: The design states what counts as selected, current, target, and validated sequence; what UI appears before refresh; which buttons are disabled; and what happens on refresh failure.

Retry: If the design depends on sequence name alone while a stronger identity exists, revise before editing.

## Phase 3: Implement Narrow Change

Owner: `agents/ui-gate-implementer.md`

Input: `runs/<run-id>/gate-design.md`

Output: Source diff in subtitle client, host bridge, CSS, and tests as needed.

Validation: The diff changes only the subtitle sequence refresh surface and any directly required host/test code.

Retry: If the diff changes unrelated release, installer, credentials, or broad workflow files, revert that part and restage narrowly.

## Phase 4: Regression Coverage

Owner: `agents/runtime-qa-reviewer.md`

Input: Source diff.

Output: Test additions or updates plus command output in `runs/<run-id>/run-artifact.md`.

Validation: Tests would fail if generation could proceed without a validated selected sequence or if stale ranges could be reused after sequence switching.

Retry: If tests only assert text existence and not behavior contracts, add a stronger static or model test.

## Phase 5: Runtime-Oriented QA

Owner: `agents/runtime-qa-reviewer.md`

Input: Source diff and automated test results.

Output: `runs/<run-id>/qa-report.md`

Validation: The QA report covers the five-sequence scenario: A before refresh blocked, A after refresh enabled, B switch blocked, B refresh enabled, busy/failure no duplicate execution or stale reuse.

Retry: If live Premiere is unavailable, mark manual checks as pending and provide the closest browser/static verification used.

## Handoff Contracts

- State map to gate design: must include exact file references and sequence identity fields.
- Gate design to implementation: must list allowed files and required tests.
- Implementation to QA: must include command output, diff summary, and remaining manual checks.

## Approval Gates

- Ask before writing to live CEP install locations.
- Ask before changing host bridge contract shape in a way that existing callers cannot parse.
- Ask before adding a new dependency or test framework.

## Stop Conditions

- No stable sequence identity can be found and no safe fallback can be justified.
- The requested behavior requires live Premiere verification but the user requires proof that cannot be obtained locally.
- Tests fail in unrelated pre-existing areas and the failure blocks confidence in the sequence gate.

