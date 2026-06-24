# Run Notes

- Harness: `harnesses/premiere-agent-runtime-qa`
- Operation: `ui-regression-review` plus regression test
- Scenario: subtitle and Frame AI thumbnail flows when `readSequenceCaptions` returns `supported: false`

## Commands

```powershell
python -m py_compile tests\subtitle_frame_ai_ui_harness.py
node --test tests\panel-regressions.test.js
python tests\subtitle_frame_ai_ui_harness.py
```

The Playwright harness was run through a temporary local server:

```powershell
python -m http.server 5173 --bind 127.0.0.1
```

Full regression command also passed:

```powershell
node --test tests\*.test.js
```

## Browser Harness Coverage

- Injected a test-only hook into `client/index.js` at request time without modifying the served source file.
- Mocked CEP host responses:
  - `listSubtitleRanges`: active sequence target succeeds.
  - `readSequenceCaptions`: returns `supported: false` with the same caption API error reported by the user.
- Seeded the panel with a current subtitle result for the same active sequence.
- Clicked `자막 > 제목/설명 > 자막 새로고침`.
- Clicked `Frame AI > 썸네일 > 자막 반영`.
- Verified the UI renders subtitle-derived title/description content, does not show failure text, and enables thumbnail generation once reference URL, request text, source frame, and subtitle insight are present.

## Artifacts

- `harnesses/premiere-agent-runtime-qa/runs/2026-06-17-subtitle-frame-ai-caption-api-fallback/subtitle-frame-ai-caption-api-fallback.png`
- `harnesses/premiere-agent-runtime-qa/runs/subtitle-frame-ai-ui-harness-latest/subtitle-frame-ai-caption-api-fallback.png`

## Manual Coverage

Live Premiere verification remains manual because this run used a browser-testable mocked CEP host. The mocked host reproduces the reported host response shape.

