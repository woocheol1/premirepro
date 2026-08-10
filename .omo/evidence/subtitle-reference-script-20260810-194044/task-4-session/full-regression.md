# Full Node regression

The plan's literal `node --test tests` is not a supported directory invocation under the installed Node `v24.18.0`, so Git Bash expanded all 67 test files explicitly.

Invocation: `C:\Program Files\Git\bin\bash.exe -lc 'node --test --test-reporter=tap tests/*.test.js'`

Exit code: `1`

Fresh TAP summary:

```text
not ok 694 - silence panel keeps live range rows without duplicate refresh choices
not ok 861 - subtitle delivery stage exclusively exposes caption and file export controls
# tests 979
# suites 0
# pass 976
# fail 2
# cancelled 0
# skipped 1
# todo 0
# duration_ms 3184.3667
```

Both failures are pre-existing exact-class HTML matcher drift, outside Todo 4 ownership:

1. `tests/silence-analysis-range.test.js:274` expects `/class="subtitle-source-actions silence-analysis-range-actions"/`.
2. `tests/subtitle-sequence-sync.test.js:61` expects the command dock as `<div class="subtitle-command-dock">`, while the live unchanged markup is `<div id="subtitleCommandDock" class="subtitle-command-dock">` at `client/index.html:1200`.

The parent coordinator and Todo 3 owner independently attributed the second assertion as stale and directed that Todo 4 must not edit or weaken it. Todo 4 changed neither `client/index.html` nor either failing assertion. The four other sequence-sync tests pass in the focused invocation recorded in `green.md`.

