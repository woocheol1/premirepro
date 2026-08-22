# Wave 1: OSS video pipeline patterns

## Key findings

- Strong common pattern: ffprobe JSON, scene/keyframe extraction, per-scene model work, normalized JSON/JSONL scene graph, and proxy output.
- PySceneDetect uses VFR-aware PTS fields and list-based subprocess invocation; rawvideo neural detectors add throughput but more process complexity.
- Separate overview/detailed/full modes prevent long footage from defaulting to expensive full analysis.
- Progressive JSONL is useful for progress, cancellation, and crash recovery.
- Frame and result artifacts should use job-owned cache directories, argument-array spawning, continuous stderr draining, atomic writes, and process-tree cancellation.

## Sources

- https://github.com/Breakthrough/PySceneDetect/blob/131c5f60c9d40dd8fd281941d9b10a6a44fed4cc/scenedetect/output/video.py
- https://github.com/soCzech/TransNetV2/blob/master/inference/README.md
- https://github.com/vonzelle-vzt/vzt-video-intel
- https://github.com/OAMaestro/video-vision-mcp

## EXPAND

- LEAD: inspect vzt-video-intel at pinned SHA - WHY: exact JSONL/cancellation schema - ANGLE: repo trace.
- LEAD: inspect OpenReel native sidecar - WHY: Windows process-tree handling - ANGLE: repo trace.
- LEAD: compare FFmpeg scene score, PySceneDetect, and TransNetV2 - WHY: quality/performance tradeoff - ANGLE: benchmark.
- LEAD: proxy validation stage - WHY: do not expose corrupt/incomplete preview - ANGLE: ffprobe duration/stream check.

