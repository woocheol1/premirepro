# Debug journal: Todo 2 verifier blockers

Started: 2026-08-02 (Asia/Seoul)

Goal: reproduce and fix four independent verifier blockers in the owned pure model/tests while preserving the existing public surface and evidence.

## Environment snapshot

- Runtime: Node.js `v24.18.0` via `C:\Program Files\nodejs\node.exe`.
- Test runner: built-in `node:test`; no `package.json`, transpiler, watcher, or source map.
- Git HEAD: `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`.
- Working tree: assigned model, test, and Task 2 evidence are untracked; unrelated dirty work remains untouched.
- Debugger: not attached; direct deterministic function calls/tests expose all relevant state.
- References read: debugging `SKILL.md`, `references/runtimes/node.md`, `references/methodology/00-setup.md`, `references/methodology/02-investigate.md`.
- Final references read before QA/cleanup: `references/methodology/08-qa.md` and `references/methodology/09-cleanup.md`.
- Attempt-directory lookup: `omo ulw-loop status --json` was unavailable in both Git Bash and PowerShell, so evidence remains under the assigned `.omo/evidence/openmontage-auto-edit/task-2/` path.
- Scope override: the journal stays in the assigned evidence directory rather than repository root; `.git/info/exclude` is not modified.

## Hypotheses

1. `[CONFIRMED]` The 32-bit FNV hash maps distinct occurrence/candidate payloads to one ID, and `seen[id]` silently removes one. Distinguishing evidence: two distinct strong occurrence groups yield equal `candidate.id` and candidate count below group count. Fix: SHA-256 + collision loudness.
2. `[CONFIRMED]` `generateCandidates` never compares `features.snapshotHash` to `snapshot.hash`. Distinguishing evidence: features derived from snapshot A generate candidates for snapshot B without an exception. Fix: stale guard.
3. `[CONFIRMED]` `trackArrays` and the signal boundary use fallback `[]` for present non-array containers. Distinguishing evidence: strings/numbers in `tracks.video`, `tracks.audio`, or `signals` return a successful empty model. Fix: strict containers.
4. `[CONFIRMED]` object/rational frame rate division happens before numerator/denominator validity is checked. Distinguishing evidence: `snapToFrame(1,{numerator:0,denominator:0})` returns `NaN`. Fix: rational validation.
5. `[REFUTED]` A cached/wrong module explains the report. Direct CommonJS execution reproduced the exact old occurrence/candidate IDs and all four source-level behaviors twice.

## Artifacts created for this repair

- Focused RED tests in `tests/auto-edit-model.test.js` (permanent regression coverage).
- RED/GREEN/manual/audit receipts under this assigned Task 2 evidence directory (permanent task evidence).
- No inspector, debug port, temporary source instrumentation, environment override, package, or external file.

## Findings

### Pre-fix runtime reproduction

- Source: `verifier-repro-before.log`; invocation: exact collision fixture piped to `node -`.
- Value: `COLLISION_OCCURRENCES occ-92321a35,occ-ea62c21f`; `COLLISION_KEEPS [["cand-keep-51a0f61e",["occ-92321a35"]]]`; exit `3`.
- Value: `STALE_FEATURES_ACCEPTED true true`; process exit `0` (misleading success).
- Value: two `MALFORMED_CONTAINER_ACCEPTED 0`; `BAD_RATIONAL_SNAP NaN`; process exit `0` (misleading success).
- Confirms H1-H4 and refutes H5.

### RED phase

- Test: four named regressions in `tests/auto-edit-model.test.js`.
- Command: `node --test --test-name-pattern="legacy 32-bit|another normalized snapshot|non-array track|zero or negative rational" tests/auto-edit-model.test.js`.
- Value: 4 tests, 0 pass, 4 fail, exit `1`; failures are respectively `1 !== 2`, missing stale exception, missing container exception, and missing frame-rate exception.
- Artifact: `red-verifier-regressions.log`.

## Final fix

1. Replaced the 32-bit FNV content hash with canonical UTF-8 SHA-256 (`ae2-*`) while keeping the dependency-free browser/CommonJS contract. Candidate deduplication now compares canonical payloads and throws `AUTO_EDIT_HASH_COLLISION` for a same-ID/different-payload condition.
2. Recomputed normalized snapshot and feature hashes at the public pure-function boundaries. `generateCandidates` rejects cross-snapshot features with `AUTO_EDIT_STALE_FEATURES` and rejects malformed/tampered features with `AUTO_EDIT_INVALID_FEATURES`.
3. Rejected present non-array root/video/audio/clip/signal containers with typed boundary errors rather than coercing them to empty collections.
4. Validated rational numerators and denominators before division, so public frame snapping and analysis reject zero/negative ratios with `AUTO_EDIT_INVALID_FRAME_RATE`.
5. Kept the production module dependency-free and within the explicit ceiling: 253 physical / 250 nonblank lines.

### Focused and full GREEN

- Focused invocation: `node --test --test-name-pattern="legacy 32-bit|another normalized snapshot|non-array track|zero or negative rational" tests/auto-edit-model.test.js`.
- Focused value: 4 pass, 0 fail/cancel/skip, exit `0`; artifact `verification-fix/green-verifier-regressions.log`.
- Full invocation: `node --test tests/auto-edit-model.test.js`.
- Full value: 18 pass, 0 fail/cancel/skip, exit `0`; artifact `verification-fix/green-auto-edit-model.log`.

### Manual QA — pure Node/CommonJS module

- Scenario: replayed the verifier's exact legacy hash collision plus foreign features, forged normalized hash, four malformed containers, four invalid rational frame rates, and invalid-rational analysis through the real CommonJS module.
- Command: `node .omo/evidence/openmontage-auto-edit/task-2/verifier-regression-qa.js`.
- Observed output: `COLLISION_OCCURRENCES 2`, `COLLISION_KEEPS 2`, `COLLISION_IDS_UNIQUE true`, typed stale/container/frame-rate codes, and `VERIFIER_BLOCKERS_FIXED true`; stderr empty; exit `0`.
- Expected output: no candidate loss, no foreign provenance, no empty malformed success, and no `NaN` public return.
- Fix verified: yes; artifact `verification-fix/verifier-regression-qa.log`.

### Broader QA

- Full real-module scenario emitted ae2 hashes and all five candidate kinds with Korean reasons, then intentionally exited `17` after `TFAutoEditModelError AUTO_EDIT_INVALID_CLIP`; artifact `verification-fix/manual-qa.log`.
- Browser VM/CommonJS surface equality passed with `SURFACE_EQUAL true`; artifact `verification-fix/browser-umd-qa.log`.
- The refreshed Todo 4 identity-rich fixture (`45BC528B...BEA05C63`) passed the model driver plus the full host suite 12/12, including the newly opaque containing-project/protected-timeline fields; artifact `verification-fix/host-boundary-refresh-qa.log`.
- Neighboring Project Media model passed 11/11; artifact `verification-fix/baseline-neighbor-export.log`.

### Silent-failure and cleanup audit

- The four reported silent-success paths now have typed errors or complete distinct results, and the direct replay has a binary `VERIFIER_BLOCKERS_FIXED true` observable.
- No adjacent out-of-scope silent-failure pattern was found in the synchronous model. There are no promises, catches, timers, network, filesystem, host bridge, or mutation calls in production.
- No debugger, inspector, environment override, background process, scratch fixture, cache, package, or debug instrumentation was created. The scoped status contains only the assigned product/test/evidence paths; repository `git diff --check` and the owned-file debug-marker scan passed.
- JavaScript LSP could not initialize because TypeScript is absent; executable `node --check` passed for production, tests, and the direct replay driver.
