# Wave 3: smallest honest V1

- Core project-only sequence save/import is feasible now because CEP exposes `exportAsProject` and `importSequences`; current TF-agent lacks wrappers for both.
- Current repo already provides exact sequence identity/inventory, filesystem-backed library UI, Node storage and safe host-call patterns.
- V1 should be source-read-only, save a verified native `.prproj` plus manifest/poster, and import with a before/after identity receipt.
- Portable media-copy mode is a separate advanced capability: copy explicitly discovered ordinary media, hash/verify it, and flag special dependencies; never imply Project Manager parity.
- Physical content-addressed object-pool dedupe, trim/transcode, Dynamic Link collection, full font/plugin closure and UXP migration are later phases.

## EXPAND

none — scope decision reached.

