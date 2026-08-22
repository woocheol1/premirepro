# Wave 3: Desktop FFmpeg sidecar precedent

## Key findings

- OpenReel contains a design spec, not implemented proof, for typed jobs, progress, temp cleanup, and renderer isolation.
- LosslessCut implements owned FFmpeg children, AbortController cancellation, stderr progress parsing, startup timeout, and stream backpressure.
- Neither inspected implementation proves robust Windows descendant process-tree termination or HTTP Range serving.
- Existing project-local FFmpeg jobs are therefore more trustworthy as the starting point than importing an unverified sidecar architecture.

## Sources

- https://github.com/Augani/openreel-video/blob/2566c34e0f8ea22992a85f3ff16e048307b49365/docs/superpowers/specs/2026-06-02-electron-desktop-native-offload-design.md
- https://github.com/mifi/lossless-cut/blob/e1f4348637575bb21fe9bc2ba70e0f9a70cbafaf/src/main/ffmpeg.ts
- https://github.com/mifi/lossless-cut/blob/e1f4348637575bb21fe9bc2ba70e0f9a70cbafaf/src/main/compatPlayer.ts

## EXPAND

none - Windows process-tree termination remains an implementation-time test.

