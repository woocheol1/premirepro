# Todo 7 executor DoneClaim — visual-QA repair

Implementation status: **complete for the Todo 7 HTML/CSS/harness boundary**. Independent visual-oracle approval is deliberately not claimed; the repaired exact-size and responsive artifacts are ready for that review.

The current authoritative evidence is `revision/final/`. It supersedes the earlier `fresh-after-task4/` green claims while retaining the earlier directories as TDD history.

## Delivered repair

- `.auto-edit-scroll-body` is now the single intrinsic vertical scroll owner. The active root and workspace use bounded `minmax(0, 1fr)` rows, the workflow uses `max-content` implicit rows, cards no longer clip descendants, and the operation list no longer creates a competing nested scroll range.
- The fail-closed harness checks content extent versus scroll range, every overflow ancestor, programmatic scroll/focus visibility for all visible required controls, all five track locks, Korean footer visual lines, long-warning visibility/hash distinction, and the exact reference viewport.
- Korean footer copy is shorter and uses `word-break: keep-all` with normal wrapping. All minimum/default states record natural measured line groups with zero known semantic orphans.
- The wide state now has five inline metrics plus a keep/remove/move distribution, a full-width 48px proposal command, five video/audio lanes, five inline-SVG lock controls, eight ruler labels, two SVG waveform lanes, and denser keep/remove/move/cut intervals.
- The layout matrix retains 360x520, 420x760, 971x1628, 420x520, and 971x620 and adds seven exact `971x1619` reference-size states.

## Frozen current-tree inputs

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

Every final PNG is newer than all eight frozen inputs.

## RED-to-GREEN proof

| Scenario | Exact invocation | Binary observable | Artifact |
|---|---|---|---|
| Static regression RED | `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/revision/red/ui-contract.tap tests/auto-edit-ui-contract.test.js` | exit `1`; 4/6 passed, 2/6 failed for the missing bounded-row/fidelity contracts | `revision/red/ui-contract.tap` |
| Browser fail-closed RED on old CSS | `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/red/layout-current-css` | exit `1` at 360x520 with `contentExceeds=true`, `scrollRange=0`, and clipped/excess panel ancestors | `revision/red/layout-current-css/harness-summary.json` |
| Final UI contract | `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/revision/final/ui-contract.tap tests/auto-edit-ui-contract.test.js` | exit `0`; 6/6 passed | `revision/final/ui-contract.tap` |
| Final combined freeze | `node --test --test-reporter=tap --test-reporter-destination=.omo/evidence/openmontage-auto-edit/task-7/revision/final/combined-regressions.tap tests/auto-edit-ui-contract.test.js tests/auto-edit-host-snapshot.test.js tests/ai-edit-panel.test.js tests/panel-regressions.test.js tests/silence-removal-dom-refresh.test.js` | exit `0`; 358/358 passed; 0 failed/skipped | `revision/final/combined-regressions.tap` |
| Final layout/state matrix | `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/final/layout` | exit `0`; 34/34 captures; 34/34 zero clipping violations; 18/18 overflowing layouts have positive scroll range (minimum 679px); Korean orphans 0; long-warning differs at 360/420; browser errors 0 | `revision/final/layout/harness-summary.json`, `layout-checks.json`, `screenshot-index.json` |
| Final preview/apply | `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/revision/final/preview-apply` | exit `0`; 2/2 captures; `fast`; explicit confirm; matching plan/result; 3/3 operations; original preserved; browser errors 0 | `revision/final/preview-apply/harness-summary.json`, `preview-apply-comparison.json` |

## Artifact audit and inspection

- Independent revalidation found 36/36 valid, indexed, non-stale PNGs across six exact dimensions; seven captures are exactly 971x1619.
- Same-size reference diff now reports `dimensionsMatch=true` and `alphaChannelIntact=true`. The raw global score remains 0/100 because the reference raster and TF Agent shell/token implementation differ broadly; it is recorded for meaningful dimensional comparison, not treated as self-approval.
- Executor directly inspected final minimum preview/success/long-warning, default preview, short-wide preview, exact 971x1619 populated preview, and confirmation modal captures. Required content is live DOM, responsive warning evidence is visible, and no Korean footer orphan reappeared.
- Syntax, in-memory Python compile, Python no-excuse rules, `basedpyright --level error`, scoped `git diff --check`, and the empty `dist` guard all exited 0. The harness is 223 pure lines, so the next substantive expansion should split fixture and geometry-probe responsibilities before the 250-line ceiling.
- No stage, commit, distribution artifact, external message, or unrelated-tab change was made for this repair.

The exact source binding, criterion matrix, artifact hashes, and diagnostic details are in `revision/final/verification.md`.

## Korean eojeol revision

The former visual blocker is repaired in `revision/korean-fix/`. The scoped sequence copy and instruction textarea preserve Korean eojeols while retaining safe long-input behavior. The harness now checks every visible Korean whitespace-delimited token across all DOM text nodes and textarea mirrors in all 34 layout states. The final matrix is 34/34 with zero Korean splits, zero clipping violations, zero horizontal overflow, and positive scroll range for every overflowing state; preview/apply is 2/2. See `revision/korean-fix/verification.md` and its `layout/`, `preview-apply/`, `combined-regressions.tap`, and `exact-size-diff.json` artifacts.
