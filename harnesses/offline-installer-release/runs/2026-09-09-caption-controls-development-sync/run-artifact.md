# Caption source controls development sync

Scope: update the existing installed CEP panel only. No installer build, runtime dependency change, release output, project edit, or restart of Premiere.

- User requested removal of the refresh button and no timeline controls on the generated subtitle source.
- Removed standalone refresh from both source views. Active timeline source card reimports directly.
- Added explicit CSS hiding for the whole timeline-only control group; multiple-track selector never appears on generated source.
- Browser regression reproduced presence of the old button (1 !== 0), then passed after fix.
- Feature unit/contract tests: 49/49 pass. Chrome source-switch, empty, error, busy, reentry and 375/768/1280 screenshot scenarios pass. Host snapshot boundary mocked.
- Installed 3 files; all SHA-256 values match source. Prior installed bytes are backed up in the local task artifact.
- Evidence: artifacts/timeline-caption-direct-20260909/installed-controls-sync.json, button-removal-tests.log, button-removal-qa.log, generated-*.png, browser-*.png.
- Native UI inspection could not start: node_repl exited during Windows sandbox setup (helper_unknown_error). Running panel reload not performed; user can close and reopen the TF agent panel.
- Verdict: SOURCE / BROWSER QA / INSTALLED FILE SYNC PASS. Not a public installer candidate or release pass.
