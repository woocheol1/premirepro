# Fresh-after-Todo-4 verification receipt

Current-tree binding:

- HEAD: `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`
- Observation start: `2026-08-02T08:33:13.1036218Z`
- Finalized bridge mtime: `2026-08-02T08:23:47.5224630Z`
- All eight bound input hashes were identical before and after the refresh.
- `dist` status lines: `0`; `git diff --check` exit: `0`; no stage or commit performed.

## Bound input hashes

| File | SHA-256 |
|---|---|
| `client/index.html` | `f0a7ac2c7314782f34dec38f336efeb8bca7acb23688c55482d964248513b347` |
| `client/index.js` | `2b62ee475e3574ca83542b502ef9d41bad32f696c31be206d3fb159828105676` |
| `client/styles.css` | `ea190ed717e0215531db074b18f69b38cb3ce3bca0d6e66e471c74883200e7b6` |
| `DESIGN.md` | `4570790c66b184e7917e6df3a2ffa799dbd44e4770f8eb8472299183f36b7979` |
| `tests/ai-edit-panel.test.js` | `3ec15643696e9115e7e4fe68c5d4318f1fe18d11e3123896497c14eb6d4700da` |
| `tests/auto-edit-host-snapshot.test.js` | `1199b4c09e6f195a696be065257eec2e1c29d8988d99452b5ebccddf78ad4599` |
| `tests/auto-edit-ui-contract.test.js` | `e54c7a0c663c23974336ce27b3c3fc12495f7f7d3fbdc6d66c2c8a434f9a46b1` |
| `tests/auto_edit_ui_harness.py` | `41128497c58063175c921108bf1ef658a521e9a66ae1ed834045c0462fc56f81` |

## Executable results

Exact invocations:

- `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/ui-contract.tap tests/auto-edit-ui-contract.test.js`
- `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/combined-regressions.tap tests/auto-edit-ui-contract.test.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js`
- `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout`
- `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/preview-apply`

| Scenario | Observable | Artifact SHA-256 |
|---|---|---|
| Focused UI contract | exit `0`; 4/4 passed | `ui-contract.tap`: `7d267c48e8143a7fa2682016e04b009c66def01cdaaab0f9b0de194767b995cf` |
| Combined UI/host/panel/silence regressions | exit `0`; 345/345 passed | `combined-regressions.tap`: `b7d773dda71cd26b1fefc103d9f30b52bf909b21882842afc4261ce7c29895c7` |
| Layout harness | exit `0`; 27 screenshots | `layout/harness-summary.json`: `f04bde3164bb09f03a39ab3ee991e63e419f0fd8102aeaa62ead7ee79ca72b3d` |
| Layout screenshot index | 27 signed, dimension-matched, hash-matched PNGs | `layout/screenshot-index.json`: `77514c09bef4b7b2ae68a182158bff95935be6529f7fa147cf026a90b5594796` |
| Layout checks | max overflow `0`; no hidden primary action | `layout/layout-checks.json`: `f004acd348c34a267b542dd435b9dfcd7c8ba1d1eee7b40f52080a228c112196` |
| Layout browser events | 0 console errors; 0 page errors | `layout/browser-events.json`: `fcd38ae56bdfc416487244f72df8415d3284488f06b1c20414b087b55f763721` |
| IME/focus | composition and trap/return assertions passed | `layout/interaction-checks.json`: `cec21bf7fc8eef018878b214f7569da099d909fb5e9230419f1b3fcd93c12dd8` |
| Preview/apply harness | exit `0`; 2 screenshots | `preview-apply/harness-summary.json`: `8adef276bd377d62a4a2f074a30b1e4ff9666791bebb87c6da1688b3bd75bb42` |
| Preview/apply screenshot index | 2 signed, dimension-matched, hash-matched PNGs | `preview-apply/screenshot-index.json`: `d82f65d355152932d25139e4dee9309a568601fa92f9d01ba0d99a3630573d68` |
| Preview/apply checks | max overflow `0`; all primary actions visible | `preview-apply/layout-checks.json`: `0d9eb1c840f0c5157fdf2b548719045a014734b44d3047a7e37ed7cbd4f7c8b2` |
| Preview/apply browser events | 0 console errors; 0 page errors; explicit confirm present | `preview-apply/browser-events.json`: `36b3ac2daab8b0ac4931d325b0b5fa768e5fc5145ce923a14ae2ebc12a4853f2` |
| Plan/result comparison | `fast`; hashes match; 3/3 applied; original preserved | `preview-apply/preview-apply-comparison.json`: `bbcbb66bb022274f53dcd8f2f83efafe95b5f41e9a4b4ade8f2f2f59ff774af9` |

Independent PNG verification: `29/29` valid, `0` invalid. Earliest mtime: `2026-08-02T08:33:56.9298821Z`; latest mtime: `2026-08-02T08:34:02.2298284Z`; both are later than the bridge edit.

Directly inspected fresh images:

- `layout/layout-empty-minimum-360x520.png`
- `layout/state-error-default-420x760.png`
- `layout/layout-long-warning-concept-971x1628.png`
- `layout/layout-preview-short-wide-971x620.png`
- `preview-apply/preview-apply-confirm.png`
- `preview-apply/preview-apply-success.png`

Visual-oracle approval is not claimed; this is executor-side direct artifact inspection only.
