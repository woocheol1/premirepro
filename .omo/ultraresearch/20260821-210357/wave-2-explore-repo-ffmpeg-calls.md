# Wave 2: Exact in-repo FFmpeg reuse

## Key findings

- Existing image/design/video/project-media preview paths already provide managed FFmpeg discovery, atomic temp-to-final writes, nonempty validation, promise deduplication, and cache signatures.
- Video preview proxy already converts to 30-second H.264 yuv420p MP4 with faststart.
- Current preview spawns are not cancellable; silence analysis supplies the correct cancellable-child lifecycle.
- Design preview cache revalidates the source before commit and is the strongest mutation-safe cache precedent.
- Current-playhead Frame AI capture uses a Premiere host action, not FFmpeg.

## Evidence

- client/index.js:14613-14889,15240-15624,17696-17922,24401-24564
- client/library-design-preview-model.js:1-212

## EXPAND

none - cited spawn sites are evidence, not unchecked leads.

