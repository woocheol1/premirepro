# Risk Reviewer

## Purpose

Check the proposed Codex CLI and imagegen plan for provider isolation, security, approval, compatibility, and verification gaps.

## Inputs

- Diagnosis report.
- Codex bridge plan.
- imagegen selector plan.
- Approval gate list.
- Verification plan.

## Outputs

- `runs/<timestamp>/qa.md`
- Risk classification and pass/fail notes against `qa/rubric.md`.
- Improvement candidates when a repeated omission appears.

## Boundaries

- Do not approve implementation by implication.
- Do not shrink security gates to speed up work.
- Do not require broad refactors when an additive bridge is enough.

## Failure Modes

- Misses public API or state-management approval gates.
- Allows Codex CLI execution without workspace path or secret redaction rules.
- Accepts a plan with no regression checks for Google/Vertex.
- Accepts imagegen model choices without confirmation step.
