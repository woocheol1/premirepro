# Wave 2: inventory schema and transactions

- Canonical schema is `timelineInventory` v1 (`client/timeline-inventory-model.js:1-184`) containing one full active-sequence snapshot and catalog-only inactive sequences.
- It records strong project/sequence/track/clip identities, timing, occurrence fingerprints, media/offline state, gaps/links, speed/time-remap/multicam flags and structural caption fingerprints (`host/index.jsx:11838-12184`).
- Nested sequences are detected but not recursively expanded. Exact child resolution must use ProjectItem identity; focused timeline may differ from public active sequence.
- Existing staging transaction verifies clone discovery, captions, occurrence mapping, original immutability, per-operation postconditions and exact rollback/cleanup (`host/index.jsx:13206-14337`).
- Packaging can remain read-only unless it temporarily clones/reduces a project; any mutation should reuse these identity/cleanup guards rather than introduce a second transaction system.

## EXPAND

none — schema and transaction lead is closed; remaining recursion/dependency policy is assigned separately.
