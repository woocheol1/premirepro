# Project Media 761-820px cascade containment fix

## Confirmed cause and scoped fix

The former Project Media rules inside an early `@media (max-width: 980px)` block appeared responsive but were overridden by later base `.project-media-filter-row` and `.project-media-row` declarations of equal specificity. At 761-820px, their large minimum tracks could therefore clip filter and inventory content.

Source edits are limited to `client/styles.css` and the focused Project Media contract in `tests/panel-regressions.test.js`.

- Removed the ineffective early Project Media grid declarations while preserving the surrounding shared media query.
- Added `@media (min-width: 761px) and (max-width: 980px)` after all base Project Media rules and before the existing 760px fallback.
- Mid-width filter tracks now use three `minmax(0, ...)` fields, an 80px direction track, and a shrink-safe 132px result track. Fixed minimum including four gaps is 244px.
- All six inventory columns use `minmax(0, ...)`; cells and status explicitly retain `min-width: 0`.
- Result count text ellipsizes before it can force the row wider, while reset remains non-shrinking.
- `.project-media-list` now hides x-overflow. The extension chip container remains the only Project Media rule with `overflow-x: auto`.
- At exactly 760px, the later two-column filter and responsive card-row rules remain authoritative.

CSS language-server diagnostics remain unavailable because Biome installation was previously declined.

## Focused RED

Invocation:

`node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js`

Binary observable before the CSS fix: exit 1; 1 test, 0 pass, 1 fail. The missing contracts were the post-base 761-980 override, shrink-safe 800/761 filter tracks, shrink-safe 800/761 inventory tracks, and the effective breakpoint.

## Width-specific static proof

A read-only `node -e` cascade assertion checked source order, query applicability at 800/761/760, mid-width filter and six-column row tracks, 760 fallbacks, list containment, status shrinkability, and the single intended x-scroller.

Binary observable, exit 0:

`WIDTH_CASCADE_PROOF={"cascadeOrder":true,"width800":true,"width761":true,"width760":true,"midFilter":true,"midRows":true,"narrowFilter":true,"narrowRows":true,"listContained":true,"statusShrink":true,"singleXScroller":true}`

`MID_FILTER_FIXED_MIN_PX=244`

## Final source identity

Invocation:

`git hash-object client/styles.css tests/panel-regressions.test.js`

- CSS: `c2664340c2f7430ebdb186b50c926b925e5a4e8c`
- focused panel test: `8c9b847d54b224663e20c8792c1a7746c89b3c3e`

## Final regression evidence

| Scenario | Invocation | Binary observable |
| --- | --- | --- |
| Focused Project Media responsive contract | `node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js` | exit 0; 1 test, 1 pass, 0 fail |
| Full panel regression surface | `node --test tests/panel-regressions.test.js` | exit 0; 207 tests, 207 pass, 0 fail |
| Scoped diff hygiene | `git diff --check -- client/styles.css tests/panel-regressions.test.js` | exit 0; no whitespace errors (line-ending notices only) |

No markup, JS, host, harness, server, stage, or commit operation was performed.
