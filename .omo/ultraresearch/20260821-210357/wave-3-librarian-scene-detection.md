# Wave 3: Scene detector decision

## Key findings

- FFmpeg scene scoring is the cheapest dependency-free baseline and preserves decoded PTS well.
- PySceneDetect adds adaptive motion handling and dedicated fade detection with modest Python/OpenCV cost.
- TransNetV2 reports better public benchmark accuracy but has the heaviest and oldest runtime/model packaging path and requires explicit frame-index-to-PTS mapping for VFR.
- MVP recommendation: FFmpeg first-pass/fallback; PySceneDetect optional detailed mode; TransNetV2 only as a later high-accuracy optional runtime.

## Sources

- https://github.com/FFmpeg/FFmpeg/blob/40000d0f5bd6f2ddd162db1131f8a832ea04d64f/libavfilter/vf_scdet.c#L160-L173
- https://www.scenedetect.com/docs/latest/api/detectors.html
- https://github.com/NVlabs/ShotBench/blob/main/README.md
- https://github.com/soCzech/TransNetV2/blob/85cef72af9a916bdfd7cc94a670c9cdfbf12d1ed/inference/README.md

## EXPAND

none - representative-footage benchmarking is the next implementation QA gate.

