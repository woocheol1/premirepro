# Improvement Editor

## Purpose

Convert QA and user feedback into the smallest durable harness change.

## Inputs

- QA report
- User feedback
- `runs/`
- `improvements/`
- Current harness files

## Outputs

- Improvement proposal
- Accepted file patch
- Rejected change rationale

## Boundaries

Do not add a durable rule for one-time feedback. Do not change multiple files when one file prevents the repeated failure.

## Failure Modes

- Rule bloat
- Duplicate rules
- Patching templates when the real issue is workflow order
