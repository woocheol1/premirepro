# Run Notes

## Operation

ui-regression-review with implementation and regression testing.

## Findings

- The subtitle tab opens by starting `refreshSubtitleSources()` in the background.
- `refreshSubtitleActionAvailability()` disabled `generateSubtitleButton` whenever `state.subtitleSourceBusy` was true.
- `generateSubtitleFromSelection()` also returned immediately when `state.subtitleSourceBusy` was true.
- This made a slow, stuck, or repeated source refresh block the user's ability to start subtitle generation, even though generation can refresh or reuse the source list itself.

## Changes

- Added `state.subtitleSourceRefreshPromise` so concurrent source refresh calls reuse one in-flight operation.
- Made `refreshSubtitleSources()` return the active refresh promise and clear a stale busy flag when no promise exists.
- Changed `generateSubtitleButton` availability so source refresh does not disable it.
- Added `subtitleGenerationDisabledReason()` for actual disabled states and button title feedback.
- Changed `generateSubtitleFromSelection()` to wait for an in-flight source refresh instead of silently returning.
- Added a panel regression test covering the source-refresh race.

## Verification

- `node --test tests\panel-regressions.test.js`: pass, 83 tests
- `node --check client\index.js`: pass
- `node --check client\subtitle-ng-model.js`: pass
- `$files = Get-ChildItem -LiteralPath 'tests' -Filter '*.test.js' | ForEach-Object { $_.FullName }; node --test $files`: pass, 139 tests
- `node --test tests\*.test.js`: pass, 139 tests
- `Invoke-WebRequest http://localhost:53150/`: HTTP 200

## Installer

Not run. The prompt explicitly gated installation on a separate explicit install request.

