# Improvement Proposal: AI Edit Duration and Caption Sync Harness Coverage

## Trigger

AI edit plan application previously allowed plans whose model-reported `estimatedAfterSeconds` met the target even when executable `removeTimelineRange` actions could not actually remove enough timeline duration. A related runtime risk is that explicit `moveClip` actions can move video or audio without moving the matching caption range.

## Failure Classification

- Harness defect: the UI harness did not cover target-duration validation failure before apply.
- Integration defect: client validation, host execution results, and caption synchronization need aligned coverage.

## Smallest Durable Patch

- Extend `tests/ai_edit_ui_harness.py` with a target-duration failure scenario.
- Add Node regression tests for action-derived target-duration validation.
- Add a host VM regression test proving `moveClip` also moves native caption items in the same source time range.

## Acceptance

- A 40 second target on an 80 second sequence fails when ripple deletion actions remove only 10 seconds, even if the model claims 35 seconds after edit.
- Overlapping deletion ranges are merged before calculating remaining duration.
- `moveClip` returns caption sync counts and moves caption items by the same delta as the moved clip.
