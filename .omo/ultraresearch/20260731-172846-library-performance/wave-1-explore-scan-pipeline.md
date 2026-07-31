# Wave 1 — Scan pipeline

## Key findings

- `client/index.js:9773-9813` yields once for paint, then runs `scanLibraryFolder()` synchronously under `libraryBusy`.
- `client/index.js:9816-9908` uses recursive `readdirSync` plus per-entry `statSync`; "all" mode accepts up to 1,200 assets and then sorts the complete result.
- `client/index.js:10086-10228` recomputes extension counts and filters across the full source on renders; pagination limits DOM cards to 120 but does not reduce scan/filter work.
- `client/index.js:9175-9182` rebuilds favorites with fresh synchronous existence/stat calls.
- Video hydration has a run token; the MOGRT queue does not.
- Source-contract tests exist, but no runtime filesystem-throughput or responsiveness benchmark exists.

## EXPAND

- LEAD: `client/index.js:5336-5339` startup auto-refresh trigger — WHY: may scan immediately after initial renders and duplicate startup work — ANGLE: inspect initialization sequence and whether `loadLibraryFolders` plus tool activation both call refresh.
- LEAD: `client/index.js:10851-10945` MOGRT queue lacks run token — WHY: stale async preview can mutate current cards — ANGLE: trace navigation/refresh interactions and compare with video `libraryThumbRunId`.
- DEAD END: No dedicated runtime filesystem-scan tests; only regex/source-contract assertions in `tests/panel-regressions.test.js`.
