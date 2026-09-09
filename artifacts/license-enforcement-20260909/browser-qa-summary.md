# License client browser QA

Date: 2026-09-09. Actual production client HTML, CSS, license settings and feature guard rendered in headless installed Chrome using Python Playwright. Existing CEP development-preview fixture emulates Premiere; license-bridge-client.js transport is replaced with a deterministic simulated backend. No live Premiere project or real account was touched.

Run: `uv run --with playwright python artifacts/license-enforcement-20260909/browser-qa.py` (exit 0). Current `browser-qa.json` has `passed: true` and source SHA256 values.

Observed:
- First UNLINKED status automatically opens Settings > Account, including an immediately resolved transport response.
- Submitting a simulated pairing code changes UI to ACTIVE_ONLINE, clears pairing input and shows entitlement/verification/offline-grace timestamps.
- Guard permits an authorized callback and denies an expired callback before execution (`ran: false`, `LICENSE_REQUIRED`), reopening Account.
- ACTIVE_OFFLINE and EXPIRED render their Korean state labels.
- Online event triggers a new verify request.
- Settled 320px viewport has document and settings panel width 320px; no horizontal overflow.
- No browser page or console errors.

Screenshots: `01-unlinked-420.png`, `02-online-420.png`, `03-offline-420.png`, `04-expired-420.png`, `05-expired-320.png`. The DEV PREVIEW banner is injected only by the test fixture.

The first immediate-response run exposed a startup race; worker corrected initialization scheduling and the final run passes. `browser-qa-immediate-failure.json` is retained as historical failure evidence, not current status.

Limits: simulated transport cannot validate production website responses, HTTPS connectivity, actual secure storage, machine enrollment/replacement, Premiere host execution, real offline timing, sleep/resume or installer/reinstall behavior. Those require their matching separate integration/release evidence. There is no design-reference image for this functionality addition; no pixel-similarity claim is made.

Visual pass B: PASS, reviewer `/root/license_ui_qa/visual_cjk`, direct image inspection via git_bash base64 + functions image. Korean headings, helper text and buttons wrap naturally; no glyph clipping/overlap/text escaping observed. Lower 320px content continues in scrollable panel. This verdict covers the three inspected screenshots (unlinked 420, online 420, expired 320).

Visual pass A: PASS, reviewer `/root/license_ui_qa/visual_integrity`, production HTML/settings/guard/CSS source inspected with final browser JSON. Real DOM controls bind production handlers; existing panel primitives and responsive breakpoint stack fields/actions; no functional/style blocker. Both read-only visual passes satisfied for this client surface.

Final-source rerun after standalone guard main-panel request and synchronous Codex wrapper updates: existing browser harness exit 0; all checks remain passed and all screenshots/report refreshed. Final guard SHA256: `6dbad52091a726c0b8c5579b3f73f2e378224eb58b2c2b6afb71ad05cf500309`. This rerun retains the same simulated-backend scope; standalone window/native Codex execution is not exercised by this browser harness.
