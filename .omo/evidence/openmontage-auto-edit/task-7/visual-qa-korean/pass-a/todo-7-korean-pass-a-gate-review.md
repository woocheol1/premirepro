# Todo 7 Korean-fix Adversarial Verification / Visual QA Pass A

## Recommendation

- `recommendation`: **APPROVE**
- `AdversarialVerify`: **confirmed**
- `VISUAL QA PASS A`: **PASS**
- `confidence`: **HIGH**
- `blockers`: **[]**
- Review date: 2026-08-02 Asia/Seoul
- Attempt resolution: `omo ulw-loop status --json` was attempted and the executable is unavailable. The report therefore uses the repository fallback inside the user-authorized `task-7/visual-qa-korean/pass-a` evidence root.

## Original intent

Translate the image-generated Auto Edit concept into a real, repository-token-driven, responsive `#autoEditDetail` HTML/CSS surface. Preserve the current-active-sequence-only hierarchy, five metrics and distribution, Korean instruction input, three strategies, full-width proposal action, five-lane live timeline, warning/durations/original-preserved material, explicit cancel-first confirmation, sticky apply footer, accessible busy/error/recovery/stopping/success states, IME behavior, and reduced motion. The 360x520, 420x760, 971-wide, and short-height layouts must remain operational with one bounded scroll owner. The product must not render or ship the concept bitmap, add a framework, expose caption/transcript UI, or alter unrelated tabs.

## Desired outcome

Every required control and content region remains reachable at all contracted viewports; overflow is owned only by `.auto-edit-scroll-body`; the sticky footer stays visible; no overflow ancestor clips a required target; and every visible whitespace-delimited Korean eojeol, including textarea value/placeholder, footer, warnings, buttons, labels, and modal copy, remains on one rendered line. The browser harness must reject the historical clipping and Korean-breaking regressions instead of returning a misleading success.

## User outcome review

The current Korean-fix artifact satisfies the requested outcome. All 34 layout captures and both preview/apply captures are current, valid PNGs and byte-identical to fresh verifier reruns. The former zero-scroll/clipping defect is gone: all 18 overflowing narrow/default/short cases have positive scroll range and every required target can be scrolled, focused, and checked against all overflow ancestors. The former Korean defect is gone: the shipped 34-state harness matrix records zero eojeol splits, and an independent Range-rect audit across the exact 36 requested rendered cases checked 6,956 Korean words across normal DOM text, textarea values and the visible placeholder, modal copy, warnings, footer, buttons, and labels with zero splits.

The surface is live DOM, not a bitmap. It uses five metrics, repository tokens, three native radios, live SVG locks/waveforms, five track lanes, eight ruler labels, keep/remove/move/cut intervals, and an explicit modal/apply footer. The generated concept is followed as information architecture and is intentionally adapted to the TF Agent shell; the exact-size global raster score is 0/100, which is not a failure because Todo 7 explicitly says not to copy pixels blindly.

## Criterion results

| Criterion | Result | Evidence |
|---|---|---|
| `T7-RESPONSIVE-SCROLL` | PASS | `revision/korean-fix/layout/layout-checks.json`: 34 checks, overflow violations 0, clipping violations 0, content-without-scroll violations 0. Minimum 360x520: 6/6 overflowing states with ranges 1383-1704px; default 420x760: 10/10 with ranges 1127-1421px; short 420x520: 1485px; short-wide 971x620: 679px. |
| `T7-KOREAN-TYPOGRAPHY` | PASS | `revision/korean-fix/layout/layout-checks.json`: `korean_word_splits=[]` for 34/34. Independent 36-case Range-rect probe: 6,956 Korean words, zero split cases, including `#autoEditInstructionInput` value/placeholder, `#autoEditWarningText`, footer, modal, buttons, and labels. |
| `T7-LONG-WARNING` | PASS | Minimum/default preview and long-warning hashes differ; warning targets scroll/focus without clipping. Directly inspected `layout-long-warning-{minimum-360x520,default-420x760,reference-971x1619}.png`. |
| `T7-MODAL-FOCUS-IME` | PASS | Fresh `interaction-checks.json`: cancel-first focus, backward and forward trap, Escape close, focus return; IME remains `0 / 300` during composition and becomes `2 / 300` after `compositionend` with value preserved. |
| `T7-REDUCED-MOTION` | PASS | Computed reduced-motion browser probe over 132 scoped elements: transition `1e-05s`, animation `1e-05s`, iteration count `1`, scroll behavior `auto`; source rule at `client/styles.css:8508`. |
| `T7-STATES` | PASS | Fresh layout/state matrix and computed control probe reproduce empty, loading, analyzed, preview, error, recovery, applying, stopping, success, long-warning, and host-unavailable semantics. Loading exposes cancel; error/recovery/host-unavailable expose retry; applying exposes enabled stop; stopping exposes disabled stop; apply is enabled only for preview/long-warning. |
| `T7-REAL-DOM-TOKEN-SCOPE` | PASS | Auto Edit markup contains 0 `img`, 0 canvas, 0 background image, and 0 URL. Scoped CSS block has 0 raw hex/RGB literals, 0 URLs/background images, and 109 token references. Runtime concept references under `client/`: 0. |
| `T7-HARNESS-FAIL-CLOSED` | PASS | Clipping mutant exited 1 with overflow-ancestor violations; Korean `break-all` mutant exited 1 with concrete eojeol splits on the first 360x520 capture. Both summaries say `passed:false`, `screenshots:0`, `serverStopped:true`. |
| `T7-CURRENT-TREE-GREEN` | PASS | UI contract 6/6; exact combined suite 400/400; layout 34/34 twice; preview/apply 2/2; syntax, basedpyright, no-excuse, and scoped diff checks all exit 0. |
| `T7-EVIDENCE-FRESHNESS` | PASS | Both authoritative indexes independently validate 36/36 signatures, dimensions, byte counts, and SHA-256 values. All captures are newer than every current bound source/test input. Fresh layout and preview/apply hashes differ from authoritative by 0; repeated layout differs by 0. |

## Current-tree hash binding

| Input | SHA-256 |
|---|---|
| `client/index.html` | `746dc8e24069f5a544fa7cedafbf3b10342fc93500ffceccd22d6d55e6263a42` |
| `client/styles.css` | `4c374e7f3c0528b732cb65c8639ff7255c10ba802a5b822b7ef815f5103b575a` |
| `client/index.js` | `2b62ee475e3574ca83542b502ef9d41bad32f696c31be206d3fb159828105676` |
| `DESIGN.md` | `0ba8c38073d832eef731db7bd3bff13164fb6090b64fcecd923471e840e90b5c` |
| `tests/ai-edit-panel.test.js` | `3ec15643696e9115e7e4fe68c5d4318f1fe18d11e3123896497c14eb6d4700da` |
| `tests/auto-edit-host-snapshot.test.js` | `b945c45ae3f1a128353921db6ae2b4454e6d636e7955f364b1830fad6e100aaf` |
| `tests/auto-edit-ui-contract.test.js` | `3fac3c4e2a0af8f2d401146b981b18ef0a508cb5324c24f63d5653511cbe47e4` |
| `tests/auto_edit_ui_harness.py` | `a7e16c2aef407f4872d80e263c3a1295ee6e25befe19e9b7ee6d4ec686af455c` |

Input hash drift across the review was 0. `git status --short -- dist` remained empty. No product, test, git, or distribution file was changed by this verifier.

## Fresh reproduced commands

- `node --test --test-reporter=tap --test-reporter-destination=.../verifier-ui-contract.tap tests/auto-edit-ui-contract.test.js` -> exit 0, 6/6.
- Exact combined command over `tests/auto-edit-ui-contract.test.js`, `tests/auto-edit-host-snapshot.test.js`, `tests/ai-edit-panel.test.js`, `tests/panel-regressions.test.js`, and `tests/silence-removal-dom-refresh.test.js` -> exit 0, 400/400, 0 failed/cancelled/skipped.
- `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .../verifier-layout` -> exit 0, 34/34.
- Repeated layout command to `.../verifier-layout-repeat` -> exit 0, 34/34; 34/34 screenshot hashes identical to the first run.
- `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .../verifier-preview-apply` -> exit 0, 2/2; strategy `fast`, explicit confirm action, matching `fixture-plan-v1`, 3/3 fixture operations, browser errors 0.
- `uv run --with basedpyright --with 'typer>=0.12,<1' --with 'playwright>=1.40' basedpyright --level error tests/auto_edit_ui_harness.py` -> 0 errors/warnings/notes.
- Programming no-excuse checker -> no violations; harness pure LOC 241, within the 200-250 warning band.
- `node --check` for the two related JS tests, Python syntax through the executed uv environment, scoped `git diff --check`, and `git status --short -- dist` -> pass/empty.
- Exact-size `image-diff` -> exit 0; `dimensionsMatch=true`, `alphaChannelIntact=true`, global similarity 0/100 (expected non-pixel adaptation, not used as approval evidence).

## Adversarial classes

- `historical-scroll`: confirmed fixed at 360x520, 420x760, 420x520, and 971x620.
- `ancestor-clipping`: confirmed fixed for scan, textarea, three strategies, proposal, preview, operations, warning, durations, preserved status, retry/cancel/stop/apply, and five locks.
- `Korean-eojeol`: confirmed fixed across all 36 current rendered cases and 6,956 independently measured Korean words.
- `false-positive`: the clipping and general Korean mutants both fail nonzero with named observations. The current textarea placeholder is independently clean; the stock harness mirrors textarea values rather than the placeholder, so the independent verifier supplied that current-state coverage.
- `stale`: 0/36 stale authoritative PNGs; 0 index/hash/signature/dimension mismatches.
- `misleading-success/nonzero`: both mutant summaries agree with their exit 1 result; success summaries agree with exit 0 and capture counts. The exact combined TAP count is 400/400.
- `repeat/flaky`: two complete layout runs are byte-identical for all 34 PNGs.
- `dirty-worktree`: relevant input hashes remain unchanged, pre-existing dirty attribution remains intact, and `dist` is unchanged.
- `timeout`: layout runs complete in about 25 seconds and preview/apply in about 4.4 seconds, within the verifier's bounded waits; no hang was observed.
- `cancel`: forced Ctrl+C produced exit 1 and left no matching harness process. Playwright emitted pending-task/target-closed cleanup warnings and the interrupted harness did not write a terminal summary; this is a cancellation-evidence NOTE, not a Todo 7 product criterion failure.

## Direct remove-ai-slops / programming pass

- The six UI contract tests include deletion/absence assertions for the removed sequence picker, caption/transcript copy, obsolete marker modes, and runtime concept PNG. They are deletion-oriented, but each maps directly to an explicit Todo 7 criterion and is not excessive.
- Some contract assertions mirror CSS properties and harness source tokens. They are maintenance-coupled and cannot prove computed layout alone; the real browser geometry/Range probes supply the behavioral proof.
- The preview/apply fixture pre-fills `originalPreserved=true` and later asserts it. That is tautological as evidence of a real host transaction, but it is acceptable only as Todo 7 visual-state evidence and is not used here to approve Todo 8.
- The 36-image matrix is the complete requested state/viewport set, not excessive sampling.
- No prompt/prose pin, deletion-only test without a stated criterion, bitmap fake, unnecessary production parser/normalizer, speculative extraction, dead visual abstraction, or gratuitous animation was found.
- `tests/auto_edit_ui_harness.py` is 241 pure LOC, in the programming warning band but below the 250-LOC defect threshold. Its large embedded JavaScript remains a maintenance NOTE.
- The prior Pass B report explicitly records the same `remove-ai-slops`/`programming` perspectives: deletion-only tests, implementation mirroring, tautological preset success, bitmap substitution, parser/normalizer checks, and report coverage. It predates the Korean repair; this review's direct current-tree pass is authoritative.

## Visual inspection inventory

All 36 authoritative PNGs were inspected through six verifier contact sheets, with critical originals opened at full resolution:

- `contact-minimum-7.png`: seven 360x520 states.
- `contact-default-states-11.png`: seven 420x760 workflow states plus loading/error/recovery/stopping.
- `contact-concept-7.png`: seven 971x1628 states.
- `contact-reference-7.png`: seven exact 971x1619 states.
- `contact-short-2.png`: 420x520 and 971x620 preview states.
- `contact-preview-apply-2.png`: confirmation and success.
- Full-resolution spot checks: all three long-warning breakpoints, minimum preview/host-unavailable/applying, confirmation modal, success, and the original concept image.

No black/missing compositor regions, invalid alpha, clipped primary action, horizontal overflow, Korean intra-eojeol break, tofu, broken focus treatment, bitmap substitution, or missing required state was observed.

## Checked artifact paths

- `AGENTS.md`
- `DESIGN.md`
- `design-qa.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` Todo 7 and success criteria
- `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`
- `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-7/dirty-attribution.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa/pass-a/pass-a-report.md`
- `.omo/evidence/openmontage-auto-edit-task-7-final-pass-a-gate-review.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-a/todo-7-pass-a-final-gate-review.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-b/todo-7-gate-review.md`
- Every file under `.omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/layout/`
- Every file under `.omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/preview-apply/`
- `revision/korean-fix/combined-regressions.tap`, `exact-size-diff.json`, and `verification.md`
- `client/index.html:205`, `client/styles.css:7477`, current related IME/controller code in `client/index.js`
- All of `tests/auto-edit-ui-contract.test.js` and `tests/auto_edit_ui_harness.py`; directly related assertions in `tests/ai-edit-panel.test.js`
- Fresh verifier output under this report's directory.

## Exact evidence gaps / notes

1. The DoneClaim's main frozen hash table describes `revision/final/`, before the Korean repair. Its appended Korean-fix section points to the right authoritative directory but does not restate updated hashes. The current binding above and byte-identical fresh reruns close the verification gap; this is not a failed Todo 7 criterion.
2. The stock harness mirrors textarea values, not the visible empty placeholder. The independent 36-case Range-mirror probe includes the current placeholder and found no split. A future placeholder-only regression would benefit from moving that check into the persisted harness.
3. Forced external cancellation exits nonzero and cleans the process, but it does not persist `harness-summary.json` and emits Playwright cleanup warnings. Graceful external-interrupt receipts are not a stated Todo 7 success criterion.
4. Preview/apply's `originalPreserved=true` remains a preset fixture value. It proves the Todo 7 visual state only, not a real Todo 8 host transaction.
5. No revised post-Korean-fix standalone code-review artifact exists. The prior report has explicit skill-perspective coverage and this report performs the required current direct pass; report staleness is not tied to a Todo 7 success criterion.

## Terminal verdicts

`AdversarialVerify: confirmed`

`VISUAL QA PASS A: PASS`

All 36 current artifacts pass. There are no criterion-linked blockers.
