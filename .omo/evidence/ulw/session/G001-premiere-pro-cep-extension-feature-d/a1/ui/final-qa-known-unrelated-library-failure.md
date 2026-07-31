# Known unrelated full-suite failure classification

During the first focused/full-suite run at the earlier source identity, the only failure was:

- Test: `library PSD and PDF-compatible AI cards hydrate real cached thumbnails automatically`
- Location: `tests/panel-regressions.test.js:2147`
- Assertion: `library asset renderer is missing`
- Missing symbol named by the concurrent work: `LIBRARY_DESIGN_PROXY_DIR_NAME`
- Project Media tests and browser scenarios were green in that same run.

QA did not edit or fix this Library surface. A concurrent worktree update then changed `client/index.js` (hash `d7aab16d0c74bc9da05eb23ab32b2e48d020ede4` → `ccc4dcef84c308bf6d3d2b64c72e82df06053729`). Against that current source identity, the final full suite is green: 529 tests, 528 pass, 0 fail, 1 skip. The earlier failure is retained here as the required unrelated regression classification.
