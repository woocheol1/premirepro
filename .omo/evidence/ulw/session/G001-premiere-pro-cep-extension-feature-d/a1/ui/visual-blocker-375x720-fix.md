# Project Media 375x720 visual blocker fix

## Scope

This fix changes only the scoped Project Media rules in `client/styles.css`. `client/index.html` was inspected and preserved; no markup change was required. Concurrent Library and other user edits were not reverted.

Language-server CSS diagnostics remain unavailable because Biome installation was previously declined. Validation uses direct cascade assertions plus the shipped panel test surfaces.

## Implemented visual behavior

- At `max-width: 380px` and `max-height: 720px`, `.project-media-detail` and `.project-media-workspace` now hide outer overflow and stay at `height: 100%` / `min-height: 0`.
- The workspace reserves `minmax(104px, 1fr)` for inventory. The compact two-column media row has `min-height: 94px`, so the reserved inventory region can show one complete initial row including its border/padding.
- Only `.project-media-list` scrolls vertically (`max-height: none`, `overflow-y: auto`), removing the previous outer-detail plus inner-list nested scroll at this viewport.
- Short/narrow overview, search/chips, filter controls, result controls, and media rows use compact grids while retaining every control. The heading description alone is hidden at this constrained viewport; its title and controls remain.
- `.project-media-cell span` metadata now uses `10.5px`, `var(--muted)`, and 1.25 line height instead of 10px `var(--muted-2)`.
- The 13-chip row remains `nowrap` with local horizontal scrolling and non-shrinking buttons. A token-backed border/track/thumb and cyan `:focus-within` inset make overflow and keyboard focus clearer without page-level overflow.

## Direct 375x720 cascade contract

Invocation: a read-only `node -e` assertion over `client/styles.css` checked the short query, hidden outer scroll, reserved inventory, inner-only scroll, complete-row minimum, metadata floor/contrast, non-wrapping scroller, and focus affordance.

Binary observable:

`VISUAL_CASCADE_CHECKS={"shortQuery":true,"outerScroll":true,"reservedInventory":true,"innerScroll":true,"fullRow":true,"metadata":true,"scroller":true,"focus":true}`

Exit code: 0.

## Final source identity

Invocation:

`git hash-object client/styles.css client/index.html`

Output order matches the invocation:

- CSS: `e87a7f153eb3700c5b695dd66230354dff8d0651`
- inspected current HTML: `98d2dcd917fddddf4dcfb09ce543dba4119975f8`

## Final validation

| Scenario | Invocation | Binary observable |
| --- | --- | --- |
| Panel controller syntax | `node --check client/index.js` | exit 0 |
| Focused Project Media contract | `node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js` | exit 0; 1 test, 1 pass, 0 fail |
| AI panel regression | `node --test tests/ai-edit-panel.test.js` | exit 0; 74 tests, 74 pass, 0 fail |
| Full panel regression surface | `node --test tests/panel-regressions.test.js` | exit 0; 207 tests, 207 pass, 0 fail |
| Scoped diff hygiene | `git diff --check -- client/index.html client/styles.css` | exit 0; no whitespace errors (line-ending notices only) |

No JS, host, harness, server, stage, or commit operation was performed. Runtime screenshot confirmation remains for the separate visual-QA lane.
