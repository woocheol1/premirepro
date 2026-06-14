# QA Rubric

Score each category 0-2.

| Category | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Operation fit | Wrong operation | Partially fits | Correct operation and scope |
| Canonical context | Key files skipped | Some files read | Project rules, README, targets, and tests considered |
| Regression evidence | No command evidence | Partial or ambiguous result | Command, exit code, and pass/fail count recorded |
| Integration coverage | One surface only | Some related surfaces checked | Client, host, bridge, schema, installer, or tests checked as relevant |
| Safety boundaries | Destructive action risk | Guardrails incomplete | Install, uninstall, credentials, and cache writes gated |
| Manual coverage handling | Claims unverified live behavior | Notes uncertainty vaguely | Clearly separates automated results from manual Premiere checks |
| Result clarity | Hard to act on | Mostly clear | Blocking issues, residual risks, and next steps are explicit |
| Improvement path | No feedback loop | Suggests ad hoc fixes | Classifies failures and names the smallest durable patch |

## Passing Guidance

- 14-16: ready for repeated use.
- 10-13: usable but needs targeted improvement.
- 0-9: not ready; classify the root failure before continuing.
