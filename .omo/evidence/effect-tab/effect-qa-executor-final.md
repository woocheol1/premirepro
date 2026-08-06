# Effects-tab final manual QA executor report

- Date: 2026-08-05 (Asia/Seoul)
- Scope: current uncommitted Effects-tab tree in `F:\CursorDevelopment\app\premirepro`.
- Method: read-only audit of existing real-Premiere/browser artifacts plus independent local test reruns. No Premiere project state or production/test source was changed.
- Exact scope fingerprint audited this turn: `3b1fdad4a07a51176172fdf13ff67888893a5805d86cd0e164a554be39a81002`.
- Overall verdict for this fingerprint: **PASS**.

This document is the requested `manualQa` matrix.

The prior report contents remain the historical artifact trail. The latest refresh below is authoritative for the exact `3b1fd...` tree; current behavioral tests cover mismatched valid QE clips, stale stable host references, synthetic catalog reorder, and partial target outcomes, and all pass.

## Latest 3b1fd refresh

### surfaceEvidence

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| EFX-3B1-MANIFEST | Ordered 15-file source identity | Local filesystem | PowerShell equivalent of `printf '%s\\n' <ordered files> | while read file; do sha256sum "$file"; done | sha256sum`, using Git-Bash `sha256sum` star-format (`hash *path`) and a final newline | PASS; recomputed `3b1fdad4a07a51176172fdf13ff67888893a5805d86cd0e164a554be39a81002` | A-3B1-MANIFEST, A-3B1-LEDGER |
| EFX-3B1-FOCUSED | Effects contracts, host catalog, safety, preview | Node test runner | `node --test tests/effect-tab-contract.test.js tests/effect-host-catalog.test.js tests/effect-palette-safety.test.js tests/effect-tab-preview-contract.test.js tests/dev-preview.test.js` | PASS (32/32; 0 failed, 0 skipped) | A-3B1-FOCUSED |
| EFX-3B1-HOST | Premiere effect host behavior | Node test runner | `node --test --test-name-pattern='Premiere effect host' tests/ai-edit-panel.test.js` | PASS (20/20) | A-3B1-HOST |
| EFX-3B1-ADVERSARIAL | Host identity and selected-clip safety | Node test runner | `node --test --test-name-pattern='stale stable hostRef|index-backed video catalog|index-backed audio catalog|overlapping or untimed QE clip|no-selection|different valid QE' tests/effect-host-catalog.test.js tests/effect-palette-safety.test.js tests/ai-edit-panel.test.js` | PASS (7/7; wrong effect/clip apply calls remain zero) | A-3B1-ADVERSARIAL |
| EFX-3B1-STATIC | Syntax and whitespace integrity | Node/ Git diff | `node --check` on effect fixtures/contracts plus `git diff --check -- <15-file scope>` | PASS; all checks exit zero (line-ending warnings only) | A-3B1-STATIC |
| EFX-3B1-REAL | Installed/source host identity and real Premiere workflow | Adobe Premiere Pro 2025 | Audited action-log entry 18 and its exact screenshot set after full TF Agent close/reopen | PASS; host source/installed SHA-256 both `8e61f9cb4cde8407a438ec276203bd510abecb875a8390b4451fb7eeaaca42dc`; 370 ready / 120 presets; localized Lumetri apply, Effect Controls, immediate Undo, no-selection error, Paste picker | A-3B1-REAL-LOG, A-3B1-REAL-SCREENSHOTS |

### adversarialCases

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| EFX-3B1-A1 | Host identity | stale stable hostRef | No name fallback may apply a different duplicate effect | PASS | A-3B1-ADVERSARIAL |
| EFX-3B1-A2 | Host identity | synthetic video catalog reorder | Changed list candidate is rejected; no effect mutation | PASS | A-3B1-ADVERSARIAL |
| EFX-3B1-A3 | Host identity | synthetic audio catalog reorder | Changed list candidate is rejected; no effect mutation | PASS | A-3B1-ADVERSARIAL |
| EFX-3B1-A4 | Clip targeting | overlapping-but-different QE video/audio clip | Different QE clip receives zero apply calls; missing timing also fails closed | PASS | A-3B1-ADVERSARIAL |
| EFX-3B1-A5 | Selection safety | no selected clip | Concrete no-selection error and no fake success | PASS | A-3B1-HOST, A-3B1-REAL-SCREENSHOTS |
| EFX-3B1-A6 | Result honesty | partial single/batch target outcomes | Partial state, skipped count, warning, and log remain visible | PASS | A-3B1-FOCUSED |

### artifactRefs

| id | kind | description | path |
|---|---|---|---|
| A-3B1-MANIFEST | log | Exact ordered `sha256sum` manifest lines and recomputed fingerprint | `.omo/evidence/effect-tab/qa-executor-3b1fd-manifest-lines.txt`, `.omo/evidence/effect-tab/qa-executor-3b1fd-manifest-rerun.txt` |
| A-3B1-LEDGER | markdown | Current 15-file hash ledger, host installed/source match, and verdict | `.omo/evidence/effect-tab/qa-executor-3b1fd-fingerprint-ledger.md` |
| A-3B1-FOCUSED | log | Focused Effects/host/safety/preview/dev-preview suite | `.omo/evidence/effect-tab/qa-executor-3b1fd-focused-rerun.txt` |
| A-3B1-HOST | log | Premiere effect host pattern rerun | `.omo/evidence/effect-tab/qa-executor-3b1fd-host-rerun.txt` |
| A-3B1-ADVERSARIAL | log | Stale-reference, reorder, mismatched clip, and no-selection rerun | `.omo/evidence/effect-tab/qa-executor-3b1fd-adversarial-rerun.txt` |
| A-3B1-STATIC | log | Syntax and `git diff --check` receipt | `.omo/evidence/effect-tab/qa-executor-3b1fd-static-rerun.txt` |
| A-3B1-REAL-LOG | markdown | Real-Premiere entry 18 recording exact host hash, 370/120 catalog, apply/undo/no-selection/Paste | `.omo/evidence/effect-tab/c001-premiere-happy/action-log.md:36` |
| A-3B1-REAL-SCREENSHOTS | screenshots | Non-empty JPEG/JFIF catalog, search, apply, Effect Controls, undo, no-selection, Paste captures | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-effects-loaded.jpg`, `current-tree-search-lumetri-color.jpg`, `current-tree-apply-success.jpg`, `current-tree-effect-controls-lumetri.jpg`, `current-tree-effect-undone.jpg`, `current-tree-no-selection-error.jpg`, `current-tree-paste-regression.jpg` |

## surfaceEvidence

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| EFX-REAL-CATALOG | Effects catalog/tab placement | Adobe Premiere Pro 2025 capture | Existing QA flow reopened the installed CEP panel, selected Effects directly above Paste, refreshed the live QE catalog; independently inspected `current-tree-effects-loaded.jpg` and `current-tree-effects-loaded-after-row-fix.jpg` | PASS | A-REAL-LOG, A-REAL-CATALOG, A-REAL-CATALOG-FINAL |
| EFX-REAL-SEARCH | English-to-localized search | Adobe Premiere Pro 2025 capture | Existing QA flow entered `Lumetri Color`; independently inspected the captured one-result localized `Lumetri` row and selected clip filename | PASS | A-REAL-LOG, A-REAL-SEARCH |
| EFX-REAL-APPLY | Apply selected video effect / Effect Controls | Adobe Premiere Pro 2025 capture | Existing QA flow selected `20260703_1654360037.mp4`, applied Lumetri, then inspected Premiere Effect Controls; captures are non-empty JPEG/JFIF | PASS | A-REAL-LOG, A-REAL-APPLY, A-REAL-CONTROLS |
| EFX-REAL-UNDO | Reversible mutation cleanup | Adobe Premiere Pro 2025 capture | Existing QA flow pressed Ctrl+Z immediately after apply; independently inspected the post-undo Effect Controls capture with Lumetri component absent | PASS | A-REAL-LOG, A-REAL-UNDO |
| EFX-REAL-NOSEL | No-selection safety | Adobe Premiere Pro 2025 capture | Existing QA flow cleared timeline selection, refreshed target, attempted apply, and captured concrete no-selected-video error with no success state | PASS | A-REAL-LOG, A-REAL-NOSEL |
| EFX-REAL-PASTE | Adjacent Paste regression | Adobe Premiere Pro 2025 capture | Existing QA flow opened Paste below Effects; independently inspected populated recent-screenshot picker capture | PASS | A-REAL-LOG, A-REAL-PASTE |
| EFX-BROWSER-375 | Long labels, scrolling, no horizontal overflow | Real Google Chrome browser-client at `http://127.0.0.1:4179/index.html?effectQa=1`, viewport 375x820 | Existing post-CSS-fix run opened Effects, awaited 37 rows, captured before/after PNGs, wheel-scrolled 600px, and recorded DOM geometry; current action JSON reports row growth, `scrollTop` 0→600, equal body/document widths, and zero page errors | PASS | A-375-ACTIONS, A-375-BEFORE, A-375-AFTER, A-375-ERRORS |
| EFX-BROWSER-WIDE | Responsive Effects surface | Real Google Chrome browser-client, 768x900 and 1280x900 | Existing final browser action run opened Effects at both viewports and asserted outer/iframe width plus Effects-before-Paste ordering | PASS | A-BROWSER-FINAL-ACTIONS, A-BROWSER-FINAL-ERRORS |
| EFX-CSS-HASH | Current CSS/source identity | Local filesystem SHA-256 check | Computed current hashes for production files and compared to post-fix browser evidence hashes | PASS | A-HASH-CHECK |
| EFX-FOCUSED-RERUN | Effect contracts, safety, preview fixture | Node test runner | `node --test tests/effect-tab-contract.test.js tests/effect-host-catalog.test.js tests/effect-palette-safety.test.js tests/effect-tab-preview-contract.test.js tests/dev-preview.test.js` | PASS (29/29 on exact fingerprint) | A-FP-FOCUSED-RERUN |
| EFX-EFFECT-SUITE | All effect-specific contracts | Node test runner | Same explicit effect contract command above (PowerShell-safe explicit file list) | PASS (29/29) | A-FP-FOCUSED-RERUN |
| EFX-HOST-RERUN | Premiere effect host behavior | Node test runner | `node --test --test-name-pattern='Premiere effect host' tests/ai-edit-panel.test.js` | PASS (20/20 on exact fingerprint) | A-FP-HOST-RERUN |
| EFX-FINGERPRINT-HOST | Current-tree host identity/result paths | Node test runner | `node --test --test-name-pattern='Premiere effect host' tests/ai-edit-panel.test.js` on scope fingerprint `de8f231c4901e01b51ddcf72cd39506bb3afaba6b4d91fea1f0c76881c95c93a` | PASS (20/20; includes no-selection, QE mapping failure, no-op, runtime-only catalog diagnostics) | A-FP-HOST-RERUN |
| EFX-FINGERPRINT-PALETTE | Current-tree palette safety/partial outcomes | Node test runner | `node --test tests/effect-palette-safety.test.js` as part of the focused command on scope fingerprint `de8f231c4901e01b51ddcf72cd39506bb3afaba6b4d91fea1f0c76881c95c93a` | PASS (partial single/batch outcomes, stale hostRef, mismatched video/audio QE clips, no-selection and keyboard safety) | A-FP-FOCUSED-RERUN |
| EFX-FINGERPRINT-MANIFEST | Exact scope identity/evidence ledger | Local SHA-256 manifest check | Compare current production/test hashes to the supplied ordered scope fingerprint and record the fingerprint verbatim | PASS; all current hashes recorded in A-FP-LEDGER | A-FP-LEDGER |
| EFX-PANEL-REGRESSION | Adjacent panel baseline | Node test runner | `node --test tests/panel-regressions.test.js` on the exact fingerprint | PASS for regression criterion: 235 total / 230 pass / same 5 known subtitle/TTS failures; no Effects/Paste failure | A-FP-PANEL-RERUN |
| EFX-PREVIEW-VALIDATE | Safe dev-preview launch | PowerShell local validation | `./start-dev-preview.ps1 -ValidateOnly -NoBrowser` | PASS | A-PREVIEW-VALIDATE |

## adversarialCases

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| EFX-A1 | Catalog safety | empty/fallback runtime | No invented static rows; runtime-unavailable diagnostics are explicit | PASS | A-FP-FOCUSED-RERUN, A-FP-HOST-RERUN |
| EFX-A2 | Identity safety | duplicate localized labels | Distinct stable host identities remain separate and selected identity is applied | PASS | A-FP-FOCUSED-RERUN, A-FP-HOST-RERUN |
| EFX-A2B | Identity safety | stale stable hostRef with duplicate localized names | Name fallback must not apply a different duplicate effect | PASS | A-FP-FOCUSED-RERUN |
| EFX-A2C | Selection safety | different valid QE video clip at selected index | The different QE clip receives zero apply calls and no mutation | PASS | A-FP-FOCUSED-RERUN |
| EFX-A2D | Selection safety | different valid QE audio clip at selected index | The different QE clip receives zero apply calls and no mutation | PASS | A-FP-FOCUSED-RERUN |
| EFX-A3 | Search robustness | whitespace + mixed-case / English descriptor | Query trimming/case normalization and localized descriptor matching return the intended row | PASS | A-FP-FOCUSED-RERUN, A-REAL-SEARCH |
| EFX-A4 | Unsupported capability | preset apply | Unsupported preset is labeled/manual-only, disabled, and never sent to apply | PASS | A-FP-FOCUSED-RERUN, A-375-FILM |
| EFX-A5 | Selection safety | no selected timeline clip | Apply fails closed with concrete selection error and no fake success | PASS | A-REAL-NOSEL, A-FP-FOCUSED-RERUN |
| EFX-A5B | Result honesty | one successful and one skipped target | Palette surfaces partial completion, skip count, warning, and per-effect log | PASS | A-FP-FOCUSED-RERUN |
| EFX-A5C | Result honesty | mixed batch target outcome | Batch summary/log retains skipped targets and partial status | PASS | A-FP-FOCUSED-RERUN |
| EFX-A6 | Responsive layout | long content at 375px | Long row grows around wrapped text; action button and next row do not overlap | PASS | A-375-ACTIONS, A-375-BEFORE |
| EFX-A7 | Responsive layout | populated-list scroll | Expanded 37-row list remains vertically scrollable and wheel changes scrollTop | PASS | A-375-ACTIONS, A-375-AFTER |
| EFX-A8 | Overflow/error surface | narrow browser viewport | Body/document/list widths equal viewport; browser console error/warning capture is empty | PASS | A-375-ACTIONS, A-375-ERRORS |
| EFX-A9 | Workflow isolation | Effects → Paste → Silence | Effects does not leave stale iframe/overlay state; Paste opens and adjacent Silence remains usable | PASS | A-C3-ACTIONS, A-C3-PASTE, A-C3-SILENCE, A-C3-PAGEERR |
| EFX-A10 | Keyboard safety | focused controls + Tab/Enter | Native control navigation is not hijacked and no unintended effect apply occurs | PASS | A-FP-FOCUSED-RERUN |
| EFX-A11 | Evidence identity | stale pre-fix CSS digest | Current source must match the post-fix CSS digest used by latest browser evidence | PASS with note: current hash matches post-fix `a9e6...`; stale `42b133...` appears in superseded/summary artifacts only | A-HASH-CHECK, A-375-ACTIONS |

## artifactRefs

| id | kind | description | path |
|---|---|---|---|
| A-REAL-LOG | markdown | Real-Premiere action log, including catalog counts, search, apply, undo, no-selection, Paste, and final installed hashes | `.omo/evidence/effect-tab/c001-premiere-happy/action-log.md` |
| A-REAL-CATALOG | screenshot | Real-Premiere live Effects catalog, 370 ready items / 120 presets, Effects directly above Paste | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-effects-loaded.jpg` |
| A-REAL-CATALOG-FINAL | screenshot | Final installed CSS reload with live catalog | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-effects-loaded-after-row-fix.jpg` |
| A-REAL-SEARCH | screenshot | `Lumetri Color` query resolving to localized Lumetri row and selected clip | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-search-lumetri-color.jpg` |
| A-REAL-APPLY | screenshot | Concrete successful effect-apply feedback | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-apply-success.jpg` |
| A-REAL-CONTROLS | screenshot | Premiere Effect Controls showing Lumetri component/groups | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-effect-controls-lumetri.jpg` |
| A-REAL-UNDO | screenshot | Effect Controls after immediate Ctrl+Z with Lumetri absent | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-effect-undone.jpg` |
| A-REAL-NOSEL | screenshot | Concrete no-selection error and no fake apply success | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-no-selection-error.jpg` |
| A-REAL-PASTE | screenshot | Existing populated recent-screenshot Paste picker | `.omo/evidence/effect-tab/c001-premiere-happy/current-tree-paste-regression.jpg` |
| A-375-ACTIONS | json | Post-CSS-fix 37-row geometry, scroll, overflow, source hashes, and zero page errors | `.omo/evidence/effect-tab/c002-edge/after-fix-visual-actions.json` |
| A-375-BEFORE | screenshot | 375px post-fix long-label capture | `.omo/evidence/effect-tab/c002-edge/after-fix-expanded-before-375.png` |
| A-375-AFTER | screenshot | 375px post-fix after-scroll populated-list capture | `.omo/evidence/effect-tab/c002-edge/after-fix-expanded-after-375.png` |
| A-375-ERRORS | json | Post-fix browser error/warning capture (empty) | `.omo/evidence/effect-tab/c002-edge/after-fix-page-errors.json` |
| A-375-FILM | screenshot | Unsupported Film Look preset marked manual-only | `.omo/evidence/effect-tab/c002-edge/film-look-manual-375-final.png` |
| A-BROWSER-FINAL-ACTIONS | json | Final 375/768/1280 action and viewport assertions | `.omo/evidence/effect-tab/c002-edge/final-browser-actions.json` |
| A-BROWSER-FINAL-ERRORS | json | Final browser console error/warning capture (empty) | `.omo/evidence/effect-tab/c002-edge/final-page-errors.json` |
| A-C3-ACTIONS | json | Effects-to-adjacent-workflow regression actions | `.omo/evidence/effect-tab/c003-regression/final-browser-actions.json` |
| A-C3-PASTE | screenshot | Paste modal in adjacent workflow regression | `.omo/evidence/effect-tab/c003-regression/paste-modal-open-375.png` |
| A-C3-SILENCE | screenshot | Final direct Effects→Silence state | `.omo/evidence/effect-tab/c003-regression/silence-active-375-final.png` |
| A-C3-PAGEERR | json | Adjacent-workflow browser errors (empty) | `.omo/evidence/effect-tab/c003-regression/final-page-errors.json` |
| A-FOCUSED-RERUN | log | Independent focused rerun, 24/24 passed | `.omo/evidence/effect-tab/qa-executor-focused-rerun.txt` |
| A-EFFECT-SUITE | log | Independent all-effect test rerun, 22/22 passed | `.omo/evidence/effect-tab/qa-executor-effect-suite-rerun.txt` |
| A-HOST-RERUN | log | Independent Premiere-effect host rerun, 20/20 passed | `.omo/evidence/effect-tab/qa-executor-ai-edit-host-rerun.txt` |
| A-FP-FOCUSED-RERUN | log | Exact-fingerprint focused contract/safety/preview rerun, 29/29 passed; includes partial outcomes, stale hostRef, mismatched valid video/audio QE clips, and no-selection | `.omo/evidence/effect-tab/qa-executor-final-fingerprint-focused-rerun.txt` |
| A-FP-HOST-RERUN | log | Exact-fingerprint Premiere-effect host rerun, 20/20 passed | `.omo/evidence/effect-tab/qa-executor-final-fingerprint-host-rerun.txt` |
| A-FP-STATIC-RERUN | log | Exact-fingerprint syntax and diff-check receipt, all zero | `.omo/evidence/effect-tab/qa-executor-final-fingerprint-static-rerun.txt` |
| A-FP-LEDGER | markdown | Exact scope fingerprint and current SHA-256 evidence ledger | `.omo/evidence/effect-tab/qa-executor-final-fingerprint-ledger.md` |
| A-FP-PANEL-RERUN | log | Exact-fingerprint panel regression rerun, 235 total / 230 pass / same 5 known failures | `.omo/evidence/effect-tab/qa-executor-final-fingerprint-panel-rerun.txt` |
| A-PANEL-RERUN | log | Independent panel regression rerun, 235 total / 230 pass / 5 known failures | `.omo/evidence/effect-tab/qa-executor-panel-regressions-rerun.txt` |
| A-PREVIEW-VALIDATE | log | Safe preview validation result | `.omo/evidence/effect-tab/qa-executor-preview-validate.txt` |
| A-HASH-CHECK | log | Current production SHA-256 values compared with post-fix browser evidence | `.omo/evidence/effect-tab/qa-executor-hash-check.txt` |

## Residual risks and unverified scope

- This executor did not control Premiere interactively; the caller supplied a fresh exact-fingerprint Premiere run (370/120, Lumetri search/apply, Effect Controls, Undo, no-selection, Paste). The captured current-tree artifacts and action log were independently inspected and have valid non-empty JPEG/JFIF bytes. The project was reported unsaved throughout that run.
- QE enumeration/application is a private/unsupported Premiere surface and may vary by Adobe version/session.
- Real-Premiere apply proof covers a localized video effect (Lumetri), not every third-party/audio effect.
- Unsupported presets remain manual-only; transitions remain outside direct apply by design.
- `effect-functional-review-current.md` and superseded browser artifacts still mention pre-fix CSS digest `42b133…`; current source and latest post-fix artifacts agree on `a9e6d693…`. This is evidence-hygiene debt, not a current runtime mismatch.
