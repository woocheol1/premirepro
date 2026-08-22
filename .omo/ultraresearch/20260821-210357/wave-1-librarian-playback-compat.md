# Wave 1: CEP/browser playback compatibility

## Key findings

- Direct HTML video playback is much narrower than ffprobe/FFmpeg analysis support.
- MP4 H.264/AAC is the safest fast path; MOV/H.264 is conditional; HEVC, ProRes, MXF, 10-bit, alpha, and unusual audio need proxy fallback.
- Blob URLs and byte ranges do not add missing decoder support.
- Local file URLs are fragile in CEP; loopback HTTP with byte ranges, allowlisting, and a random token is the strongest large-file preview path.
- Use real load/error events after canPlayType; canPlayType is only a hint.

## Sources

- https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_11.x/Documentation/CEP%2011.1%20HTML%20Extension%20Cookbook.md
- https://www.chromium.org/audio-video/
- https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Range_requests
- https://github.com/Adobe-CEP/CEP-Resources/issues/387

## EXPAND

none - remaining uncertainty is the exact installed CEP/CEF build and host hardware.

