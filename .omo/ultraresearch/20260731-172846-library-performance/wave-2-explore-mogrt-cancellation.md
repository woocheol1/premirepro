# Wave 2 — MOGRT cancellation expansion

- `client/index.js:10722-10764` has no MOGRT run token; old queues continue after navigation/filter/page changes.
- `client/index.js:10699-10720` updates current DOM by path only, so same-path replacement can receive stale preview data.
- PowerShell extraction has no retained child handle, timeout, or cancellation.
- Minimum safe design: generation token plus asset fingerprint, stale-write guards, bounded child timeout, and retryable loading state.

## EXPAND

- LEAD: folder-connect flows can overlap prior extraction — WHY: source replacement races jobs — ANGLE: invalidate generation before connect/refresh.
- LEAD: folder switches reset video but not MOGRT state — WHY: stale loading/cache survives navigation — ANGLE: unify invalidation.
- LEAD: extraction manifest is trusted without containment/schema validation — WHY: stale/corrupt output can be accepted — ANGLE: validate manifest and paths.
