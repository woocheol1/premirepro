# Todo 7 post-Korean-fix pixel / region fidelity gate review

## Decision

- `reviewType`: **PIXEL/REGION FIDELITY**
- `recommendation`: **APPROVE**
- `confidence`: **HIGH (0.97)**
- `goalId`: `premiere-openmontage-auto-edit-task-7-korean-pixel-region-fidelity`
- `reportPath`: `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-korean/pixel-compare/premiere-openmontage-auto-edit-task-7-korean-pixel-region-fidelity-gate-review.md`
- `blockers`: `[]`
- `notepadPath`: none supplied
- `attemptResolution`: `omo ulw-loop status --json` is unavailable in this workspace. The only durable ULW goal is the unrelated blocked Project Media goal, while `.omo/boulder.json` identifies `premiere-openmontage-auto-edit` as the active work. The caller explicitly restricted output to this task pixel-compare directory, so this report uses that allowed path.

## originalIntent

Translate the generated 971x1619 Auto Edit concept into a live, responsive, token-driven TF Agent CEP surface. Preserve its hierarchy and content priority while adapting the raster's purple marketing-scale treatment to the existing dense sidebar, dark surface tokens, orange outlined primary-action language, Korean typography, focus conventions, and real panel sizes. The result must include the active-sequence gate, five metrics and distribution, instruction and three strategies, dominant proposal CTA, five-lane edit timeline, warning/duration/original-preserved material, cancel-first confirmation, sticky apply footer, and usable narrow/short states without a bitmap substitute.

## desiredOutcome

A real HTML/CSS/SVG workflow whose region anatomy remains equivalent to the reference at 971x1619, whose controls remain reachable at 360x520, 420x760, 420x520, and 971x620, and whose Korean copy wraps only at semantic word boundaries. Historical no-scroll clipping, indistinguishable long-warning, and intra-eojeol Hangul splits must no longer reproduce.

## userOutcomeReview

The current Korean-fix revision satisfies that outcome. Direct inspection of the reference, all seven exact-size states, minimum/default/short responsive states, long-warning states, and the confirmation modal shows the required hierarchy and material emphasis. The compact TF shell deliberately differs from the generated raster in palette, scale, sidebar, vertical density, and footer treatment, but no required region is absent or demoted.

The previous Korean failures are visibly repaired. At 360px, `시퀀스로` now remains intact on the second guidance line rather than splitting `시퀀스 / 로`. In the exact long instruction, `유지하고` remains intact after a line break rather than splitting `유지 / 하고`. The rendered probe independently checks every visible whitespace-delimited Korean token using per-character `Range.getClientRects()` and mirrors textarea values with computed typography; all 34 layout states and both preview/apply states report zero splits.

## blockers

None.

## Quantitative verdict

### Capture integrity, hash audit, and freshness

- Authoritative PNG entries: `36` (`34` layout/state + `2` preview/apply).
- Existing/indexed: `36/36`; unindexed authoritative PNGs: `0`.
- Indexed SHA-256 match: `36/36`.
- Indexed byte length match: `36/36`.
- PNG signature match: `36/36`.
- Indexed IHDR dimensions match: `36/36`.
- Fresh against the eight current source/test inputs: `36/36`.
- Latest current input mtime: `2026-08-02 21:46:39.816` (`tests/auto_edit_ui_harness.py`).
- Oldest authoritative capture mtime: `2026-08-02 21:46:50.422`; stale count `0`.
- Unique image hashes: `35`; the sole duplicate is expected because `preview-apply-success.png` is byte-identical to `layout-success-default-420x760.png` for the same success state.
- Dimension matrix: `360x520` (7), `420x520` (1), `420x760` (13), `971x620` (1), `971x1619` (7), `971x1628` (7).

Current source binding independently recomputed during this review:

| Input | Current SHA-256 |
| --- | --- |
| `client/index.html` | `746dc8e24069f5a544fa7cedafbf3b10342fc93500ffceccd22d6d55e6263a42` |
| `client/styles.css` | `4c374e7f3c0528b732cb65c8639ff7255c10ba802a5b822b7ef815f5103b575a` |
| `client/index.js` | `2b62ee475e3574ca83542b502ef9d41bad32f696c31be206d3fb159828105676` |
| `DESIGN.md` | `0ba8c38073d832eef731db7bd3bff13164fb6090b64fcecd923471e840e90b5c` |
| `tests/ai-edit-panel.test.js` | `3ec15643696e9115e7e4fe68c5d4318f1fe18d11e3123896497c14eb6d4700da` |
| `tests/auto-edit-host-snapshot.test.js` | `b945c45ae3f1a128353921db6ae2b4454e6d636e7955f364b1830fad6e100aaf` |
| `tests/auto-edit-ui-contract.test.js` | `3fac3c4e2a0af8f2d401146b981b18ef0a508cb5324c24f63d5653511cbe47e4` |
| `tests/auto_edit_ui_harness.py` | `a7e16c2aef407f4872d80e263c3a1295ee6e25befe19e9b7ee6d4ec686af455c` |

### Exact-size visual-QA image diff

The bundled visual-QA command was rerun against the current exact-size preview:

`node .../visual-qa.mjs image-diff auto-edit-tab-concept.png layout-preview-reference-971x1619.png`

- `dimensionsMatch=true`
- `alphaChannelIntact=true`
- `diffPixels=1,572,011 / 1,572,049`
- `diffRatio=1`
- `similarityScore=0`
- `hotspots=64`
- Hotspot ratios: 56 cells at `1.0000`, 6 at `0.9999`, 1 at `0.9998`, and 1 at `0.9996`.

The raw score is not a blocker because Todo 7 explicitly requires adaptation to existing TF Agent tokens/components and forbids copying pixels blindly. Every 8x8 hotspot cell is expected to differ once the concept's borderless full-width canvas, purple filled buttons, large type, and no-sidebar shell are compared with the real TF sidebar, orange outlined commands, compact type scale, and darker token surfaces. The hotspots still provide useful location coverage:

| Grid band | Pixel area | Visual cause |
| --- | --- | --- |
| `gridY 0` | y 0-201 | TF sidebar, compact title/current-sequence gate, and token palette versus concept title/menu and wide sequence strip. |
| `gridY 1` | y 202-403 | Five compact TF metrics/distribution and upper request card versus large icon metrics and larger concept spacing. |
| `gridY 2` | y 404-606 | Textarea, three rectangular strategy cards, and orange outlined CTA versus purple focus border, pill chips, and filled CTA. |
| `gridY 3` | y 607-808 | TF preview heading/legend and compact ruler/tracks versus the concept's larger timeline raster. |
| `gridY 4` | y 809-1010 | Five compact live lanes, locks, waveforms, and cut intervals at different coordinates/scale. |
| `gridY 5` | y 1011-1213 | Three dense operation rows and duration material versus the concept's warning/duration placement. |
| `gridY 6` | y 1214-1415 | TF preserved-status/content tail and intentional dense-shell whitespace versus concept lower summary. |
| `gridY 7` | y 1416-1618 | Sticky compact TF apply footer/sidebar bottom versus the large purple concept footer command. |

The all-cell difference therefore measures the explicit design-system translation. Region anatomy and behavior, not raw color identity, determine fidelity under this brief.

### Historical blocker reproduction

| Adversarial class | Historical control | Current Korean-fix evidence | Verdict |
| --- | --- | --- | --- |
| No-scroll clipping | Historical 360x520 red: `contentExceeds=true`, `scrollRange=0`, clipped textarea/timeline/durations/original-preserved descendants and unexpected panel scroll ranges. | `34/34` current layout checks have zero horizontal overflow and zero clipping violations. All `18/18` content-exceeding states have a positive owner range; minimum `679px`, maximum `1704px`. | Repaired. |
| Long warning invisible/identical | Historical minimum preview vs warning: `0/187,200` pixels differ, similarity `100`. Historical default: `0/319,200`, similarity `100`. | Current minimum: `54,550/187,200`, diff ratio `0.2914`, similarity `71`. Current default: `95,980/319,200`, ratio `0.3007`, similarity `70`. Warning, three durations, preservation status, and footer are directly visible. | Repaired. |
| Korean split | Prior 360px guidance split `시퀀스로`; prior exact long instruction split `유지하고`, plus other intra-eojeol breaks. | CSS uses `word-break: keep-all`; sequence/warning copy uses `overflow-wrap: break-word`; textarea uses `overflow-wrap: normal` and local x-scroll only for unbroken input. Range/TreeWalker + textarea-mirror evidence returns `korean_word_splits=[]` in `36/36` records. Direct screenshots confirm the two named words remain intact. | Repaired. |
| Fix localization | N/A | Broken-final vs Korean-fix minimum preview changes `975/187,200` pixels (`0.0052`, similarity 99); broken-final vs Korean-fix exact long-warning changes `3,163/1,572,049` (`0.0020`, rounded similarity 100). | The repair is localized, not a redesign regression. |

## Region verdicts

| Region | Verdict | Direct evidence |
| --- | --- | --- |
| Header/current active sequence | PASS | Current-only active-sequence gate, connection state, refresh, compact header, and safety guidance preserve the intended hierarchy. Korean guidance wraps by whole eojeol at 360px. |
| Five metrics/distribution | PASS | Five values are inline at wide size, reflow at narrow size, and retain the keep/remove/move 50/32/18 distribution. |
| Instruction/three strategies | PASS | Label, 123/300 count, textarea, three radio strategies, help copy, and order match the target anatomy. Exact long Korean copy wraps by word; unbroken hostile input is contained inside the textarea. |
| Full-width proposal CTA | PASS | Dominant full-width command remains the last request-card action and uses the required TF primary-action token language. |
| Five-track timeline | PASS | V3/V2/V1/A1/A2, five live SVG locks, eight ruler labels, two waveform lanes, keep/remove/move intervals, and cut points are present in live DOM/SVG. |
| Operations/warning/durations/original | PASS | Three dense operation rows, confidence, distinct long warning, original/expected/remove durations, and green original-preserved material are present and legible. |
| Confirmation modal | PASS | Fully composited scrim/dialog, current-sequence summary, cancel-first order, and neutral/primary action hierarchy are visible in the 420x760 capture; interaction receipts cover trap, Escape, and focus return. |
| Sticky footer | PASS | Explicit apply remains visible in minimum/default/short/exact states, busy/stopping/success variants remain distinct, and Korean footer copy has no semantic orphan. |
| Responsive/short states | PASS | Zero horizontal overflow/clipping; one positive content scroll owner; required controls are programmatically reachable at 360x520, 420x760, 420x520, and 971x620. |
| Korean typography | PASS | Direct pixels plus Range-based DOM/textarea evidence show no current intra-eojeol split. |

## Direct remove-ai-slops / programming pass

- The 36-image matrix is the explicitly required viewport/state coverage, not excessive testing.
- The static UI contract mirrors selectors and CSS properties and is not sufficient by itself. Approval relies on fresh browser geometry, direct screenshots, image diffs, and the Range-based rendered-line probe.
- The Range/TreeWalker/textarea-mirror detector is justified by the exact historical failure class. It observes rendered line geometry rather than asserting prose and introduces no production parser or normalizer.
- Deletion/absence checks for the old sequence picker, caption/transcript content, marker-only mode, and runtime concept reference map directly to Todo 7 criteria; they are not useless deletion-only tests.
- `originalPreserved=true` remains preset and reasserted by the visual fixture. It is valid only as Todo 7 rendered-state evidence and must not be reused as Todo 8 host-transaction proof.
- No bitmap fake, prompt/prose pin, speculative production extraction, dead visual abstraction, gratuitous animation, escaped scoped selector, or raw color literal was found in the Auto Edit surface.
- Maintenance notes only: the scoped CSS block is large and the harness is in the 200-250 pure-LOC warning band. Neither violates a Todo 7 success criterion.
- The prior Pass A and pixel-region reports explicitly cover implementation-mirroring, deletion-only checks, tautological fixture data, unnecessary parsing/normalization, bitmap substitution, and module-size context. This direct post-fix pass confirms the same perspectives on the current revision.

## Reproduced command evidence

- Exact combined Node set: `400/400` passed, `0` failed/skipped/cancelled.
- Scoped `git diff --check`: no errors; only existing LF-to-CRLF conversion warnings.
- Bundled exact-size and warning-difference image-diff commands: exit `0` with the values above.
- No product/test/source files, git state, distribution artifacts, or external systems were modified by this review.

## Checked artifact paths

- `AGENTS.md`
- `.omo/plans/premiere-openmontage-auto-edit.md` Todo 7
- `DESIGN.md`
- `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`
- `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/verification.md`
- `.omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/exact-size-diff.json`
- Every receipt and all 34 PNGs under `.omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/layout/`
- Every receipt and both PNGs under `.omo/evidence/openmontage-auto-edit/task-7/revision/korean-fix/preview-apply/`
- `.omo/evidence/openmontage-auto-edit/task-7/revision/red/layout-current-css/harness-summary.json`
- Historical preview/warning pairs under `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/`
- Prior broken Korean captures under `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/`
- `.omo/evidence/openmontage-auto-edit-task-7-final-pass-a-gate-review.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pixel-compare/premiere-openmontage-auto-edit-task-7-pixel-region-fidelity-gate-review.md`
- `client/index.html` Auto Edit block
- `client/styles.css:7548-8515`
- `tests/auto-edit-ui-contract.test.js`
- `tests/auto_edit_ui_harness.py:125-171`
- Related UI assertions in `tests/ai-edit-panel.test.js`

## Exact evidence gaps / notes

1. The exact raw pixel score cannot express semantic fidelity under the mandated TF shell/token adaptation; all 64 cells differ. The direct region-anatomy review is therefore the controlling visual evidence.
2. Narrow long-warning captures are intentionally scrolled to the warning and do not simultaneously show the textarea at the top. The Range-based textarea mirror checks its computed typography/value offscreen, while the exact long-warning capture shows the real textarea pixels.
3. The Korean verification document does not contain a new frozen input hash table. This review independently recomputed the eight current hashes above and established that all 36 captures postdate those exact files.
4. The isolated harness proves Todo 7 HTML/CSS/state presentation, not real Premiere original-sequence preservation or cancellation semantics; those remain later integration scope.
5. No standalone post-Korean-fix manual-QA matrix/notepad was supplied. That absence is not a Todo 7 criterion failure because the complete current artifact matrix, direct inspection, and reproduced browser/test receipts cover this gate.

## Terminal verdict

`PIXEL/REGION FIDELITY: APPROVE`

The sole prior product blocker is repaired on a complete, current, hash-validated 36-image matrix. No stated Todo 7 success criterion remains violated.
