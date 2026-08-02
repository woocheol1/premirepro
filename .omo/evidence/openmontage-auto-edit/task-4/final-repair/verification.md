# Todo 4 terminal caption-completeness repair verification

Captured: 2026-08-02T21:44:19.0440474+09:00  
Evidence root: `.omo/evidence/openmontage-auto-edit/task-4/final-repair/`  
Outcome: **READY FOR ONE LAST INDEPENDENT VERIFIER**

## Repair outcome

The final verifier's three false-complete caption cases are repaired by one caption-only reconciliation path shared by track and item collections. Every readable `numTracks`/`numItems`/`length` value is validated and compared; every readable numeric/`getItemAt`/`getEffectAt`/`item` accessor is structurally fingerprinted and compared; every readable `getTrackItems(...)`/`clips`/`items`/`captions` collection, including empty sources, must have the same exact text-free signature. Sparse declared elements, immediate-boundary items, enumerable numeric extras, invalid falsey structures, and conflicting signatures fail with `stage=snapshot.captions`, `code=CAPTION_FINGERPRINT_INCOMPLETE`, and no `data`. A throwing source may fall back only when another readable source is complete.

No caption/transcript text reader or scene/timeline mutation path was added or invoked.

## RED -> GREEN

| Phase | Exact invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Verifier RED | `node .omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js` | exit `1`; `19 scenarios, 16 passed, 3 failed`; the three failures returned `ok=true`, `completeSnapshot=true` | this file; `.debug-journal.md` promoted into this receipt before cleanup |
| Checked-in broad RED | `node --test --test-name-pattern="caption reconciliation table\|caption accessor variants" tests/auto-edit-host-snapshot.test.js` | exit `1`; `41 tests`, `30 pass`, `11 fail`; failures spanned empty/non-empty sources, metadata/accessors, throwing fallback, sparse extras, and invalid alternate metadata | this file |
| Final matrix GREEN | same 19-scenario verifier invocation | exit `0`; `19 scenarios, 19 passed, 0 failed`; all text/transcript/scene counters `0`, all responses secret-free | `command-results.json`; verifier matrix source |
| Checked-in broad GREEN | same checked-in pattern invocation | exit `0`; `43 tests`, `43 pass`, `0 fail` after two additional falsey-source cases | `command-results.json`; `tests/auto-edit-host-snapshot.test.js` |

## Success criteria evidence

| Success criterion | Exact scenario | Invocation | Binary observable | Captured artifact path |
| --- | --- | --- | --- | --- |
| Complete-or-typed-fail-closed captions | Run the final verifier's numeric-vs-method track conflict, count metadata conflict, and empty-vs-nonempty item-source conflict against the real public host export | `node .omo/evidence/openmontage-auto-edit/task-4/verification-final/caption-track-item-matrix.js` | exit `0`; `19/19`; every ambiguity is `CAPTION_FINGERPRINT_INCOMPLETE` without `data`; valid variants remain complete; text/transcript/scene `0` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Exhaustive owned caption reconciliation | Exercise metadata pair agreement/conflict, all numeric/method accessor shapes, all `getTrackItems`/property collection shapes, throwing getters/methods, sparse holes, boundary/far extras, invalid falsey sources, and matching signatures | `node --test --test-name-pattern="caption" tests/auto-edit-host-snapshot.test.js` | exit `0`; `56 tests`, `56 pass`, `0 fail` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Existing public host/client boundary remains green | Execute the dedicated real-host VM tests together with the existing AI panel/client bridge contracts | `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | exit `0`; `144 tests`, `144 pass`, `0 fail` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Exact Todo 4 happy cases | Parse multi-track active snapshots with linked A/V and gaps | `node --test --test-name-pattern="multi-track\|linked A/V\|gaps" tests/auto-edit-host-snapshot.test.js` | exit `0`; `3/3` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Exact Todo 4 failure cases | Exercise empty, identity, offline, locked, overflow, unsupported, and scene-mutation contracts | `node --test --test-name-pattern="empty\|identity\|offline\|locked\|overflow\|unsupported\|scene mutation" tests/auto-edit-host-snapshot.test.js` | exit `0`; `13/13`; typed failures contain no partial data and mutation counters remain `0` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Real public-export VM/manual behavior | Generate the deterministic manual boundary fixture and run the independent active-sequence probe | `node --test --test-name-pattern="manual fixture" tests/auto-edit-host-snapshot.test.js`; `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-boundary-probe.js` | manual `1/1`; boundary `PASS` with 2 video tracks, 1 audio track, 5 clips, 1 caption item, 7 gaps, typed invalid/stale/nonfinite failures, text/scene `0` | `.omo/evidence/openmontage-auto-edit/task-4/manual-host-snapshot.json`; `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Prior caption verifier stays green | Re-run the prior track/item matrix unchanged | `node .omo/evidence/openmontage-auto-edit/task-4/verification-r3/independent-caption-matrix.js` | exit `0`; `17/17`; counters `0`; secret-free | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Todo 2 consumer compatibility | Feed the current host boundary through the model suite and direct compatibility driver | `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js`; `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | `105/105`; schema `1`, linked V/A preserved, empty accepted, caption metadata not consumed | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Determinism/flake resistance | Repeat the exact combined Task 4 suite five times after the final source change | five executions of `node --test tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js` | runs 1-5 each exit `0`, `144/144`, `0 fail` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| No text, transcript, scene/QE, apply, or mutation calls | Audit the bounded snapshot region from `autoEditSnapshotError` through `buildAutoEditSnapshot` and execute runtime traps | bounded PowerShell regex audit plus both independent matrices/boundary probe | 19 forbidden call patterns each count `0`; runtime text/transcript/scene counters `0` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Client bridge and safe scope unchanged | Inspect only `readAutoEditHostSnapshot` and rerun shared contract | bridge audit plus combined suite | one `getAutoEditSnapshot`, one `parseHostResult`, zero `getContext`/caption/apply calls inside helper; combined `144/144` | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |
| Syntax, diff, source, and distribution hygiene | Parse host through VM, check JS files, scan debug residue, check scoped diff and dist status | `node --test --test-name-pattern="Premiere host script" tests/panel-regressions.test.js`; scoped `node --check`; `git diff --check -- ...`; `git status --short -- dist` | host VM `2/2`; syntax exits `0`; no debug residue; diff check `0` (line-ending warnings only); dist output empty | `.omo/evidence/openmontage-auto-edit/task-4/final-repair/command-results.json` |

## Manual QA gate

The available user-facing surface for this host boundary is its real `PremiereAgent.getAutoEditSnapshot` export under a Premiere-shaped Node `vm` host. The exact original 19-case verifier was rerun against that export and now reports `19/19`. The independent full boundary driver reports `PASS` and observes project/sequence identity, active-sequence-only selection, track/clip/link/gap/status fields, one text-free protected item, typed invalid/stale/nonfinite failures, and zero text/scene calls. The regenerated manual fixture SHA-256 remains `45BC528BBF8D09A7E286FEB71CB94734B3090522EFFD453A4FF42798BEA05C63`.

No connected Adobe Premiere/CEP instance was available, so version-specific real DOM behavior remains a final product QA limit and is not claimed.

## Diagnostics and cleanup

- TypeScript LSP initialization is unavailable because the workspace has no TypeScript installation. This was already recorded by prior Task 4 verification; host VM parsing, JS syntax checks, and executable public-boundary tests are green.
- No debugger, debug print, inspector, server, background process, or persistent environment override remains.
- `dist` is untouched; no staging, commit, release, packaging, or external tree write occurred.
- Shared dirty-tree changes outside the owned Task 4 host/test/evidence hunks were preserved.

