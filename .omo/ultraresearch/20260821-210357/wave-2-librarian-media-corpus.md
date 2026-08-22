# Wave 2: Compatibility QA corpus

## Key findings

- Prefer deterministic synthetic fixtures with commands, FFmpeg version/build, hashes, and expected ffprobe JSON.
- Matrix should cover container and codec independently, plus VFR, rotation, HDR, alpha, damaged indexes, truncation, and corrupt packets.
- Analysis/probe and panel playback are separate test tracks; deliberate probe-success/playback-failure cases are essential.
- FADGI/Library of Congress offers a primary public-domain MXF fixture source.

## Sources

- https://www.digitizationguidelines.gov/guidelines/MXF_app_sampleFiles.html
- https://ffmpeg.org/ffmpeg-formats.html
- https://ffmpeg.org/ffmpeg-codecs.html
- https://learn.microsoft.com/en-us/windows/win32/directshow/avi-riff-file-reference
- https://www.apple.com.cn/final-cut-pro/docs/Apple_ProRes_White_Paper_December_2013.pdf

## EXPAND

none - exact installed CEP decoder matrix remains covered by runtime/build verification.

