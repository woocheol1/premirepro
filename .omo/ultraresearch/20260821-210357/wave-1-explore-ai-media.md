# Wave 1: Existing AI and media analysis

## Key findings

- Managed FFmpeg 8.0.1 already powers thumbnails/proxies, silence analysis, and multicam audio analysis.
- No active ffprobe wrapper or generic video frame sampler was found.
- Existing auto-edit schemas accept mediaScene and visual signals with confidence/provenance hashes, but no upstream visual inference producer exists.
- Existing preview cache is source-signature keyed with JSON sidecars and is a strong precedent for sampled-frame/analysis caching.
- WhisperX provides transcript timing that can be joined with sampled frames.

## Evidence

- client/index.js:14190-15615,17682-17922,21298-21455
- client/auto-edit-model.js:147-261
- client/auto-edit-provenance.json:37-327
- client/library-design-preview-model.js:58-182
- runtime-lock.json:1-24

## EXPAND

- LEAD: dedicated ffprobe wrapper - WHY: Premiere metadata can be incomplete - ANGLE: typed metadata boundary.
- LEAD: sampled-frame schema - WHY: stable cache/results need source signature, timestamp, dimensions, hash, method, and failure status - ANGLE: data contract.
- LEAD: scene-boundary and visual-content workers - WHY: current schemas lack producers - ANGLE: provider architecture.
- LEAD: cancellation/cache/provenance/temporal-join tests - WHY: subtle boundary behavior - ANGLE: verification plan.

