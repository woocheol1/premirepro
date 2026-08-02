# AdversarialVerify

## Recommendation

- **recommendation:** `APPROVE`
- **verdict:** `confirmed`
- **confidence:** `0.98 (high)`
- **goalId:** `task-4`
- **report:** `.omo/evidence/openmontage-auto-edit/task-4/verification-final2/task-4-gate-review.md`
- **blockers:** none
- **attempt directory:** `omo ulw-loop status --json` could not run because the optional `omo` runtime is absent from PATH. Per repository policy, no fixed-path runtime probing was attempted. The parent-authorized fallback is `.omo/evidence/openmontage-auto-edit/task-4/verification-final2/`.

The current final-repair blobs satisfy the exact Todo 4 acceptance criteria. The unchanged 19-scenario verifier now passes all cases, including the prior three rejection repros. The broader checked-in 43-case track/item count-accessor-signature matrix also passes every Premiere-representable collection shape it declares. All ambiguity cases return typed `CAPTION_FINGERPRINT_INCOMPLETE` without `data`; matching readable shapes and valid throwing-source fallbacks return exact complete snapshots. No caption/transcript text or timeline/scene mutation was observed.

## Original intent

Expose one dedicated, read-only host snapshot and minimal client bridge for only the currently active Premiere sequence. The snapshot must carry stable containing-project, sequence, track, ProjectItem, clip-occurrence, timebase/range, speed, link, gap, lock/mute, media/offline, unsupported-state, and protected-caption fingerprints. It must never silently truncate or omit ambiguous protected structure, read caption/transcript text, invoke scene detection/QE/timeline mutation, widen the safe Auto Edit action allowlist, leak a project path, or break existing `getContext` consumers.

## Desired outcome

The downstream automatic-edit pipeline receives a deterministic, identity-rich active-sequence snapshot it can safely normalize. Every available caption track/item count, collection source, and accessor must agree on the same text-free signature. Any mismatch, sparse declaration, invalid shape, overflow, or unreadable required element must fail closed with a typed stage/code/reason and no partial `data`.

## User outcome review

The shipped artifact now produces the requested user-visible boundary behavior. Independent execution of the real `PremiereAgent.getAutoEditSnapshot` export confirms active-sequence-only scope, strong project/sequence identity, complete empty and multi-track responses, finite frame-snapped timeline/source ranges, stable occurrence fingerprints, link groups, gaps, lock/mute/offline state, unsupported reverse/time-remap/nested/multicam ineligibility, and typed overflow/malformed/stale failures. Todo 2 accepts and normalizes the current host shape. The client bridge calls only `getAutoEditSnapshot` with the host timeout and parses the result, while legacy Todo 6 consumers remain unwired.

The protected-caption repair closes all three prior blockers:

1. Conflicting numeric versus `getItemAt` track accessors now return `CAPTION_FINGERPRINT_INCOMPLETE` without `data`.
2. Conflicting readable `numTracks`/`numItems`/`length` metadata now returns the same typed failure.
3. Empty versus non-empty readable caption item sources now returns the same typed failure.

The broadened matrix also verifies zero/nonzero count agreement, under/overreported counts, sparse holes, boundary and enumerable far extras, throwing count/index/collection sources, matching and conflicting numeric/`getItemAt`/`getEffectAt`/`item` signatures, `getTrackItems(...)` argument variants, `clips`/`items`/`captions` property sources, invalid readable metadata, falsey invalid collections, all-empty agreement, and complete readable fallback behavior. It does not probe impossible unbounded method indices; the production code checks the declared boundary plus enumerable numeric extras, which covers bounded Premiere-representable collection shapes without speculative infinite search.

## Success criteria review

| Criterion ID | Result | Reproduced evidence |
| --- | --- | --- |
| `T4-ACTIVE-COMPLETE` | PASS | Empty public snapshot is complete/non-truncated; multi-track snapshot and independent boundary probe read only `project.activeSequence`. |
| `T4-IDENTITY-RANGES` | PASS | Project and sequence project fingerprints agree; clip/ProjectItem/occurrence identities are nonempty; frame ranges and speed are finite; duplicate/weak identity is explicitly ineligible. |
| `T4-MEDIA-LINKS-GAPS` | PASS | Boundary probe reports 2 video tracks, 1 audio track, 5 clips, 7 gaps, links, locked and offline state; exact happy/failure patterns pass. |
| `T4-COMPLETE-CAPTIONS` | PASS | Final verifier 19/19; broad cross-product 43/43; full caption suite 56/56; prior matrix 17/17. Every conflict typed-fails without `data`; valid agreement is complete; all runtime content/mutation counters are zero. |
| `T4-UNSUPPORTED-INELIGIBLE` | PASS | Reverse, time-remap, nested, multicam, locked, offline, and ambiguous identity fixtures remain visible but structurally ineligible with reason codes. |
| `T4-OVERFLOW-MALFORMED` | PASS | `SNAPSHOT_OVERFLOW` and `INVALID_CLIP_TIME` return stage/code/reason without partial `data`. |
| `T4-NO-MUTATION-NO-TEXT` | PASS | Nineteen bounded forbidden-call patterns have zero matches; 19-case, 17-case, caption tests, manual VM, and boundary probe record text/transcript/scene counters of zero. |
| `T4-PRESERVE-CONSUMERS` | PASS | Combined host/client suite 144/144; source contract preserves `getContext` and the marker/In-Out/work-area/select-only action boundary. |
| `T4-MODEL-INTEGRATION` | PASS | Model+host integration 105/105; direct driver reports schema 1, one linked V/A pair, empty accepted, caption metadata not consumed. |
| `T4-CLIENT-BRIDGE` | PASS | Bridge audit: one `getAutoEditSnapshot`, one `parseHostResult`, zero `getContext`, `readSequenceCaptions`, or apply calls. |
| `T4-PROJECT-SCOPE` | PASS | Project fingerprint equals sequence project fingerprint; project path/name and fixture secrets are absent; snapshot fingerprint is project-scoped. |

## Commands and exits

| Command / audit | Exit | Reproduced observable |
| --- | ---: | --- |
| `node .omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js` | 0 | 19/19; all previous blockers typed-fail; valid controls complete; text/transcript/scene 0; secret-free. |
| `node --test --test-name-pattern="caption reconciliation table\|caption accessor variants" tests/auto-edit-host-snapshot.test.js` | 0 | 43/43 broadened count/accessor/signature cases. |
| `node --test --test-name-pattern="caption" tests/auto-edit-host-snapshot.test.js` | 0 | 56/56 caption contracts. |
| `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | 144/144 combined host/client contracts. |
| Same combined command, repeated five times | 0 each | Runs 1-5 each 144 tests, 144 pass, 0 fail. |
| `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js` | 0 | 105/105 Todo 2 + Todo 4 integration. |
| `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | 0 | Schema 1; video 1; audio 1; equal `ae1-45937da8` link groups; empty 0; caption metadata not consumed. |
| Exact happy pattern `multi-track\|linked A/V\|gaps` | 0 | 3/3. |
| Exact failure pattern `empty\|identity\|offline\|locked\|overflow\|unsupported\|scene mutation` | 0 | 13/13. |
| Exact manual fixture pattern | 0 | 1/1 with no evidence-write environment variable. |
| `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js` | 0 | 17/17; text/transcript/scene 0; secret-free. |
| `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-boundary-probe.js` | 0 | PASS; project identity, active sequence, tracks/clips/caption/gaps/link/lock/offline/unsupported and typed errors; text/scene 0. |
| `node --test --test-name-pattern="Premiere host script" tests/panel-regressions.test.js` | 0 | Host has no BOM and parses in VM, 2/2. |
| Scoped `node --check` on client/tests/verifier/probe/direct driver | 0 each | Every checked JavaScript file parses. |
| Bounded snapshot-region 19-pattern forbidden audit | 0 | 53,757-character snapshot region; 19 patterns; 0 matches. |
| Snapshot debug-residue audit | 0 | 0 `debugger`, console debug/trace/log, or `$.writeln` matches. |
| Client bridge source audit | 0 | `getAutoEditSnapshot=1`, `parseHostResult=1`, forbidden legacy/apply calls 0. |
| `git diff --check -- host/index.jsx client/index.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | No whitespace errors; only LF-to-CRLF warnings. |
| `git status --short -- dist` | 0 | No output; public release tree untouched. |

## Source and artifact binding

The independently recomputed current identities exactly match the final-repair DoneClaim and `hashes.json`:

| Path | Git blob | SHA-256 |
| --- | --- | --- |
| `host/index.jsx` | `e097a19a5104de4a0a75bd2aefc5de226a38e82f` | `BF5850B57BADC1787C6ADF7A48BF8840BA85094521EFE9B6EED166F3A7EABC50` |
| `client/index.js` | `5bd5ea67357faf10c8e65df908abc81b0735ddd1` | `2B62EE475E3574CA83542B502EF9D41BAD32F696C31BE206D3FB159828105676` |
| `tests/auto-edit-host-snapshot.test.js` | `b633a23395f4e7410c710e9c071978001798c145` | `B945C45AE3F1A128353921DB6AE2B4454E6D636E7955F364B1830FAD6E100AAF` |
| `tests/ai-edit-panel.test.js` | `e58d71826eef8ae0e02ad31d78d9999d6bbfe2a6` | `3EC15643696E9115E7E4FE68C5D4318F1FE18D11E3123896497C14EB6D4700DA` |
| `client/auto-edit-model.js` | `c254259e41e4fb3b28519b4d1093fe5bd92f9343` | `990B5A031E9AD6198A302FE2793C86EE3434899FF3209E36AFB502BD307B23C9` |
| `manual-host-snapshot.json` | `785a880809a36cfaa89854377186ed1a15ae5c7f` | `45BC528BBF8D09A7E286FEB71CB94734B3090522EFFD453A4FF42798BEA05C63` |

## Active sequence, identity, ranges, and protection review

- The public path resolves only `app.project.activeSequence`; selector-shaped/stale input returns `ACTIVE_SEQUENCE_ONLY`.
- The containing-project document/root fingerprint is strong and equals `sequence.projectFingerprint`; the manual response contains no project path/name secret.
- Each exercised clip has a strong occurrence discriminator/fingerprint, ProjectItem fingerprint, integer frame-snapped timeline/source ranges, and finite speed. The direct model boundary preserves distinct occurrences and atomic linked V/A groups.
- Deliberate gaps, locked/muted tracks, offline media, reverse/time-remap/nested/multicam state, weak/duplicate identity, overflow, and non-finite timing are all represented or typed-failed as required.
- Unavailable caption APIs return an explicit incomplete/truncated/ineligible capability instead of a false complete success.
- Caption collection reconciliation is exact across readable counts, sources, and accessors. A throwing source is tolerated only when a complete readable source remains. No partial response accompanies typed ambiguity.
- The snapshot is synchronous, read-only, bounded, and state-free. Cancellation/resume does not require rollback; a caller can discard a late response and retry against the stable fingerprint.

## Direct `remove-ai-slops` / `programming` review

- Production and tests were reviewed directly, not accepted from success prose. The 19-case verifier, 43-case table, 56 caption tests, and public VM tests exercise the real export rather than an extracted implementation copy.
- No test merely verifies a requested deletion, pins prose, asserts only non-nullness, computes expected output from the implementation under test, or passes because an override equals its fallback.
- The expanded table contains intentional overlap with the prior 17/19-case matrices, but it is behavior-bearing: prior narrow suites missed three independent protected-structure seams, and each current case distinguishes complete agreement from typed fail-closed output. This is justified regression coverage rather than useless overfit.
- Source-regex checks for the minimal client bridge and safe allowlist are implementation-coupled, but they guard explicit Todo 4 source-boundary criteria and are complemented by executable public-method and shared consumer tests.
- The caption repair uses one shared reconciler for track and item collection shapes. I found no deletion-only extraction, speculative parser, alternate normalization layer, dead debug path, natural-language pin, or newly widened mutation boundary.
- The snapshot region is approximately 1,377 pure LOC inside an already oversized host module and contains multiple single-use ES3 helpers. This violates the consulted maintenance heuristic and is a **NOTE**, not a blocker: no Todo 4 criterion requires a module split, and a review-only gate cannot authorize that scope expansion.
- No standalone Todo 4 code-review report exists. The prior gate report explicitly includes a programming/remove-ai-slops pass, and this gate repeated that pass directly over production, tests, diff attribution, and executable artifacts. Missing standalone report coverage is therefore an evidence note, not a failed success criterion.

## Checked artifact paths

- `AGENTS.md`
- `.omo/boulder.json`
- `.omo/plans/premiere-openmontage-auto-edit.md` exact Todo 4 and plan verification strategy
- `.omo/evidence/openmontage-auto-edit/task-4/done-claim.json`
- `.omo/evidence/openmontage-auto-edit/task-4/final-repair/{verification.md,command-results.json,hashes.json}`
- `.omo/evidence/openmontage-auto-edit/task-4/verification-final/{task-4-gate-review.md,caption-track-item-matrix.js}`
- `.omo/evidence/openmontage-auto-edit/task-4/verification-r3/{task-4-gate-review.md,independent-caption-matrix.js,independent-boundary-probe.js}`
- `.omo/evidence/openmontage-auto-edit/task-4/{manual-qa.md,manual-host-snapshot.json,diff-attribution.md,host-model-integration.json,final-verification.md,item-reconciliation-verification.md,track-reconciliation-verification.md,verifier-repair-red.md,tdd-and-verification.md}`
- `host/index.jsx` snapshot region, `buildAutoEditSnapshot`, and public export
- `client/index.js` bridge, timeout, parser call, and neighboring legacy scan boundary
- `tests/auto-edit-host-snapshot.test.js`
- `tests/ai-edit-panel.test.js`
- `tests/panel-regressions.test.js` host VM/BOM checks
- `client/auto-edit-model.js`, `tests/auto-edit-model.test.js`, and Todo 2 compatibility driver

## Exact evidence gaps and notes

1. No connected Adobe Premiere/CEP instance was available. The deterministic Node VM executes the real host export with Premiere-shaped objects, but it cannot prove version-specific Adobe DOM quirks. The task's executable acceptance criteria are satisfied and the unavailable real boundary is explicitly recorded; this is not a blocker.
2. JavaScript LSP diagnostics are unavailable because the workspace has no TypeScript language-server installation. VM parsing, `node --check`, and executable public-boundary suites are green; this is not tied to a Todo 4 criterion.
3. No standalone code-review artifact exists. Direct gate review and the prior gate's explicit skill-perspective section provide the required coverage; this is not a blocker.
4. The checked-in `diff-attribution.md` contains historical pre-final-repair blob identities. The current DoneClaim and `final-repair/hashes.json` are the terminal binding and match the live files exactly. The stale historical receipt is not used as completion proof.
5. The host module exceeds the consulted 250-pure-LOC maintenance heuristic. Refactoring is outside Todo 4 and would create unrequested risk; note only.

## Blockers

None. No stated Todo 4 success criterion is contradicted by the current artifact or reproduced evidence.

