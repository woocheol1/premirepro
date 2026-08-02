# Wave 1: Repository Evidence

## Current payload chain

- `client/index.js:12658-12710` sends AI/PDF assets through `libraryDesignTimelinePayload` before invoking the host.
- `client/index.js:4300-4311` replaces `payload.path` with the generated PNG, changes the name/asset type/extension to PNG, and keeps the original only in `sourcePath` and `sourceExtension`.
- `host/index.jsx:5299-5349` imports only `payload.path`; it does not inspect `sourcePath`.
- `host/index.jsx:5592-5700` inserts the resulting imported `ProjectItem`, so the timeline clip is backed by the PNG proxy.
- The original file remains the cache/source model identity, but it is not the imported Premiere media item in this path.

## History and contract

- Proxy handoff for AI/PDF was introduced by commit `750d74bcc5b563ae8d40d3723e2c00d41af47ab2` on 2026-08-01.
- Before that change, generic library import passed the selected path to `project.importFiles`; only SVG had a special safe-proxy path.
- `tests/panel-regressions.test.js:2515-2542` now asserts PNG proxy handoff for SVG/AI/PDF.
- Direct original import remains reachable through `importLibraryAsset` -> `importLibraryItem` -> `project.importFiles`, but actual acceptance is controlled by Premiere.
- The README describes generic `Project.importFiles` behavior and SVG proxying, while current tests silently broaden that proxy contract to AI/PDF.

## Expansion lead

Audit all downstream result consumers before recommending a split AI-direct/PDF-convert behavior.
