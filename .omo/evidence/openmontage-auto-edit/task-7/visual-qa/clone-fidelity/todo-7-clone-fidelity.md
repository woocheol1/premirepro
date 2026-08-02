# Todo 7 clone / design-system fidelity review

## Decision

- **Recommendation:** APPROVE
- **Confidence:** High (0.93)
- **Blockers:** None.
- **Independent gates:** implementation integrity PASS; rendered design fidelity PASS.
- **Scope note:** this approves the Todo 7 markup/CSS design layer. It does not treat the harness's injected controller as evidence that the later production controller/apply integration is complete.

## Review basis

Reviewed the exact Todo 7 contract in `.omo/plans/premiere-openmontage-auto-edit.md:124-130`, `DESIGN.md`, the source concept `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`, the current `#autoEditDetail` tree, the complete scoped auto-edit CSS block, the current task-owned diff/dirty attribution, the UI contract test, the Playwright harness, the DoneClaim, the fresh verification receipt, both screenshot indexes and all 29 indexed PNGs. No notepad path was provided and no repository notepad exists.

The eight source/evidence binding hashes in the DoneClaim were independently recomputed and all match the current files. Both indexes were independently checked against actual PNG byte length, dimensions, and SHA-256: **29/29 valid, 0 mismatches**. `node --test tests/auto-edit-ui-contract.test.js` was independently rerun: **4/4 passed**. `git diff --check` passed for the Todo 7 source/test surface.

## Implementation integrity gate: PASS

- The UI is a real, inspectable component tree in `client/index.html:205-343`. It contains native headings, sections, buttons, a labeled textarea, three native radio inputs, a live timeline container, action-list container, status/progress surfaces, a footer, and a dialog. No `<img>`, canvas screenshot, CSS `background-image`, or reference PNG substitutes for the workflow.
- The concept PNG is evidence-only. Independent search found no `auto-edit-tab-concept` runtime reference under `client/`.
- The hierarchy is structurally reusable rather than flattened: `.auto-edit-workspace`, `.auto-edit-sequence-gate`, `.auto-edit-metrics`, `.auto-edit-strategy-chip`, `.auto-edit-timeline-preview`, `.auto-edit-action-row`, `.auto-edit-apply-footer`, and `.auto-edit-confirm-modal` are distinct primitives. The surface also reuses existing `.silence-block` and `.primary-action` primitives (`client/index.html:225,231,241,270,274,321,340`).
- Colors, semantic states, overlay elevation, and focus treatments are driven by repository variables (`client/styles.css:1-34`, `7528-7651`, `7867-7885`, `8049-8180`, `8236-8252`). There are no raw hex/RGB/HSL values inside the scoped auto-edit block. Spacing, radii, and type sizes follow the documented compact 4 px rhythm and 7-8 px control radius; layout-specific constraints are not copied from the 971 px raster.
- Every auto-edit selector is rooted under `.auto-edit-detail` from `client/styles.css:7477-8354`. The HTML replacement stops before `#utilityDetail` (`client/index.html:344-346`). That scoping, plus the shared primitive reuse, makes cross-tab visual leakage unlikely. The dirty worktree contains unrelated edits, but the task attribution explicitly excludes them and no unscoped auto-edit selector was found.

## Rendered fidelity gate: PASS

The implementation is a faithful adaptation of the concept to the existing TF Agent shell, not a pixel trace:

- The concept's sequence gate, analysis summary, direction field, three strategies, proposal command, timeline review, warning, duration summary, original-preserved assurance, explicit confirmation, and final apply command all appear in the same operational order (`client/index.html:208-340`).
- The purple concept CTA was correctly translated to TF Agent's orange-border/tinted `.primary-action` rule rather than importing a foreign palette. The live preview uses green/remove/cyan/cut semantic tokens and actual interval elements (`client/styles.css:7841-7986`).
- The 360x520 and 420x760 views preserve the persistent product navigation, one bounded workflow scroller, a visible footer, and no document-level horizontal overflow. At <=620 px the sequence gate, commands, strategies, summaries, and footer reflow (`client/styles.css:8264-8324`). At <=620 px height, secondary guidance and preview/request heights compress (`client/styles.css:8326-8343`).
- Loading, applying, stopping, error/recovery, host-unavailable, long-warning, and success have distinct cyan/amber/red/green cues in the inspected captures while conflicting commands are visibly disabled. The modal capture has a clear scrim, cancel-first order, constrained width, and no clipping.
- All 29 captures are nonblank live UI. No screenshot contains a pasted rendition of the concept.

## Findings by severity

### CRITICAL

None.

### HIGH

None.

### MEDIUM

1. **The interaction receipt is synthetic, so it must not be cited as production-controller proof.** `tests/auto_edit_ui_harness.py:36-51` injects not only the CEP mock and a state setter, but also timeline/action rendering, modal open/close behavior, focus trapping/return, and IME counter listeners. Captures call that injected setter at `tests/auto_edit_ui_harness.py:121-131`, and the interaction assertions exercise the injected listeners at `tests/auto_edit_ui_harness.py:143-158`. This is valid for Todo 7's isolated DOM/CSS state review, but the summary at `tests/auto_edit_ui_harness.py:246` understates the seam as “setState only.” Do not reuse this evidence to claim the later production wiring is complete.

2. **Some essential secondary copy misses normal-text contrast.** `--muted-2` is `#747a78`; it renders at about **3.75:1** over `--surface` and **4.10:1** over `--bg`, below WCAG AA's 4.5:1 normal-text threshold. It is used at 10 px for the active-sequence safety explanation (`client/styles.css:7593-7597`) and for the instruction placeholder (`client/styles.css:7768-7770`). Prefer `--muted` for this meaningful guidance, or raise the token's contrast/size.

3. **The concept-width composition leaves too much unused vertical space.** In `layout-preview-concept-971x1628.png`, the preview/preserved-status content ends well above the sticky footer, leaving a large empty band not present in the reference. The cause is the content-start alignment on the full-height scroll row (`client/styles.css:7492-7509`) combined with a fixed-minimum preview (`client/styles.css:7887-7896`). This does not break the workflow, but allowing the preview panel to absorb available height would more closely match the concept's strong timeline-centered composition.

### LOW

1. **The English kickers are redundant visual copy.** `ACTIVE SEQUENCE WORKFLOW` and `FINAL CHECK` (`client/index.html:210,329`) are not present in the Korean reference and add a small amount of brand-like chrome to a dense utility surface. Removing or localizing them would tighten fidelity.

2. **Tokenization is strong for color/state but only scale-driven for spacing/type.** The block consistently follows `DESIGN.md`, but it repeats literal 7/8/10/12 px radii, gaps, and type sizes. This is not a one-off fake because the values follow the documented system and shared primitives are reused, but scoped spacing/type custom properties would make future variants easier to maintain.

## What is strong

- Real DOM and native controls; no raster/background substitution.
- Clear layer hierarchy and semantic grouping.
- Repository palette and primary-action conventions preserved instead of copying the concept's purple styling.
- Scoped selectors and reuse of existing panel/button primitives.
- Current-active-sequence-only UX; no project sequence picker, caption/transcript copy, or obsolete marker mode.
- Strong responsive behavior at the exact minimum/default/wide and short-height contracts.
- Useful visual separation of busy, recoverable error, stopping, and success states.
- Accessible naming/relationships are present: visible labels, `aria-live`, `aria-busy`, `aria-controls`, native radios, dialog labeling, and reduced-motion handling.

## Evidence inspected

- Contract/design/source: `.omo/plans/premiere-openmontage-auto-edit.md:124-130`; `DESIGN.md`; `.omo/evidence/openmontage-auto-edit/ui/auto-edit-tab-concept.png`; `client/index.html:205-343`; `client/styles.css:7477-8354`; `tests/auto-edit-ui-contract.test.js`; `tests/auto_edit_ui_harness.py`; task DoneClaim, dirty attribution, and fresh verification receipt.
- Machine receipts: fresh layout/preview `screenshot-index.json`, `layout-checks.json`, `interaction-checks.json`, `browser-events.json`, `harness-summary.json`, `preview-apply-comparison.json`, `ui-contract.tap`, and `combined-regressions.tap`.
- Layout captures, all seven states (`empty`, `analyzed`, `preview`, `applying`, `success`, `long-warning`, `host-unavailable`) at each of `minimum-360x520`, `default-420x760`, and `concept-971x1628`: 21 PNGs.
- State captures at 420x760: `state-loading-default-420x760.png`, `state-error-default-420x760.png`, `state-recovery-default-420x760.png`, `state-stopping-default-420x760.png`.
- Short layouts: `layout-preview-short-420x520.png`, `layout-preview-short-wide-971x620.png`.
- Modal/result: `preview-apply/preview-apply-confirm.png`, `preview-apply/preview-apply-success.png`.

## Blockers

None for Todo 7 clone/design-system approval. The three MEDIUM findings should be tracked, and the harness limitation must remain explicit when Todo 8/9 makes runtime-completion claims.
