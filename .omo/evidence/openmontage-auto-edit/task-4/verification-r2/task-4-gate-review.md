# AdversarialVerify

## Verdict and recommendation

- **verdict:** `needs-fix`
- **recommendation:** `REJECT`
- **confidence:** `0.99 (high)`

Todo 4's repaired item-level caption accessor logic, project identity, and client bridge are present and reproducible. The artifact still violates the complete-or-fail-closed protected-timeline criterion at the higher-level caption-track collection boundary: contradictory caption-track count or track accessors can silently omit or substitute protected structure while returning `ok=true`, `completeSnapshot=true`, and `truncated=false`.

## Original intent

Expose one read-only, active-sequence-only Premiere host snapshot and a dedicated client bridge. The snapshot must carry stable containing-project and sequence identity, finite frame-snapped track/clip/source ranges, stable occurrences, links, lock/mute/offline/unsupported state, gaps, and complete text-free caption-track preservation fingerprints. Any overflow, unreadable structure, ambiguity, or truncation must fail closed. The host must not read caption/transcript text or invoke scene/timeline mutation, and existing `getContext`, caption consumers, and the safe Auto Edit action allowlist must remain unchanged.

## Desired outcome

The automatic-edit pipeline receives a trustworthy active-sequence analysis input that cannot silently omit protected timeline structure, leak machine project name/path or caption/transcript content, mutate the original, accept stale sequence selectors, or claim completeness after an ambiguous host read.

## User outcome review

Most of the desired boundary is shipped and reproducible: the live code returns stable project/sequence identity without project path/name leakage, distinguishes duplicate-source occurrences, emits explicit lock/offline/unsupported states, links A/V, represents gaps, rejects malformed/non-finite/overflow data without partial `data`, and makes no mutation/text calls. The actual five-line `readAutoEditHostSnapshot` helper calls `getAutoEditSnapshot` and parses the response, while the legacy `scanAutoEditSequence` calls to `getContext` and `readSequenceCaptions` remain intact as required for the current phase.

The user still cannot trust `completeSnapshot=true` for protected caption structure. A Premiere-shaped fixture with `getCaptionTrackCount() === 0` and one readable track in `sequence.captionTracks` returns a complete success with zero protected tracks/items. A fixture where `getCaptionTrack(0)` and `sequence.captionTracks[0]` expose different structural items also returns complete success after silently selecting the method result. This is a direct failure of the named complete-or-fail-closed caption criterion, not a design preference.

## Blockers

### 1. Caption-track collection accessors are not reconciled before claiming completeness

- **violatedCriterion:** `T4-AC-COMPLETE-CAPTIONS` — immutable caption-track fingerprints must be representable without caption text, and incomplete/ambiguous/truncated protected structure must never return a complete snapshot.
- **observation:** `autoEditSnapshotCaptionTracks` trusts any finite `getCaptionTrackCount()` result and consults `sequence.captionTracks|textTracks|captions` only when the method count is non-finite. Therefore method count `0` plus property count `1` returns `ok=true`, `completeSnapshot=true`, `protectedTimelineItems=0`, and `truncated=false`. Separately, `captionTrackAt` returns `getCaptionTrack(index)` immediately and never compares a readable property collection at the same index, so two structurally conflicting tracks are accepted as complete.
- **evidencePointer:** `host/index.jsx:11268-11306` (count/property branch and track loop), `host/index.jsx:7424-7435` (method-first track selection), independent stdin VM caption matrix in this review: `conflictingTrackCount {"ok":true,"complete":true,"itemCount":0,"trackCount":0}` and `conflictingTrackAccessor {"ok":true,"complete":true,"itemCount":1,"trackCount":1}`, followed by intentional assertion failure, exit `1`.
- **coverageGap:** `tests/auto-edit-host-snapshot.test.js:108-109` always makes the method count/accessor agree with the property fixture. Tests at `:252` and `:281` cover item-collection accessor precedence/conflict, not caption-track collection count or track accessor conflict.
- **requiredFix:** Reconcile every readable caption-track collection/count source before declaring completeness. If readable counts disagree, or same-index method/property tracks have different text-free structural signatures, return typed `CAPTION_FINGERPRINT_INCOMPLETE` with no partial `data` (or an explicit incomplete/truncated/ineligible snapshot). Add fixtures for method-count `0` versus property-count `1` and conflicting `getCaptionTrack(0)` versus `captionTracks[0]`.

## Earlier blocker re-verification

- **Item collection omission:** repaired for the previously reported empty-first/nonempty-later `getTrackItems` case. Dedicated test passes and independent VM matrix returns one protected item with zero text/mutation reads.
- **Collection shapes:** `numItems` with numeric indexing, `numItems + getItemAt`, direct `track.items` arrays, and array-like `track.items` all fingerprint one item. A `{numItems, items:[...]}` wrapper that cannot be safely enumerated returns typed `CAPTION_FINGERPRINT_INCOMPLETE`; conflicting non-empty item accessors also typed-fail. None of these item-level cases returns complete success with an omission.
- **Containing-project identity:** repaired. The snapshot includes document/root-derived project identity and folds its fingerprint into sequence/snapshot identity. The fixture's project path/name are absent from JSON.
- **Client bridge:** repaired. `client/index.js:6648-6651` calls `hostJsonCall("getAutoEditSnapshot", {}, HOST_ACTION_TIMEOUT_MS)` and `parseHostResult(raw)`. The neighboring legacy scan still calls `getContext` and `readSequenceCaptions`; no premature migration occurred.

## Commands and exits

| Command | Exit | Reproduced result |
| --- | ---: | --- |
| `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | 91/91 passed |
| `node --test --test-name-pattern='multi-track|linked A/V|gaps' tests/auto-edit-host-snapshot.test.js` | 0 | 3/3 passed |
| `node --test --test-name-pattern='empty|identity|offline|locked|overflow|unsupported|scene mutation|unavailable caption|caption accessor|conflicting non-empty' tests/auto-edit-host-snapshot.test.js` | 0 | 10/10 passed |
| `node --test --test-name-pattern='Premiere host script' tests/panel-regressions.test.js` | 0 | BOM and VM syntax 2/2 passed |
| `node --test --test-name-pattern='manual fixture' tests/auto-edit-host-snapshot.test.js` with no evidence-write env | 0 | deterministic real-public-boundary VM fixture 1/1 passed; no file written |
| `node --check client/index.js` | 0 | syntax passed |
| `node --check tests/auto-edit-host-snapshot.test.js` | 0 | syntax passed |
| `node --check tests/ai-edit-panel.test.js` | 0 | syntax passed |
| `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | 0 | schema 1; 1 video + 1 audio; shared link group; empty accepted; caption metadata not consumed |
| `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js` | 0 | refreshed Todo 2 integration plus Todo 4 host suite, 30/30 passed |
| Independent stdin VM public-boundary adversarial matrix | 0 | typed no-project/no-sequence/invalid JSON/stale selector, valid empty, distinct duplicate-source occurrences, non-finite failure, locked/offline state, overflow failure, changed identity, prompt-shaped name inert, mutation count 0, unsafe action rejected |
| Independent stdin VM caption collection matrix | 1 intentional | item shapes passed/fail-closed correctly; assertion reproduced silent caption-track count conflict omission before complete success |
| Five repeated combined-suite runs | 0 each | `RUN_1..RUN_5=0`; no flake reproduced |
| `git diff --check -- host/index.jsx client/index.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | 0 | no whitespace error; only LF/CRLF warnings |
| `git status --short -- dist` | 0 | no output; distribution tree untouched |
| `omo ulw-loop status --json` | unavailable | command is not installed/on PATH; used the task-authorized fallback verification directory |

## Adversarial class review

- **No project / no sequence:** typed `NO_ACTIVE_PROJECT` / `NO_ACTIVE_SEQUENCE`, no partial data.
- **Empty sequence:** valid complete zero-clip snapshot when caption enumeration sources agree.
- **Duplicate source:** distinct strong occurrences remain distinct through clip node/range identity.
- **Malformed / non-finite:** `INVALID_JSON` and `INVALID_CLIP_TIME`, no partial data.
- **Locked / offline:** explicit state and typed structural-ineligibility reasons.
- **Overflow:** `SNAPSHOT_OVERFLOW`, no partial data.
- **Stale identity:** request-side sequence selectors are rejected `ACTIVE_SEQUENCE_ONLY`; changing the active sequence changes sequence and snapshot fingerprints.
- **Prompt-shaped name/input:** inert data; unknown instruction/transcript fields do not change the fingerprint or invoke mutation.
- **Misleading success:** **reproduced blocker** for contradictory caption-track count/accessor sources.
- **Dirty tree / attribution:** current HEAD and all six frozen live blobs plus manual JSON hash exactly match the repaired claim. Todo 4 hunks remain attributable to the isolated host region/export, five-line client bridge, dedicated test, and four direct shared-test assertions. Unrelated dirty hunks were not inspected or attributed.
- **Flake:** five repeated combined runs passed; tests contain no sleep/poll timing dependency in scope.
- **Timeout/cancel:** synchronous, read-only, state-free host call; cancellation can only discard a late response. Hard collection limits bound ordinary enumeration, so rollback/resume is not applicable. This does not mitigate the caption completeness blocker.

## Mutation, text, identity, and allowlist audit

- The bounded host snapshot region contains zero `performSceneEditDetectionOnSelection`, transcript, caption-text helper, `applyAction`, QE, or `app.enableQE` references.
- Public fixtures report zero scene mutation, caption text, and transcript reads; secret caption/transcript tokens and the fixture project path/name are absent from returned JSON.
- Stable containing-project `documentId` and `rootItemNodeId` are present; project fingerprint scopes sequence/snapshot identity.
- The public `applyAutoEditActions` call rejects `removeClip`; existing allowlist remains marker, In/Out, work area, and select only.

## Direct programming and remove-ai-slops pass

- Most host tests are behavior-bearing public-boundary tests: they exercise the real `PremiereAgent` export in `vm`, hostile collections/times, runtime mutation/text traps, typed failures, identity/range/link output, and a runtime unsafe-action rejection.
- The source-regex allowlist assertions mirror implementation, but the same test performs a public rejected `removeClip` call, so the decision is not based on a tautology.
- The bridge test is a source-body contract rather than an execution test; that is acceptable for this intentionally unwired private helper because direct source inspection proves the exact required call and Todo 6 owns controller wiring.
- The manual fixture test duplicates several scenarios and conditionally contains evidence-writing mechanics. It adds little independent behavior coverage; this is a NOTE, not a criterion blocker.
- The isolated host snapshot addition is roughly 1,029 lines inside an already oversized file and uses many single-use ES3 helpers. This triggers the skill's maintenance/slop heuristic, but module size/refactoring is not a stated Todo 4 success criterion, so it is a NOTE only.
- The important false-confidence gap is functional, not cosmetic: tests cover conflicting item accessors but mirror agreement at the caption-track enumeration layer, allowing the misleading complete success reproduced above.

## Checked artifacts

- `.omo/plans/premiere-openmontage-auto-edit.md` Todo 4
- `.omo/evidence/openmontage-auto-edit/task-4/done-claim.json`
- `.omo/evidence/openmontage-auto-edit/task-4/final-verification.md`
- `.omo/evidence/openmontage-auto-edit/task-4/manual-qa.md`
- `.omo/evidence/openmontage-auto-edit/task-4/manual-host-snapshot.json`
- `.omo/evidence/openmontage-auto-edit/task-4/host-model-integration.json`
- `.omo/evidence/openmontage-auto-edit/task-4/diff-attribution.md`
- `.omo/evidence/openmontage-auto-edit/task-4/tdd-and-verification.md`
- `.omo/evidence/openmontage-auto-edit/task-4/verifier-repair-red.md`
- `.omo/evidence/openmontage-auto-edit/task-4/verification/adversarial-verify.md`
- `.omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js`
- `.omo/evidence/openmontage-auto-edit/task-2/verification-fix/host-boundary-refresh-qa.log`
- `host/index.jsx` only the Todo 4 snapshot region/export and directly reused read helpers
- `client/index.js` only `readAutoEditHostSnapshot` and neighboring legacy scan calls
- `tests/auto-edit-host-snapshot.test.js`
- `tests/ai-edit-panel.test.js` only the directly related bridge/legacy assertions

## Exact evidence gaps

- No checked-in test covers disagreement between `getCaptionTrackCount()` and the readable caption-track property collection.
- No checked-in test covers disagreement between `getCaptionTrack(index)` and a readable same-index property track.
- Real Premiere/CEP execution is not available in this environment; the claim correctly identifies it as outside the deterministic VM fixture rather than claiming it occurred.
- No separate code-review report file exists for Todo 4. The prior adversarial verifier report contains an explicit programming/remove-ai-slops pass, and this report independently repeats that pass; report absence is not the rejection basis.

## Reproduction and next gate

Use the independent caption fixture shape from this review: expose one text-trapped caption item through `sequence.captionTracks`, return `0` from `getCaptionTrackCount()`, and call the real `PremiereAgent.getAutoEditSnapshot("{}")` in Node `vm`. The current observable is `ok=true`, `completeSnapshot=true`, `protectedTimelineTracks=0`, `protectedTimelineItems=0`; expected is one text-free item fingerprint or typed/incomplete fail-closed output.

After reconciling track count and track accessor sources, rerun the combined suite, both exact patterns, VM syntax, manual fixture, Todo 2 compatibility driver/model suite, and an expanded caption matrix covering item and track collection accessors. Approval requires both contradictory track cases to stop producing complete success.
