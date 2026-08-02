# Todo 5 final gate review — staged automatic-edit transaction

## recommendation

**REJECT**

`AdversarialVerify`: **needs-fix**  
Confidence: **0.99** for the two primary runtime blockers; **0.96** for the protocol hash-binding blocker.

The exact requested suite passes, the frozen Task 5 blobs match the DoneClaim, and most rollback/failure behavior is sound. However, three current-artifact failures violate stated Todo 5 criteria: destination collision validation is incomplete, exact staging/A/V postconditions can report false success, and three protocol methods do not enforce the supplied run/plan hashes.

## originalIntent

Add a dedicated six-method host transaction that preflights the currently active original sequence and the exact plan, clones it to a uniquely named `TF Auto Edit Work ...` sequence before any structural mutation, applies validated split/remove operations back-to-front and move/place operations to collision-free existing-occurrence destinations, verifies exact linked A/V/source/caption/original postconditions, and either retains the separate active work sequence on finalize or deletes only the exact staging sequence on rollback. Generic `applyAutoEditActions` must remain non-structural; no global Undo atomicity or original promotion/rename may be claimed.

The authoritative criterion text is `.omo/plans/premiere-openmontage-auto-edit.md:108-113`, especially line 109 (validate all operations, collision-free destinations, exact A/V/source/caption postconditions) and line 112 (stable occurrence resolution, linked A/V integrity, failure without false success).

## desiredOutcome

From the user's perspective, confirming an automatic edit should either:

1. produce one separately named, active work sequence whose complete geometry exactly equals the validated plan while the original remains byte-for-byte/fingerprint/name unchanged; or
2. return a complete typed failure/cancellation envelope, delete only that transaction's exact staging sequence, reopen the unchanged original, and never claim success for partial, stale, colliding, or unplanned edits.

## userOutcomeReview

The shipped artifact does not yet guarantee that outcome. A plan containing two selected occurrences whose requested placements overlap each other passes preflight and clones the sequence, then fails only after mutations begin. More seriously, an unplanned one-frame video-only staging edit injected during a targeted move is accepted by the current refresh logic; apply and finalize both return `ok=true` while source A ends at video `[0.04, 4.04]` and audio `[0, 4]`. This is a direct false-success result with linked A/V divergence in the retained work sequence.

The happy path, exact-target mutation trace, cancellation rollback, caption drift detection, original preservation, exact cleanup identity, and no-promotion behavior all reproduced as claimed. Those successes do not cover the two failing classes above.

## blockers

### 1. Selected destination occurrences are not checked against each other

- `violatedCriterion`: **T5-PREFLIGHT-COLLISION-FREE** — plan line 109 requires all operations to be validated and occurrences placed only into collision-free destinations; line 113 says invalid destinations refuse or roll back.
- `observation`: Two linked A/V selected occurrence pairs, originally on tracks 0 and 1 with overlapping `[5,9]` and `[5,7]` ranges, were both mapped to empty track 2 in one `place` operation. `beginAutoEditTransaction` returned `ok=true` and created staging. Apply then hit the fixture's real overwrite collision, returned `AUTO_EDIT_OPERATION_FAILED`, and rolled back. Preflight therefore did not validate the complete operation before clone/mutation.
- `evidencePointer`: `host/index.jsx:12448-12482` excludes every selected occurrence from collision checks, so it never compares selected destination ranges with one another. Repro A below records `preflightAccepted=true`, `applyOk=false`, `applyCode=AUTO_EDIT_OPERATION_FAILED`, `rollbackOk=true`.
- `requiredFix`: During preflight, build all planned destination intervals per destination media/track, reject overlap between selected targets as well as overlap with non-selected clips, and add a regression that requires rejection before clone/mutation.

### 2. Unplanned same-batch staging drift can finalize with linked A/V mismatch

- `violatedCriterion`: **T5-EXACT-STAGING-AND-LINKED-AV-POSTCONDITIONS** — plan line 109 requires exact A/V/source/caption postconditions; line 112 requires linked A/V integrity and no false success.
- `observation`: During a one-operation linked D move, the VM injected an unrelated one-frame shift into only source A video after the batch fingerprint check. The targeted D postcondition passed. `autoEditRefreshLiveTargets` adopted source A's new video geometry without comparing it to the plan/batch baseline, the linked postcondition examined only the D targets, and finalize returned success. The retained staging sequence had source A video `[0.04,4.04]` versus audio `[0,4]`.
- `evidencePointer`: `host/index.jsx:13238-13267` refreshes every unapplied target to whatever geometry now exists; `host/index.jsx:13269-13317` validates only link groups represented by the current operation; `host/index.jsx:13446-13455` checks the staging fingerprint only before the atomic batch. Repro A records `applyOk=true`, `finalizeOk=true`, and the divergent A/V geometry.
- `requiredFix`: Compute the exact expected whole-staging result for each atomic operation/batch (or at minimum require every non-target occurrence and every linked group to retain its expected geometry) before advancing the staging fingerprint. Reject and roll back any unplanned drift. Add a regression that mutates a non-target occurrence during an operation and proves no success/finalize.

### 3. Inspect, rollback, and cleanup retry accept mismatched run/plan hashes

- `violatedCriterion`: **T5-EXACT-TRANSACTION-RUN-PLAN-BINDING** — the requested verification requires exact transaction/run/plan hashes throughout the six-method protocol; the transaction is meant to remain bound to one analyzed run and plan.
- `observation`: With the correct transaction ID/hash but deliberately wrong well-formed run and plan hashes, `inspectAutoEditTransaction` returned `ok=true`, `rollbackAutoEditTransaction` returned `ok=true`, and a cleanup-failed `retryAutoEditCleanup` returned `ok=true`. Apply and finalize do enforce these fields, so protocol behavior is inconsistent.
- `evidencePointer`: `autoEditValidateTransactionHashes` is defined at `host/index.jsx:13439-13444` and called by apply (`:13474`) and finalize (`:13760`), but not by inspect (`:13594`), rollback (`:13698`), or retry (`:13724`). Repro A records all three wrong-hash acceptances.
- `requiredFix`: Define the exact request contract for all five post-begin methods and enforce it consistently. If run/plan hashes are accepted fields, mismatch must fail closed. Add tamper cases for each exported method.

## notes (not blockers)

- A deep-cloned payload with forged `occurrenceDiscriminator` and an added forged `occurrenceFingerprint` was accepted, while actual `trackIndex`, `clipNodeId`, and geometry drift were rejected with `AUTO_EDIT_OCCURRENCE_NOT_UNIQUE`. The current normalized request does not carry `occurrenceFingerprint`, and the meaningful strong TrackItem/ProjectItem/geometry match remains enforced. This is a protocol/unused-field gap worth clarifying, but the two primary blockers already prove rejection.
- A stale-snapshot preflight failure correctly returned the observed and expected fingerprints and `nextAction=refresh-analysis`, but also returned `originalUnchanged=true` even though those fingerprints differed. That boolean can be read as "not changed by this transaction" rather than "still equals expected"; its semantics should be made explicit to avoid a misleading machine envelope.
- `autoEditCleanupTransaction` re-queries after deletion (`host/index.jsx:13646-13647`). Although the programming/slop rubric normally flags redundant post-delete verification, this is load-bearing for the stated exact-cleanup criterion because Premiere host APIs can refuse or incompletely expose deletion. It is not a blocker.
- Task 5 production code is very large (about 1,926 nonblank/noncomment lines in the transaction segment) and the test is about 1,022 pure lines. The size is maintenance debt under the programming rubric, but architecture/size is not a stated Todo 5 success criterion, so it is a NOTE rather than a blocker.

## direct remove-ai-slops / programming / overfit review

I directly reviewed the scoped production segment and tests under the required perspectives; executor prose was not treated as proof.

- No deletion-only/removal-only test, prompt-prose assertion, tautological output-derived expectation, or global Undo claim was found.
- The deterministic Premiere VM invokes the real exported JSX host surface and asserts observable sequence geometry, identity, cleanup, event ordering, and failure envelopes. It is implementation-aware but not merely implementation-mirroring.
- The manual fixture is produced by that same VM, not real Premiere. It explicitly states `realPremiere.exercised=false`, so it is not misleading evidence.
- The exact suite is compact enough in runtime and contains meaningful failure paths. It is missing regressions for selected-target cross-collision, same-batch non-target drift, and per-method hash mismatch; these gaps correspond directly to the blockers above.
- No debug logging, vague TODO, empty catch, generic structural widening, original promotion/rename, or silent global Undo assertion appears in the Task 5 segment.
- There is no separate Task 5 code-review report explicitly covering remove-ai-slops/programming/overfit. The evidence directory was inspected before deciding. This direct current-tree pass supplies the coverage but does not erase the runtime failures.

## adversarial matrix

| Class | Result |
|---|---|
| Six exports / generic allowlist | Confirmed: six methods exist; generic split/remove/move/place forms reject. |
| Original identity/fingerprint, lock/offline/support/ranges | Confirmed for tested meaningful identity drift, locked/offline/reverse/QE/range cases. |
| Clone-before-mutate / unique work / original preservation | Confirmed on happy and rollback paths. |
| Plan ordering | Confirmed event order: remove at frame 150, split at 50, then move/place. |
| Strong occurrence resolution / duplicate sources | Confirmed for duplicate ProjectItem appearances and meaningful track/node/geometry drift. Forged discriminator is accepted (NOTE). |
| Cross-selected destination collision | **Needs fix**: accepted by preflight, fails only during apply. |
| Concurrent/same-batch staging edit | **Needs fix**: unplanned non-target video drift finalizes successfully. |
| Run/plan/transaction hash tamper | Transaction hash rejects and rolls back; apply/finalize run/plan reject; inspect/rollback/retry run/plan mismatch is accepted (**needs fix**). |
| Oversized/empty batch | Confirmed: size 5 and size 0 reject and delete staging. |
| Cancellation | Confirmed: `stopping` is recorded, the requested atomic batch finishes, staging is deleted, original reopens. Batch size 4 applies all 4 before rollback, consistent with "finish current atomic batch." |
| Linked A/V mismatch | Targeted D audio no-op is detected as `AUTO_EDIT_MOVE_POSTCONDITION_FAILED` and rolls back. Non-target mismatch is the blocker above. |
| Caption drift | Confirmed: one-frame protected-caption drift rejects and rolls back without text reads. |
| Cleanup spoof/name collision | Confirmed: an unrelated sequence renamed to the exact work name remains; deletion is by exact identity. Wrong transaction hash rejects and cleans exact staging. |
| Cleanup failure/retry | Confirmed exact retry envelope and unrelated preservation; wrong run/plan hashes are accepted on retry (blocker 3). |
| Finalize drift/out-of-order/replay | Finalize drift and pre-apply finalize reject/rollback. Second finalize rejects `AUTO_EDIT_TRANSACTION_NOT_FOUND` while retained work stays active. |
| Partial operation 2 failure | Confirmed twice by the checked-in test; applied count identifies operation 1, no success, exact staging deletion, original unchanged. |
| Misleading success | **Needs fix**: same-batch non-target drift returns apply and finalize success. |
| Dirty/repeats/timeout | Frozen Task 5 hashes match; exact tests bounded under one second. No hung command observed. Current unrelated client/test edits are classified below. |
| ES3/ExtendScript surface | VM parse passes; no BOM; transaction segment uses `var`/function syntax without arrow/`let`/`const`. Real Premiere remains unexercised and needs human QA after blockers are fixed. |

## commands and reproduced exits

1. `node --test tests/auto-edit-host-transaction.test.js tests/silence-removal-dom-refresh.test.js`  
   Exit **0**; **37/37 pass**; approximately 0.41 s wall time.

2. `node --test tests/auto-edit-host-transaction.test.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js`  
   Current dirty tree exit **1**; **414 pass / 1 fail / 415 total**. The failure is `tests/ai-edit-panel.test.js:537`, which currently expects `function wireAutoEditEvents` while concurrent non-Task-5 work calls but has not yet defined that function. Frozen Task 5 host/test hashes are unchanged.

3. Full 38-file enumeration from `.omo/evidence/openmontage-auto-edit/task-5/full-node-files.txt`  
   Current dirty tree exit **1**; **718 pass / 2 fail / 1 skip / 721 total**. Failures: the concurrent `ai-edit-panel` failure above and the pre-existing subtitle regex failure classified below.

4. `node --test tests/subtitle-sequence-sync.test.js`  
   Exit **1**; **4 pass / 1 fail** at line 54.

5. `node --check tests/auto-edit-host-transaction.test.js`; `node --check client/index.js`; `new vm.Script(host/index.jsx)`; BOM probe; manual fixture JSON/invariant validation  
   Exit **0**. Host VM syntax passes, BOM absent, manual fixture is 929 bytes, protocol count 6, transitions `preflight -> staging -> ready -> rollingBack -> rolledBack`, and `realPremiere.exercised=false`.

6. PowerShell `Get-FileHash -Algorithm SHA256`  
   `host/index.jsx` = `7F05D34A6388580FB12E07A9F8ECCF109A1ED97D4E95C3B0C26146DCE5864C98`; `tests/auto-edit-host-transaction.test.js` = `CCE660FB81CC72FA83874748C263189BD9043105E868671222D390FF87C4AB04`. Both exactly match `DoneClaim.json`.

7. Repro A: in-memory Node harness compiled the real checked-in test fixture with test registration stubbed, invoked the real exported JSX protocol, and made no file writes. Exit **0** with these decisive observations:

```json
{
  "crossTargetDestinationCollision": {
    "preflightAccepted": true,
    "applyOk": false,
    "applyCode": "AUTO_EDIT_OPERATION_FAILED",
    "rollbackOk": true
  },
  "concurrentUnplannedStagingEdit": {
    "applyOk": true,
    "finalizeOk": true,
    "sourceAGeometry": {
      "video": [[0.04, 4.04]],
      "audio": [[0, 4]]
    }
  },
  "hashBinding": {
    "inspectAcceptedWrongRunPlan": true,
    "rollbackAcceptedWrongRunPlan": true
  },
  "retryHashBinding": {
    "firstCode": "AUTO_EDIT_CLEANUP_FAILED",
    "retryAcceptedWrongRunPlan": true
  },
  "transactionHashTamper": {
    "ok": false,
    "code": "AUTO_EDIT_TRANSACTION_HASH_MISMATCH",
    "rollbackOk": true,
    "sequences": 2
  }
}
```

8. Repro B: additional in-memory adversarial harness, exit **0**. Confirmed original drift rejects, targeted linked-audio mismatch rejects, finalize drift rejects, out-of-order finalize rejects/rolls back, empty batch rejects/rolls back, full-size cancelled batch enters stopping then rolls back, double-finalize rejects without deleting retained work, and meaningful index/node/geometry drift rejects before staging.

## full-suite failure classification

### Executor-claimed subtitle failure

**Confirmed unrelated and pre-existing in HEAD.** `tests/subtitle-sequence-sync.test.js` has zero tracked diff. Its line-56 regex requires the literal `<div class="subtitle-command-dock">`, while both current and `git show HEAD:client/index.html` contain `<div id="subtitleCommandDock" class="subtitle-command-dock">`. Independent booleans were `currentMatch=false`, `headMatch=false`, `currentActual=true`, `headActual=true`. Task 5 owns neither path. This is not a Task 5 blocker.

### Additional current full-suite failure

**Concurrent unrelated dirty-tree failure.** `tests/ai-edit-panel.test.js` is currently modified outside Task 5 and now asserts `function wireAutoEditEvents`; current `client/index.js` calls the symbol at line 1623 but does not define it. Task 5 frozen host/test hashes remain exact. This prevents claiming a green current full suite, but it is not caused by or owned by Todo 5 and therefore is a NOTE, not a Todo 5 blocker.

## checked artifact paths

- `.omo/plans/premiere-openmontage-auto-edit.md:108-113`
- `.omo/evidence/openmontage-auto-edit/task-5/DoneClaim.json`
- every file under `.omo/evidence/openmontage-auto-edit/task-5/`, including exact/relevant/full TAP logs, red logs, manual fixture, static/source audits, and full-suite attribution
- `host/index.jsx:11898-14163` (transaction implementation, safe generic action boundary, six exports)
- `tests/auto-edit-host-transaction.test.js`
- `tests/silence-removal-dom-refresh.test.js`
- `tests/auto-edit-host-snapshot.test.js`
- `tests/ai-edit-panel.test.js`
- `tests/panel-regressions.test.js`
- `tests/subtitle-sequence-sync.test.js`
- `client/index.html` current and `HEAD:client/index.html`
- `client/index.js` current and `HEAD:client/index.js`
- `C:/Users/PC/.codex/plugins/cache/sisyphuslabs/omo/4.19.0/skills/remove-ai-slops/SKILL.md`
- `C:/Users/PC/.codex/plugins/cache/sisyphuslabs/omo/4.19.0/skills/programming/SKILL.md`

No notepad path was provided, and no Task 5 code-review report or standalone manual-QA matrix exists. The DoneClaim criteria table and evidence files were inspected directly. The missing report/matrix is not itself a blocker because this gate reproduced the relevant artifacts and runtime behavior.

`omo ulw-loop status --json` was attempted and returned command-not-found, matching `.omo/evidence/openmontage-auto-edit/task-5/attempt-status.txt`; therefore the mandated evidence fallback path was used for this single report. No product, test, Git index, commit, or `dist` mutation was performed.

## exact evidence gaps before re-review

1. A green regression proving selected planned destination intervals are mutually collision-free before clone/mutation.
2. A green regression proving a non-target same-batch geometry/link drift cannot be adopted by refresh and cannot finalize.
3. Per-method tamper tests (inspect, rollback, retry cleanup) that define and enforce exact transaction/run/plan hash semantics.
4. Fresh exact/relevant/full receipts bound to repaired host/test hashes.
5. Real Premiere QA remains appropriately unclaimed; after code repair, human Premiere verification is still needed for QE razor, TrackItem remove/move, overwrite placement, relinking, and exact sequence deletion behavior.
