# Improvement Proposal

## Trigger

The subtitle insight and Frame AI thumbnail fallback fix initially relied on static/regex regression tests. The reported runtime issue is UI workflow-oriented: Premiere CEP may return `readSequenceCaptions.supported === false`, while the panel still has a usable current subtitle result.

## Classification

- Type: coverage defect
- Harness: `premiere-agent-runtime-qa`
- Surface: client UI, mocked CEP host boundary, subtitle/Frame AI integration

## Change

Add a browser-testable UI harness:

- `tests/subtitle_frame_ai_ui_harness.py`

The harness mocks CEP host responses, seeds a same-sequence current subtitle result, clicks the actual subtitle and Frame AI controls, and verifies fallback UI output plus thumbnail generation readiness.

## Acceptance Criteria

- The harness fails if `readSequenceCaptions supported:false` clears the insight state or shows failure text while a same-sequence subtitle result exists.
- The harness fails if Frame AI thumbnail subtitle reflection does not use the same fallback.
- The harness fails if thumbnail generation remains disabled after valid URL, request text, source frame, and fallback subtitle insight are present.

