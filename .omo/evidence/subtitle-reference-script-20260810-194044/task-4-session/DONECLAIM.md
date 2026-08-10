# DoneClaim: Todo 4

Status: COMPLETE for the assigned Todo 4 scope.

- Sequence-reference state is session-only and exact-owner keyed with fixed `{enabled,text,analysis,runToken}` values.
- New owners and initial panel load are OFF/empty; same exact owner restores its own draft; uncheck retains; clear resets; cancel invalidates analysis but preserves draft; unload clears every session.
- Generate creates one frozen cancel/run-bound snapshot and forces OFF snapshot text empty.
- Owner/run guards reject late switch, regenerate, and cancel analysis without status/history writes.
- No reference fields were added to `subtitlePayload`, settings/localStorage, worker/CLI, result/history/backup, or Premiere payloads; the fixed sentinel is absent at the actual serialization boundaries.
- Fresh focused results are 257/257 and 4/4; syntax, diff-check, and manual fixture exit 0.
- Full regression is 976 pass / 2 pre-existing stale HTML matcher failures / 1 skipped. Exact attribution is in `full-regression.md`; neither failure was changed under this narrow ownership.

Evidence index: `assertions.json`.
