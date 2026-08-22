# Wave 3: Proxy validation contract

## Key findings

- Current video proxy path atomically renames a temp file but accepts cached/generated output based on existence and FFmpeg exit code only.
- Safe publication needs a pre-generation source snapshot, ffprobe validation of the temp MP4, source re-stat, cancellation state, and atomic publish.
- Minimum validation: regular nonempty file, video stream, expected H.264/yuv420p, positive dimensions/duration, duration within the 30-second cap, unchanged source.
- Playback should receive a structured ready/failed/stale/cancelled result rather than an unvalidated path.

## Evidence

- client/index.js:15524-15623,14986-15022,15816-15824
- client/library-design-preview-model.js:35-120
- tests/panel-regressions.test.js:2337-2351

## EXPAND

none - all returned bullets are verified findings.

