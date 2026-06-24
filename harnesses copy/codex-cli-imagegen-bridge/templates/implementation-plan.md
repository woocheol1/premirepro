# Implementation Plan

## Scope

- Approved scope:
- Explicit non-goals:

## Architecture Decision

- Codex CLI execution boundary:
- imagegen selector boundary:
- Existing provider flows preserved:

## Backend Plan

| File/module | Change type | Reason | Approval gate |
| --- | --- | --- | --- |

## Frontend Plan

| File/module | Change type | Reason | Approval gate |
| --- | --- | --- | --- |

## Config/Env Plan

| Setting | Purpose | Secret? | Approval gate |
| --- | --- | --- | --- |

## Test Plan

| Test area | Expected evidence |
| --- | --- |
| Codex detect/auth |  |
| Codex run stream |  |
| cancel/timeout/cleanup |  |
| imagegen tier selector |  |
| Google/Vertex regression |  |

## Rollout Order

1. Health/detect/auth status.
2. Run creation and event stream.
3. Cancel/timeout/cleanup.
4. imagegen tier selector.
5. UI integration and regression checks.

## Open Questions

-
