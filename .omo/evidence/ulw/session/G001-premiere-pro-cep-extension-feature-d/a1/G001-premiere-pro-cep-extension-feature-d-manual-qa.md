# Project Media Explorer manualQa

Verdict: **APPROVE** for the Project Media Explorer scope. All required Project Media browser behavior is observable against the final current source identity. The direct edge invocation exposed an off-by-one assertion in the concurrently changed harness; a QA-only wrapper ran the exact edge flow with that impossible wait corrected and passed. The first pass also observed the explicitly known unrelated Library PSD/PDF-compatible AI thumbnail assertion during concurrent source drift; QA did not edit it, and the final current-source full suite is green.

## surfaceEvidence

| Scenario | Criterion | Surface | Exact invocation | Verdict | Artifact refs |
| --- | --- | --- | --- | --- | --- |
| PM-HAPPY | C001 | Chromium browser, 1280x820 Project Media panel | `BASE_URL=http://127.0.0.1:5187 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario happy` | PASS | A1, A2, A3, A4, A5 |
| PM-EDGE | C002 | Chromium browser, loading/empty/no-media/error and 375x720 CJK panel | Direct `BASE_URL=http://127.0.0.1:5189 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario edge` exposed harness call-count timeout; QA-only faithful wrapper `BASE_URL=http://127.0.0.1:5190 uv run --with playwright python .omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/final-edge-driver.py` -> exit 0 | PASS (product flow) | A6, A7, A8, A9, A10, A11, A12, A25 |
| PM-REGRESSION | C003 | Chromium browser, adjacent Multicam ??Project Media ??TTS navigation | `BASE_URL=http://127.0.0.1:5187 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario regression` | PASS | A13, A14, A15 |
| PM-MODEL-HOST | C001/C002 | Node model and ExtendScript host contract | `node --test tests/project-media-model.test.js tests/project-media-host.test.js` | PASS (18/18) | A16 |
| PM-PANEL | C003 | Node panel regression contract | `node --test --test-name-pattern="project media explorer" tests/panel-regressions.test.js` | PASS (1/1) | A17 |
| PM-SYNTAX | C003 | Node parser surfaces | `node --check client/index.js`; `node -e "const fs=require('fs'); new Function(fs.readFileSync('host/index.jsx','utf8'));"` | PASS | A18, A19 |
| PM-FULL-SUITE | regression classification | Node top-level test suite | `node --test tests/*.test.js` | PASS (final current source: 529 pass, 1 skip, 0 fail) | A20, A24 |

## adversarialCases

| Scenario | Criterion | Adversarial class | Expected behavior | Verdict | Artifact refs |
| --- | --- | --- | --- | --- | --- |
| PM-A1 | C001 | Initial host-backed load | Opening the tab calls `listProjectMedia` and renders 7 rows with 3 extensions and 2 offline items | PASS | A1, A2 |
| PM-A2 | C001 | Search + multi-extension + duration descending | Search, MP4+MOV selection, and duration descending compose as AND/OR filters; row order is `cjk-long`, `int-mov-long`, `int-mp4-short` | PASS | A2 |
| PM-A3 | C001 | Bin + offline intersection | Bin and offline filters narrow the result to the two expected rows | PASS | A2 |
| PM-A4 | C001 | Reset side effect | Reset clears filters without another host call | PASS | A2 |
| PM-A5 | C001 | Refresh mutation/stale state | Refresh calls host again, updates 7??7, moves a row's Bin, and exposes exactly 13 discovered Library video extensions | PASS | A2, A3 |
| PM-A6 | C001 | Compact 1280 layout | Document width stays contained; 13 extension chips remain one horizontal single-line scroller; inventory is meaningfully taller than upper sections | PASS | A3, A4 |
| PM-A7 | C002 | Delayed loading callback | Workspace/list exposes loading state while host response is delayed | PASS | A6 |
| PM-A8 | C002 | No project / no media | Empty project and project-with-no-media each render an explicit empty state | PASS | A7, A8 |
| PM-A9 | C002 | Host error | Host failure is shown as the exact user-facing error text, not a silent empty result | PASS | A9 |
| PM-A10 | C002 | Offline, unknown, missing duration | Offline/unknown statuses stay explicit and unavailable duration renders an em dash | PASS | A10, A11 |
| PM-A11 | C002 | Long CJK / narrow viewport | Long Korean/CJK names remain title-contained and `document.scrollWidth` and `body.scrollWidth` are both ??375 | PASS | A10, A11 |
| PM-A12 | C002 | Keyboard reachability | Search, extension, Bin, sort direction, reset, and refresh controls can be traversed with Tab | PASS | A10 |
| PM-A13 | C003 | Adjacent navigation placement | Project Media button is immediately after Multicam and before TTS | PASS | A13, A14 |
| PM-A14 | C003 | Adjacent tab activation | Multicam, Project Media, and TTS each activate exactly their own detail panel | PASS | A13, A14 |
| PM-A15 | C003 | Console/runtime errors | Project Media-related browser console/page errors remain empty in all scenarios | PASS | A5, A9, A15 |
| PM-A16 | C002 | Malformed/missing host fields | Model retains malformed/unknown candidates safely with nullable fields; host guards item failures and malformed requests | PASS | A16 |
| PM-A17 | C003 | Full-suite unrelated regression | The known Library PSD/PDF-compatible AI thumbnail assertion is classified without editing that surface; final current-source suite is green | PASS (classified, then green after concurrent source update) | A20, A24 |
| PM-A18 | C002 | Test-driver off-by-one | Direct current harness should wait for the actual fifth host call after four refreshes; the product flow must still render mutated 17-item CJK state and all error/empty states | PASS (driver defect isolated; faithful wrapper passes) | A25 |

## artifactRefs

| ID | Kind | Description | Path |
| --- | --- | --- | --- |
| A1 | action-log | Fresh happy-path browser actions, including initial 7 rows | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/happy/actions.json` |
| A2 | action-log | Fresh happy-path search/filter/reset/refresh assertions and row IDs | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/happy/actions.json` |
| A3 | metrics | Fresh 1280 layout geometry, scroller dimensions, and inventory height | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/happy/layout-metrics.json` |
| A4 | screenshot | Fresh compact desktop Project Media surface | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/happy/project-media-1280.png` |
| A5 | runtime-log | Fresh happy host state and empty page errors | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/happy/host-state.json`; `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/happy/page-errors.json` |
| A6 | screenshot/action-log | Fresh delayed loading state | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/loading.png`; `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/actions.json` |
| A7 | screenshot | Fresh no-project empty state | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/empty.png` |
| A8 | screenshot | Fresh no-media empty state | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/no-media.png` |
| A9 | screenshot | Fresh host error state | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/error.png` |
| A10 | screenshot/action-log | Fresh 375x720 CJK surface, focus traversal, and mixed statuses | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/cjk-375.png`; `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/actions.json` |
| A11 | metrics | Fresh mobile document/body overflow measurement | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/overflow.json` |
| A12 | runtime-log | Fresh edge page errors and host state | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/page-errors.json`; `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/host-state.json` |
| A13 | action-log | Fresh adjacent tab activation actions | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/regression/actions.json` |
| A14 | screenshot | Fresh adjacent Multicam/Project Media/TTS surface | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/regression/adjacent-tabs.png` |
| A15 | runtime-log | Fresh regression host state and empty page errors | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/regression/host-state.json`; `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/regression/page-errors.json` |
| A16 | test-log | Fresh model + host tests, 18/18 pass | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/final-qa-model-host-tests.log` |
| A17 | test-log | Fresh Project Media panel regression, 1/1 pass | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/final-qa-panel-project-media.log` |
| A18 | syntax-log | Fresh client syntax check | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/final-qa-syntax-client.log` |
| A19 | syntax-log | Fresh host syntax check | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/host/final-qa-syntax-host.log` |
| A20 | test-log | Fresh final current-source full suite, 530 tests with 529 pass, 0 fail, 1 skip | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/final-qa-full-node-suite.log` |
| A21 | source-audit | Final stable source identity and hash comparison | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/final-qa-source-identity-final.md` |
| A22 | run-receipt | Final current-source invocations and exits | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/final-qa-run-receipt-final.md` |
| A23 | cleanup-receipt | Final exact PID/port/browser cleanup | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/final-qa-cleanup-receipt-final.md` |
| A24 | classification | Earlier known unrelated Library failure and final green rerun after concurrent source drift | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/final-qa-known-unrelated-library-failure-final.md` |
| A25 | edge-receipt | Direct harness defect and faithful current-source edge wrapper pass | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/final-edge-driver-receipt.md` |
