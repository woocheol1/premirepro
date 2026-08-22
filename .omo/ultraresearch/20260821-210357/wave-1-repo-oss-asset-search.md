# Wave 1: OSS asset indexing patterns

## Key findings

- Strong pattern: fast recursive discovery/stat first, deferred ffprobe/enrichment later.
- Enrichment should be independently staged and report metadata, scenes, visual embeddings, transcript, and failures separately.
- Stable identity combines mtime/size fast path with content hashing when moves/duplicates matter.
- Scene-level records and model/provider/version-aware embedding caches are more useful than one asset-level caption.
- Missing/unmounted media should become stale/offline, not be deleted from the catalog.

## Sources

- https://github.com/JasonMakes801/fennec-search/blob/460162cab2e5c09bf939afd859a862706234c9a6/ingest/scanner.py
- https://github.com/JasonMakes801/fennec-search/blob/460162cab2e5c09bf939afd859a862706234c9a6/ingest/enrichment.py
- https://github.com/joaoh82/pacingjosh-video-manager/blob/6ef6a5702547db3a4929de14801b191d492f4329/backend-rust/src/services/scanner.rs
- https://github.com/thoherr/maki/tree/b59676002331985d75a6305015f612ea38a4173e

## EXPAND

- LEAD: durable per-stage job states and stale-source state - WHY: resumability/offline drives - ANGLE: result schema.
- LEAD: tiered checksum identity and derivative cache key - WHY: moved/changed media - ANGLE: source fingerprint.
- LEAD: cheap basic index before optional ML enrichment - WHY: responsive UX and optional runtimes - ANGLE: phased product.

