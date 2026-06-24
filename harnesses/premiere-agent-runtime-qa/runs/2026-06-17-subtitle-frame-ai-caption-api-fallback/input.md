# Input

User requested a harness-based improvement after a fix for subtitle insight and Frame AI thumbnail subtitle fallback behavior.

## Target Behavior

- When Premiere CEP cannot expose readable caption track APIs, subtitle insight refresh should not fail if the panel already has a current subtitle result for the active sequence.
- Frame AI thumbnail subtitle reflection should use the same current subtitle result fallback.
- The fallback must not mix subtitles from another active sequence.

## Scope

- Client fallback path in `client/index.js`.
- Static regression coverage in `tests/panel-regressions.test.js`.
- Browser-testable UI harness coverage in `tests/subtitle_frame_ai_ui_harness.py`.

