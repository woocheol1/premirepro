# Auto Edit manual QA — 2026-08-10

Overall verdict: **PASS for the independently runnable structural/controller/host and browser-harness scope; actual Premiere sign-off is blocked**. No product files were changed. Premiere Pro was open on an unknown user project, and no bridge was listening on the expected read-only inspection endpoint, so no Premiere action or Apply operation was invoked.

## Surface evidence

| Scenario | Criterion reference | Surface | Exact invocation | Verdict | Artifact refs |
|---|---|---|---|---|---|
| S-STRUCT-001 | Auto Edit structural normalization, frame snapping, identity, linked A/V | Node test runner | `node --test tests/auto-edit-model.test.js tests/auto-edit-controller.test.js tests/auto-edit-host-snapshot.test.js tests/auto-edit-host-transaction.test.js tests/auto-edit-provenance.test.js tests/auto-edit-ui-contract.test.js` | PASS — 178 passed, 0 failed, 0 skipped | A1 |
| S-DEDUP-002 | Duplicate-signal/duplicate-occurrence handling | Node test runner | Same exact command as S-STRUCT-001 | PASS — duplicate silence signals merge; duplicate/weak occurrence identity fails closed | A1 |
| S-CTRL-003 | Controller single-flight, stale invalidation, cancellation, exact failure stage | Node test runner | Same exact command as S-STRUCT-001 | PASS — controller cases passed, including duplicate scan clicks, IME commit, late cancel, stale snapshot, and host preflight failure | A1 |
| S-HOST-004 | Host snapshot is complete/text-free and transaction is staged/rollback-safe | Node test runner + fixture comparison | Node command above; read-only JSON inspection of `preview-apply-comparison.json` | PASS — host/transaction tests passed; fixture records 872.6s before, 438.7s after, 3 operations applied, original preserved | A1, A3 |
| S-UI-005 | Auto Edit browser states, responsive layout, keyboard/focus, preview/apply flow | Playwright harness | `uv run tests/auto_edit_ui_harness.py --scenario all --evidence-dir .omo/evidence/auto-edit-structural-20260810/manual-ui-run2` | PASS — process exit 0, harness passed, 36 screenshots, no console/page errors; harness is a preload-mock seam | A2, A4 |
| S-PREMIERE-006 | Actual Premiere CEP surface and safe apply behavior | Read-only process/bridge probe | `Get-Process -Name 'Adobe Premiere Pro'; Invoke-WebRequest http://127.0.0.1:17456/api/health` | FAIL/BLOCKED — Premiere process exists, but project/sequence is unknown and expected bridge is unavailable; no safe disposable fixture or read-only host snapshot endpoint | A5 |

## Adversarial cases

| Scenario | Criterion reference | Adversarial class | Expected behavior | Verdict | Artifact refs |
|---|---|---|---|---|---|
| ADV-DEDUP-001 | Deduplication | Duplicate silence signals for one linked range | Emit one merged candidate with combined provenance | PASS | A1 |
| ADV-DEDUP-002 | Identity safety | Duplicate/weak occurrence identity | Reject or protect the target; never silently deduplicate | PASS | A1 |
| ADV-CTRL-001 | Controller safety | Duplicate scan clicks, IME composition, late result after cancel | Single-flight; commit-time composition invalidation; cancellation wins | PASS | A1 |
| ADV-HOST-001 | Snapshot privacy/completeness | Conflicting/sparse caption accessors and unsupported host state | Fail closed without reading or returning caption text | PASS | A1 |
| ADV-TXN-001 | Transaction integrity | Locked/offline/stale/collision/unknown operation and injected mid-batch failure | Reject before mutation or rollback staging; never report partial success or touch original | PASS | A1, A3 |
| ADV-UI-001 | UI recovery | Host unavailable, error, recovery, stopping, long-warning | Expose recovery/failure state; do not present fake success | PASS | A2, A4 |
| ADV-PREMIERE-001 | Actual host safety | Unknown open user sequence with no bridge/disposable fixture | Do not invoke Apply; report missing prerequisite and limitation | FAIL/BLOCKED — prerequisite absent; mutation was intentionally not attempted | A5 |

## Artifact refs

| ID | Kind | Description | Path |
|---|---|---|---|
| A1 | test transcript | Independent focused Node suite: 178 pass, 0 fail, 0 skip; includes model, dedup, controller, host snapshot, host transaction, provenance, and UI contract tests | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\auto-edit-structural-20260810\\manual-qa-node-tests.txt` |
| A2 | harness summary | Independent Playwright `all` run; process exit 0, passed true, 36 screenshots, server stopped; explicitly records preload-mock integration seam | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\auto-edit-structural-20260810\\manual-ui-run2\\harness-summary.json` |
| A3 | mutation comparison JSON | Non-Premiere fixture before/after evidence: 3 operations, duration change, original preserved | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\auto-edit-structural-20260810\\preview-apply-comparison.json` |
| A4 | browser evidence | UI screenshots, interaction checks, layout checks, and browser events; zero console/page errors and 36 non-empty PNGs | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\auto-edit-structural-20260810\\manual-ui-run2\\browser-events.json` |
| A5 | environment probe | Premiere process title/availability and expected bridge probe; no endpoint, unknown project, no mutation attempted | `F:\\CursorDevelopment\\app\\premirepro\\.omo\\evidence\\auto-edit-structural-20260810\\manual-premiere-limitation.txt` |

Evidence audit note: the pre-existing `reference-preview-diff.json` reports `dimensionsMatch: false` and similarity 49/100. It is not used as evidence for a visual-fidelity PASS.
