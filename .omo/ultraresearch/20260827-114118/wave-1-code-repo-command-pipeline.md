# Wave 1: Repository command pipeline

## Findings

- Client → bridge parses/validates actions → action preview → host `applyActionPayload` → final result. Generic actions have cancellation and timeout, but no per-keyframe transaction/progress/rollback model.
- Zoom writes Position/Scale keyframes using feature-specific code; Cutout stores PNG plus region metadata without temporal samples.
- Undo is exposed as a host method, not tied to action transactions.
- A tracked-mask conversion contract would need stable source/target identity, imported temporal samples, output mapping, preconditions, written/removed counts, progress, partial-failure detail and rollback.

## EXPAND

- Inspect `host/index.jsx:7680-8260` for Zoom target/property/keyframe logic.
- Inspect `host/index.jsx:3927-4915` for transaction/cancellation/undo patterns.
- Inspect `host/index.jsx:14100-15490` for Auto Edit rollback.
- Inspect `bridge/server.js:1030-1235` for action handoff/result completion.
- Inspect Cutout controller/runtime for progress-file schemas.

