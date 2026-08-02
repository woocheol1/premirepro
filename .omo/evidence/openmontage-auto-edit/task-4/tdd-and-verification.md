# Todo 4 TDD and verification transcript

Workspace: `F:\CursorDevelopment\app\premirepro`

Evidence location: `.omo/evidence/openmontage-auto-edit/task-4/`. `omo ulw-loop status --json` was attempted before edits and exited `1` because the `omo` command is not installed/on PATH in this shell, so the plan-prescribed fallback evidence directory is used.

## Baseline before task edits

Invocation:

```text
node --test tests/ai-edit-panel.test.js
```

Binary observable: exit `0`; tests `79`; pass `79`; fail `0`; duration `455.5295ms`.

The live pre-edit diff contained only the user-owned subtitle label/export restoration changes in `host/index.jsx` and the corresponding 40-line subtitle regression in `tests/ai-edit-panel.test.js`. Those lines were not edited by Todo 4.

## RED before production

Invocation:

```text
node --test tests/auto-edit-host-snapshot.test.js
```

Binary observable: exit `1`; tests `9`; pass `1`; fail `8`. The characterization test for existing `getContext` plus the safe Auto Edit allowlist passed. Every new behavioral fixture failed at the expected missing boundary with `TypeError: sandbox.PremiereAgent.getAutoEditSnapshot is not a function`.

## First GREEN

Invocation:

```text
node --test tests/auto-edit-host-snapshot.test.js
```

Binary observable: exit `0`; tests `9`; pass `9`; fail `0`; duration `134.8604ms`.

## Required targeted scenarios

The plan's literal option-after-file commands were executed once, but Node 24 ran every test instead of filtering. To avoid misleading targeted evidence, the option was moved before the file and rerun:

```text
node --test --test-name-pattern="multi-track|linked A/V|gaps" tests/auto-edit-host-snapshot.test.js
```

Binary observable: exit `0`; tests `3`; pass `3`; fail `0`. Scenarios: complete multi-track identity, linked A/V, per-track and flat gaps, and the deterministic multi-track manual fixture.

```text
node --test --test-name-pattern="empty|identity|offline|locked|overflow|unsupported|scene mutation" tests/auto-edit-host-snapshot.test.js
```

Binary observable: exit `0`; tests `7`; pass `7`; fail `0`. Scenarios: empty active sequence, strong/duplicate/weak identity, locked/offline structural refusal, reverse/time-remap/nested/multicam refusal, overflow typed failure, and scene-mutation counter zero.

## Syntax and encoding

Invocation:

```text
node --test --test-name-pattern="Premiere host script" tests/panel-regressions.test.js
```

Binary observable: exit `0`; tests `2`; pass `2`; fail `0`. The real `host/index.jsx` has no UTF-8 BOM and parses with `vm.Script`.

The editor's automatic TypeScript LSP hook could not initialize because this workspace has no TypeScript installation. This is a tooling-availability diagnostic, not a source diagnostic; executable VM parsing and host fixture tests above cover the changed `.jsx`/`.js` surface.

## Host-to-model integration defect and repair

Initial driver invocation fed `manual-host-snapshot.json`'s real multi-track host response into `client/auto-edit-model.js#normalizeSnapshot`. It exited `1` with `AUTO_EDIT_FORBIDDEN_INPUT: Forbidden boundary field: captionItems`. The host metadata keys were renamed to neutral protected-timeline terms; the model's recursive caption/transcript guard was not weakened.

Repaired driver invocation:

```text
node -e "const fs=require('node:fs');const model=require('./client/auto-edit-model.js');const evidence=JSON.parse(fs.readFileSync('.omo/evidence/openmontage-auto-edit/task-4/manual-host-snapshot.json','utf8'));const normalized=model.normalizeSnapshot(evidence.multiTrack.response.data);/* assert linked groups and print summary */"
```

Binary observable: exit `0`; normalized sequence key `id:active-sequence-1`, one video track/clip, one audio track/clip, and equal nonempty A/V link group `ae1-45937da8`.

Companion suites:

```text
node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js
```

Binary observable: exit `0`; tests `23`; pass `23`; fail `0`.

## Concurrent UI checkpoint

The first final combined freeze after concurrent Todo 7 UI edits ran:

```text
node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js
```

Binary observable: exit `1`; tests `88`; pass `87`; fail `1`. The only failure was the obsolete `autoEditSequenceSelect is missing` assertion at `tests/ai-edit-panel.test.js:570`, caused by Todo 7 replacing the legacy picker with the required active-sequence-only UI. Todo 4 host tests, targeted tests, syntax, and manual fixture remained green. Root authorized the Todo 7 owner to update that UI contract; Todo 4 did not edit or revert the concurrent surface.

## Final frozen GREEN after Todo 7 contract completion

Todo 7 replaced only the obsolete picker expectation with stronger active-sequence status/refresh/no-select assertions. Todo 4 then reran the exact required command against the shared live tree:

```text
node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js
```

Binary observable: exit `0`; tests `88`; pass `88`; fail `0`; duration `660.3803ms`.

The correctly filtered happy and failure commands were also rerun on this final source: exit `0`, `3/3` and `7/7` respectively. Host BOM/syntax reran exit `0`, `2/2`. The manual fixture reran exit `0`, `1/1` and rewrote `manual-host-snapshot.json` from the current public boundary.

## Independent-verifier repair RED

The independent Todo 4 verifier then reproduced three missing contracts. Before changing production, focused tests were added and run:

```text
node --test --test-name-pattern='empty active sequence|unavailable caption enumeration|caption accessor variants' tests/auto-edit-host-snapshot.test.js
```

Binary observable: exit `1`; tests `3`; pass `0`; fail `3`. Exact failures were absent root project identity, unavailable caption enumeration still claiming `completeSnapshot=true`, and an actual/snapshot caption count mismatch of `1/0` when the first accessor was empty.

```text
node --test --test-name-pattern='auto edit tab uses current sequence' tests/ai-edit-panel.test.js
```

Binary observable: exit `1`; tests `1`; pass `0`; fail `1`, assertion `readAutoEditHostSnapshot is missing`. Full RED details are preserved in `verifier-repair-red.md`.

## Independent-verifier repair GREEN

The smallest repair reconciles readable non-empty caption accessor variants by text-free node/timing signatures, returns typed `CAPTION_FINGERPRINT_INCOMPLETE` for conflicting structural collections, marks unavailable caption enumeration incomplete/truncated/ineligible, adds opaque Premiere document/root identity, and adds only the explicitly authorized unused client bridge helper plus its contract.

```text
node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js
```

Binary observable: exit `0`; tests `91`; pass `91`; fail `0`.

Correctly filtered happy and failure/adversarial commands returned exit `0`, `3/3` and `10/10`. The host BOM/VM command returned exit `0`, `2/2`; changed-JS `node --check` commands returned exit `0`; evidence-mode manual fixture returned exit `0`, `1/1` and produced 17,343 bytes with SHA-256 `45bc528bbf8d09a7e286feb71cb94734b3090522effd453a4ff42798bea05c63`.

The independent caption omission VM repro now returns exit `0` with actual/snapshot item counts `1/1`, strong caption track ID, `completeSnapshot=true`, `truncated=false`, and caption-text/scene-mutation counters `0/0`. The refreshed live Todo 2 normalization driver returns exit `0`, one video track, one audio track, two occurrences, equal A/V link group `ae1-45937da8`, and normalized hash `ae2-384925c8354f8337390e338301e948fd10da28e037a679df8a8bf91ffa0d9f7d`.

## Track-level verifier repair RED (round 2)

The second independent verifier found that item collections were reconciled but caption track collections were not. Before production changes, five new track-level fixtures ran with exit `1`, 1 pass, and 4 failures: method/property count disagreements and same-index track conflicts returned complete success, while a sparse collection returned the wrong generic code. The already-correct throwing-method/complete-property fallback passed. A sixth boundary fixture separately ran exit `1`, 0/1 because `getCaptionTrack(0)` could expose a track beyond declared count zero.

Exact RED commands and failure observables are recorded in `verifier-repair-red.md` and `track-reconciliation-verification.md`.

## Track-level verifier repair GREEN (round 2)

The snapshot-specific reconciler now validates all readable method/property caption track counts, compares every readable same-index track using track node identity plus exact text-free item node/timing signatures, rejects sparse indices, and probes the declared upper boundary for underreported method/property tracks. The shared legacy `captionTrackAt` and caption text consumers were not changed.

Final binary observables:

- Combined host/panel suite: exit `0`, 97/97.
- Exact happy pattern: exit `0`, 3/3.
- Expanded failure pattern: exit `0`, 16/16.
- Full caption matrix: exit `0`, 9/9.
- Host BOM/VM syntax: exit `0`, 2/2.
- Manual public fixture: exit `0`, 1/1; artifact hash unchanged.
- Todo 2 model + host suites: exit `0`, 36/36; compatibility driver exit `0`.
- Five repeated combined runs: `FINAL_RUN_1..5=0`.
- Changed-JS syntax and scoped diff checks: exit `0`.

The manual artifact remains 17,343 bytes with SHA-256 `45bc528bbf8d09a7e286feb71cb94734b3090522effd453a4ff42798bea05c63`; the live normalized model hash remains `ae2-384925c8354f8337390e338301e948fd10da28e037a679df8a8bf91ffa0d9f7d`.

## Item-level verifier repair RED (round 3)

The third independent verifier exercised 17 track/item collection shapes. Before production changes it exited `1`, 14/17: numeric versus `getItemAt(0)` disagreement, `numItems=0` versus readable `getItemAt(0)`, and `numItems=1` versus `length=2`/readable index 1 all returned misleading complete success. The owned five-case regression pattern exited `1`, 2/5; its agreement and sparse controls already passed. Exact commands and failures are recorded in `verifier-repair-red.md`.

## Item-level verifier repair GREEN (round 3)

One snapshot-only descriptor now reconciles every readable item count source, every readable accessor at each declared index, and every source at the declared upper boundary. Exact text-free node/timing signatures must agree; any count/accessor conflict, missing declared item, or readable extra item typed-fails `CAPTION_FINGERPRINT_INCOMPLETE` without partial `data`.

Final binary observables:

- Independent caption collection matrix: exit `0`, 17/17; text/transcript/scene counters all `0`; all responses secret-free.
- Owned item regression pattern: exit `0`, 5/5.
- Full owned host suite: exit `0`, 23/23.
- Combined host/panel suite: exit `0`, 102/102.
- Exact happy, expanded failure, and full caption patterns: exit `0`, 3/3, 21/21, and 14/14.
- Host BOM/VM syntax: exit `0`, 2/2; changed-JS and verifier `node --check`: exit `0`.
- Manual public fixture: exit `0`, 1/1; 17,343-byte artifact hash unchanged.
- Todo 2 model + host suites: exit `0`, 61/61; compatibility driver exit `0`.
- Independent full boundary probe: exit `0`, PASS, text/scene counters `0`.
- Corrected live host-to-model driver: exit `0`; stable project scope, 1 V, 1 A, 2 occurrences, equal `ae1-45937da8` link group, normalized hash unchanged.
- Five repeated combined runs: `FINAL_RUN_1..5=0`, each 102/102.
- Scoped diff check: exit `0`; `git status --short -- dist` emitted no output.

The copied normalization driver initially referenced stale evidence fields (`normalized.project` and `linkGroupFingerprint`) and exited `1`. Current model-shape inspection identified the evidence defect; the corrected host-project plus normalized `key`/`linkGroupId` scenario was rerun in full and exited `0`. No product repair was needed for that validation-script mistake.
