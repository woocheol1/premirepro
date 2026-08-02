# Todo 7 post-Korean-fix clone / design-system fidelity review

- **Recommendation:** `REQUEST_CHANGES`
- **Confidence:** High (0.97)
- **Review mode:** fresh current-tree, read-only review; prior approvals and executor claims were not trusted
- **Scope:** Todo 7 `#autoEditDetail` HTML/CSS clone layer, its browser harness/tests, and the authoritative `revision/korean-fix` 36-capture set
- **Notepad:** no notepad path was supplied and `.omo/notepads` is absent

## Outcome

The Korean wrapping repair is successful and the surface is not a raster or background-image fake. The 36 authoritative PNGs are fresh, indexed, dimensionally correct, and visibly show a responsive, reachable hierarchy without Korean eojeol splits. The concept anatomy is recognizable and complete in the fixture-rendered preview.

Approval is nevertheless blocked by two design-system fidelity failures: the preview/ruler/waveform/action tree shown in evidence is constructed by the test preload rather than the shipped component tree, and the auto-edit CSS tokenizes color but not spacing, typography, shape, or motion. Under this clone-fidelity gate, synthetic test-only DOM and a large one-off literal style block are not a rigorous reusable product design system.

## Findings

### CRITICAL

None. No screenshot, `<img>`, `canvas`, `background-image`, or runtime concept PNG is used to stand in for the surface.

### HIGH

1. **The required five-lane preview anatomy is test-only DOM, not the shipped component tree.**
   - `client/index.html:301-307` ships the live preview shell, but `#autoEditTimelineTracks` is an empty `hidden` container.
   - The current `client/index.js` contains no `auto-edit-track-row`, `auto-edit-ruler-ticks`, or `auto-edit-waveform` renderer.
   - `tests/auto_edit_ui_harness.py:45-48` hardcodes the eight ruler labels, V3/V2/V1/A1/A2 lanes, clip intervals, five cut positions, two inline waveform SVGs, and three action rows, then assigns that HTML directly to the empty container. `tests/auto_edit_ui_harness.py:49-51` also supplies modal/focus and IME listeners.
   - Therefore the PNGs are made from live DOM rather than a bitmap, but that DOM is a synthetic visual fixture. The real product tree cannot independently render the anatomy being approved. This violates the clone-review requirement that live reusable product primitives render the UI.
   - The evidence summary compounds the problem: `tests/auto_edit_ui_harness.py:281` and both Korean-fix `harness-summary.json` files describe the preload seam as supplying CEP responses and `setState` “only,” although it also renders the tracks/actions and owns interactions.

2. **The scoped CSS is color-token-driven but not a token-driven spacing/typography system.**
   - The shared root exposes palette, scrim, z-index, and font-family tokens (`client/styles.css:1-34`, `:71`), and the auto-edit block correctly uses those color tokens.
   - The auto-edit block still contains **191 numeric-literal declaration lines**, including **115 geometry literal lines**, **35 literal `font-size` declarations**, and 34 distinct pixel values. Representative one-offs include layout/gaps at `client/styles.css:7502-7518`, type at `:7531-7559`, controls at `:7563-7648`, metrics at `:7703-7739`, request/strategy geometry at `:7808-7909`, timeline anatomy at `:7957-8131`, and footer/modal geometry at `:8266-8382`.
   - No auto-edit or shared spacing/type/radius/motion tokens drive these repeated values. `tests/auto-edit-ui-contract.test.js:93-118` calls the block “token-driven” but checks only for literal color syntax at `:104`; it cannot detect this failure.
   - This is a real design-system blocker, not a request to eliminate data-driven timeline percentages. Recurring spacing, type scale, radius, control sizes, and motion values need named shared/auto-edit tokens, while per-plan clip positions may remain data.

### MEDIUM

1. **The DoneClaim's frozen current-tree table is stale after the Korean revision.** `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md:15-28` still labels eight hashes as current, but four no longer match: `client/styles.css`, `tests/auto-edit-host-snapshot.test.js`, `tests/auto-edit-ui-contract.test.js`, and `tests/auto_edit_ui_harness.py`. The appended Korean note at `:51-53` points to artifacts but does not replace the stale provenance table. The independent current hashes and PNG index audit in this review prevent this from becoming an additional code-fidelity HIGH, but the success claim must be corrected.

2. **The 36 screenshots are not normalized to a stable top position at narrow widths.** The harness scrolls every target with `scrollIntoView` in `tests/auto_edit_ui_harness.py:132` and resets only descendants of `#autoEditDetail` plus `.auto-edit-scroll-body` at `:149`; outer shell/navigation scroll owners are not reset. This is visible in `layout-empty-default-420x760.png`, `layout-analyzed-default-420x760.png`, and `layout-host-unavailable-default-420x760.png`, which begin mid-workflow, while the corresponding preview capture begins at the header. Reachability remains valid, but state-to-state visual comparison is weaker than claimed.

3. **Exact-pixel fidelity is not demonstrated.** `revision/korean-fix/exact-size-diff.json` reports `dimensionsMatch=true` but `similarityScore=0`, with 1,572,011 of 1,572,049 pixels different. Direct inspection shows the required hierarchy and TF Agent palette adaptation, so this is not treated as a hierarchy blocker: the Todo explicitly requires reuse of the existing dense shell and warns against blind pixel copying. It does mean no report should characterize the result as pixel-identical to the standalone violet concept.

4. **Historical unrelated-tab change scope cannot be proven from the supplied input.** No full diff/notepad was supplied and this review was explicitly instructed not to use git. Current-source scope is good: every `.auto-edit-*` selector in the stylesheet is rooted under `.auto-edit-detail`, the HTML block ends before `#utilityDetail`, and the targeted contract passes. This establishes present selector containment, not historical edit attribution.

### LOW

1. `tests/auto_edit_ui_harness.py:38` presets `originalPreserved: true`, and `:221` later asserts the same fixture value. This is acceptable as Todo 7 visual-state copy, but it is not independent proof that a host sequence was preserved and must not be reused for Todo 8 transaction claims.

## Verified strengths

- **No raster substitution/runtime concept dependency:** `#autoEditDetail` is semantic HTML; the scoped CSS contains zero literal colors, zero `url(...)`/`background-image` references, and `client/` contains no concept/evidence path reference.
- **Recognizable concept hierarchy:** compact title/current-active-sequence gate; five analysis metrics and keep/remove/move distribution; Korean textarea; three strategies; full-width 48px proposal command; preview, warning, three durations, original-preserved copy; cancel-first modal; sticky apply footer.
- **Reusable existing primitives:** the surface reuses `.silence-block`, `.primary-action`, shared palette tokens, focus treatment, modal scrim/z-index, and reduced-motion behavior. This strength does not cure the absent space/type token layer.
- **Fixture anatomy is complete:** the inspected preview captures visibly contain five tracks (V3/V2/V1/A1/A2), five lock buttons, eight ruler labels, keep/remove/move/cut intervals, and two waveform lanes.
- **Korean repair passes:** all 34 layout records have `korean_word_splits=[]`, no clipping violations, no horizontal overflow, and visible primary actions. All 18 content-overflowing layouts have a positive single auto-edit body scroll range (minimum 679px; maximum 1704px). Direct inspection of all 36 captures found no Korean eojeol split or horizontal text spill.
- **Interaction hooks:** the recorded IME probe preserves `한글` composition; modal focus starts on cancel, traps in both directions, closes on Escape, and returns to the opener.
- **Static contract rerun:** `node --test tests/auto-edit-ui-contract.test.js` passed 6/6 during this review.

## Artifact integrity audit

- `revision/korean-fix/layout/screenshot-index.json`: 34 indexed PNGs; 34 actual PNGs.
- `revision/korean-fix/preview-apply/screenshot-index.json`: 2 indexed PNGs; 2 actual PNGs.
- Independent check: **36/36** PNG signatures, byte lengths, dimensions, SHA-256 values, and post-source mtimes match; **0** missing or stale.
- Dimensions/states: 7×360x520, 11×420x760, 1×420x520, 1×971x620, 7×971x1628, 7×971x1619, and 2 preview/apply 420x760 captures.

### All 36 captures inspected

- Minimum 360x520: `layout-{empty,analyzed,preview,applying,success,long-warning,host-unavailable}-minimum-360x520.png`.
- Default 420x760: `layout-{empty,analyzed,preview,applying,success,long-warning,host-unavailable}-default-420x760.png` and `state-{loading,error,recovery,stopping}-default-420x760.png`.
- Concept 971x1628: `layout-{empty,analyzed,preview,applying,success,long-warning,host-unavailable}-concept-971x1628.png`.
- Exact reference 971x1619: `layout-{empty,analyzed,preview,applying,success,long-warning,host-unavailable}-reference-971x1619.png`.
- Short layouts: `layout-preview-short-420x520.png`, `layout-preview-short-wide-971x620.png`.
- Preview/apply: `preview-apply-confirm.png`, `preview-apply-success.png`.

## Evidence inspected

- Contract/design: `.omo/plans/premiere-openmontage-auto-edit.md:124-130`; `DESIGN.md`; `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`.
- Product source: `client/index.html:205-357`; `client/styles.css:1-72`, `:7477-8516`; current `client/index.js` renderer/reference searches.
- Tests/harness: `tests/auto-edit-ui-contract.test.js`; `tests/auto_edit_ui_harness.py`; directly related `tests/ai-edit-panel.test.js:537-615`.
- Claims/receipts: `.omo/evidence/openmontage-auto-edit/task-7/done-claim.md`; `revision/korean-fix/verification.md`; `combined-regressions.tap`; `exact-size-diff.json`.
- Browser evidence: both Korean-fix screenshot indexes, both harness summaries, layout checks, browser events, interaction checks, preview/apply comparison, and every 36 indexed PNG listed above.

## Blockers before approval

1. Move the ruler/five-track/waveform/action-tree renderer into shipped product code or a shipped reusable component/template, and make the harness inject state/data only. Recapture the 36-state matrix from that real tree and truthfully document the seam.
2. Establish shared or auto-edit tokens for the recurring spacing, typography, radius/control-size, and motion scale; replace the one-off literal system and extend the contract test beyond the current color-only assertion.
3. Refresh the DoneClaim's current-source hashes/provenance after the Korean fix. The new evidence must bind the real shipped renderer and tokenized CSS, not only the test fixture.

## Final recommendation

`REQUEST_CHANGES`. The Korean wrapping, responsive reachability, live-DOM/no-raster behavior, hierarchy, and scoped selector work are strong. Clone/design-system approval remains blocked until the evidence is generated by the shipped component tree and the surface becomes genuinely token-driven beyond color.
