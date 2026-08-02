# Todo 3 takeover baseline

Observed before the finishing repair on 2026-08-02 (Asia/Seoul).

## Scope and evidence freshness

- Target HEAD: `c59af74ce42f46dbabcccff83267e93f4dbbe6ca`.
- `omo ulw-loop status --json` exited 1 because `omo` was not installed/on PATH, so the mandated fallback `.omo/evidence/` root was used.
- Existing task-3 receipts had no DoneClaim. Their full model receipt reported 31 tests, while the live takeover suite contained 39 tests, so they were treated as historical context and not reused as final proof.
- Initial owned hashes:
  - `client/auto-edit-model.js`: `990b5a031e9ad6198a302fe2793c86ee3434899ff3209e36afb502bd307b23c9`
  - `client/auto-edit-planner.js`: `27319c89c2a2e67f449fb4a540a729875673ba35ca385a973dd0c2a8942dd2ac`
  - `tests/auto-edit-model.test.js`: `46a79ab925dfe07827621727ff4de87723947577d6b6ed30f68d838aba2752cb`
- Initial guard hashes:
  - `client/index.html`: `746dc8e24069f5a544fa7cedafbf3b10342fc93500ffceccd22d6d55e6263a42`
  - `client/index.js`: `2b62ee475e3574ca83542b502ef9d41bad32f696c31be206d3fb159828105676`

## Direct takeover commands

- `node --test tests/auto-edit-model.test.js --test-name-pattern="intent|score|simulate|plan"` -> exit 0, 39/39 pass.
- `node --test tests/auto-edit-model.test.js` -> exit 0, 39/39 pass.
- `node --test tests/auto-edit-model.test.js tests/auto-edit-host-snapshot.test.js tests/multicam-model.test.js tests/project-media-model.test.js` -> exit 0.
- `node --test tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js` -> exit 0, 329/329 pass.

## Defect discovery

The direct hard-bound probe supplied 14 operations (13 keep anchors plus one valid removal). The pre-fix planner returned `{ "operations": 14, "valid": true, "confirmationEnabled": true }`. The added regression then failed with exit 1 because no `AUTO_EDIT_TOO_MANY_ACTIONS` exception was raised. Exact RED output is preserved in `red-hard-action-bound.tap`.

