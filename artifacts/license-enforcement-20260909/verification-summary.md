# Device licensing verification

## Current evidence

- `scene-split-license-tests.log`: 12/12 passed; scene detection authorization and concurrent-start tests plus host insertion regressions.
- `live-invalid-session-response.json`: one HTTPS request to the production verify endpoint with an explicitly invalid sentinel session returned HTTP 401 / SESSION_EXPIRED, matching the documented error contract. No real account/session/code was used. This is not an activation test.
- `final-regressions.log`: 158/158 passed (license suites including clock revival, async operation collisions, video-analysis controller, subtitle reference controller, scene split controller/host).
- `bridge-http-tests.log`: real isolated Node HTTP bridge rejects unlinked run/authorize with 403; local token is required; settings/disconnect/cancel routing remain accessible. Simulated upstream with real DPAPI confirms claim, offline allowance, suspension, restart + offline denial and reconnect.
- `browser-qa.json` / `browser-qa-summary.md`: actual panel files, simulated CEP/license bridge. First-use Account auto-open, code clearing, connected metadata, denied callback not executed, offline/expired states, online recheck; zero page/console errors; 320px and 420px screenshots. Production source hashes recorded.
- `syntax-checks.json`: 18 JavaScript files parsed with node --check; no syntax errors.
- LSP diagnostics were requested for Bridge server/routes/manager and client files but fresh diagnostics timed out (3 seconds). LSP cleanliness is not claimed.

## Wider existing worktree regressions

`panel-regressions.log`: 245/251 passed. Remaining failures are outside licensing changes:

1. Paste sidebar: expected host video timeline insertion branch not found.
2. Subtitle correction: assertion expects an options object without existing referenceContext.
3. Library timeline add: expected host video insertion branch not found.
4. Silence collapsed review: current unrelated range-keep UI adds silenceRangeKeep to aria-controls.
5. Subtitle sequence range: expected host numeric-time helper not found.
6. Project media: existing extension filter horizontal scrolling contract mismatch.

Read-only HEAD surface comparison (`baseline-panel-reader.cjs`, `panel-head-baseline.log`) reproduces #2 and #6. #1, #3, #5 are in host/index.jsx, which this licensing task did not edit. #4 is in pre-existing range-keep UI edits; licensing HTML changes are script inclusion/account copy only. No failing assertions were deleted. The async Codex function-boundary regression introduced by licensing was corrected and now passes.

The client executor also observed an unrelated cutout-optimal-defaults test failure for absent historical HTML controls; no change was made to those controls.

## Not verified / not released

- Actual second.moducalc.com account claim and multi-PC entitlement/replacement/revocation require a dedicated test account and real PCs. Upstream behavior here is explicitly simulated.
- Existing live Premiere projects were not edited. Native effect rendering, real independent palette window opening, and actual worker media generation under an entitled account are not covered by browser simulation.
- No installer was built or installed. Existing public ZIP is unchanged and does not contain this source change. Offline clean install/reinstall/uninstall gates remain required before a public release.

## Review correction

Independent review identified an offline-clock rollback revival: a decreasing checkpoint and an unrecorded observed expiry could restore offline use. Fixed by monotonic protected checkpoints and a durable OFFLINE_EXPIRED latch (including status/authorize observations). Added repeated-small-rollback, expiry, restart, and online-recovery regressions, plus a real HTTP/DPAPI restart scenario. The final 158-test run includes these corrections.

Standalone palettes request the main extension on denial. Selecting Account across an already-open native window is not independently proven; users can open Settings → Account in the main panel. Main-panel first-use/changed-status Account selection is browser-verified.

Final independent review: APPROVE / WATCH, no blockers. Report `.omo/evidence/license-enforcement-code-review.md`; clock-revival HIGH closed. Remaining watches are DPAPI checkpoint write cost per advancing authorization and source-slice unit-test coupling; neither is represented as native performance/production E2E proof.
