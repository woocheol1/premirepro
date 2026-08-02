# AdversarialVerify

## Verdict and recommendation

- **verdict:** `needs-fix`
- **recommendation:** `REJECT`
- **confidence:** `0.99 (high)`
- **goalId:** `task-4`
- **attempt directory:** `.omo/evidence/openmontage-auto-edit/task-4/verification-r3/` because `omo ulw-loop status --json` is unavailable on PATH

The caption-track repair resolves the round-2 track collection blocker, but Todo 4 still does not satisfy its complete-or-fail-closed protected-timeline criterion at the caption **item collection** boundary. Three independently exercised, readable collection disagreements return `ok=true`, `completeSnapshot=true`, and `truncated=false` after omitting protected caption structure.

## Original intent

Expose one dedicated, read-only host snapshot and client bridge for the currently active Premiere sequence only. The snapshot must contain stable containing-project/sequence identity, finite frame-snapped track/clip/source ranges, occurrence identity, links, gaps, lock/mute/offline/unsupported state, and immutable text-free caption preservation fingerprints. Overflow, unreadable structure, ambiguity, or truncation must fail closed. The boundary must not read caption/transcript text, invoke QE or scene/timeline mutation, leak project path/name, widen the safe Auto Edit action allowlist, or break existing `getContext` consumers.

## Desired outcome

The downstream automatic-edit pipeline receives a complete, identity-rich active-sequence input that cannot silently omit protected timeline structure. Any readable caption track/item accessor conflict must either be fully reconciled into the returned text-free fingerprint set or return an explicit typed incomplete/failure result without partial `data`.

## User outcome review

Most of the user-visible boundary is present and independently reproducible. The live public method is active-sequence-only, project-scoped without path/name leakage, deterministic, text-free, and non-mutating. It emits all tested video/audio tracks and clips with strong identities, finite frame ranges, links, gaps, explicit lock/mute/offline/unsupported state, and typed failures for malformed/non-finite/overflow/stale selector input. The five-line `readAutoEditHostSnapshot` helper calls `getAutoEditSnapshot` with `HOST_ACTION_TIMEOUT_MS` and parses the result; legacy controller migration remains Todo 6 ownership.

The result is not yet trustworthy for protected caption items. A Premiere-shaped collection can expose a second readable item through `getItemAt(0)` or beyond the reported `numItems` boundary while the snapshot silently fingerprints only the preferred numeric/count view and declares completeness. This is a direct failure of Todo 4's caption preservation and fail-closed acceptance criterion.

## Blockers

### 1. Caption item collection accessors and counts are not reconciled before complete success

- **violatedCriterion:** `T4-AC-COMPLETE-CAPTIONS` — “audio/video links and immutable caption-track fingerprints are representable without caption text,” together with the explicit complete-or-fail-closed requirement for protected timeline structure.
- **observation:** `itemAt` returns `collection[index]` before consulting `getItemAt(index)`, so two readable, structurally different items at the same index are not compared. `autoEditSnapshotCount` prefers `numItems` over `length` without reconciling them, and the caption item path does not probe the declared upper boundary. Therefore all three fixtures below return a misleading complete success:
  1. numeric item A plus `getItemAt(0)` item B: `ok=true`, `completeSnapshot=true`, protected item count `1`;
  2. `numItems=0` plus readable `getItemAt(0)`: `ok=true`, `completeSnapshot=true`, protected item count `0`;
  3. `numItems=1`, `length=2`, and readable numeric indices 0/1: `ok=true`, `completeSnapshot=true`, protected item count `1`.
- **evidencePointer:** `host/index.jsx:139-151`, `host/index.jsx:10601-10627`, `host/index.jsx:11184-11249`; `.omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js:256`, `:266`, `:275`; command `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js` exits `1` with summary `17 scenarios, 14 passed, 3 failed` and the three names above.
- **requiredFix:** Reconcile every readable item index/count source inside a candidate caption collection. If numeric access and `getItemAt` disagree, if a readable item exists at the declared count boundary, or if readable count metadata disagree, return `CAPTION_FINGERPRINT_INCOMPLETE` with no partial `data` (or an explicit incomplete/truncated/ineligible result). Add public-boundary regressions for all three fixtures.

All three repros recorded caption-text reads `0`, transcript reads `0`, scene mutation calls `0`, and no secret leakage. The defect is silent structural omission, not text access.

## Caption track and item matrix

Independent probe: `.omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js` against the real `PremiereAgent.getAutoEditSnapshot` export loaded from live `host/index.jsx` in Node `vm`.

Track-level scenarios now behave correctly:

- agreeing count zero: complete zero-track success;
- method count zero versus readable property track: typed fail-closed;
- underreported and overreported method/property counts: typed fail-closed;
- sparse/hole track: typed fail-closed;
- throwing method count/accessor with one complete property source: complete success;
- conflicting `getCaptionTrack(i)` versus property track: typed fail-closed;
- distinct track objects with the same node/item/timing identity: complete success;
- method-accessible track beyond declared count: typed fail-closed.

Item shapes correctly supported: `numItems` plus numeric indexing, `numItems` plus `getItemAt`, direct `track.items` array, and direct array-like `track.items`. A `{numItems, items:[...]}` wrapper that cannot be safely enumerated typed-fails. The three within-collection conflict/underreport cases listed in the blocker return misleading complete success.

## Independent boundary recheck

`node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-boundary-probe.js` exits `0` against the real public host export. Observable result:

- opaque document/root project identity present and equal to `sequence.projectFingerprint`; project name/path absent;
- active-sequence-only snapshot with 2 video tracks, 1 audio track, 5 clips, 1 text-free caption item, 7 gaps;
- every clip has strong occurrence identity, integer finite timeline/source frames, and finite speed;
- linked A/V group agrees; locked/muted track and offline clip are explicit;
- reverse, nested, and multicam unsupported state is explicit;
- invalid JSON returns `INVALID_JSON`; selector input returns `ACTIVE_SEQUENCE_ONLY`; non-finite clip time returns `INVALID_CLIP_TIME`, all without partial `data`;
- unavailable caption APIs return `completeSnapshot=false`, `truncated=true`, structurally ineligible;
- prompt/caption-shaped unknown request fields are inert and not echoed;
- caption/transcript reads `0`; scene mutation calls `0`.

## Commands and exits

| Command | Exit | Current observable |
| --- | ---: | --- |
| `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | 97/97 passed |
| `node --test --test-name-pattern="multi-track|linked A/V|gaps" tests/auto-edit-host-snapshot.test.js` | 0 | 3/3 passed |
| `node --test --test-name-pattern="empty|identity|offline|locked|overflow|unsupported|scene mutation" tests/auto-edit-host-snapshot.test.js` | 0 | 8/8 passed on the current expanded file |
| expanded exact failure pattern including unavailable/accessor/track/sparse cases | 0 | 16/16 passed |
| `node --test --test-name-pattern="caption" tests/auto-edit-host-snapshot.test.js` | 0 | 9/9 passed |
| `node --test --test-name-pattern="Premiere host script" tests/panel-regressions.test.js` | 0 | BOM and VM syntax 2/2 passed |
| `node --test --test-name-pattern="manual fixture" tests/auto-edit-host-snapshot.test.js` | 0 | deterministic public fixture 1/1; no evidence-write environment variable used |
| `node --check client/index.js` and both scoped test files | 0 each | JavaScript syntax passed |
| `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | 0 | schema 1, linked V/A, empty accepted, caption metadata not consumed |
| `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js` | 0 current | 49/49 passed after a concurrent Todo 3 planner file appeared; scoped Todo 4 hashes did not change |
| five repeated Todo 4 combined-suite runs | 0 each | 97/97 each, no flake reproduced |
| `node --check .../independent-caption-matrix.js` | 0 | verifier probe syntax passed |
| `node .../independent-caption-matrix.js` | 1 intentional criterion failure | 17 scenarios, 14 contract passes, 3 misleading complete successes |
| `node --check .../independent-boundary-probe.js` | 0 | verifier boundary probe syntax passed |
| `node .../independent-boundary-probe.js` | 0 | full independent public-boundary assertions passed |
| `git diff --check -- host/index.jsx client/index.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | no whitespace error; LF/CRLF warnings only |
| `git status --short -- dist` | 0 | no output; release tree untouched |

One intermediate Todo 2/model command saw 36 passes and 13 `MODULE_NOT_FOUND` failures while a concurrently owned `client/auto-edit-planner.js` was temporarily absent. The same exact command was rerun after that file appeared and passed 49/49. This transition is outside Todo 4 scope; all five Todo 4 scoped hashes remained unchanged.

## Adversarial class review

- **Malformed/non-finite:** typed `INVALID_JSON` / `INVALID_CLIP_TIME`, no partial `data`.
- **Stale selector/context:** any sequence selector is rejected `ACTIVE_SEQUENCE_ONLY`; active sequence identity is content-scoped and deterministic.
- **Prompt-shaped input:** inert and not echoed; no Codex/action path exists in the boundary.
- **Misleading success:** reproduced for the three caption item collection cases; this is the blocker.
- **Dirty tree:** frozen Todo 4 source/test identities match the DoneClaim exactly throughout this review. Concurrent planner appearance was observed and not attributed to Todo 4.
- **Timeout:** client helper passes the configured 12-minute `HOST_ACTION_TIMEOUT_MS`; host work is synchronous and bounded by explicit collection limits.
- **Flake:** five repeated 97-test runs passed; fixtures are synchronous and clock-free.
- **Cancel/resume:** no host run state or mutation exists. A caller may discard a late result and retry; rollback/resume is not applicable to Todo 4.

## Mutation, text, identity, bridge, and allowlist audit

The bounded snapshot region contains zero references to scene detection, caption-text helpers, transcript readers, apply actions, QE, or `app.enableQE`. Runtime probes also report zero scene/text reads. Project document/root identity is present, project path/name is absent, and sequence/snapshot fingerprints incorporate project scope. `getContext` remains callable, the public unsafe `removeClip` action is rejected, and source inspection plus runtime coverage preserve the marker/In-Out/work-area/select-only allowlist.

`client/index.js:6648-6651` contains the dedicated helper, calls only `hostJsonCall("getAutoEditSnapshot", {}, HOST_ACTION_TIMEOUT_MS)` and `parseHostResult(raw)`, and contains no context/caption/apply call. The neighboring legacy `scanAutoEditSequence` still uses `getContext` and `readSequenceCaptions`, which is the stated intentional Todo 6 boundary rather than a Todo 4 defect.

## Direct programming and remove-ai-slops pass

- The public VM tests are behavior-bearing for their covered cases: they execute the real host export with hostile collections, timing values, identity/range/link assertions, text/mutation traps, typed failures, and a runtime unsafe-action rejection.
- The checked-in 9-test caption matrix is incomplete and therefore creates false confidence: it covers track-level reconciliation and several item source shapes, but not within-collection numeric/`getItemAt` disagreement or item count boundary underreport. This missing behavioral coverage directly exposes the blocker above.
- The manual fixture substantially duplicates earlier tests and conditionally includes evidence-writing mechanics. This is evidence scaffolding, not independent behavioral coverage; **NOTE**, not another blocker.
- The bridge test is source-body inspection rather than runtime wiring. This is acceptable for the intentionally unwired Todo 4 helper, though it is weaker than an executable bridge test; **NOTE**.
- The isolated host addition is about 1,214 lines inside an already oversized source and uses many single-use ES3 helpers. This violates the consulted 250-pure-LOC maintenance heuristic, but file size/refactoring is not a stated Todo 4 success criterion; **NOTE**, not a blocker.
- No separate code-review report exists. Both prior verifier reports include an explicit programming/remove-ai-slops discussion, and this gate repeated that pass directly. Report absence is not the rejection basis.

## Frozen identities and attribution

- HEAD: `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`
- `host/index.jsx`: `8995ab0b8e9c7fb790e200a4cfde27a4d0a29739`
- `client/index.js`: `5bd5ea67357faf10c8e65df908abc81b0735ddd1`
- `tests/auto-edit-host-snapshot.test.js`: `37a2cd642495e9bfa8a75980cb63286c9a712cb2`
- `tests/ai-edit-panel.test.js`: `e58d71826eef8ae0e02ad31d78d9999d6bbfe2a6`
- `client/auto-edit-model.js`: `c254259e41e4fb3b28519b4d1093fe5bd92f9343`
- `manual-host-snapshot.json` SHA-256: `45BC528BBF8D09A7E286FEB71CB94734B3090522EFFD453A4FF42798BEA05C63`

Todo 4 attribution remains the isolated host snapshot region/export, five-line client helper, dedicated host test, and direct shared-test bridge assertions. Pre-existing subtitle hunks, Todo 7 UI changes, Todo 2 model files, the concurrent Todo 3 planner, and all other dirty paths were neither inspected beyond the named integration boundary nor attributed to Todo 4.

## Checked artifact paths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` Todo 4
- `.omo/evidence/openmontage-auto-edit/task-4/done-claim.json`
- `.omo/evidence/openmontage-auto-edit/task-4/{final-verification.md,track-reconciliation-verification.md,diff-attribution.md,manual-qa.md,manual-host-snapshot.json,tdd-and-verification.md,verifier-repair-red.md,host-model-integration.json}`
- `.omo/evidence/openmontage-auto-edit/task-4/verification/adversarial-verify.md`
- `.omo/evidence/openmontage-auto-edit/task-4/verification-r2/task-4-gate-review.md`
- `.omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js`
- `host/index.jsx` only the Todo 4 snapshot region/public export and directly reused read helpers
- `client/index.js` only the snapshot bridge, parser/call wrapper, timeout constant, and neighboring legacy scan calls
- `tests/auto-edit-host-snapshot.test.js`
- `tests/ai-edit-panel.test.js` only the bridge/legacy assertions
- `tests/panel-regressions.test.js` only the host BOM/VM syntax scenarios
- `client/auto-edit-model.js` and `tests/auto-edit-model.test.js` only for the requested refreshed Todo 2 integration
- `.omo/evidence/openmontage-auto-edit/task-4/verification-r3/{independent-caption-matrix.js,independent-boundary-probe.js}`

## Exact evidence gaps

1. No checked-in public-boundary test covers numeric item access disagreeing with `getItemAt` at the same index.
2. No checked-in public-boundary test covers `numItems=0` with a readable `getItemAt(0)` item.
3. No checked-in public-boundary test covers underreported `numItems` versus a longer readable array-like collection.
4. Real Adobe Premiere/CEP DOM execution is unavailable in this verifier session; deterministic VM fixtures cannot prove version-specific collection behavior.
5. JavaScript LSP diagnostics are unavailable because the workspace has no TypeScript installation. VM parsing, `node --check`, and executable tests ran instead.
6. No standalone code-review report exists; prior verifier skill sections and this direct gate pass are the available coverage.

## Reproduction and next gate

Run:

```text
node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js
```

Current terminal observable is exit `1`, with the three item scenarios returning complete success instead of typed fail-closed. After repairing item accessor/count reconciliation and adding the three regressions, rerun this probe, the 97-test Todo 4 combined suite, exact happy/expanded failure/caption patterns, VM/manual checks, Todo 2 compatibility/current model-host suite, five repeats, scoped hashes/diff, and the independent boundary probe. Approval requires all 17 caption matrix scenarios to satisfy their contract with caption/transcript/mutation counters still zero.
