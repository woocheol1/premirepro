# QA Report

## Result

Pass for static/runtime-regression coverage within the harness boundary.

## Findings

- The previous host apply strategy had unsafe manual gap closing after deletion.
- Long-sequence frame handling still had a drift-prone fallback path when `Time.getFormatted()` was unavailable.
- Silence scan/apply payloads did not protect against active sequence changes.
- Apply did not verify that a range still belonged to the scanned target before deleting.

## Verification

- `node --test .\tests\panel-regressions.test.js`: pass, 91 tests.
- `node --check .\client\index.js`: pass.
- `node --test .\tests\*.test.js`: pass, 147 tests.
- Host JSX syntax is covered by the existing panel regression test that validates the host script.

## Manual Coverage Still Required

Live Premiere verification was intentionally not run. Remaining manual checks:

- 20+ minute sequence at 29.97 fps.
- 20+ minute sequence at 23.976 fps.
- Nested sequence clip opened in the active timeline.
- Linked audio/video A1 workflow with multiple silence ranges.
- Stale scan case: scan one sequence, switch active sequence, then apply should fail closed.

## Harness Boundary

No installer, uninstaller, CEP install copy, cache write, or Premiere direct execution was performed.
