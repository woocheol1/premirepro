# Todo 4 live-diff attribution

## Frozen identities at evidence capture

- Repository HEAD: `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`
- Current `host/index.jsx` Git blob: `c52c8bf2ba171aa4fee62dbef770e4fd9a519609`
- Current `client/index.js` Git blob: `5bd5ea67357faf10c8e65df908abc81b0735ddd1`
- Current `tests/auto-edit-host-snapshot.test.js` Git blob: `601964f1fffe77f93094fe74cacd48785df7c291`
- Shared `tests/ai-edit-panel.test.js` Git blob at repair capture: `e58d71826eef8ae0e02ad31d78d9999d6bbfe2a6`
- `manual-host-snapshot.json` SHA-256: `45bc528bbf8d09a7e286feb71cb94734b3090522effd453a4ff42798bea05c63`
- OpenMontage source HEAD observed read-only: `8fd96c8357923ad8edac74da6fd690bae16ad7c9`

## Pre-existing/user-owned before Todo 4

- `host/index.jsx`: subtitle selected-range Korean labels near the original line 929 and selected/full sequence In/Out preservation near the original line 1461. Initial task baseline showed 7 added/7 removed host lines across those two hunks.
- `tests/ai-edit-panel.test.js`: the 40-line multi-selection subtitle export regression near original line 801.
- All other dirty paths reported by the initial `git status --short` were left untouched.

## Concurrent and not Todo 4

- During Todo 4, another owner added four asset-proxy return fields near original `host/index.jsx:5693`: `sourcePath`, `sourceExtension`, `proxyPath`, and `renderedProxy`. They appeared after the Todo 4 baseline and before the snapshot edit; Todo 4 preserved them.
- Todo 7 concurrently changed `client/index.html`, `client/index.js`, and `client/styles.css`, removing the legacy Auto Edit sequence picker. With root authorization, that owner also replaced three obsolete picker assertions with six stronger active-sequence status/refresh/no-select assertions in `tests/ai-edit-panel.test.js`. Todo 4 preserved those hunks and coordinated ownership before adding only the verifier-authorized bridge helper/contract described below.
- Todo 2 created `client/auto-edit-model.js` and `tests/auto-edit-model.test.js`. Todo 4 only consumed them read-only for a real boundary compatibility check.

## Todo 4 ownership

- `host/index.jsx`: one contiguous 1,334-line private ES3 snapshot implementation before `autoEditActionAllowedType`, plus the 18-line public `getAutoEditSnapshot` export beside `getContext`. The verifier repairs added only snapshot-specific track inventory and bounded item count/accessor/signature reconciliation; shared legacy `captionTrackAt` remains unchanged.
- `client/index.js`: one isolated 5-line `readAutoEditHostSnapshot` helper immediately before the legacy scan; it calls/parses only `getAutoEditSnapshot` and intentionally remains unwired for Todo 6.
- `tests/auto-edit-host-snapshot.test.js`: one new 786-line dedicated public-boundary fixture/contract test at the item-reconciliation count.
- `tests/ai-edit-panel.test.js`: one isolated matcher declaration plus four bridge assertions; all neighboring Todo 7 and subtitle assertions remain unowned/preserved.
- `.omo/evidence/openmontage-auto-edit/task-4/`: task evidence only.

Measured Todo 4 production/test regions at the item-reconciliation count total 2,148 lines (1,334 host region + 18 public export + 5 client helper + 786 dedicated test + 5 shared-test contract lines), with no Todo 4 deletion. The host boundary remains isolated: all strict collection limits, ES3 hashing, project/occurrence/range normalization, item/track-level protected structure reconciliation, typed errors, links/gaps, and eligibility logic live in one read-only region. Existing `getContext`, shared caption readers, generic actions, legacy scan consumers, and `applyAutoEditActions` were not refactored or widened.

## Scope receipts

- `git diff --check -- host/index.jsx client/index.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js`: exit `0` (only Git's existing LF-to-CRLF warning).
- Task snapshot region static counts: scene-edit mutation calls `0`; transcript calls `0`; caption-text helper calls `0`; QE calls `0`; action/apply mutation calls `0`.
- Independent item/track matrix: exit `0`, 17/17, with all text/transcript/scene counters `0` and every response secret-free.
- `git status --short -- dist`: no output; release artifacts were untouched.
- No staging, commits, resets, checkout, formatting sweep, package generation, or cleanup deletion occurred.
