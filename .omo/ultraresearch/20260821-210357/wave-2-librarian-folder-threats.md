# Wave 2: Windows folder-ingest threat model

## Key findings

- Default should not recurse into reparse-point directories; following links requires resolved-target containment and a visited identity set.
- Volume/file ID is stronger than path for aliases/hard links, but Node/CEP support must be confirmed.
- Watcher events are hints; overflow/failure requires a debounced full reconciliation.
- Probe results should be rejected if size/mtime/file identity changes during analysis.
- SMB/UNC media needs offline/unstable states, bounded retries, and no permanent deletion on disconnect.
- Access denied should be per-item, and huge trees require streaming bounded queues and cancellation.

## Sources

- https://learn.microsoft.com/en-us/windows/win32/fileio/reparse-points
- https://learn.microsoft.com/en-us/windows/win32/fileio/hard-links-and-junctions
- https://learn.microsoft.com/en-us/windows/win32/fileio/obtaining-directory-change-notifications
- https://learn.microsoft.com/en-us/windows/win32/fileio/maximum-file-path-limitation
- https://www.rfc-editor.org/rfc/rfc8089.html

## EXPAND

- LEAD: confirm current CEP/Node ability to inspect reparse points, watcher overflow, and file IDs - WHY: native helper may otherwise be needed - ANGLE: repository/runtime capability.

