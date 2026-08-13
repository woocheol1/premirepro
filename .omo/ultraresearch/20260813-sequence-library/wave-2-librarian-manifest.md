# Wave 2: manifest, integrity and recovery

- Use streaming SHA-256 plus byte size as canonical content identity; copy to package-local `.partial`, verify, then same-volume rename and write manifest/completion marker last.
- Store normalized relative POSIX paths; absolute source URI is provenance only. Reject traversal, duplicate normalized paths and mutable overwrite.
- Sources/precedents: https://github.com/git-lfs/git-lfs/blob/af13aa8f259f958049d3703252068e125b412d5e/docs/spec.md#L217-L223 , https://github.com/rclone/rclone/blob/cfdc9d05584f4bc97e6279394a3e2e8a207988a9/docs/content/docs.md#L1070-L1089 , https://datatracker.ietf.org/doc/rfc8089/#section-E.2 , https://docs.python.org/3/library/hashlib.html#hashlib.hash.update
- Recovery is state-driven per entry; existence alone is not success. Direct `.prproj` rewriting remains out of scope.

## EXPAND

- LEAD: decide whether v1 uses physical object-pool dedupe or only detects duplicate content.
- LEAD: verify interrupted copy, network/removable loss, source mutation and cross-platform path cases.

