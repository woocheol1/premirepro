# Project Media compact desktop layout

## User-observed outcome

The Project Media header and controls now consume materially less vertical space before the result inventory:

- Title, three metrics, and refresh share one desktop grid row.
- Search and discovered-extension chips share one primary grid row.
- Bin, status, sort, direction, visible count, and reset share one secondary grid row where width allows.
- The workspace gap is reduced from 8px to 6px, summary/control padding from the shared 12px default to 8px, metric padding from 8px 12px to 5px 9px, and refresh height from 36px to 32px.
- At 760px, the heading and primary controls wrap explicitly and the result group spans the filter grid. At 620px the heading stacks, and at 380px the filter grid and result actions stack to one column.

All existing control IDs, DOM order, labels, button types, ARIA state, handlers, and focus-visible rules remain intact. No host or harness file was changed. Browser QA remains reserved for the separate visual-QA lane.

## Focused RED before layout production changes

Invocation:

`node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js`

Binary observable: exit 1; 1 test, 0 pass, 1 fail. The assertion reported exactly five missing compact contracts: the combined overview, combined search/extensions row, desktop overview grid, desktop primary grid, and 760px primary-row wrap.

## Final source identity

Invocation:

`git hash-object client/index.html client/index.js client/styles.css tests/panel-regressions.test.js`

Output order matches the invocation:

- `00e615f946f41b1210be24c9b3f0230ec3b5b538`
- `8fc9d6ab94e01bdcabd6186641d07d9a0ed8ab4d`
- `7fda18e9ff773f237060d19895e9079516b29e70`
- `6257dcab26dbbd3d0644c544cfe9415f23c786ef`

## Final GREEN

| Scenario | Invocation | Binary observable |
| --- | --- | --- |
| Client controller syntax | `node --check client/index.js` | exit 0 |
| Dedicated Project Media model and host behavior | `node --test tests/project-media-model.test.js tests/project-media-host.test.js` | exit 0; 18 tests, 18 pass, 0 fail |
| Focused compact Project Media panel contract | `node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js` | exit 0; 1 test, 1 pass, 0 fail |
| Repository-wide AI panel forbidden-token regression | `node --test tests/ai-edit-panel.test.js` | exit 0; 74 tests, 74 pass, 0 fail |
| Full panel regression surface | `node --test tests/panel-regressions.test.js` | exit 0; 206 tests, 206 pass, 0 fail |
| Forbidden token remains absent from `client/index.js` | `rg -n -i 'placeholder' client/index.js` | exit 1 with empty stdout/stderr, the expected ripgrep no-match result |
| Owned UI/test patch hygiene | `git diff --check -- client/index.html client/index.js client/styles.css tests/panel-regressions.test.js` | exit 0; no whitespace errors (line-ending notices only) |
