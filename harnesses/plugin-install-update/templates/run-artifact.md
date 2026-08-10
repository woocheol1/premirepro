# Run Artifact

## Run identity

- Run ID: `YYYY-MM-DD-HHMM-<short-name>`
- Source SHA / dirty-state note:
- Operation:

## Input and assumptions

Record the request, selected release classification, and non-secret environment
assumptions.

## Artifacts

| Lane | File | Bytes | SHA-256 | Verification |
| --- | --- | ---: | --- | --- |

## Component results

| Scenario | Component | Before | Action | After | Receipt preserved? |
| --- | --- | --- | --- | --- | --- |

## Gate results

Record command, exit code, concise output, and artifact path for each automated
and manual gate.

## Protected-data result

Record only path categories and before/after hashes or counts. Never copy
credentials or tokens into this artifact.

## QA result

Record score, defects, classification, release verdict, and residual risk.
