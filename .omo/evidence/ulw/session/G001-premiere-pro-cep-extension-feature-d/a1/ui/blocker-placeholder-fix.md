# Forbidden placeholder token blocker fix

## Scope

Production edits are limited to `client/index.js` and `client/styles.css`. The Project Media empty extension hint now uses the `emptyHint` variable and `.project-media-filter-empty-hint` class. The CSS also targets the existing direct child span so the static pre-refresh hint keeps identical presentation without editing markup.

Language-server diagnostics were unavailable: the workspace has no valid TypeScript server and the user previously declined Biome installation. The parser and Node test surfaces below are the blocking validation.

## Independently reproduced RED

Invocation:

`node --test tests/ai-edit-panel.test.js`

Binary observable before the rename: exit 1; 74 tests, 73 pass, 1 fail. The only failure was `current frame AI image output is verified before success` at `tests/ai-edit-panel.test.js:2041`, where `/copyFileSync\([^)]*frameAiGenerated|placeholder|fake success/i` matched the Project Media `placeholder` variable/class text in `client/index.js`.

## Final GREEN at source hashes

- `client/index.js`: `8fc9d6ab94e01bdcabd6186641d07d9a0ed8ab4d`
- `client/styles.css`: `82dbb71209b22a025df960f232349a367ec7751f`

| Scenario | Invocation | Binary observable |
| --- | --- | --- |
| JavaScript parses | `node --check client/index.js` | exit 0 |
| Dedicated Project Media model and host behavior | `node --test tests/project-media-model.test.js tests/project-media-host.test.js` | exit 0; 16 tests, 16 pass, 0 fail |
| Focused Project Media panel integration contract | `node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js` | exit 0; 1 test, 1 pass, 0 fail |
| Repository-wide AI panel forbidden-token regression | `node --test tests/ai-edit-panel.test.js` | exit 0; 74 tests, 74 pass, 0 fail |
| Forbidden token is absent from the checked production file | `rg -n -i 'placeholder' client/index.js` | exit 1 with empty stdout/stderr, the expected ripgrep no-match result |
| Two-file patch hygiene | `git diff --check -- client/index.js client/styles.css` | exit 0; no whitespace errors (line-ending notices only) |

## Out-of-scope broad-suite observation

An additional broad run, `node --test tests/project-media-model.test.js tests/project-media-host.test.js tests/panel-regressions.test.js`, reported 221 pass and 1 fail. The failing assertion was the unrelated `library status shares the path row and command buttons never wrap` at `tests/panel-regressions.test.js:1711` (`library status should sit in the metadata row`), which concerns `client/index.html` and is outside this exclusive two-file fix. In that same run, every Project Media model, host, and panel test passed. No out-of-scope file was modified.
