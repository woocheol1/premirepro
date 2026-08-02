# AdversarialVerify

verdict: needs-fix
recommendation: REJECT
confidence: high (0.99)
reviewed HEAD: `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`
report path: `.omo/evidence/openmontage-auto-edit/task-3/todo-3-adversarial-verification.md`

## originalIntent

Todo 3 requires three distinct, deterministic, offline presets plus a Korean free-form path in which Codex may only rank/select candidate IDs supplied by the deterministic model. It must parse one strict versioned plan, bind every operation to strong occurrence identity and exact source/destination data, and simulate frame-snapped structural edits with minimum keep/cut duration, overlap/gap/link/anchor/track/action-count/order/duration constraints. Stale, invented, malformed, locked, offline, too-short, unknown, non-finite, prompt-shaped, and invalid-subset inputs must fail closed without mutation or a confirmable result. The two production modules must remain dependency-free UMD/CommonJS, CEP-compatible ES5-style code, at or below 250 nonblank production lines, without caption/transcript, DOM, host, network, process, or direct prose-to-mutation behavior.

## desiredOutcome

A caller can safely use any preset without Codex, or pass a free-form Korean direction through one bounded Codex candidate-selection request. Only a selection actually validated against that request can become a plan. Any selection change must be bound to the current proposal, re-simulated, re-hashed, and either return a ready confirmable result or a typed invalid result with confirmation disabled. A hand-built token, tampered proposal, rewritten plan, malformed subset, or older CEP runtime must not bypass or crash the boundary.

## userOutcomeReview

The core happy path is real: I reproduced three offline presets with 1/2/3 removals and 24/38/67 removed frames, Korean free-form success through `parseSelectionResponse`, actionable `AUTO_EDIT_CODEX_UNAVAILABLE`, deterministic hashes, exact duration math, linked targets, frame snapping, chronological/back-to-front IDs, invalid-subset confirmation disablement, strict unknown/action/range/property errors, UMD/CommonJS equality, and unchanged inputs.

The shipped boundary is nevertheless not safe enough for Todo 3. Free-form authorization is not bound to a prepared request or immutable proposal: three independent public paths produce `status=ready` / `confirmationEnabled=true` without the candidate having been selected by the validated Codex response. A malformed non-array reselection leaks a raw `TypeError` instead of the promised typed invalid result. The planner also calls the ES6-only `Number.isInteger`; removing that builtin in an ES5 VM makes ordinary proposal creation crash. These are direct failures of stated Todo 3 requirements, not optional hardening.

## blockers

### 1. Free-form Codex authorization can be forged or widened

- `violatedCriterion`: `T3-CODEX-BOUNDARY` — plan lines 27, 39, 93, and 96: Codex may only rank/select supplied candidate IDs; free-form direction uses Codex only; Codex output cannot bypass schema/hash checks; prompt-shaped or invented selection must be rejected before apply.
- `observation`: A hand-built `validatedCandidateSelection` with `requestHash="fabricated-not-a-prepared-request"`, a valid current `analysisHash`/`directionHash`, one supplied split candidate, and a recomputed public `selectionHash` is accepted by `createProposal`; result is `ready`, selects the forged ID, and enables confirmation. No `prepareSelection` request or `parseSelectionResponse` result is required.
- `observation`: Starting from a legitimate free-form proposal whose Codex selection contains only one remove ID, adding a different split ID to `proposal.allowedCandidateIds` and calling `reselect` with that split ID returns `ready` and `confirmationEnabled=true`. `reselect` never validates `proposalHash`, and `proposalHash` does not bind `allowedCandidateIds`.
- `observation`: Rewriting a valid preset plan's `intent` to a free-form direction and recomputing the unkeyed public `planHash` is accepted by both `parsePlan` and `simulatePlan`; simulation returns confirmation enabled. `parsePlan` reconstructs with `authorized:true` but the plan schema carries no validated-selection/request provenance.
- `evidencePointer`: `client/auto-edit-planner.js:127`, `client/auto-edit-planner.js:146`, `client/auto-edit-planner.js:181`, `client/auto-edit-planner.js:183`, `client/auto-edit-planner.js:185`, `client/auto-edit-planner.js:189`; independent inline probes in this report's command matrix.
- `requiredFix`: Bind free-form selection to the deterministic current request, carry that provenance into the plan/proposal, include allowed IDs in the proposal hash, and validate the full proposal hash/provenance before `reselect`. `parsePlan` must not grant free-form authorization without the validated selection provenance.

### 2. Malformed reselection crashes outside the typed fail-closed contract

- `violatedCriterion`: `T3-INVALID-SUBSET` — plan line 93: every operation-selection change reruns simulation/hash generation and invalid subsets disable confirmation; malformed inputs must fail closed.
- `observation`: `reselect(analysis, validFreeFormProposal, {candidateId: safeId})` throws raw `TypeError: ids.slice is not a function`. `buildInternal` first throws the expected planner error for a non-array selection, but `proposalFrom` catches it and then unconditionally calls `ids.slice()` while constructing the invalid result.
- `evidencePointer`: `client/auto-edit-planner.js:121`, `client/auto-edit-planner.js:176`, `client/auto-edit-planner.js:179`, `client/auto-edit-planner.js:180`, `client/auto-edit-planner.js:189`, `client/auto-edit-planner.js:191`; independent malformed-reselect probe.
- `requiredFix`: Normalize/reject the subset before entering `proposalFrom`, or preserve a safe array for error-result serialization. Return a typed invalid simulation with `confirmationEnabled=false`, and add a regression for non-array subsets.

### 3. The production planner is not ES5-compatible

- `violatedCriterion`: `VERIFY-ES5-CEP` — the assigned verification explicitly requires dependency-free ES5/CEP production modules.
- `observation`: The planner calls `Number.isInteger` for remove/split/move/place validation. `Number.isInteger` is not an ES5 builtin. Evaluating both UMD modules in a VM with `Number.isInteger=undefined`, analyzing a valid fixture, and creating a normal preset proposal throws raw `TypeError: Number.isInteger is not a function`.
- `evidencePointer`: `client/auto-edit-planner.js:77`, `client/auto-edit-planner.js:78`, `client/auto-edit-planner.js:79`, `client/auto-edit-planner.js:80`; independent ES5 VM probe.
- `requiredFix`: Use a local ES5-compatible integer predicate (`typeof value === "number" && isFinite(value) && Math.floor(value) === value`) and cover the browser VM with `Number.isInteger` absent.

## Positive verification reproduced

| Requirement | Independent live result |
| --- | --- |
| Frozen hashes | Model `990b5a031e9ad6198a302fe2793c86ee3434899ff3209e36afb502bd307b23c9`; planner `6af80dc38d3a6d4520bdc6747f518b433d964ce964cf18992f4ef07a2f33d10b`; tests `8bbf2785fa34d72dc6e53edb9a05d1bddaf62471b5c5ff1c01047e2618cfee79`. |
| Exact plan command | Exit 0, 40/40. Because Node options follow the file path, this command did not filter; the correctly ordered focused command passed 19/19. |
| Full/related/legacy suites | Model/planner 40/40; current related suites 128/128; legacy baseline 329/329. The DoneClaim's older related count of 86 is stale, but the larger current suite passes. |
| Presets | `natural/fast/highlights` are versioned and immutable; live fixture produced 1/2/3 operations and 24/38/67 removed frames, with deterministic distinct hashes. |
| Offline/Codex unavailable | Presets require no Codex. Korean free-form unavailable state is `AUTO_EDIT_CODEX_UNAVAILABLE` with an explicit install/login-or-preset action and no plan/request. |
| Legitimate bounded response | Extra operation property, invented ID, prose envelope, duplicate ID, stale request/direction, and over-bound selection fail typed; legitimate response selects only request-enumerated IDs. |
| Plan shape | Operations contain candidate ID, exact occurrence keys, source ranges, range/destination, Korean reason, confidence, and sort frame. Unknown property/action/ID/range/order/hash tampering fails typed. |
| Simulation | Live tests reproduce frame snapping, min cut/keep, overlap/cross-target collision, gap closure, destination capacity/existence, stable opening anchor, linked A/V, chronological IDs, back-to-front apply IDs, and exact before/removed/after frames. |
| Hard action bound | Exactly 12 total operations (11 keeps + one valid removal) simulate and confirm. 13 and 15 total operations both throw `AUTO_EDIT_TOO_MANY_ACTIONS`; the former 14-operation keep-anchor bypass is closed. |
| Valid array subset behavior | An all-invalid too-short array subset returns `status=invalid`, `valid=false`, `AUTO_EDIT_TOO_SHORT_CUT`, and confirmation disabled. Successful and failed paths leave analysis byte-equal. |
| Determinism/order/hash | Reordered object keys, tracks, clips, signals, and visual labels produce equal sequence/feature/candidate/proposal hashes and byte-equal candidates. Stable hash matches Node crypto SHA-256 on the known vector. Duplicate candidate IDs fail `AUTO_EDIT_AMBIGUOUS_TARGET`. |
| Browser/CommonJS | Browser VM and CommonJS expose equal model/planner surfaces, presets, Korean normalization, and stable-hash output. |
| Purity/scope | Model is 250 and planner 182 nonblank/non-comment lines. Planner's only `require` is `./auto-edit-model.js`; no DOM/host/network/process/debug/caption/transcript surface is present. `client/index.html` and `client/index.js` still match takeover hashes and were not changed by Todo 3. |
| Flake | Ten consecutive full model/planner suite runs passed; 522-622 ms each. |

## Commands and exits

| Command / probe | Exit | Observable |
| --- | ---: | --- |
| `omo ulw-loop status --json` | unavailable | `omo` is not installed/on `PATH`; the explicitly assigned Task 3 evidence directory was used. |
| `node --test tests/auto-edit-model.test.js --test-name-pattern="intent\|score\|simulate\|plan"` | 0 | 40 pass, 0 fail; option placement makes this the full file. |
| `node --test --test-name-pattern="intent\|score\|simulate\|plan" tests/auto-edit-model.test.js` | 0 | 19 focused pass, 0 fail. |
| `node --test tests/auto-edit-model.test.js` | 0 | 40 pass, 0 fail/cancel/skip. |
| `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js tests/multicam-model.test.js tests/project-media-model.test.js` | 0 | 128 pass, 0 fail/cancel/skip. |
| `node --test tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js` | 0 | 329 pass, 0 fail/cancel/skip. |
| Seven `node --check` commands for production, test, and Task 3 QA drivers | 0 each | All syntax checks green. |
| `node .omo/evidence/openmontage-auto-edit/task-3/manual-qa.js` | 0 | Presets 1/2/3; Korean free-form ready; offline actionable; exact duration/link/frame/order true; invalid subset cannot confirm; input unchanged. |
| `node .omo/evidence/openmontage-auto-edit/task-3/adversarial-qa.js` | 0 | Existing unknown/stale/invented/blocked/link/frame/overlap/injection matrix green. |
| `node .omo/evidence/openmontage-auto-edit/task-3/browser-umd-qa.js` | 0 | Browser/CommonJS surface and behavior equality green. |
| `node .omo/evidence/openmontage-auto-edit/task-3/source-audit.js` | 0 | Frozen hashes, 250/182 LOC, only model dependency, forbidden surfaces false. |
| Independent selection/proposal/plan/subset/bound probe | 0 | Forged selection token accepted; widened proposal accepted; rewritten free-form plan accepted; malformed subset raw TypeError; 12 accepted, 13/15 rejected; all-invalid array disabled; input unchanged. |
| Independent ES5 VM and SHA probe | 0 | `Number.isInteger` absence crashes proposal; stable hash equals Node crypto SHA-256. |
| Independent reorder/object-key probe | 0 | Equal sequence/feature/candidate/proposal hashes and byte-equal candidates. |
| Full model/planner suite repeated 10 times | 0 | 10/10 green, no flake. |

## Adversarial applicability matrix

| Class | Result |
| --- | --- |
| Hash collision | Practical SHA-256 collision is infeasible. Known vector matches Node crypto; legacy collision regression passes; duplicate current candidate ID fails loudly. |
| Candidate/object reordering | Raw order and object-key order are deterministic and equal. Plan-operation reordering is rejected with `AUTO_EDIT_INVALID_ORDER`. |
| Duplicate IDs | Candidate and selection duplicates fail typed. |
| All-invalid subsets | Valid array subsets return invalid/disabled. Malformed non-array subset crashes raw: BLOCKER 2. |
| Maximum action boundary | 12 accepted; 13, 14 (checked-in regression), and 15 rejected. |
| Stale/invented | Plan/analysis/request tampering cases mostly fail typed, but free-form selection/proposal/plan provenance can be forged: BLOCKER 1. |
| Locked/offline/too-short/unknown/non-finite | Locked/offline, too-short, unknown properties/actions/IDs, invalid ranges, and non-finite hashed boundary values fail closed in existing live matrices. |
| Prompt-shaped/prose mutation | The Codex response parser rejects operation/prose envelopes and direct `buildPlan` from prose, but public token/proposal/plan paths bypass that protection: BLOCKER 1. |
| Input mutation | Inputs remained byte-equal across successful and failing reproduced paths. |
| Misleading success | Ordinary invalid arrays disable confirmation; forged free-form paths misleadingly enable it: BLOCKER 1. |
| Dirty worktree | Applicable. The shared tree was heavily dirty before this pass. No reset/checkout/clean/stage/commit/dist/product/test edit occurred; only this report was added. |
| Flake | Applicable; 10/10 consecutive full suite runs passed. |
| Timeout/cancel | N/A to these synchronous pure functions: no timer, Promise, I/O, host, or cancellation surface. Workflow timeout/cancel belongs to Todo 6. |

## remove-ai-slops / programming direct pass

- I read both production files and the complete Task 3 test section directly. No deletion-only/removal-verification test, prompt snapshot, sleep, mock-driven tautology, expected-value-derived-from-output assertion, dead export, debug output, new dependency, pass-through production wrapper, or transcript/caption mutation was found.
- The behavior tests generally assert public typed outcomes and deterministic simulations. The preset fixture, bounds, collision, link, capacity, gap, anchor, and subset tests are meaningful rather than requested-removal pins.
- Missing coverage is material: there is no regression for a fabricated selection token/request hash, tampered `allowedCandidateIds`/proposal hash, rewritten free-form plan, malformed non-array reselection, or ES5 runtime without `Number.isInteger`. Those gaps allowed all three blockers to ship under green tests.
- The checked-in `source-audit.js` pins exact source hashes and uses regex/source-shape checks. That is acceptable as a frozen evidence receipt but is not behavioral proof; this review did not treat it as a substitute for runtime probes.
- Boundary validation is generally load-bearing and appropriate. However, the free-form authorization boundary validates self-computed unkeyed hashes without validating provenance, creating false confidence rather than trust-boundary parsing.
- Maintenance NOTE, not an additional blocker: `tests/auto-edit-model.test.js` is 798 nonblank/pure lines, and production compresses very large logical functions into long physical lines to land exactly at the 250-line ceiling. This increases review cost and obscures complexity, but the explicit ceiling in this task applies to pure production files and both production files meet it.
- No separate Task 3 code-review report documents its own `remove-ai-slops`/`programming` and overfit pass. The DoneClaim is executor prose, not an independent review. This direct pass supplies the review coverage but does not erase the runtime blockers above.

## checkedArtifactPaths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` (exact Todo 3, scope guardrails, success criteria)
- `.omo/drafts/premiere-openmontage-auto-edit.md` (decision/reference context)
- `client/auto-edit-model.js` (full current content)
- `client/auto-edit-planner.js` (full current content)
- `tests/auto-edit-model.test.js` (full current content)
- Related live suites: `tests/auto-edit-host-snapshot.test.js`, `tests/multicam-model.test.js`, `tests/project-media-model.test.js`, `tests/ai-edit-panel.test.js`, `tests/panel-regressions.test.js`, `tests/silence-removal-dom-refresh.test.js`
- `.omo/evidence/openmontage-auto-edit/task-3/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-3/safety-receipt.md`
- `.omo/evidence/openmontage-auto-edit/task-3/takeover-baseline.md`
- `.omo/evidence/openmontage-auto-edit/task-3/{manual-qa.js,adversarial-qa.js,browser-umd-qa.js,source-audit.js}`
- Current Task 3 receipts named by the DoneClaim, including focused/full/related/legacy TAP, runtime/manual/adversarial/UMD/source-audit outputs, syntax log, evidence manifest, source/target/dist status, and integrity JSON.
- Required skills read directly: `omo:remove-ai-slops` and `omo:programming`.

## exactEvidenceGaps

1. `omo ulw-loop status --json` is unavailable because `omo` is absent from `PATH`; the parent-assigned Task 3 evidence location was used.
2. No separate independent Task 3 code-review report exists with explicit programming/slop/overfit coverage. This direct pass covers it and found blockers.
3. The existing real-browser surface script was not rerun because the assigned verification asked for browser UMD/CommonJS equality and permitted writing only this report; that script writes screenshots/current receipts. Browser VM equality was rerun and passed. This gap does not cause the rejection.
4. JavaScript LSP diagnostics are unavailable in the recorded worker environment. Node syntax, CommonJS, browser VM, runtime suites, and independent probes ran successfully; the rejection is based on reproduced runtime failures, not missing diagnostics.
5. A genuine SHA-256 collision cannot be practically constructed. Known-vector crypto equality, the legacy collision regression, and duplicate-ID fail-loud behavior provide the applicable evidence.

## terminalConclusion

Todo 3 is a false-positive DoneClaim. The deterministic planner core and most adversarial guards are functional, but the free-form authorization chain is not provenance-bound, malformed reselection can escape as a raw exception, and the stated ES5 compatibility is false. Repair the three blockers and add narrow regressions before requesting a new independent verification.
