# Wave 3: CEP/Node folder capabilities

## Key findings

- CEP enables Node but does not pin a Node version; modern recursive watcher/file-ID features cannot be assumed.
- Existing arbitrary-folder scans are explicit synchronous rescans, not watchers.
- MVP should use bounded authoritative rescans, weak path/size/mtime fingerprints, per-entry errors, and skip ambiguous reparse directories.
- Watchers can only be advisory invalidation hints.
- Stable FILE_ID_128 identity, exact reparse tags, guaranteed cross-rename identity, and no-loss recursive watching require a native Win32 helper that does not exist.

## Evidence

- CSXS/manifest.xml
- client/index.js scanLibraryFolder/walkLibraryFolder
- host/index.jsx project-media traversal

## EXPAND

none - runtime feature detection is an implementation requirement, not an open research lead.

