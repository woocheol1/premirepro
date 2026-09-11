# Direct timeline caption import

## Plan
- Completed: inspect existing SRT wait flow, API limits, and real project caption objects.
- In progress: parse timeline captions and export a sequence snapshot; replace SRT modal with direct loading.
- Pending: regression tests, browser interaction QA, available Premiere runtime verification.

## Evidence and artifact journal
- Existing client/index.js, client/index.html and host/index.jsx were already modified. Preserve unrelated edits.
- Before copies here preserve parent-owned touched files; new parser and host worker own separate files.
- Read-only project inspection found live CaptionDataClipTrackItem objects and formatted text.
- Premiere CEP debug endpoint localhost:8099 is unavailable. Do not claim live host export validation from mocks.
- Browser QA will use local Chrome and an explicit host fake; record limits separately.
- No public installer or runtime packaging changes.

## Final verification
- Direct feature tests: 49/49 pass; source syntax checks pass.
- Broader subtitle/host regression: 303/306 pass. Three failures reproduced against the captured pre-edit client source and HTML: auto-edit planner markup contract, processed reference-suggestion edit, delivery-stage markup contract. These are pre-existing and left unchanged.
- Real saved project: 37 nonempty timeline captions read with actual placement, one track.
- Real Chrome UI: immediate import, refresh, multiple tracks, failure preservation, generated preservation, stale sequence/source results, rapid source reentry, empty state. Host snapshot is explicitly mocked.
- LSP diagnostics tool timed out for all three client source files; no fresh LSP result claimed.
- Live Premiere export validation unavailable: installed panel has no debug port; bridge has no arbitrary host execution route. No installed extension, original project, or public installer changed.

## Plan reconciliation
- Completed: parser, snapshot host route, direct source UI and removal of managed-SRT modal/watcher.
- Completed: focused tests, broad regression baseline comparison and Chrome UI QA.
- Blocked: live Premiere snapshot export verification, because the running host has no available script/debug transport.

## Cleanup
- Snapshot importer removes only its generated .prproj after success/error; unit tests cover cleanup and no-overwrite.
- Browser QA server/browser are closed by the harness. Before copies and local test logs remain as review evidence. No debug hooks were added to production code.

Final browser QA: 9/9 scenarios pass, including live-source fingerprint re-read acceptance/rejection at the explicitly mocked host boundary. Final screenshots include shared import-button styling. Production importer plus parser also read the real saved project copy: 37 captions; snapshot removed. See browser-evidence.json and project-read-evidence.json.

## Follow-up: remove refresh from both sources
Removed standalone import/refresh button and fixed parent hidden CSS so the generated source never shows timeline controls. 49 tests pass; Chrome generated-source visibility passes at all three sizes. Installed client/index.js, index.html, styles.css with prior-file backups and SHA-256 verification. Actual open panel was not reloaded because the Windows Computer Use kernel failed to initialize. No public installer rebuilt.
