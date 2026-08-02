# Todo 7 visual-QA repair verification

`omo ulw-loop status --json` could not be run because the `omo` executable is unavailable, so this evidence uses the repository fallback under `.omo/evidence/`.

## Frozen rendered inputs

| Input | SHA-256 |
|---|---|
| `client/index.html` | `746dc8e24069f5a544fa7cedafbf3b10342fc93500ffceccd22d6d55e6263a42` |
| `client/styles.css` | `cc6e5eb0fb01005752ecee28ccff3f00a58be9ac33b0dbed447c1f6e52cbc8a3` |
| `client/index.js` | `2b62ee475e3574ca83542b502ef9d41bad32f696c31be206d3fb159828105676` |
| `DESIGN.md` | `0ba8c38073d832eef731db7bd3bff13164fb6090b64fcecd923471e840e90b5c` |
| `tests/ai-edit-panel.test.js` | `3ec15643696e9115e7e4fe68c5d4318f1fe18d11e3123896497c14eb6d4700da` |
| `tests/auto-edit-host-snapshot.test.js` | `8890593f9e79e79e280fd1506fda7da5588d9d7d6f7cb9ac1fee8a56705094e2` |
| `tests/auto-edit-ui-contract.test.js` | `5bbb651a803b2ca02fd7e7d95c1dc5a6fe871e6e981eff2d2fb01be29bdc8636` |
| `tests/auto_edit_ui_harness.py` | `2b50c07c11f0fb3b591c59ecbd4b3d79c629cc7b8a058d3ab187182de047e08f` |

All 36 final PNG mtimes are later than every frozen input mtime.

## RED receipts

| Scenario | Invocation | Binary observable | Artifact |
|---|---|---|---|
| Static responsive/fidelity contract against the old UI | `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/revision/red/ui-contract.tap tests/auto-edit-ui-contract.test.js` | exit `1`; 4/6 passed, 2/6 failed because the active root had no bounded row and the fifth metric/fidelity anatomy was absent | `../red/ui-contract.tap` (`4dacdc...`) |
| Fail-closed real-browser probe against the old CSS | `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/red/layout-current-css` | exit `1` on the first 360x520 state: `contentExceeds=true`, `scrollRange=0`, and analysis/request/preview overflow ancestors had excess/clipped descendants | `../red/layout-current-css/harness-summary.json` (`9712d0...`) |

## Final criteria evidence

| Criterion and exact scenario | Invocation | Binary observable | Captured artifact |
|---|---|---|---|
| One bounded responsive scroll owner at 360x520, 420x760, 420x520, and 971x620; every visible required control is programmatically scrolled/focused and checked against every overflow ancestor | `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/final/layout` | exit `0`; 34 captures; 34/34 zero clipping violations; all 18 layouts whose content exceeds the body have positive scroll range (minimum `679px`); up to 18 required targets reached in populated states, including all five track-lock buttons | `layout/harness-summary.json`, `layout/layout-checks.json`, `layout/screenshot-index.json` |
| Korean footer wrapping in every minimum/default state | same layout invocation | exit `0`; measured visual line arrays contain zero semantic orphans; no `적/용`, `활성화되었습니/다`, `있습니/다`, or `확인/한` split | `layout/layout-checks.json`; `layout/layout-{preview,success,host-unavailable}-minimum-360x520.png`; `layout/state-recovery-default-420x760.png` |
| Long warning is visible and materially distinct at minimum/default | same layout invocation | exit `0`; warning scroll/focus visibility passed; preview and long-warning SHA-256 values differ at both 360x520 and 420x760 | `layout/layout-long-warning-{minimum-360x520,default-420x760}.png`, `layout/screenshot-index.json` |
| Wide concept anatomy: five metrics plus distribution, full-width proposal CTA, five lanes, five SVG lock controls, eight ruler labels, two SVG waveform lanes, and dense keep/remove/move/cut grammar | same layout invocation plus the UI contract below | exit `0`; populated exact-size capture includes the named live DOM anatomy; no bitmap substitution; five lock controls are individually focus-reached | `layout/layout-preview-reference-971x1619.png`, `layout/layout-checks.json`, `ui-contract.tap` |
| Exact reference-size wide state in addition to prior viewports | same layout invocation | exit `0`; seven indexed `971x1619` states plus the existing seven `971x1628` states; exact-size image-diff reports `dimensionsMatch=true` and `alphaChannelIntact=true` | `layout/screenshot-index.json`, `layout/layout-preview-reference-971x1619.png` |
| UI structure and fail-closed harness source contract | `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/revision/final/ui-contract.tap tests/auto-edit-ui-contract.test.js` | exit `0`; 6/6 passed | `ui-contract.tap` (`ff13bc...`) |
| Stable Todo4 host/test pair plus related regressions | `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/revision/final/combined-regressions.tap tests/auto-edit-ui-contract.test.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js` | exit `0`; 358/358 passed; 0 failed/skipped | `combined-regressions.tap` (`b63960...`) |
| Preview, explicit confirmation, apply result, and original-preserved fixture | `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/final/preview-apply` | exit `0`; 2/2 captures; keyboard strategy `fast`; explicit confirm; matching `fixture-plan-v1`; 3/3 operations; `originalPreserved=true`; zero browser errors | `preview-apply/harness-summary.json`, `preview-apply/preview-apply-comparison.json`, `preview-apply/screenshot-index.json` |

## Artifact and diagnostics audit

- Independent index revalidation: 36/36 PNG signatures, dimensions, byte lengths, and SHA-256 values match; stale files: `0`; dimensions present: `360x520`, `420x520`, `420x760`, `971x620`, `971x1619`, `971x1628`.
- Browser console/page errors: `0`; both harness servers stopped cleanly.
- Exact-size reference comparison was recorded for dimensional comparability, not self-approval: raw full-frame similarity remains `0/100` because the TF Agent shell/token adaptation and reference raster differ globally. Independent visual-oracle review remains required.
- `node --check` for both touched JS tests, in-memory Python compile, the Python no-excuse checker, `basedpyright --level error`, scoped `git diff --check`, and the empty `dist` status guard all exited `0`.
- The harness is 223 pure lines (programming warning band). It has one responsibility—Auto Edit browser evidence. The next substantive harness expansion should split the preload fixture from geometry probing before crossing 250 pure lines.
