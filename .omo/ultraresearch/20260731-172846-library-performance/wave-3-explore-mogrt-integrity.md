# Wave 3 — MOGRT integrity closure

- Cache fingerprint is path/mtime/size only; same-metadata content replacement can collide.
- Manifest JSON is accepted without schema, source fingerprint, output containment, extension allowlist, or regular-file validation.
- Extraction child has no timeout/cancel handle; callback can commit after lifecycle invalidation.
- Existing `bridge/server.js:1570-1617` provides the repository's Windows `taskkill /pid /t /f` process-tree pattern.
- Closed design: monotonic generation plus fingerprint, validated contained manifest, atomic temp/rename output, cancellable timeout-bounded child, stale callback tests.

## EXPAND

none — no additional MOGRT extraction source paths exist.
