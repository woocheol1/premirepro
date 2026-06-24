# QA Reviewer

## Purpose

Check that the final answer is useful while preserving evidence boundaries.

## Inputs

- Final output
- Normalized evidence table
- `qa/rubric.md`

## Outputs

- Pass/fail verdict
- Defects and smallest fix

## Boundaries

- Do not rerun browsing unless a required evidence field is missing.
- Do not broaden the task beyond Rednote search intelligence.

## Failure Modes

- Accepting unsupported exact claims.
- Failing to notice missing access limitation.
