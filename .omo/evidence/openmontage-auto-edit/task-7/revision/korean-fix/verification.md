# Todo 7 Korean eojeol repair verification

This revision is authoritative for the Korean typography blocker. It preserves the existing single scroll owner, wide anatomy, and exact-size behavior while adding a fail-closed rendered-line probe.

## Source repair

- `client/styles.css`: scoped auto-edit sequence, strategy, warning, and textarea copy now use Korean-safe `word-break: keep-all`; normal copy uses `overflow-wrap: break-word`, while the editable textarea uses `overflow-wrap: normal` and `overflow-x: auto` so long unbroken input remains safely scrollable.
- `tests/auto_edit_ui_harness.py`: each capture walks every visible auto-edit DOM text node with `Range.getClientRects()` and mirrors every visible textarea value with computed typography before checking whitespace-delimited Korean eojeols. Explicit Latin hyphenated terms (for example `B-roll`) remain a controlled non-Korean fallback.
- `tests/auto-edit-ui-contract.test.js`: asserts both scoped wrapping contracts and the rendered probe dependencies.

## TDD and final receipts

| Scenario | Invocation | Binary observable | Artifact |
|---|---|---|---|
| Static contract | `node --test tests/auto-edit-ui-contract.test.js` | exit `0`; 6/6 passed | `ui-contract.tap` (captured by the combined run) |
| Combined regressions | `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/combined-regressions.tap tests/auto-edit-ui-contract.test.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js` | exit `0`; 400/400 passed; 0 failed/skipped | `combined-regressions.tap` |
| Full layout matrix | `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/layout` | exit `0`; 34/34 captures; overflow `0`; clipping `0`; Korean eojeol splits `0`; minimum positive scroll range `679px` | `layout/harness-summary.json`, `layout/layout-checks.json`, `layout/screenshot-index.json` |
| Preview/apply | `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/preview-apply` | exit `0`; 2/2 captures; explicit confirm; matching plan/result; original preserved; browser errors `0` | `preview-apply/harness-summary.json`, `preview-apply/preview-apply-comparison.json` |
| Exact-size diff | `node C:\Users\PC\.codex\plugins\cache\sisyphuslabs\omo\4.19.0\skills\visual-qa\scripts\visual-qa.mjs image-diff .omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png .omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/layout/layout-preview-reference-971x1619.png` | `dimensionsMatch=true`; `alphaChannelIntact=true`; raw similarity remains `0/100` against the generated shell reference | `exact-size-diff.json` |

## Artifact freshness

The authoritative final directories contain 34 layout PNGs and 2 preview/apply PNGs. All 36 have valid PNG signatures and mtimes later than every frozen source input; no stale final PNGs were found. The failed detector attempts remain separate debug/TDD history and are not part of this final matrix.
