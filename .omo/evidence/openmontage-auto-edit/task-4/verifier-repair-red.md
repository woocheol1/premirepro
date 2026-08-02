# Todo 4 verifier repair RED evidence

Captured 2026-08-02 before production repair.

## Host regressions

Invocation:

`node --test --test-name-pattern='empty active sequence|unavailable caption enumeration|caption accessor variants' tests/auto-edit-host-snapshot.test.js`

Binary observable: exit `1`; 3 tests, 0 pass, 3 fail.

- Containing-project contract failed because `response.data.project` was absent.
- Unavailable caption enumeration incorrectly returned `capabilities.completeSnapshot=true` (expected `false`).
- Divergent accessor fixture returned `captionTracks[0].itemCount=0` while the later readable accessor exposed 1 item.

## Client bridge regression

Invocation:

`node --test --test-name-pattern='auto edit tab uses current sequence' tests/ai-edit-panel.test.js`

Binary observable: exit `1`; 1 test, 0 pass, 1 fail. Assertion: `readAutoEditHostSnapshot is missing`.

## Test-patch integrity

Invocation:

`git diff --check -- tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js`

Binary observable: exit `0`.

## Track-level verifier repair RED (round 2)

Invocation:

`node --test --test-name-pattern='caption track method count|nonzero caption track count|conflicting caption track method|sparse caption track|throwing caption track' tests/auto-edit-host-snapshot.test.js`

Binary observable: exit `1`; 5 tests, 1 pass, 4 fail.

- Method count `0` plus one readable property track incorrectly returned `ok=true`.
- Method count `1` plus two readable property tracks incorrectly returned `ok=true`.
- Conflicting `getCaptionTrack(0)` and `captionTracks[0]` structures incorrectly returned `ok=true`.
- A sparse declared two-track collection failed with generic `CAPTION_TRACK_UNREADABLE` instead of explicit `CAPTION_FINGERPRINT_INCOMPLETE`.
- Throwing method accessors with one complete property source already passed, pinning the intended safe fallback.

## Item-level verifier repair RED (round 3)

Independent invocation:

`node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js`

Binary observable before the item repair: exit `1`; 17 scenarios, 14 pass, 3 fail.

- Numeric item A and `getItemAt(0)` item B returned misleading `ok=true`, `completeSnapshot=true`, item count `1`.
- `numItems=0` with a readable `getItemAt(0)` item returned misleading complete success with item count `0`.
- `numItems=1`, `length=2`, and readable numeric items 0/1 returned misleading complete success with item count `1`.
- Every fixture recorded caption-text reads `0`, transcript reads `0`, scene-mutation calls `0`, and no secret leakage.

Owned invocation:

`node --test --test-name-pattern='conflicting numeric and getItemAt|caption item count zero|caption item count sources|matching numeric and getItemAt|sparse caption item sources' tests/auto-edit-host-snapshot.test.js`

Binary observable before the item repair: exit `1`; 5 tests, 2 pass, 3 fail. Exact accessor agreement and the sparse/throwing control already passed; the three conflict/underreport fixtures failed.
