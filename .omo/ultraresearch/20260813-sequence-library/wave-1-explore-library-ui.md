# Wave 1: library UI and thumbnails

- Existing library catalog already provides folder navigation, card/list modes, filters, pagination, persisted layout, selection inspector, import/timeline actions (`client/index.html:709-833`, `client/index.js:10745-15365`).
- It has filesystem-persisted image proxies and MOGRT previews; ordinary video frame thumbnails are in-memory and regenerated.
- Host path-based import/dedupe exists (`host/index.jsx:6012-6115, 6252-6485`).
- Gaps: no sequence asset/manifest model, no sequence metadata, no sequence thumbnail contract, no import-from-project action, no sequence-library tests.

## EXPAND

- LEAD: define a manifest and persistent thumbnail invalidation scheme.
- LEAD: reuse project-media metadata/status model for dependency warnings.
- DEAD END: remote media-search normalization does not solve local sequence persistence.

