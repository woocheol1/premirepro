# First-run authentication gate and development install correction

## Result

The HTML starts with a locked account-only screen. Normal tool sidebar, workspace and settings tabs are hidden before JavaScript or a license response. Only active status with allowed=true reveals the normal UI. One account form moves between the gate and authenticated Settings; failed, disconnected, revoked and expired states relock. A minimal button forwards existing safe cancel actions for active work on relock.

The public site login/code and device-management buttons remain available when the local service fails. Local startup errors show specific guidance rather than being replaced with generic translated SERVICE_ERROR copy.

## Root cause and installed correction

The development Copy installer explicitly excluded bridge. Actual installed client sources were current but bridge/server.js and license modules were absent. Running the installed license client reproduced MODULE_NOT_FOUND in an isolated profile.

Removed this exclusion and required all 13 Bridge/authentication assets in preflight. The scoped synchronization script backed up prior files and verified 24 installed files by SHA256. It did not run the full installer, stop Premiere, touch projects/settings/authentication state, or install any dependency. Record: installed-sync.json; backup location is recorded there.

After synchronization, the actual installed client starts the installed Bridge and returns UNLINKED, allowed=false, licenseProtocolVersion=1. The probe used a temporary profile and port, then exited. Both temporary profiles were removed with checked literal paths. This is real Node/HTTP/DPAPI evidence, not proof that the currently loaded CEP window refreshed itself.

## Verification

- all-license-tests.log: 115/115 pass.
- ui-tests.log: 17 focused UI tests pass.
- browser-qa.json: real Chrome, actual full panel sources, simulated license/CEP; no errors. Held first response shows no tool/sidebar/settings flash, keyboard stays inside gate, valid pairing unlocks, disconnect/revocation relock, website works on service failure. Widths320/375/768/1280 plus user's1049×1302 surface.
- Screenshots: 01-boot-1049.png, 02-unlinked-320.png, 03-authenticated.png, 04-service-error-1049.png.
- installer-red.tap / installer-green.tap: red→green proof, actual Copy function fixture and missing-required-file preflight,2/2 pass.
- installer-harness-suite.tap:44/45 pass. Existing standalone-uninstall consolidation test at tests/install-scripts.test.js:39 still fails, outside this fix.
- syntax-checks.json and installer-parser.txt: changed client scripts and installer parse.
- installed-before.log / installed-after.log: MODULE_NOT_FOUND → UNLINKED through the actual installed client.

## Apply in Premiere

Save current work and fully restart Premiere to clear the loaded client/Bridge module cache. The new initial surface should contain only TF agent account connection. Use the website to generate the pairing code; actual account activation was not performed by this task.

No public release ZIP was rebuilt. Existing offline installer release qualification remains separate. Installed file hashes and browser rendering are verified; no live Premiere timeline edits or entitlement activation were performed.
