# Run Notes

## Operation

ui-regression-review with implementation and regression testing.

## Findings

- `listSubtitleRanges()` returned target ranges with `sequenceName` only, not a stable active sequence identity.
- Client state kept `state.subtitleTargets` across sequence changes.
- `resolveSubtitleRange()` accepted the previous target's `timelineStart`/`timelineEnd` and resolved that range against the current active sequence.
- This made a target captured from another sequence usable after switching/nesting, causing wrong subtitle extraction ranges and caption offsets.

## Changes

- Added host `sequenceIdentity(sequence)` and attached `sequenceKey`, `sequenceID`, timebase, zero point, and end metadata to subtitle ranges.
- Added client sequence key helpers and `state.subtitleTargetSequenceKey`.
- Added `ensureCurrentSubtitleTargets()` so generation checks the current active sequence before selecting a range.
- When active sequence changes, old subtitle targets are cleared and ranges are refreshed with a Korean status message.
- Added host-side stale target rejection in `resolveSubtitleRange()`.
- Added caption import validation so a subtitle result generated for another sequence is not inserted into the current sequence with a stale offset.

## Verification

- `node --test tests\panel-regressions.test.js`: pass, 85 tests
- `node --check client\index.js`: pass
- `node --check client\subtitle-ng-model.js`: pass
- `node -e "const fs=require('fs'); const vm=require('vm'); new vm.Script(fs.readFileSync('host/index.jsx','utf8'), {filename:'host/index.jsx'}); console.log('host syntax ok')"`: pass
- `$files = Get-ChildItem -LiteralPath 'tests' -Filter '*.test.js' | ForEach-Object { $_.FullName }; node --test $files`: pass, 141 tests
- `Invoke-WebRequest http://localhost:53150/`: HTTP 200

## Installer

Not run. The prompt explicitly gated installation on a separate explicit install request.

