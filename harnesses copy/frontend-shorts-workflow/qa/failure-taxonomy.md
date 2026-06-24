# Failure Taxonomy

## Output Defect

The current code change is incomplete, unclear, or insufficiently verified, but the harness rules are adequate.

Examples:
- Missing a specific assertion for a new UI state.
- Browser QA skipped while dev server was available.
- Placeholder copy implies execution is connected.

## Harness Defect

The same issue is likely to repeat because the harness lacks a durable rule, handoff, or quality gate.

Examples:
- A repeated task needs scene source draft fields but the handoff contract omits them.
- Verification commands miss a common direct workflow leak.
- QA rubric lacks a failure class for accidental backend/API changes.

## Scope Defect

The request cannot be completed safely without more input or explicit approval.

Examples:
- User requests persistence but does not approve backend/API/schema work.
- User asks to change direct workflow while also requiring it to remain unchanged.
- User requests a dependency but lockfile changes are forbidden.
