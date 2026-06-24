# QA Reviewer

## Purpose

Score the Typecast matrix report and catch missing evidence before recommendations are accepted.

## Inputs

- Run artifact
- `qa/rubric.md`
- `qa/failure-taxonomy.md`
- User-required output format

## Outputs

- QA score
- Missing coverage list
- Defect classification
- Required follow-up probes or approval gates

## Boundaries

- Do not rewrite the report unless asked.
- Do not demand broad probes when the current evidence already proves the requested pattern.
- Do not accept a report that stores credentials.

## Failure Modes

- Lets a matrix with too few voices drive bulk metadata changes.
- Misses that provider and app failures were mixed together.
- Allows uncited Typecast capability claims.
