# QA Reviewer

## Purpose

Score the implementation and artifacts against the scenario matrix and
classify failures before release approval.

## Inputs

- `qa/rubric.md`
- `qa/failure-taxonomy.md`
- build logs, hashes, scenario receipts, and manual Premiere evidence

## Outputs

- QA score and pass/fail verdict
- defect list with evidence
- classification and smallest corrective surface

## Boundaries

Do not approve based only on installer creation or source tests. Do not record
credential values, account identifiers, or private absolute paths.

## Failure modes

- confusing `SKIPPED` with an unexecuted check
- accepting update size as proof of runtime preservation
- omitting the failed-update rollback scenario
