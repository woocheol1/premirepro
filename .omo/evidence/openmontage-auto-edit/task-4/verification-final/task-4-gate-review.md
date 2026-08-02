# AdversarialVerify

## Verdict

- **verdict:** `false-positive`
- **recommendation:** `REJECT`
- **confidence:** `0.99 (high)`
- **goalId:** `task-4`
- **report:** `.omo/evidence/openmontage-auto-edit/task-4/verification-final/task-4-gate-review.md`
- **attempt directory:** `.omo/evidence/openmontage-auto-edit/task-4/verification-final/`; `omo ulw-loop status --json` is unavailable on PATH, and this directory is the task-authorized write boundary.

The latest item-reconciliation repair passes its checked-in tests and the prior 17-case verifier matrix, but the DoneClaim remains a false positive. Three independently exercised readable caption source disagreements return `ok=true`, `completeSnapshot=true`, and `truncated=false` instead of typed `CAPTION_FINGERPRINT_INCOMPLETE` without partial data.

## Original intent

Expose one dedicated read-only host snapshot and minimal client bridge for the currently active Premiere sequence only. The snapshot must be identity-rich and complete: containing-project/sequence identity, timebase/end, every video/audio track and clip, strong occurrence identity, finite frame-snapped timeline/source ranges, speed, linked-media groups, gaps, lock/mute/offline/unsupported state, and immutable caption-track/item fingerprints without caption or transcript text. Any overflow, truncation, unreadable collection, or ambiguity must fail closed. The boundary must not mutate, invoke QE/scene detection, widen the safe action allowlist, leak project path/name, or break existing `getContext` consumers.

## Desired outcome

The downstream automatic-edit pipeline receives a trustworthy active-sequence snapshot that cannot silently omit protected timeline structure. Every available caption track/item count and accessor source must agree on the same text-free structure; otherwise the public response must be a typed `CAPTION_FINGERPRINT_INCOMPLETE` failure with no partial/complete success.

## User outcome review

Most of Todo 4 is reproducible on the current tree. The public method is active-sequence-only, deterministic, project-scoped without project path/name leakage, and non-mutating. Independent boundary execution confirms finite occurrence/source/timeline ranges, duplicate-source occurrence identity, linked A/V, gaps, locked/muted/offline state, reverse/nested/multicam ineligibility, typed malformed/non-finite/stale failures, incomplete caption API reporting, and zero caption/transcript/scene reads. The four-line client helper calls only `getAutoEditSnapshot` with the configured host timeout and parses the response. Current Todo 2 normalization accepts the host shape.

The protected-caption outcome is still unsafe. A caption-track property collection can expose conflicting numeric and `getItemAt` tracks, or conflicting `numTracks`/`length` metadata, while the snapshot trusts the first generic source. At item-source level, an empty `getTrackItems` collection can disagree with a readable `track.items` array-like source, yet the empty source is ignored. All three cases return a misleading complete success.

## Blockers

### 1. Caption track property accessors are not reconciled

- **violatedCriterion:** `T4-AC-COMPLETE-CAPTIONS` — immutable caption-track fingerprints must represent complete protected structure without caption text, and ambiguous/incomplete structure must fail closed.
- **observation:** When `sequence.captionTracks[0]` and `sequence.captionTracks.getItemAt(0)` expose structurally different readable tracks, the public response is `ok=true`, `completeSnapshot=true`, `protectedTimelineTracks=1`, `protectedTimelineItems=1`. The shared `itemAt` helper returns the numeric value before consulting `getItemAt`, so the disagreement is never compared.
- **evidencePointer:** `host/index.jsx:139-151`, `host/index.jsx:11514-11521`; `.omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js:154`; command `node .omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js`, exit `1`, failure `track-property-numeric-vs-getItemAt-conflict`.
- **requiredFix:** Read every available track accessor at each declared index, compare exact text-free track/item/timing signatures, and return `CAPTION_FINGERPRINT_INCOMPLETE` with no `data` on disagreement.

### 2. Caption track property count metadata is not reconciled

- **violatedCriterion:** `T4-AC-COMPLETE-CAPTIONS` — all available protected-track count sources must agree before `completeSnapshot=true`.
- **observation:** A readable caption-track collection with `numTracks=1` and `length=2` returns complete success with one track. `autoEditSnapshotCount` chooses `numTracks` through an `if/else if` chain and never compares the readable `length` value. No readable item at index 1 is required to expose the count disagreement.
- **evidencePointer:** `host/index.jsx:10601-10625`, `host/index.jsx:11427-11449`; `.omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js:162`; same matrix command, exit `1`, failure `track-property-count-metadata-disagreement`.
- **requiredFix:** Reconcile `numTracks`, `numItems`, and `length` values for caption-track property collections, treating any readable mismatch as `CAPTION_FINGERPRINT_INCOMPLETE` without partial `data`.

### 3. Empty and non-empty caption item sources can disagree without failure

- **violatedCriterion:** `T4-AC-COMPLETE-CAPTIONS` — every available caption item collection source must agree exactly, including empty versus non-empty sources.
- **observation:** A track whose readable `getTrackItems(...)` source is empty and whose readable `track.items` array-like source contains one item returns `ok=true`, `completeSnapshot=true`, and one protected item. `autoEditSnapshotCaptionCollection` saves empty descriptors separately and compares signatures only between non-empty candidates, so the structural disagreement is ignored.
- **evidencePointer:** `host/index.jsx:11335-11373`; `.omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js:229`; same matrix command, exit `1`, failure `item-empty-vs-readable-array-like-conflict`.
- **requiredFix:** Include empty readable descriptors in the same exact-signature reconciliation as non-empty sources. Empty versus non-empty must typed-fail with no complete or partial success.

All three blocker repros recorded caption-text reads `0`, transcript reads `0`, scene-mutation calls `0`, and no fixture secret/project path/name leakage. The failure is silent protected-structure ambiguity, not content access.

## Commands and exits

| Command | Exit | Reproduced observable |
| --- | ---: | --- |
| `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | 102/102 passed |
| `node --test --test-name-pattern="multi-track\|linked A/V\|gaps" tests/auto-edit-host-snapshot.test.js` | 0 | 3/3 passed |
| Exact expanded failure pattern from `final-verification.md` | 0 | 21/21 passed |
| `node --test --test-name-pattern="caption" tests/auto-edit-host-snapshot.test.js` | 0 | 14/14 passed |
| `node --test --test-name-pattern="manual fixture" tests/auto-edit-host-snapshot.test.js` with no evidence-write environment variable | 0 | deterministic public VM fixture 1/1 passed |
| `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js` | 0 | prior matrix 17/17 passed; all text/transcript/scene counters zero |
| `node .omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js` | 1 | extended matrix 16/19; three misleading complete successes listed above |
| Extended matrix repeated five times | expected 1 each | identical `16 passed, 3 failed` summary every run |
| `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-boundary-probe.js` | 0 | PASS; 2 video tracks, 1 audio track, 5 clips, 1 protected item, 7 gaps, links/status/unsupported/typed failures, text/scene zero |
| `node --test --test-name-pattern="Premiere host script" tests/panel-regressions.test.js` | 0 | host BOM and VM syntax 2/2 passed |
| `node --check client/index.js`; scoped test/verifier `node --check` commands | 0 each | syntax passed; JS LSP unavailable because no workspace TypeScript installation |
| `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js` | 0 | current Todo 2 + Todo 4 integration 62/62 passed |
| `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | 0 | schema 1, linked V/A, empty accepted, caption metadata not consumed |
| Combined Todo 4 suite repeated five times | 0 each | every repeat passed; baseline combined run confirms 102/102 |
| Bounded snapshot-region forbidden-call probe | 0 | scene/QE/transcript/caption-text/apply-or-mutation call counts all 0 |
| Minimal client bridge probe | 0 | four lines; one `getAutoEditSnapshot`, one `parseHostResult`, zero context/caption/apply calls |
| `git diff --check -- host/index.jsx client/index.js tests/ai-edit-panel.test.js` | 0 | no whitespace errors; LF/CRLF warnings only |
| `git status --short -- dist` | 0 | no output; release tree untouched |

## Adversarial classes

- **Malformed / non-finite:** `INVALID_JSON` and `INVALID_CLIP_TIME`, no partial `data`.
- **Stale / active-sequence-only:** sequence selector input returns `ACTIVE_SEQUENCE_ONLY`; changing active content changes identity/fingerprint.
- **Prompt-shaped / injected input:** unknown instruction/caption-shaped fields are inert, not echoed, and invoke no Codex/action path.
- **Misleading success:** reproduced in the three blockers; this is the rejection basis.
- **Dirty tree:** current scoped blobs exactly match the repaired DoneClaim: host `c52c8bf2ba171aa4fee62dbef770e4fd9a519609`, client `5bd5ea67357faf10c8e65df908abc81b0735ddd1`, host test `601964f1fffe77f93094fe74cacd48785df7c291`, shared test `e58d71826eef8ae0e02ad31d78d9999d6bbfe2a6`, model `c254259e41e4fb3b28519b4d1093fe5bd92f9343`. No unrelated dirty hunk is attributed to Todo 4.
- **Timeout:** the client bridge uses `HOST_ACTION_TIMEOUT_MS` (`12 * 60 * 1000`); host enumeration is synchronous and bounded by explicit limits. The timeout does not mitigate structural disagreement.
- **Flake:** five combined-suite repeats passed; five extended-matrix repeats reproduced exactly the same three failures.
- **Cancel applicability:** the snapshot host method has no mutation or host run state; a caller can only discard a late synchronous response and retry. Rollback/resume is not applicable to Todo 4.

## Active-sequence, identity, media, and mutation review

- Independent boundary probe confirms only `project.activeSequence` is read; selector-shaped requests are rejected.
- Containing-project document/root fingerprint is present and equals `sequence.projectFingerprint`; fixture project path/name are absent.
- Every tested non-empty clip has strong occurrence identity, finite integer frame ranges, source ranges, and finite speed. Duplicate/weak identities become ineligible.
- Linked A/V group, deliberate gaps, locked/muted tracks, offline media, and reverse/time-remap/nested/multicam reasons are represented; overflow/non-finite values fail without partial data.
- Unavailable caption APIs return an explicit incomplete/truncated/ineligible snapshot rather than false completion.
- The bounded snapshot region contains zero scene detection, QE, transcription, caption-text, apply, or structural mutation calls. Runtime traps also remain zero.
- Existing `getContext` behavior and unsafe-action rejection remain green; the safe marker/In-Out/work-area/select allowlist is not widened.

## Direct programming / remove-ai-slops pass

- The public VM tests are behavior-bearing for covered cases: they execute the real host export with hostile collections, timing values, identity/link/gap assertions, runtime content/mutation traps, typed failures, and unsafe-action rejection.
- No scoped test is deletion-only, merely verifies requested removal, derives expected output from the implementation, or pins natural-language prompt prose.
- The source-regex bridge/allowlist checks are implementation-coupled, but confidence for the host boundary also comes from executable public-method tests. The bridge itself is intentionally minimal and unwired until Todo 6.
- The manual fixture duplicates several checked-in cases and contains optional evidence-writing scaffolding. This is a **NOTE**, not a separate blocker.
- The checked-in 14-test caption suite and prior 17-case matrix create false confidence because they omit generic caption-track collection accessor/count disagreement and empty-versus-non-empty item-source disagreement. This missing coverage is tied directly to `T4-AC-COMPLETE-CAPTIONS` and is therefore blocking.
- The snapshot region is approximately 1,351 pure LOC inside an already oversized host module and contains many single-use ES3 helpers. That violates the consulted maintenance heuristic, but file size/refactoring is not a Todo 4 success criterion, so it is a **NOTE** only.
- No standalone Todo 4 code-review report exists. Prior verifier reports explicitly include programming/remove-ai-slops sections, and this gate independently repeated the pass. Report absence is not the rejection basis.

## Checked artifact paths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` exact Todo 4
- `.omo/evidence/openmontage-auto-edit/task-4/done-claim.json`
- `.omo/evidence/openmontage-auto-edit/task-4/final-verification.md`
- `.omo/evidence/openmontage-auto-edit/task-4/{item-reconciliation-verification.md,track-reconciliation-verification.md,tdd-and-verification.md,manual-qa.md,manual-host-snapshot.json,diff-attribution.md,verifier-repair-red.md,host-model-integration.json}`
- `.omo/evidence/openmontage-auto-edit/task-4/verification/adversarial-verify.md`
- `.omo/evidence/openmontage-auto-edit/task-4/verification-r2/task-4-gate-review.md`
- `.omo/evidence/openmontage-auto-edit/task-4/verification-r3/{task-4-gate-review.md,independent-caption-matrix.js,independent-boundary-probe.js}`
- `host/index.jsx` Todo 4 snapshot region/export and directly reused collection helpers
- `client/index.js` minimal snapshot bridge, parser/call wrapper, timeout, and neighboring legacy scan boundary
- `tests/auto-edit-host-snapshot.test.js`
- `tests/ai-edit-panel.test.js` directly related bridge/legacy assertions
- `tests/panel-regressions.test.js` host BOM/VM syntax scenarios
- `client/auto-edit-model.js`, `tests/auto-edit-model.test.js`, and Todo 2 compatibility driver only for current model integration
- `.omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js`

## Exact evidence gaps

1. No checked-in test covers conflicting numeric versus `getItemAt` access inside the same `sequence.captionTracks` property collection.
2. No checked-in test covers disagreeing readable `numTracks` and `length` metadata inside the same caption-track property collection when no extra track is readable at the larger boundary.
3. No checked-in test requires a readable empty caption item collection source to agree with a separate readable non-empty source.
4. Real Adobe Premiere/CEP DOM execution is unavailable in this verifier session; deterministic VM fixtures cannot prove version-specific collection quirks. This is a residual evidence limit, not the rejection basis.
5. JavaScript LSP diagnostics are unavailable because the workspace has no TypeScript installation; VM parse and `node --check` gates passed.

## Reproduction and next gate

Run:

```text
node .omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js
```

Current observable: exit `1`, `19 scenarios, 16 passed, 3 failed`, with each failed scenario returning `ok=true` and `completeSnapshot=true` instead of `CAPTION_FINGERPRINT_INCOMPLETE` without `data`.

Repair all three shared seams, add checked-in public-boundary regressions, then rerun this matrix, the prior 17-case matrix, combined 102-test suite, exact happy/failure/caption patterns, VM/manual checks, current Todo 2 model integration, independent boundary probe, five repeats, and scoped diff/forbidden audits.
