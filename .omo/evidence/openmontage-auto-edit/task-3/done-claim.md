# DoneClaim: Todo 3 verifier-blocker repair

Status: DONE

Todo 3 is repaired and ready for a fresh independent verifier on the exact hashes and artifacts below.

## Frozen current task hashes

- Target HEAD (unchanged; no commit): `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`
- `client/auto-edit-model.js`: `990b5a031e9ad6198a302fe2793c86ee3434899ff3209e36afb502bd307b23c9`
- `client/auto-edit-planner.js`: `66f6c1b49193fe4ca845894a3f5b9c6fa3de4d8ee90e5f9f69506ae1d7c85ad8`
- `tests/auto-edit-model.test.js`: `7f0c77dc72f45f8f29902462e77151148d937ad52069b10173dc6fac0a5dba55`
- Production pure LOC: model `250`, planner `198` nonblank lines.
- Planner dependency surface: only `require("./auto-edit-model.js")`.

## Verifier blockers repaired

1. Free-form authorization is now a module-private ES5 object-identity registry receipt, not a caller-computable public hash. The issued receipt binds the exact analysis, sequence/snapshot hash, candidate hash, normalized direction, deterministic request hash, request-enumerated candidate IDs, and Codex-selected IDs/order. `createProposal`, `reselect`, `parsePlan`, and `simulatePlan` revalidate the private receipt against current deterministic state.
2. Receipt semantics are **exact-use**: the same recursively frozen in-runtime token can be retried for the same request/snapshot and returns deterministic hashes. Fabricated tokens, JSON/cloned tokens, widened arrays, altered proposal mode, copied proposals, serialized free-form plans, rewritten preset-to-free-form plans with recomputed public hashes, different request/direction, and different snapshot all fail closed. Preset plans remain deterministic/offline and serializable.
3. Proposal hashes now bind allowed candidate IDs, selected IDs, plan hash, simulation hash, and the deterministic authorization-facts hash. `reselect` derives allowed IDs from the private receipt/current analysis and never trusts mutable `proposal.allowedCandidateIds`.
4. Non-array reselection (`null`, object, string) returns `status=invalid`, `simulation.valid=false`, `AUTO_EDIT_INVALID_SELECTION`, and `confirmationEnabled=false` with empty selected IDs and byte-unchanged inputs; no raw `TypeError` escapes.
5. All production `Number.isInteger` calls were replaced by a local ES5 finite-integer predicate. A VM and headed real Chrome both create confirmable presets after `Number.isInteger = undefined`.

## RED/GREEN proof

- RED invocation: `node --test --test-name-pattern="ES5 browser runtime|free-form authorization receipts|malformed non-array reselection" --test-reporter=tap --test-reporter-destination=".omo/evidence/openmontage-auto-edit/task-3/red-verifier-regressions.tap" tests/auto-edit-model.test.js`
- RED observable: exit `1`; `0/3` pass. Exact failures were raw `TypeError: Number.isInteger is not a function`, `Missing expected exception` for a fabricated selection token, and `AUTO_EDIT_EMPTY_PLAN` instead of `AUTO_EDIT_INVALID_SELECTION` for malformed reselection.
- RED artifact: `red-verifier-regressions.tap` (3,278 bytes).
- GREEN invocation: the same focused command with destination `green-verifier-regressions.tap`.
- GREEN observable: exit `0`; `3/3` pass, `0` fail/skip/cancel.
- GREEN artifact: `green-verifier-regressions.tap` (1,169 bytes).

## Executable verification matrix

| Exact scenario | Exact invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Focused Todo 3 intent/plan/authorization/ES5 cases | `node --test --test-name-pattern="intent|score|simulate|plan|authorization|reselection|ES5" tests/auto-edit-model.test.js` | exit 0; `22/22` pass | `current-focused-repair.tap` |
| Full model/planner suite | `node --test tests/auto-edit-model.test.js` | exit 0; `44/44` pass | `current-full-model-repair.tap` |
| Related model/host/consumer suites | `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js tests/multicam-model.test.js tests/project-media-model.test.js` | exit 0; `132/132` pass | `current-related-repair.tap` |
| Legacy panel/silence baseline | `node --test tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js` | exit 0; `329/329` pass | `current-legacy-repair.tap` |
| Exact hard-action boundary | `node --test --test-name-pattern="hard action boundary|action bound|maximum|excess keep anchors" tests/auto-edit-model.test.js` | exit 0; `3/3` pass; 12 total operations confirm, 13 and 15 return `AUTO_EDIT_TOO_MANY_ACTIONS` | `current-action-boundaries-repair.tap` |
| Determinism/reorder/hash/collision cases | `node --test --test-name-pattern="determin|stable|different order|collided" tests/auto-edit-model.test.js` | exit 0; `6/6` pass | `current-determinism-repair.tap` |
| Ten complete stability repetitions | PowerShell `for($i=1;$i -le 10;$i++){ node --test --test-reporter=dot tests/auto-edit-model.test.js }` | exit 0; `10/10` runs green, 44 tests per run, 702–936 ms | `current-10-repeat-repair.json` |
| Presets, Korean free form, offline action, duration/link/frame/order, invalid subset, immutability | `node .omo/evidence/openmontage-auto-edit/task-3/manual-qa.js` | exit 0; preset operations `1/2/3`, removed frames `24/38/67`; free form ready; unavailable actionable; invalid confirmation false; input unchanged | `current-manual-repair.stdout.json` |
| Receipt replay/tamper/serialization/hash/mode/duplicates/reselect adversarial matrix | `node .omo/evidence/openmontage-auto-edit/task-3/adversarial-qa.js` | exit 0; all ten receipt attacks return typed stale/ambiguous codes; exact retry/reselect ready; malformed reselections typed invalid; input unchanged | `current-adversarial-repair.stdout.json` |
| CommonJS/UMD parity with ES5 integer builtin absent | `node .omo/evidence/openmontage-auto-edit/task-3/browser-umd-qa.js` | exit 0; equal surfaces/presets/hash/Korean normalization; `Number.isInteger` absent; preset confirmable | `current-browser-umd-repair.stdout.json` |
| Headed installed-Chrome acceptance | `uv run .omo/evidence/openmontage-auto-edit/task-3/browser-surface-qa.py` | exit 0; 1/2/3 presets and free form ready; cloned token/serialized free-form plan stale; malformed reselect typed invalid; ES5 builtin absent; no console/page errors; 31,703-byte screenshot | `current-browser-surface-repair.stdout.json`, `browser-surface.png` |
| Source, LOC, dependency, forbidden-surface audit | `node .omo/evidence/openmontage-auto-edit/task-3/source-audit.js` | exit 0; current hashes; 250/198 LOC; max 3 named parameters; only model dependency; DOM/host/network/process/debug/caption/transcript/`Number.isInteger` absent | `current-source-audit-repair.stdout.json` |
| Final syntax | `node --check` on model/planner/test/four JS QA drivers plus `python -c "import ast,sys; ast.parse(sys.stdin.read())"` for the Chrome driver | all 8 exit 0 | `current-syntax-repair.json` |

## Adversarial disposition

- Fabricated `validatedCandidateSelection`: `AUTO_EDIT_STALE_SELECTION`.
- JSON/cloned or widened token, including recomputed public `selectionHash`: `AUTO_EDIT_STALE_SELECTION`.
- Replay against another direction/request or snapshot/candidate hash: `AUTO_EDIT_STALE_SELECTION`.
- Duplicate Codex response IDs: `AUTO_EDIT_AMBIGUOUS_TARGET`.
- Widened copied proposal or altered proposal mode: `AUTO_EDIT_STALE_PLAN`.
- Serialized free-form plan or preset plan rewritten to free-form with recomputed `planHash`: `AUTO_EDIT_STALE_SELECTION` from both parse/simulate boundaries.
- Exact immutable same-context token retry and exact proposal reselection: ready and deterministic by design (exact-use, not single-use).
- Non-array reselection: typed invalid result; confirmation disabled; no input/proposal mutation.

## Scope and safety

- Changed production ownership only in `client/auto-edit-planner.js`; preserved `client/auto-edit-model.js` unchanged.
- Added regressions only in `tests/auto-edit-model.test.js` and updated Task 3 QA/evidence.
- Did not edit `client/index.html`, `client/index.js`, host code, CSS, `dist`, installer/package output, or OpenMontage source.
- No reset, checkout, clean, stage, commit, or release operation was performed. Unrelated dirty worktree content was preserved.
- No DOM, host, process, network, caption/transcript, direct prose-to-operation, or timeline mutation surface was introduced.
- JavaScript LSP initialization remains unavailable because the workspace has no valid TypeScript installation; final executable syntax, CommonJS, VM, Node, and installed-Chrome checks all pass.

Commit-ready grouping only (commit authorization absent): `feat(auto-edit): bind free-form selection authorization receipts` for `client/auto-edit-planner.js`, the Todo 3 regressions in `tests/auto-edit-model.test.js`, and Task 3 evidence.

Terminal verdict: Todo 3 DONE on the frozen hashes above and ready for a fresh adversarial verifier.
