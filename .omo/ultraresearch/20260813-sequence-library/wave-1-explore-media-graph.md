# Wave 1: timeline dependency graph

- `getTimelineInventory()` / `autoEditSnapshotForSequence()` is the strongest existing graph (`host/index.jsx:10885-12397`, exposed at `:14683-14690`). It walks all exposed video/audio track items and records project-item IDs, media paths/status, timing, speed/reverse/time-remap, links, gaps, nests, multicam/merged flags, captions and fingerprints.
- The older context scanners are capped and unsuitable (`host/index.jsx:183-345`).
- Packaging gaps: nested sequences are detected but not recursively expanded; proxies and MOGRT dependencies are not explicitly enumerated; caption text is on-demand; merged/multicam clips are detected but intentionally unsupported by Auto Edit.

## EXPAND

- LEAD: verify the exact schema needed for recursive dependency closure.
- LEAD: inspect clone/apply/restore transaction safeguards for safe staging.
- LEAD: establish handling policies for captions, proxies, MOGRT, merged clips and multicam.

