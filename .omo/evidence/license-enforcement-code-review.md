# License enforcement code review

- Goal: require first-use device authentication against the documented site API, preserve offline grace safely, and enforce authorization at paid execution boundaries.
- Scope reviewed: `bridge/license/**`; licensing additions in `bridge/server.js`; `client/license-feature-guard.js`, `client/license-bridge-client.js`, `client/license-settings.js`; guarded paths in `client/index.js`, `client/effect-palette.js`, `client/premiere-preset-palette-host.js`, `client/cutout-controller.js`, `client/video-analysis-controller.js`, and `client/video-scene-split-controller.js`; `tests/license*.test.js` and the guarded-controller tests. Unrelated dirty worktree changes were excluded.
- Contract: `docs/PREMIERE_PLUGIN_INTEGRATION_GUIDE.md`.
- Reviewed working tree base: `cf79ab94c274ae5064fb083cd108abd1343b90dc` (the licensing work is uncommitted, so this SHA is a base identifier rather than a stamp of the diff).

## Verdict

- `codeQualityStatus`: **WATCH**
- `recommendation`: **APPROVE**
- `blockers`: **None**

The implementation fails closed, persists upstream denials, serializes storage writes, suppresses duplicate claim/verify operations, rejects late responses after disconnect, enforces exact offline deadlines, and protects both the local Bridge run boundary and the reviewed direct CEP execution paths. The initially found clock-revival defect was corrected before this verdict: the final manager persists monotonic observations and an `OFFLINE_EXPIRED` latch, while an expected-record check prevents an older offline observation from overwriting newer verification state.

## Findings

### CRITICAL

None.

### HIGH

None remaining.

Resolved during review: the previous `bridge/license/license-manager.js` network-failure path moved `lastObservedAt` backward within tolerance and did not persist an observed expiry. Repeated small clock rollbacks, or expiry followed by rollback and restart, could therefore revive offline access. The final `observe` path at lines 84-95 now keeps the checkpoint monotonic and persists `OFFLINE_EXPIRED`; unit tests cover repeated rollback and expiry/restart, and the HTTP + DPAPI test covers expiry, rollback, restart, denial, and subsequent online recovery.

### MEDIUM

1. **Every advancing cached authorization/status check can launch a DPAPI PowerShell write.** `bridge/license/license-manager.js:84-93` updates `lastObservedAt` whenever the clock advances, and `assertAllowed` calls `status` inside the five-minute verification cadence (`bridge/license/license-manager.js:190-198`). Since the protected store spawns PowerShell for each write (`bridge/license/license-store.js:88-128`, `175-185`), ordinary paid host calls can incur process-start and disk-write latency even when an online verification is not due. This is a correctness-preserving tradeoff in the current fix, but it should be profiled before installer release and preferably reduced with an in-memory monotonic observation plus a bounded persistence cadence that retains the restart guarantee.

2. **Several guard tests are coupled to function source layout.** `tests/license-feature-guard.test.js:24-31` extracts functions from production text and evaluates the slices; the test matrices at lines 71-127 rely on this helper. `tests/license-run-guard.test.js:9-32` uses the same general pattern for `finishRun`. These tests exercise real bodies and are supplemented by HTTP/DPAPI and browser evidence, so they are useful, but routine function reordering or formatting can fail them without a behavioral regression. A small exported boundary or integration harness would give more durable coverage.

### LOW

1. **Standalone palette recovery cannot prove Account-tab selection across CEP windows.** `client/license-feature-guard.js:11-15` dispatches the license event only in the current window and then asks CEP to open the main extension. `tests/license-feature-guard.test.js:130-142` verifies only the extension-open request despite naming the account recovery panel. First launch still reaches Account because the main panel performs its own status check, but reopening an already-running locked panel has no cross-window signal that guarantees Account is selected. Current QA correctly records native standalone-window behavior as unverified.

2. **`client/license-settings.js` is 252 pure lines.** This is two lines above the `programming` skill's 250-line review threshold. The file remains cohesive and the overage does not create a correctness blocker, but future additions should separate auto-refresh/bootstrap wiring from the account controller rather than continuing to grow this module.

## Skill-perspective checks

- `remove-ai-slops`: **ran**. No deletion-only, removal-mirroring, constant-mirroring, or tautological tests were added for the licensing goal. The source-slice test coupling and per-operation DPAPI hidden cost are recorded above. No unnecessary production parsing or normalization was found; external API and storage parsing occurs at system boundaries.
- `programming`: **ran** using its strict-boundary, async-race, test-shape, escape-hatch, and module-size criteria. No untyped escape hatch, needless abstraction, or interior duplicate validation was found. The diff/final scope violates the skill's mechanical 250-pure-line threshold only in `client/license-settings.js`; the source-slice tests also remain more implementation-coupled than this perspective prefers.

## Independent verification

- Final scoped command: 136 tests passed, 0 failed. It covered all `license-*` suites plus `video-analysis-controller` and `video-scene-split-controller`.
- Current targeted post-fix command: 68 tests passed, 0 failed, including three real Bridge/DPAPI scenarios.
- `node --check` passed for the reviewed Bridge and client integration files.
- LSP: all seven `bridge/license` files returned zero diagnostics. Fresh diagnostics for the larger Bridge/client files timed out; syntax and behavioral tests passed, so full LSP cleanliness is not claimed.
- Inspected evidence: `artifacts/license-enforcement-20260909/browser-qa.json`, `browser-qa-summary.md`, `verification-summary.md`, screenshots, syntax manifest, and regression logs. Browser QA used production client files with a simulated licensing transport; real account, multi-PC, native Premiere editing, sleep/resume, and installer QA remain explicitly outside that evidence.

## Regression risk

The main residual risk is performance from protected-store checkpoint frequency. Native CEP cross-window recovery selection and the real second.moducalc.com multi-device lifecycle remain release QA items, not evidence-backed behavior in this code review.
