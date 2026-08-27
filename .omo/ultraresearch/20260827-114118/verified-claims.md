# Verified high-risk claims

- Existing keyframes in the target range are replaced/removed by conversion. Corroborated by LucaMotive's manual and the supplied video, which explicitly shows repeat conversion overwriting prior keyframes; counter-search found no preserve/merge mode.
- The public Premiere UXP API does not expose mask-path geometry or tracking-data APIs. Verified against official Adobe documentation and SHA-pinned official docs/sample repositories; only Object Mask presence detection exists.

## High-risk unresolved annex

- “At least 3× faster” and “about 10 seconds” are unbenchmarked vendor marketing claims.
- Exact product launch/publication date is not accessible.
- Parsing the saved `.prproj` is a strong architectural inference, not a disclosed or byte-level-proven vendor implementation.

