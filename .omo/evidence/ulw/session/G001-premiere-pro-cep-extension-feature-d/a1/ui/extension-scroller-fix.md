# Project Media 13-chip extension scroller

## Scope and behavior

Source edits are limited to `client/styles.css`, `tests/panel-regressions.test.js`, and the existing Project Media sentence in `DESIGN.md`.

- `.project-media-extension-filters` is a single flex line with `flex-wrap: nowrap`, `max-width: 100%`, and local `overflow-x: auto` / `overflow-y: hidden` containment.
- Extension buttons use `flex: 0 0 auto`, so all 13 Library-supported video extension chips retain readable labels instead of shrinking or wrapping into result-list space.
- Two-pixel inset padding preserves the existing focus-visible outline inside the overflow clip. Keyboard focus remains on the real buttons and causes the browser to reveal an off-screen focused chip.
- The local WebKit scrollbar is six pixels high and token-backed. The scroller stays bounded by the existing `min-width: 0` primary grid and cannot create page-level horizontal overflow.
- The 760/620/380 responsive control layouts remain unchanged; the contained chip row works inside each width.

## Focused RED

Invocation:

`node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js`

Binary observable before CSS production changes: exit 1; 1 test, 0 pass, 1 fail. The only missing contracts were `13 extension chips stay in one contained horizontal scroller` and `extension chips do not shrink inside the scroller`.

## Final source identity

Invocation:

`git hash-object DESIGN.md client/styles.css tests/panel-regressions.test.js`

Output order matches the invocation:

- `99d22df8188754bc47c5ce6374b7cbbe4a3bd234`
- `54f82838b6a538af6024f7fb8ea06dd6f30cec06`
- `fb7788372bb997a3aba4a309aeecc59f2138b666`

## Final GREEN

| Scenario | Invocation | Binary observable |
| --- | --- | --- |
| Panel controller syntax remains valid | `node --check client/index.js` | exit 0 |
| Focused Project Media scroller and responsive contract | `node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js` | exit 0; 1 test, 1 pass, 0 fail |
| AI panel forbidden-token regression | `node --test tests/ai-edit-panel.test.js` | exit 0; 74 tests, 74 pass, 0 fail |
| Owned source/test/design patch hygiene | `git diff --check -- DESIGN.md client/styles.css tests/panel-regressions.test.js` | exit 0; no whitespace errors (line-ending notices only) |

No host, harness, server, staging, or commit operation was performed. Browser QA remains assigned to the separate visual-QA lane.
