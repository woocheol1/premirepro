# Todo 7 Final Pixel / Region Fidelity Gate Review

## Decision

- `reviewType`: **PIXEL/REGION FIDELITY**
- `recommendation`: **REJECT / REQUEST_CHANGES**
- `confidence`: **HIGH (0.98)**
- `goalId`: `premiere-openmontage-auto-edit-task-7-pixel-region-fidelity`
- `reportPath`: `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pixel-compare/premiere-openmontage-auto-edit-task-7-pixel-region-fidelity-gate-review.md`
- `blockers`: one product blocker, listed below
- `notepadPath`: none supplied
- `attemptResolution`: `omo ulw-loop status --json` was attempted but the optional `omo` executable is unavailable. The user also restricted writes to this pixel-compare directory, so this report uses the allowed task evidence path rather than writing a repository-level fallback.

## originalIntent

Translate the generated 971x1619 automatic-edit concept into live, responsive TF Agent HTML/CSS. Preserve the concept's information hierarchy and material emphasis while adapting it to the existing dense CEP shell, product sidebar, token palette, Korean typography, focus conventions, and real panel widths. Required content includes the current-active-sequence gate, five metrics and distribution, instruction and three strategies, dominant full-width proposal command, five-lane edit timeline, warnings/durations/original-preserved material, explicit confirmation, sticky apply footer, and usable narrow/short states.

## desiredOutcome

A real token-driven DOM/SVG surface whose hierarchy remains equivalent to the concept at the exact 971x1619 reference size, whose required controls and information remain reachable at 360x520, 420x760, 420x520, and 971x620, and whose Korean copy does not clip, orphan particles, or split semantic words unnaturally.

## userOutcomeReview

The previous structural and responsive blockers are repaired. The revised exact-size surface restores the full-width proposal CTA, five metrics plus distribution, five V/A lanes, five locks, eight ruler labels, two waveforms, dense keep/remove/move/cut intervals, duration/original-preserved material, modal, and sticky footer. A fresh live harness rerun also proves that the old no-scroll clipping failure is gone.

The result still fails the requested Korean typography precision. At 360px the active-sequence guidance splits the single eojeol `시퀀스로` as `시퀀스 / 로`, stranding the particle. In the exact/wide long-instruction captures, `유지하고` is split as `유지 / 하고`, separating the verb stem from its connective ending. These are directly visible product defects, not capture noise.

## Blockers

### 1. Korean semantic words split mid-eojeol

- `violatedCriterion`: `T7-KOREAN-TYPOGRAPHY` — Todo 7 requires reuse of Korean typography conventions and functional narrow layouts; the visual-QA CJK contract forbids orphan particles/endings and connective expressions split mid-phrase.
- `observation`: `layout-preview-minimum-360x520.png`, `layout-applying-minimum-360x520.png`, and `layout-success-minimum-360x520.png` render `시퀀스로` as `시퀀스 / 로`. `layout-long-warning-reference-971x1619.png` and `layout-long-warning-concept-971x1628.png` render `유지하고` as `유지 / 하고`.
- `sourceCause`: `.auto-edit-sequence-copy small` and `.auto-edit-instruction-field textarea` use `overflow-wrap: anywhere` without Korean-safe `word-break: keep-all` (`client/styles.css:7596-7600`, `7819-7832`).
- `evidencePointer`: `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/layout-preview-minimum-360x520.png`; `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/layout-long-warning-reference-971x1619.png`; `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pixel-compare/request-actual-raw.png`; `client/styles.css:7596`; `client/styles.css:7819`.
- `requiredFix`: apply Korean-safe wrapping to the active-sequence guidance and instruction textarea, extend the rendered line-break probe beyond footer strings, then recapture and re-review the complete 36-image matrix.

## Quantitative evidence

### Exact same-size bundled diff

The bundled visual-QA command compared the 971x1619 concept directly with `layout-preview-reference-971x1619.png`:

- `dimensionsMatch=true`
- `alphaChannelIntact=true`
- `diffPixels=1,572,011 / 1,572,049`
- `diffRatio=1`
- `similarityScore=0`
- `hotspots=64`

The raw score is not itself a blocker because the brief explicitly requires adaptation to the TF Agent sidebar, tokens, compact type scale, spacing, and outlined orange primary-action language. Every hotspot family was visually traced: rows 0-2 are shell/header/metrics/request differences, rows 3-4 are scale and timeline-raster differences, row 5 is the denser operation/duration layout, row 6 is unused shell canvas after the compact content, and row 7 is the TF sticky footer versus the concept's large purple footer CTA. The missing-hierarchy interpretation is rejected; the CJK defect above remains independently visible.

Normalized region diffs are likewise dominated by token/raster differences and therefore serve only as quantitative locators:

| Region | Normalized size | diffRatio | similarity | Structural verdict |
| --- | ---: | ---: | ---: | --- |
| Sequence/header | 900x160 | 1.0000 | 0 | PASS with intentional shell adaptation; CJK blocker at 360px |
| Metrics/distribution | 900x260 | 1.0000 | 0 | PASS; five values plus three-part distribution restored |
| Instruction/strategies | 900x360 | 1.0000 | 0 | PASS anatomy; FAIL Korean `유지 / 하고` wrap |
| Full-width CTA | 900x75 | 1.0000 | 0 | PASS; actual raw CTA is 774x42 within an 800px panel, concept is 888x75 within 936px |
| Timeline | 900x300 | 0.9999 | 0 | PASS; 5 lanes, 5 locks, 8 labels, 2 waveforms, interval/cut grammar |
| Warning/duration/original | 900x240 | 0.9993 | 0 | PASS hierarchy and state-specific warning visibility |
| Footer | 900x95 | 1.0000 | 0 | PASS with compact TF sticky-footer adaptation |

### Old blocker reproduction versus repaired current tree

- Historical red control: 360x520 content exceeded the body with `scrollRange=0`; required descendants were clipped/unreachable.
- Fresh reviewer rerun: 34/34 layout captures passed; 18 content-exceeding states all had positive scroll; minimum scroll range `679px`; clipping violations `0`; preview reached 17 required targets; browser console/page errors `0`.
- Historical 360x520 preview versus long-warning: `0/187,200` pixels differ, similarity `100`.
- Revised 360x520 preview versus long-warning: `54,558/187,200` differ, `diffRatio=0.2914`, similarity `71`.
- Historical 420x760 preview versus long-warning: `0/319,200` pixels differ, similarity `100`.
- Revised 420x760 preview versus long-warning: `95,980/319,200` differ, `diffRatio=0.3007`, similarity `70`.

The old clipping/no-scroll and identical-warning failures therefore no longer reproduce on the current tree.

### Capture integrity and freshness

- Current indexed PNGs: `36`; current PNG files: `36`; unindexed files: `0`.
- PNG signature, declared dimensions, byte length, and SHA-256: `36/36` match; mismatches `0`.
- Exact reference states: seven native `971x1619` captures.
- Dimension set: `360x520`, `420x520`, `420x760`, `971x620`, `971x1619`, `971x1628`.
- Oldest final PNG: `2026-08-02T09:15:23.6871405Z`.
- Latest frozen input: `2026-08-02T09:12:53.9632770Z`; stale captures: `0`.
- All eight current source hashes exactly match the DoneClaim.
- Fresh rerun versus final: 31/34 layout captures byte-identical; three error-family captures differ by only `338/319,200` pixels (`0.0011`, rounded similarity `100`) with no visible layout/content change, consistent with subpixel antialiasing noise.

## Region verdicts

| Region | Verdict | Direct review |
| --- | --- | --- |
| Sequence header/current sequence | REQUEST_CHANGES | Current-only gate, readiness, refresh, and hierarchy pass; 360px guidance strands `로`. |
| Five metrics/distribution | PASS | Five inline values and keep/remove/move distribution are restored. Missing concept icons are an allowed dense-product adaptation; no stated criterion requires identical icons. |
| Instruction/three strategies | REQUEST_CHANGES | Textarea, count, three radio strategies, help copy, and ordering pass; exact/wide long text splits `유지하고`. |
| Full-width proposal CTA | PASS | Dominant full-width command and content priority are restored. |
| Five-track preview | PASS | V3/V2/V1/A1/A2, five SVG locks, eight ruler labels, two SVG waveforms, dense intervals, and cut points are all present in live DOM. |
| Warning/duration/original preserved | PASS | Long warning is visible and distinct; three durations and green preservation material remain legible. |
| Confirmation modal | PASS | Fully composited, cancel-first, focus-trapped, Escape-close, and focus-return behavior evidenced. |
| Sticky footer | PASS | Visible across required sizes; previous Korean footer orphan is repaired. |
| Responsive/short states | PASS geometry; FAIL CJK | One positive scroll owner, zero horizontal overflow/clipping, but the 360px sequence copy remains typographically invalid. |

## Direct remove-ai-slops / programming pass

- The complete 36-image matrix is required coverage, not excessive testing.
- Absence tests for the old sequence picker, captions/transcripts, marker modes, and runtime concept reference map directly to Todo 7 criteria; they are not additional blockers.
- `tests/auto-edit-ui-contract.test.js` mirrors selectors and CSS properties and would provide false confidence by itself. The real-browser geometry/screenshots are the authoritative behavioral evidence.
- The harness's semantic-wrap detector is overfit to a short footer-only string list. It misses the sequence guidance and textarea defects despite a green harness result.
- `originalPreserved=true` is preset and then asserted by the Todo 7 fixture. It is acceptable only as a visual-state fixture and must not be cited as Todo 8 host-transaction proof.
- No bitmap fake, prompt/prose pin, unnecessary production parser/normalizer, speculative production extraction, dead visual abstraction, or gratuitous animation was found.
- Maintenance notes only: the harness is in the 200-250 pure-LOC warning band and the scoped CSS region is large. Neither violates a Todo 7 success criterion.

The current independent Pass B report explicitly covers deletion-only tests, implementation mirroring, overfit geometry/CJK checks, tautological fixture data, unnecessary parsing/normalization, and module-size maintenance context. The independent clone-fidelity report approves the live DOM/token/scoping structure but did not detect the CJK break. Direct inspection and two independent focused Pass B reviews reproduce the blocker, so the overall gate rejects.

## Independent review synthesis

- Clone/design-system fidelity: **APPROVE**, high confidence; no bitmap fake, selector escape, raw scoped colors, or missing hierarchy.
- Focused pixel/CJK Pass B: **REVISE**, high confidence; reproduced `시퀀스 / 로` and `유지 / 하고`.
- Overall: **REQUEST_CHANGES** because one failing page/state fails the complete visual surface.

## Checked artifact paths

- `.omo/plans/premiere-openmontage-auto-edit.md` Todo 7
- `DESIGN.md`
- `design-qa.md`
- `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`
- `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-7/revision/final/verification.md`
- `.omo/evidence/openmontage-auto-edit/task-7/revision/final/layout/` (all receipts and 34 captures)
- `.omo/evidence/openmontage-auto-edit/task-7/revision/final/preview-apply/` (all receipts and 2 captures)
- `.omo/evidence/openmontage-auto-edit/task-7/revision/red/layout-current-css/harness-summary.json`
- `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout/`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/clone-fidelity/premiere-openmontage-auto-edit-task-7-final-clone-fidelity.md`
- `.omo/evidence/openmontage-auto-edit/task-7/visual-qa-final/pass-b/todo-7-gate-review.md`
- `client/index.html:205-356`
- `client/styles.css:7477-8511`
- `tests/auto-edit-ui-contract.test.js`
- `tests/auto_edit_ui_harness.py`
- Fresh reviewer evidence and all raw/normalized crops/contact sheets under this pixel-compare directory

## Exact evidence gaps

1. The current harness persists semantic line groups only for the footer and does not check sequence guidance, textarea content, warning copy, operation reasons, modal copy, or preserved-status copy.
2. Minimum/default long-warning screenshots are intentionally scrolled to the warning, so narrow textarea wrapping is not directly visible there; exact/wide long-warning captures and the source rule already demonstrate the break.
3. The Todo 7 fixture does not independently prove original host-sequence preservation; this remains Todo 8 scope and is not an additional Todo 7 blocker.
4. Raw pixel similarity cannot measure hierarchy under the explicitly required shell/token adaptation. Direct region anatomy and responsive behavior therefore determine structural fidelity, while CJK precision is judged from the rendered glyph lines.

## Approval condition

Fix the two Korean wrapping surfaces, extend the visual probe so this regression cannot pass unnoticed, regenerate all 36 captures on the same frozen inputs, and rerun the exact-size/region/CJK gate.
