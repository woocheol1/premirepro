# Wave 1: FFmpeg / ffprobe

## Key findings

- Container support and codec decoding are separate; probe actual streams and the shipped build's enabled demuxers/decoders.
- ffprobe JSON can provide format, streams, chapters, timestamps, rotation/color/HDR side data; frame counting and full frame enumeration are expensive.
- Timestamp-based sampling is required for VFR. Fast seek is keyframe-oriented; accurate extraction decodes/discards and is slower.
- Scene score is a visual-change heuristic, not semantic scene understanding.
- Windows redistribution depends on the exact FFmpeg build; LGPL/GPL/nonfree configuration changes obligations.

## Sources

- https://ffmpeg.org/ffprobe.html
- https://ffmpeg.org/ffmpeg.html
- https://ffmpeg.org/ffmpeg-filters.html
- https://ffmpeg.org/general.html
- https://ffmpeg.org/legal.html

## EXPAND

- LEAD: test a representative corpus covering containers, codecs, VFR, rotation, HDR, and damaged indexes - WHY: compatibility is build- and media-dependent - ANGLE: probe and rendered-frame comparison.
- LEAD: compare fast seek, accurate seek, and full-decode timestamp selection - WHY: frame identity can differ - ANGLE: frame hashes.
- LEAD: inspect the exact Windows binary build configuration and license notices - WHY: packaging legality and capabilities depend on it - ANGLE: buildconf/formats/decoders/filters.

