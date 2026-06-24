# Failure Taxonomy

## Output Defect

The current run output is weak, incomplete, or insufficiently evidenced, but the harness structure is sound.

Examples:
- Missing `path:line` evidence in one section.
- Approval gates are present but not specific enough.
- Verification plan lacks exact commands for one approved check.

## Harness Defect

The failure will repeat unless a durable harness file changes.

Examples:
- Missing rule for preserving parser source output before truncation.
- Adapter-specific behavior leaks into core UI or service planning.
- QA rubric does not catch direct process execution from browser code.
- Verification template allows readiness claims based only on unit tests.

## Scope Defect

The request is too broad, lacks required approval, or cannot be verified within the stated boundaries.

Examples:
- Implementation is requested while app-code changes are not approved.
- Exact image model IDs are required but no source-of-truth confirmation is available.
- External process execution is required but the user has not approved it.

## Repeated-Failure Rule

If the same defect appears in two or more runs, classify it as a harness defect and create or update an `improvements/` artifact before the next implementation run.
