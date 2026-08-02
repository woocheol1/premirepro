# VISUAL QA PASS B

VERDICT: REVISE

CONFIDENCE: HIGH

## Summary

All 29 fresh PNGs (27 layout/state and 2 preview/apply) and the concept were opened directly at original resolution. The captures are valid, fully composited PNGs with intact alpha and no black/partial frames, tofu, encoding corruption, baseline clipping, horizontal overflow, or hidden primary action. The pass still fails because (1) several Korean footer strings break inside a semantic word/ending at the minimum/default widths, (2) the wide populated state materially diverges from the concept's exact hierarchy/material emphasis, and (3) the 360/420 long-warning captures are byte-for-byte identical to their ordinary preview captures and therefore do not visibly evidence the warning state at those viewports.

A single failing page fails Pass B, so the aggregate verdict is REVISE.

## Original intent and desired outcome

- Todo 7: redesign only `#autoEditDetail` and its scoped CSS around the imagegen concept; retain current-active-sequence-only UX, analysis metrics, Korean IME-safe request input, three strategies, proposal CTA, live preview, warning/duration/original-preserved status, explicit confirmation, sticky apply footer, state distinctions, and responsive 360x520/420x760/wide behavior.
- Wide reference: exact for hierarchy, content, and material emphasis; responsive narrow/short layouts are `DESIGN.md` extrapolations.
- Desired visible result: dense TF Agent native UI, readable Korean with natural line breaking, no clipping/overflow, and clearly distinguishable empty/loading/analyzed/preview/error/recovery/applying/stopping/success/warning states.

## Checked artifacts

- `.omo/plans/premiere-openmontage-auto-edit.md` Todo 7
- `DESIGN.md`
- `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`
- `client/index.html` `#autoEditDetail`
- `client/styles.css` lines 7477-8350 (scoped auto-edit block)
- `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md`
- `.omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/verification.md`
- Both `screenshot-index.json` files
- Both `layout-checks.json` files
- Both `browser-events.json` files
- `layout/interaction-checks.json`
- Both `harness-summary.json` files
- `preview-apply/preview-apply-comparison.json`
- All 29 indexed PNGs, individually opened with `view_image`
- `tests/auto-edit-ui-contract.test.js`, `tests/auto_edit_ui_harness.py`, and the scoped diff/status for the direct slop/overfit pass

## Script and capture integrity

### PNG verification

- Reproduced self-diff/decode for all 29 PNGs with the bundled `visual-qa.mjs image-diff`.
- Count: 29.
- PNG signatures `89504E470D0A1A0A`: 29/29.
- Indexed dimensions: 29/29 matched.
- `alphaChannelIntact`: 29/29 true.
- Self-diff ratio: 0 for 29/29.
- Direct image inspection: 29/29 are nonblank, fully composited frames; no opaque black/partial compositor regions were seen.

### Wide reference diff

Invocation:

`node .../visual-qa.mjs image-diff auto-edit-tab-concept.png layout-preview-concept-971x1628.png`

- `dimensionsMatch`: false.
- Reference: 971x1619.
- Actual: 971x1628.
- Compared pixels: 1,572,049.
- Differing pixels: 1,572,020.
- `diffRatio`: 1.
- `similarityScore`: 0.
- `alphaChannelIntact`: true.
- Summary: all 64 8x8 grid regions were hotspots; 60 were 1.0 and four bottom-row regions were 0.9996-0.9999.

The raw score is not used as the verdict. It is dominated by the 9px height mismatch, the existing left application sidebar (outside Todo 7 scope), wholesale geometry differences, typography/rasterization, and different content placement. Direct region comparison below separates those causes.

### Hotspot trace (all 64 regions)

| Hotspot group | Exact grid/region | Direct visual cause |
|---|---|---|
| Top row | grid `(0..7,0)`, x 0-970, y 0-201 | Reference has a full-width `자동 편집` header/hamburger and one large sequence band. Actual retains the app sidebar at x 0-126 and uses a kicker/title plus a compact sequence gate in the main region. |
| Analysis row | grid `(0..7,1)`, x 0-970, y 202-403 | Reference analysis is one five-metric row with icons plus a stacked keep/remove/move distribution bar. Actual uses four 2x2 metric cards and transitions into the request panel; sidebar continues at left. |
| Request row | grid `(0..7,2)`, x 0-970, y 404-606 | Reference uses a tall textarea, pill strategies, and a dominant full-width proposal CTA. Actual uses rectangular strategy cards and a small left-aligned CTA, with the preview starting sooner. |
| Preview header/timeline | grid `(0..7,3)`, x 0-970, y 607-808 | Reference enters a taller preview panel with dense time ruler and track table. Actual uses a shorter live interval panel and begins operation rows in this band. |
| Preview tracks/warning | grid `(0..7,4)`, x 0-970, y 809-1010 | Reference contains lock labels, five dense tracks including waveforms, and its warning band. Actual contains simplified four-track bars, selection rows, and duration/preserved sections. |
| Lower preview | grid `(0..7,5)`, x 0-970, y 1011-1213 | Reference continues warning/duration material. Actual has already reached duration/original-preserved content and then open canvas. |
| Lower canvas | grid `(0..7,6)`, x 0-970, y 1214-1415 | Reference still has lower preview/apply material; actual is mostly empty body canvas (plus sidebar). Grids x4, x5, x6 are 0.9999/0.9996/0.9999; the other five are 1.0. |
| Bottom/footer | grid `(0..7,7)`, x 0-970, y 1416-1618 | Reference has its large full-width purple apply CTA; actual has the fixed TF-token footer at the very bottom and persistent sidebar. Grid x7 is 0.9998; the other seven are 1.0. |

## Evidence receipts consumed

### Layout scenario

- Invocation: `uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/layout`.
- Summary: `passed=true`, empty `failure`, 27 screenshots, `serverStopped=true`.
- Integration seam: preload supplies CEP responses and `window.__autoEditUiHarness.setState`; Todo 7 does not modify `client/index.js` through this seam.
- `layout-checks.json`: all 27 entries report `overflow=0` and `primary_visible=true`; `aria_busy=true` only for applying, loading, and stopping captures and false for the others.
- `browser-events.json`: no console errors and no page errors. It records the complete state walk, the initial preview modal open/Escape close, and focus sequence `cancelAutoEditConfirmButton -> applyAutoEditProposalButton -> cancelAutoEditConfirmButton`.
- `interaction-checks.json`: IME value `한글`; count remains `0 / 300` during composition and becomes `2 / 300` afterward; initial focus is cancel; backward trap lands on apply; forward trap lands on cancel; focus returns to `openAutoEditConfirmButton`.

### Preview/apply scenario

- Invocation: `uv run tests/auto_edit_ui_harness.py --scenario preview-apply --evidence-dir .omo/evidence/openmontage-auto-edit/task-7/fresh-after-task4/preview-apply`.
- Summary: `passed=true`, empty `failure`, 2 screenshots, `serverStopped=true`, same preload-only integration seam.
- Checks: both entries have `overflow=0`, `primary_visible=true`, and `aria_busy=false`.
- Browser events: no console/page errors; records empty -> preview -> modal-open -> preview -> explicit confirm for `fixture-plan-v1` -> modal success close -> success; focus starts on cancel and moves to apply.
- Comparison: strategy `fast`; plan hash `fixture-plan-v1`; before 872.6; after 438.7; operations `remove-01`, `move-02`, `remove-03`; result hash matches; applied 3; `originalPreserved=true`.

## Per-page evidence trace (29/29)

### Minimum 360x520 (7)

1. `layout-empty-minimum-360x520.png` - current-sequence gate, neutral empty analysis/request/preview cards, disabled apply, and sticky footer are visible; no overflow/tofu/clipping.
2. `layout-analyzed-minimum-360x520.png` - analyzed footer copy is distinct and readable; upper cards remain compact; no clipping.
3. `layout-preview-minimum-360x520.png` - preview badge/summary and enabled apply are visible, but footer heading breaks `적용` as `적` / `용` at approximately x=127-329, y=398-425. **Failing CJK page.**
4. `layout-applying-minimum-360x520.png` - cyan busy state, progress, stop command, and disabled apply are distinct; the same `적` / `용` break appears in the footer heading at approximately x=127-329, y=382-410. **Failing CJK page.**
5. `layout-success-minimum-360x520.png` - green success material is distinct; footer heading ends the first line with `활성화되었습니` and puts final syllable `다` on the next line around x=127, y=396. **Failing CJK page.**
6. `layout-long-warning-minimum-360x520.png` - valid image but byte/hash-identical to ordinary minimum preview (`51dec0...`); warning panel/text is below the initial scroll fold and not visible. It also repeats the `적` / `용` footer break. **Failing evidence and CJK page.**
7. `layout-host-unavailable-minimum-360x520.png` - red connection/error frame and retry are distinct; status splits the predicate phrase `연결을 확인한 뒤` after `확인`, weakening Korean phrasing though all glyphs remain intact.

### Default 420x760 (11)

8. `layout-empty-default-420x760.png` - complete header/gate, analysis CTA, textarea beginning, preview surface, and footer; no overflow or clipping.
9. `layout-analyzed-default-420x760.png` - analyzed status is distinguishable; baseline/labels/buttons are aligned.
10. `layout-preview-default-420x760.png` - preview badge, compact legend, enabled apply, and hierarchy are visible; warning content is absent as expected for ordinary preview.
11. `layout-applying-default-420x760.png` - cyan badge/progress, stop command, disabled apply, and footer border are distinct.
12. `layout-success-default-420x760.png` - green badge/footer and separate work-sequence success copy are distinct; Korean fits naturally at this width.
13. `layout-long-warning-default-420x760.png` - byte/hash-identical to ordinary default preview (`fe2431...`); no warning text/panel appears in frame. **Failing evidence page.**
14. `layout-host-unavailable-default-420x760.png` - red gate/preview/footer and retry are distinct; footer status breaks `다시 시도하세요` between `시도` and `하세요`, an avoidable auxiliary split.
15. `state-loading-default-420x760.png` - cyan busy state and disabled apply are visually distinct; no progress/button clipping.
16. `state-error-default-420x760.png` - red footer, failed-validation copy, retry, and disabled apply are visually distinct.
17. `state-recovery-default-420x760.png` - retry-only recovery is distinct, but status ends a line with `있습니` and places final syllable `다.` alone on the next line around x=127, y=670. **Failing CJK page.**
18. `state-stopping-default-420x760.png` - amber stopping border, progress, disabled stop/apply, and stopping copy are distinct; no clipping.

### Wide/short layout (9)

19. `layout-empty-concept-971x1628.png` - all required panels and sticky footer render; empty preview is centered; no overflow. Large blank lower-body region reflects compact actual geometry.
20. `layout-analyzed-concept-971x1628.png` - analyzed badge/footer and enabled proposal are distinct; no CJK defects.
21. `layout-preview-concept-971x1628.png` - populated four-track live preview, three selection rows, durations, preserved status, and enabled apply all render; wide hierarchy/material mismatch is detailed in the hotspot trace. **Failing fidelity page.**
22. `layout-applying-concept-971x1628.png` - cyan busy treatment, progress, stop, and disabled apply are visible; no clipping.
23. `layout-success-concept-971x1628.png` - green success footer/badge and work-sequence identity are visible; no clipping.
24. `layout-long-warning-concept-971x1628.png` - long Korean instruction and long warning both render without tofu/orphaning; warning panel is visible and readable.
25. `layout-host-unavailable-concept-971x1628.png` - red connection failure and retry state are visible; no clipping.
26. `layout-preview-short-420x520.png` - short-height guidance is reduced, sticky apply remains visible, and scrolling owns the clipped-below-fold content; no document overflow.
27. `layout-preview-short-wide-971x620.png` - dense scroll viewport, live preview start, and footer remain bounded; no horizontal overflow or baseline clipping.

### Preview/apply (2)

28. `preview-apply-confirm.png` - modal scrim, FINAL CHECK hierarchy, cancel-first arrangement, summary, and two actions are aligned; Korean wrapping is natural and no background bleed/black composite exists.
29. `preview-apply-success.png` - modal is gone; green preview/footer success is distinct; result copy fits and the primary action remains visible/disabled.

## Findings

1. **[product] [HIGH] Korean semantic words/endings split across lines.**
   - Captures/regions: minimum preview/applying/long-warning footer heading (`적` / `용`); minimum success footer heading (`활성화되었습니` / `다`); default recovery footer status (`있습니` / `다.`); host-unavailable minimum/default also split `확인한 뒤` or `시도하세요` mid-phrase.
   - Source cause: `.auto-edit-apply-copy strong` has no Korean line-breaking rule; `.auto-edit-apply-copy span` uses `overflow-wrap: anywhere` without `word-break: keep-all`.
   - Fix: apply Korean-safe wrapping to both footer text elements (`word-break: keep-all` and a non-anywhere fallback), then recapture all affected minimum/default states. Rephrase status strings only if the fixed layout still cannot retain semantic units.

2. **[product] [HIGH] Wide populated state does not preserve the concept's exact hierarchy/material emphasis.**
   - Capture/region: `layout-preview-concept-971x1628.png`, main content x=140-940 across analysis/request/preview/footer; compare all concept regions.
   - Observation: concept has five inline analysis metrics plus a distribution strip, pill strategy selector, dominant full-width proposal CTA, taller dense timeline with lock/waveform material, and a dominant bottom apply bar. Actual uses four 2x2 metric cards, no distribution strip, rectangular strategy cards, a small proposal button, simplified tracks, and much more empty vertical canvas.
   - Fix: within `#autoEditDetail` only, restore the concept's wide grouping and emphasis while continuing to use TF Agent tokens and live DOM (do not alter the existing sidebar or paste the reference image). The exact reference height is 1619, so recapture/crop the auto-edit surface at a truly comparable reference size.

3. **[evidence] [HIGH] Long-warning evidence is invisible at 360x520 and 420x760.**
   - Captures: `layout-long-warning-minimum-360x520.png` equals `layout-preview-minimum-360x520.png` byte-for-byte/hash-for-hash; `layout-long-warning-default-420x760.png` equals `layout-preview-default-420x760.png` likewise.
   - Cause: warning content is below the scroll fold in the initial top-position screenshot.
   - Fix: add a companion scrolled warning capture for each narrow/default viewport (or scroll the state capture to the warning region) and index it with the exact state/scroll position. Keep the initial viewport-bound capture if needed for footer proof.

4. **[evidence] [NOTE] Same-size diff was impossible.**
   - Evidence: reference is 971x1619; closest actual is 971x1628. The tool correctly returned `dimensionsMatch=false`; its 0 score/all-grid hotspots are diagnostic only.
   - Fix: produce a 971x1619 actual crop of the scoped auto-edit surface or a reference-aligned capture before using similarity as quantitative fidelity evidence.

5. **[product] [NOTE] Direct remove-ai-slops/programming pass.**
   - `tests/auto-edit-ui-contract.test.js` has deletion/absence assertions for the old sequence picker, captions/transcripts, and runtime concept PNG. Those are deletion-only/static checks, but they directly correspond to explicit Todo 7 acceptance criteria, so they are not a blocker here.
   - The same file also mirrors CSS implementation details (specific media queries/properties), which adds maintenance coupling; functional visual evidence comes from the browser harness, not these regexes.
   - `tests/auto_edit_ui_harness.py` is 207 pure lines (255 total), below the 250-pure-line ceiling, but embeds a very long browser fixture line. It is required by Todo 7 and is not a criterion failure.
   - No raster/screenshot substitution, unnecessary production parser/normalizer, dead visual extraction, or prompt/prose pin was found in the scoped production/test review.
   - No separate code-review report with an explicit remove-ai-slops/programming perspective was found under Task 7. This direct pass supplies the missing perspective; report absence alone is not treated as a blocker.

## What is good and must not regress

- Real DOM/CSS implementation; no concept PNG runtime reference or bitmap substitution.
- Scoped token-backed dark surfaces, clear borders/radii, good dense type hierarchy, visible focus/modal material, and no gratuitous animation.
- Active-sequence gate is compact and current-sequence-only.
- Korean glyph rendering is otherwise clean: no tofu, encoding corruption, dropped glyphs, or clipped descenders.
- Textarea, character count, strategy labels, warnings, duration cards, track labels, modal labels, and buttons have readable baselines.
- Live keep/remove/move/cut tracks are legible and use distinct semantic colors.
- Sticky footer stays inside every viewport; primary action is always visible.
- Loading/error/recovery/applying/stopping/success use distinguishable cyan/red/amber/green border/badge/copy treatments.
- Modal scrim and cancel-first two-action layout are clear; interaction receipts prove trap/return and IME behavior.
- All indexed viewports report zero horizontal overflow and no browser errors.

## Blocking

1. Fix Korean-safe footer wrapping and recapture affected 360x520/default states.
2. Reconcile the wide populated surface with the concept's exact hierarchy/material emphasis, preserving TF tokens and live DOM.
3. Produce visible narrow/default long-warning evidence; current files are indistinguishable from ordinary preview.

