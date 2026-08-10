# Auto Edit code-quality re-review

- Review date: 2026-08-10
- Result: **FAIL**
- `codeQualityStatus`: **BLOCK**
- `recommendation`: **REQUEST_CHANGES**
- ULW lookup: `omo ulw-loop status --json` could not run because `omo` is unavailable on PATH, so this report uses the required fallback path.
- Product code was reviewed read-only; only this mandated report artifact was updated.

## Scope

Reviewed the latest shared-worktree Auto Edit implementation and focused tests, emphasizing strict QE identity before razor, sequence-wide ripple/final duration, multiple disjoint removals on one linked occurrence, active/completed run replay behavior, exact provenance, cleanup/error propagation, and absence of marker fallback.

Production files inspected:

- `client/auto-edit-model.js`
- `client/auto-edit-planner.js`
- `client/auto-edit-transaction.js`
- Auto Edit portions of `client/index.js`, `client/index.html`, `client/i18n.js`, and `client/styles.css`
- Auto Edit transaction/snapshot portions of `host/index.jsx`

Tests inspected/run:

- `tests/auto-edit-model.test.js`
- `tests/auto-edit-controller.test.js`
- `tests/auto-edit-host-transaction.test.js`
- `tests/auto-edit-ui-contract.test.js`

## Verification evidence

- Syntax checks passed for `client/auto-edit-model.js`, `client/auto-edit-planner.js`, `client/auto-edit-transaction.js`, and `client/index.js`; `host/index.jsx` parsed via `new Function(...)`.
- Focused suite passed: **119 tests, 0 failed**.
- Reviewer-only in-memory replay of the checked-in host fixture produced:
  - same-name/mismatched-ID QE: `AUTO_EDIT_QE_SEQUENCE_MISMATCH`, zero mutations, original unchanged, cleanup successful;
  - one-second sequence-wide removal: staging end `13`, with both V2 and A2 later clips moved from `12-14` to `11-13`;
  - two disjoint removals on linked B: `ok: true`, order `late, early`, staging end `12.4`, and identical retained video/audio source/timeline ranges;
  - active duplicate begin: recovered the same transaction ID without another clone;
  - completed-run replay: `AUTO_EDIT_PLAN_ALREADY_APPLIED` without another clone;
  - fully recomputed forged provenance followed by the public authorization endpoint: `authorized: true`, then begin `ok: true`, sequence count `2 -> 3`.

## Required skill-perspective check

The `remove-ai-slops` and `programming` skill perspectives were loaded and applied.

- `remove-ai-slops`: **violated**. The new forged-provenance test only proves that skipping the newly required endpoint fails; it does not call the public endpoint as the production client does, so it is tautological and masks the reproduced bypass. The disjoint-removal test also omits its staging result.
- `programming`: **violated**. Authorization is an extra production boundary/abstraction without a trusted root, and the high-risk transaction logic remains concentrated in oversized modules. No brittle exact-prompt assertion or unrelated production normalization was found in the reviewed fix.

## Findings

### CRITICAL

None.

### HIGH

#### H1. The public authorization endpoint authorizes the same fully forged provenance chain it was added to reject

References: `host/index.jsx:12217`, `host/index.jsx:12232`, `host/index.jsx:12268`, `host/index.jsx:12272`, `host/index.jsx:12302`, `host/index.jsx:12453`, `host/index.jsx:13841`, `client/auto-edit-transaction.js:123`, and `tests/auto-edit-host-transaction.test.js:808`.

`authorizeAutoEditTransaction` has no trusted provenance input. It receives the same caller-controlled `sequenceHash`, `candidateHash`, `analysisHash`, `proposalHash`, `planHash`, occurrences, and plan; runs the same structural preflight; hashes that payload; then returns the receipt required by begin. The production client demonstrates that this endpoint is public and is intended to be called immediately before begin.

The new regression constructs a fully recomputed forged hash chain but calls `beginAutoEditTransaction` directly, omitting the required authorization call. Its `AUTO_EDIT_AUTHORIZATION_REQUIRED` result only proves the new endpoint is mandatory, not that provenance is authentic.

Reviewer replay used the exact forged-chain construction from that test, then followed the real two-step flow:

1. `authorizeAutoEditTransaction(forged)` returned `authorized: true`.
2. `beginAutoEditTransaction(forged + returned receipt)` returned `ok: true` and cloned a third sequence.

Thus any caller able to forge the old self-consistent hashes can also mint the new authorization and execute a structurally valid but unapproved edit plan. This bypasses the validated proposal/selection provenance that the host fields claim to enforce and can reach destructive timeline operations on the staging clone.

Establish a real trusted root for authorization (for example, a host-stored digest issued from an independently trusted approval/analysis boundary), or explicitly treat these hashes as non-security integrity checks and remove the ineffective authorization layer. The regression must call `authorizeAutoEditTransaction` and then begin with its receipt, asserting rejection and zero clones for a fully recomputed forged chain.

### MEDIUM

#### M1. The disjoint-removal/controller tests still under-specify the observable staging result

References: `tests/auto-edit-host-transaction.test.js:959`, `tests/auto-edit-host-transaction.test.js:988`, `tests/auto-edit-host-transaction.test.js:991`, and `tests/auto-edit-controller.test.js:310`.

The disjoint-removal test checks operation order/count and unchanged original geometry, but not the staging sequence's retained B ranges, linked video/audio equivalence, later unrelated tracks, or final duration. The controller fake still supplies a hard-coded final duration of 13 rather than deriving it from modeled host geometry. Reviewer replay confirms production currently behaves correctly, so this is a regression-coverage defect rather than a production correctness blocker.

#### M2. Transaction-critical responsibilities remain concentrated in oversized modules

References: `client/index.js:5666` and `host/index.jsx:11327`.

Measured pure LOC: `client/index.js` 31,365; `host/index.jsx` 13,651; `client/auto-edit-model.js` 262. The Auto Edit host block combines protocol validation, authorization, hashing, identity resolution, QE mutation, ripple repair, postconditions, lifecycle state, cleanup, replay state, and response envelopes. This materially increases review/regression risk and violates the programming perspective's 250-pure-LOC ceiling.

### LOW

None.

## Verified resolved prior blockers / non-findings

- QE matching now gives stable IDs precedence and cannot fall through to a matching name after an ID mismatch (`host/index.jsx:11913-11924`). The adversarial checked-in test and reviewer replay both prove zero mutation.
- Sequence-wide ripple snapshots all later timeline items, repairs unaffected tracks, verifies every destination, and produces planner-consistent final duration (`host/index.jsx:12752-12776`).
- Multiple disjoint removal operations on one linked occurrence execute back-to-front and produced correct linked retained geometry in reviewer replay.
- Lost-begin recovery returns the active transaction rather than cloning again; completed-run replay remains recorded beyond the former 64-entry boundary and creates no duplicate sequence.
- Marker fallback and marker-only Auto Edit copy are absent; the controller uses authorize/begin/apply/inspect/finalize.
- Structural candidate deduplication merges exact structural duplicates while preserving merged provenance; focused model tests pass.
- Cleanup retry, cancellation, stale fingerprint, and host error propagation tests pass.

## Blockers before approval

1. Make host authorization reject a fully recomputed forged plan even when the caller follows the public authorize-then-begin flow, or remove the claim that this layer authenticates provenance.
2. Add the non-tautological authorize-plus-begin forged-chain regression with zero-clone assertion.

