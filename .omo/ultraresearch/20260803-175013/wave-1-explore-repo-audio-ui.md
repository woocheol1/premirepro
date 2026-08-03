# Wave 1: Repository Audio UI

## Findings

- Utility > Audio is currently display-only: controls and guide are in `client/index.html:696-803`; state and rendering in `client/index.js:19200-19480`.
- `client/audio-tool-model.js:10-72` already clamps speed 50-200%, computes `pitchRatio = round(100 / speedPercent, 2)`, and builds an `applyAudioSpeedPitch` action.
- `host/index.jsx:7833-8170,9911-10035` already implements selected-audio discovery, QE speed mutation, Pitch Shifter insertion/reuse, and property mutation.
- The client should use the generic `hostJsonCall("applyActions", {actions:[payload]})` bridge; no direct host export exists.
- `tests/panel-regressions.test.js:964-975,1015-1053` intentionally asserts there is no Apply button; those contracts would need to change for implementation.

## Sources

- Repository files above, inspected at current worktree state.

## EXPAND

- LEAD: `client/index.js:30196-30207` generic `applyActions` result parsing — WHY: establishes exact envelope and error handling for the new button — ANGLE: mirror this pattern in `applyAudioSpeedPitchToSelection`.

