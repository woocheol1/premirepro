# Wave 2: Exact managed FFmpeg build

## Key findings

- The managed runtime is installed and healthy at %LOCALAPPDATA%\TFAgent\tools\ffmpeg\8.0.1, with matching ffprobe and runtime-manifest readiness.
- It is Gyan 8.0.1 essentials, static, GPL/version3 enabled, with x264/x265/aom/vpx and hardware acceleration support.
- This is not an LGPL-only build. Any optional runtime-pack redistribution must account for GPL obligations; the current network installer downloads the pinned archive rather than embedding it in the public EXE.
- A separate PATH FFmpeg 8.1.2 exists but is irrelevant because the app resolves the managed runtime first.

## Evidence

- runtime-lock.json
- runtime-common.ps1
- install-ffmpeg.ps1
- managed ffmpeg -version/-buildconf/-formats/-decoders/-filters/-L output

## EXPAND

none - all raised bullets are verified findings.

