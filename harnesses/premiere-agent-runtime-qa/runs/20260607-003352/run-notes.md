# Run Notes

## Investigation

- Read harness manifest, workflow, core rules, Codex adapter, and failure taxonomy.
- Reviewed `client/index.js`, `client/silence-ui-model.js`, `host/index.jsx`, and existing `tests/*.test.js`.
- Confirmed scan settings (`thresholdDb`, `minDuration`, `padding`) are included in scan/apply payloads and stale settings are already rejected client-side.
- Confirmed ffmpeg silence ranges are source-time ranges offset by `sourceIn`, then mapped to active timeline seconds.
- Identified the highest-risk apply path:
  - ranges were applied back-to-front,
  - clips were removed with `clip.remove(0, 1)`,
  - later clips were manually shifted with `clip.move(delta)`.

## Root Cause Hypothesis

The long-video destructive behavior was most likely in host apply, not scan:

- manual gap close can interact badly with linked audio/video track items and ripple semantics;
- fallback manual timecode still converted total frames through rounded nominal fps, drifting on non-integer frame rates;
- silence apply did not carry or validate active sequence identity;
- range deletion did not fail closed when the range no longer matched the scanned target clip.

## Changes

- Added RED tests for:
  - Premiere ripple removal without manual `shiftItems`;
  - stale active sequence rejection before delete;
  - target intersection validation before cutting;
  - active sequence frame-duration snapping and safer manual timecode fallback.
- Updated `host/index.jsx`:
  - target payloads now carry sequence identity and frame duration;
  - apply resolves sequence mismatch before deletion;
  - `snapSecondsToFrame` uses `sequenceFrameDurationSeconds`;
  - manual fallback timecode derives clock time from seconds and only frame number from frame duration;
  - deletion validates scanned target intersection before razor/remove;
  - gap close uses `TrackItem.remove(ripple, alignToVideo)` instead of separate manual `move()`.
- Updated `client/index.js`:
  - apply payload includes the scanned target `sequenceKey`.
- Updated regression tests to reflect the safer apply contract.

## Commands

- `node --test .\tests\panel-regressions.test.js` failed after RED tests were added.
- `node --test .\tests\panel-regressions.test.js` passed after implementation.
- `node --check .\client\index.js` passed.
- `node --test .\tests\*.test.js` passed.
- `rg` static pattern check found no `removedOffset`, `Math.round(fps)`, manual `shiftItems`, or old `front-to-back` apply assumptions in production code.
