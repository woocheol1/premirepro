# Runtime QA Report - Subtitle NG Candidates

## Scope

- Added the subtitle "NG 후보" subtab next to the word list subtab.
- Connected automatic candidate analysis after subtitle generation, history restore, backup restore, reflow, and preview edits.
- Added explicit, user-triggered sequence marker creation for NG candidates.
- Did not run live install, uninstall, CEP extension copy, or Premiere Pro.

## Harness Boundary

- Followed `premiere-agent-runtime-qa` static/test workflow.
- Live Premiere verification remains manual coverage.
- No credentials or local private data were stored.

## Implementation Notes

- Candidate analysis uses processed subtitle entries.
- Candidate seek converts relative subtitle time to active timeline time by adding the subtitle target timeline start.
- Caption item color changes were not implemented because the current CEP/ExtendScript path does not expose a stable caption-item color API; marker fallback is used instead.
- Marker creation stores a `TF_AGENT_NG:<id>` key in marker comments and skips duplicate markers with the same key near the same time.

## Verification

- `node --check client\index.js` passed.
- `node --test tests\*.test.js` passed: 155 tests.
- Existing host JSX syntax coverage in `tests\panel-regressions.test.js` passed.

## Files Touched

- `client/index.html`
- `client/index.js`
- `client/styles.css`
- `client/subtitle-ng-model.js`
- `host/index.jsx`
- `tests/panel-regressions.test.js`
- `tests/subtitle-ng-model.test.js`
