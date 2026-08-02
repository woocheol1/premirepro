# AdversarialVerify

## Verdict

**needs-fix**

The claimed host boundary is deterministic, active-sequence-only, non-mutating, and mostly well typed, but it does not satisfy Todo 4's complete protected-timeline snapshot contract and it is not connected through the requested client bridge. The returned snapshot also lacks project identity.

Confidence: **high (0.96)**. The primary defect was reproduced through the real `PremiereAgent.getAutoEditSnapshot` export loaded from the current `host/index.jsx`, not from an extracted implementation.

## Original intent and desired outcome

Todo 4 requires one read-only host/client boundary for the currently active Premiere sequence. It must return a complete or fail-closed identity-rich snapshot (sequence/project identity, timebase/frame rate/duration, every track/clip, occurrence/link/media/range/status fields, gaps, locked/muted/offline/unsupported state, and text-free caption preservation fingerprints), must not mutate or invoke QE scene detection, and must preserve legacy `getContext` plus the safe action allowlist.

The user-visible outcome is a trustworthy automatic-edit analysis input that cannot silently omit timeline structure, read caption/transcript content, select an inactive sequence, or report success after a partial read.

## Blockers

### 1. Protected caption items can be silently omitted while the envelope claims completeness

- **violatedCriterion:** `T4-AC-COMPLETE-CAPTIONS` — “audio/video links and immutable caption-track fingerprints are representable without caption text” together with the Todo 4 complete-or-fail-closed snapshot requirement.
- **observation:** `autoEditSnapshotCaptionCollection` eagerly reads all accessor variants but returns the first truthy collection. An empty collection is truthy, so `getTrackItems(1, false) -> empty` wins over `getTrackItems(0, false) -> one real item`. The public result then reports `itemCount=0`, `completeSnapshot=true`, `truncated=false`, and `protectedTimelineFingerprints=true` instead of including the item or failing closed.
- **evidencePointer:** `host/index.jsx:11184-11202`; independent stdin VM fixture command recorded below returned nonzero and printed `actualCaptionItemCount:1`, `snapshotCaptionItemCount:0`, `completeSnapshot:true`, `truncated:false`, `protectedFingerprinting:true`.
- **coverage gap:** `tests/auto-edit-host-snapshot.test.js:187` uses one `getTrackItems()` implementation that returns the same collection for every signature, so it cannot distinguish accessor precedence or detect this omission.
- **repro:** Load the real host in `vm`, expose a caption track whose `getTrackItems(1,false)` returns an empty Premiere-shaped collection and whose `getTrackItems(0,false)` returns one item, then call `PremiereAgent.getAutoEditSnapshot("{}")`. Expected one fingerprint or typed failure; actual zero fingerprints with a complete-success envelope.

### 2. The requested client bridge call is absent

- **violatedCriterion:** `T4-WTD-CLIENT-BRIDGE` — Todo 4 explicitly says “Add a dedicated host boundary and client bridge call”.
- **observation:** repository search finds no `getAutoEditSnapshot` consumer under `client/`. The live automatic-edit scan still calls legacy `getContext` and `readSequenceCaptions`; the directly related assertions explicitly pin those legacy calls.
- **evidencePointer:** `client/index.js:6648-6688`; `tests/ai-edit-panel.test.js:604-613`; `rg -n "getAutoEditSnapshot" client/index.js client` produced no matches.
- **impact:** the shipped client cannot consume the new identity-rich snapshot, so the boundary is not delivered through the requested bridge and the old automatic-edit scan continues reading caption text.

### 3. Snapshot has no project identity

- **violatedCriterion:** `T4-IDENTITY-PROJECT` — required verification field “project identity” and the identity-rich/stale-sequence safety outcome.
- **observation:** the public snapshot root has no `project`/`projectKey`/project path identity. `sequence.projectItemNodeId` identifies the sequence ProjectItem, not the containing Premiere project. Sequence IDs/keys can therefore not be scoped to a project by this contract.
- **evidencePointer:** `.omo/evidence/openmontage-auto-edit/task-4/manual-host-snapshot.json` root keys are `type,schemaVersion,activeSequenceOnly,sequence,tracks,captionTracks,captionFingerprint,gaps,counts,structuralEligibility,capabilities,truncated,snapshotFingerprint`; `host/index.jsx:11331-11410`; independent fixture printed `projectIdentityPresent:false`.
- **coverage gap:** `tests/auto-edit-host-snapshot.test.js:198-207` asserts sequence ID/key/timebase but never project identity, despite the fixture project providing both name and path.

## Confirmed behavior

- Exact combined suite: **PASS**, exit 0, 88/88.
- Happy filter (`multi-track|linked A/V|gaps`): **PASS**, exit 0, 3/3.
- Failure filter (`empty|identity|offline|locked|overflow|unsupported|scene mutation`): **PASS**, exit 0, 7/7.
- Host BOM/VM syntax fixture: **PASS**, exit 0, 2/2.
- Manual deterministic fixture test without evidence-write environment variable: **PASS**, exit 0, 1/1.
- Independent public-boundary fixture: **PASS**, exit 0. Confirmed deterministic repeated output, active-only selection, typed `NO_ACTIVE_PROJECT`, `NO_ACTIVE_SEQUENCE`, `INVALID_JSON`, and `ACTIVE_SEQUENCE_ONLY`, distinct identities after active-sequence change, strong distinct occurrences for duplicate source media, locked/offline reasons, and zero scene-mutation calls.
- Nonfinite timing and overflow fail without partial `data` in the dedicated suite. Caption/transcript text traps remain at zero. Static audit of the new snapshot region found zero scene-detection, transcript, caption-text-helper, and apply/mutation calls.
- Legacy `getContext` and the current safe Auto Edit allowlist remain operational. Unsafe `removeClip` is rejected through the public host method.
- Frozen claim identities reproduce exactly: HEAD `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`; host blob `f701161f59aca0e4d433310c68d266d1a5657610`; snapshot-test blob `c2d7b0bfbd060319090fcaf72e34581092a23594`; shared-test blob `96107ad5f7bfd34209cc68a3de04cc0667231145`; manual JSON SHA-256 `96F1B5292D37A6DC42A84FABEE7B0EE66725CEEDB7AF8297A86B5980D015B719`.

## Commands and exits

| Command | Exit | Result |
| --- | ---: | --- |
| `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | 88 pass, 0 fail |
| `node --test --test-name-pattern="multi-track\|linked A/V\|gaps" tests/auto-edit-host-snapshot.test.js` | 0 | 3 pass |
| `node --test --test-name-pattern="empty\|identity\|offline\|locked\|overflow\|unsupported\|scene mutation" tests/auto-edit-host-snapshot.test.js` | 0 | 7 pass |
| `node --test --test-name-pattern="Premiere host script" tests/panel-regressions.test.js` | 0 | 2 pass; BOM and VM parse |
| `node --test --test-name-pattern="manual fixture" tests/auto-edit-host-snapshot.test.js` | 0 | 1 deterministic public-boundary fixture pass |
| Independent stdin VM adversarial matrix | 0 | no project/sequence, invalid JSON, stale selector, injection-shaped names, duplicate source occurrences, locked/offline, identity change, no mutation all behaved as claimed; project identity absent |
| Independent caption accessor-precedence VM repro | 1 | reproduced silent protected-item omission; the Node assertion intentionally made the command fail |
| `git diff --check -- host/index.jsx tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | no whitespace errors; only Git LF/CRLF warnings |

Timeout/flake/cancel applicability: the host call is synchronous and state-free. Cancellation can only discard a late response; retry stability was confirmed by deep-equal repeated results. No sleep, wall-clock, or asynchronous polling appears in the snapshot tests. Real Premiere/CEP remains outside this task's deterministic fixture and is correctly not claimed as observed.

## Dirty-tree attribution

The current hashes match the submitted frozen hashes. Live host diff hunks separate cleanly into pre-existing subtitle changes near original lines 929/1461, four concurrently owned proxy fields near original line 5693, the Todo 4 contiguous snapshot region, and the `getAutoEditSnapshot` export. The shared panel-test diff separates Todo 7 active-sequence UI assertions from the pre-existing subtitle regression. No unrelated host hunk was attributed to Todo 4 in the claim.

Checked artifacts:

- `.omo/plans/premiere-openmontage-auto-edit.md` Todo 4
- `.omo/evidence/openmontage-auto-edit/task-4/done-claim.json`
- `.omo/evidence/openmontage-auto-edit/task-4/final-verification.md`
- `.omo/evidence/openmontage-auto-edit/task-4/manual-qa.md`
- `.omo/evidence/openmontage-auto-edit/task-4/manual-host-snapshot.json`
- `.omo/evidence/openmontage-auto-edit/task-4/diff-attribution.md`
- `.omo/evidence/openmontage-auto-edit/task-4/tdd-and-verification.md`
- `host/index.jsx` task-owned snapshot region/export
- `tests/auto-edit-host-snapshot.test.js`
- directly related active-sequence assertions in `tests/ai-edit-panel.test.js`

## Direct programming/remove-ai-slops pass

- The tests are mostly behavior-bearing public-boundary tests rather than tautologies: hostile inputs, mutation/text traps, exact typed failures, and observable identity/range/link results are meaningful.
- The “manual fixture” test substantially duplicates earlier scenarios and contains artifact-writing mechanics; this is evidence scaffolding, not additional behavioral coverage. It is a **NOTE**, not an extra blocker.
- The allowlist regex assertions mirror implementation details, but the same test also performs a public unsafe-action rejection, so confidence does not depend solely on the regex.
- The snapshot region is approximately 920 pure LOC and contains several large single-use helpers. This violates the consulted slop skill's 250-LOC maintenance heuristic, but module size is not a stated Todo 4 acceptance criterion, so it is a **NOTE**, not a blocker.
- The caption accessor bug is also an over-defensive/eager-probing smell: all variants are invoked, yet the selection rule is less truthful than the existing `captionTrackItems` pattern directly above it.

## Required remediation and rerun

1. Select the first non-empty readable caption collection (or reconcile supported variants), and fail closed when accessor disagreement means completeness cannot be established. Add the adversarial differing-accessor fixture.
2. Add/use the dedicated client bridge call for `getAutoEditSnapshot` and replace the automatic-edit scan's caption-reading legacy path as required by Todo 4's no-caption contract.
3. Add stable containing-project identity to the snapshot and its fingerprint/coverage, then use it in stale-context validation.
4. Rerun the exact combined suite, both filters, syntax fixture, manual fixture, and both independent adversarial repro classes.
