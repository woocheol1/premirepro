# Todo 3 UI contract evidence

## RED then GREEN

- Scenario: missing reference-script opt-in against the baseline create stage.
  Invocation: `node --test tests/subtitle-reference-script-ui.test.js` before production hunks.
  Binary observable: 1 baseline characterization passed and 5 new-contract tests failed for the expected missing checkbox/panel/model/i18n/CSS surfaces.
  Artifact: `red-test-output.txt`.
- Scenario: missing reference-script UI-state binding against the already-present markup.
  Invocation: `node --test tests/subtitle-reference-script-ui.test.js` before the narrow `client/index.js` registry/event/UI hunks.
  Binary observable: the baseline and markup tests passed, while the new controller-binding contract failed with exit code 1.
  Artifact: `red-interaction-output.txt`.
- Scenario: focused UI contract plus panel regressions after the production hunks.
  Invocation: `node --test tests/subtitle-reference-script-ui.test.js tests/panel-regressions.test.js`.
  Binary observable: exit code 0; 250 tests passed, 0 failed.
  Artifacts: `green-interaction-focused-output.txt`, `green-interaction-suite-output.txt`.
- Scenario: focused-test repeatability.
  Invocation: the focused test was run three consecutive times with `node --test tests/subtitle-reference-script-ui.test.js`.
  Binary observable: all three runs reported 7 passed and 0 failed; `ALL_EXIT_CODES=0,0,0`.
  Artifact: `focused-repeat-interaction-output.txt`.

## Browser contract

- Scenario: real Chrome/Playwright load at 375, 768, and 1280 pixels wide with the shared `client/subtitle-reference-model.js` loaded normally.
  Invocation: `uv run --with playwright python -` using the existing static HTTP-serving pattern; the test-side fixture only revealed the existing sequence-pending create stage and action row.
  Binary observable: every viewport reports `checked:false`, `ariaChecked:"false"`, `panel.hidden:true`, `panel.visible:false`, textarea disabled, help/count/status hidden, clear disabled, `controlsBeforeGenerate:true`, equal document/body width to viewport, and `containsSentinelMarkup:false` after setting a prompt-injection sentinel as textarea value.
  Artifacts: `browser-state.json`, `browser-actions.json`, `reference-default-off-375.png`, `reference-default-off-768.png`, `reference-default-off-1280.png`.
- Scenario: real Chrome/Playwright UI-state interaction at 375, 768, and 1280 pixels wide.
  Invocation: `uv run --with playwright python -` with a static `ThreadingHTTPServer`; the test-side fixture only reveals the existing create/action row, while production event handlers perform the switch and Clear transitions.
  Binary observable: 15 DOM snapshots (initial OFF, OFF after programmatic paste, ON, Clear-to-OFF+empty, and reload OFF for each viewport) pass assertions for no auto-check on paste, ON visibility/enabled state, Clear reset, reload default OFF, Generate ordering, no horizontal overflow, and prompt-injection sentinel staying in the textarea value rather than markup.
  Artifacts: `browser-interaction-state.json`, `browser-interaction-actions.json`, `browser-interaction-paste-event.json`, `reference-interaction-375-enabled.png`, `reference-interaction-375-cleared.png`, `reference-interaction-768-enabled.png`, `reference-interaction-768-cleared.png`, `reference-interaction-1280-enabled.png`, `reference-interaction-1280-cleared.png`.
- Scenario: browser runtime error audit for the same three viewport loads.
  Invocation: Playwright `pageerror` and error-console listeners during the browser invocation above.
  Binary observable: page errors, console errors, and HTTP error-response arrays are empty for the interaction run; the server returns a 204 for the browser favicon request.
  Artifacts: `browser-interaction-page-errors.json`, `browser-interaction-console-errors.json`, `browser-interaction-state.json`.

## Dirty-worktree guard

- Scenario: preserve pre-existing changes in the dirty product files while adding the UI-only controller binding.
  Invocation: focused Git diffs, SHA-256 hashes, and numstat captured before and after the narrow interaction hunks.
  Binary observable: the actual pre-edit `client/index.js` diff/hash is recorded in `index-js-diff-before-interaction.txt`, `index-js-numstat-before-interaction.txt`, and `index-js-hash-before-interaction.json`; the post-edit counterparts are recorded in `index-js-diff-after-interaction.txt`, `index-js-numstat-after-interaction.txt`, and `index-js-hash-after-interaction.json`.
  Artifacts: `focused-diff-after-interaction.patch`, `index-js-own-hunk.patch`, `index-js-own-hunk-metadata.json`, `status-after-interaction.txt`, and the existing `hashes.json`.
  Note: `.omo/evidence/subtitle-reference-script-20260810-194044/task-1-baseline/preexisting-diff-client-index.js.patch` is cited as the task-1 record of the pre-existing dirty `client/index.js`; the reconstructed source used to isolate the exact new hunk is explicitly labeled derived, not asserted as unavailable historical pre-state.

## Downstream attribution audit

- Scenario: determine ownership of the `subtitleCommandDock` attribute after the downstream sequence-sync failure.
  Invocation: compare `git show HEAD:client/index.html`, current `client/index.html`, and the focused Todo 3 diff; then run `node --test tests/subtitle-sequence-sync.test.js`.
  Binary observable: HEAD and current HTML both contain `<div id="subtitleCommandDock" class="subtitle-command-dock">`; the focused Todo 3 diff contains no `subtitleCommandDock` hunk. The downstream test exits 1 because its regex requires the stale exact substring `<div class="subtitle-command-dock">`.
  Artifacts: `sequence-sync-attribution.json`, `sequence-sync-attribution-focused-diff.txt`, `sequence-sync-attribution-test-output.txt`.
  Resolution: no Todo 3 production edit is justified; the owning downstream test should allow the existing id, for example `<div(?: id="subtitleCommandDock")? class="subtitle-command-dock">`.
