# Settings responsive layout verification

- Source change: `client/settings-layout.css`, stylesheet link in `client/index.html`, component guidance in `DESIGN.md`.
- Cause: drawer width is capped at 410px while API/account layout switched at a 620px viewport breakpoint.
- Before: at viewport widths 621, 768, 1280, ElevenLabs input intersects its management button; account web button text exceeds its box. See `before.json` and before screenshots.
- After: API fields always precede wrapping action groups; account forms/actions stack within the drawer; status labels, headings and tab labels wrap; input grid sizing permits shrinking.
- Browser: actual Chrome through Playwright, with simulated CEP and public authenticated license status. No real credentials or external API calls used.
- Matrix: 360, 375, 417, 620, 621, 768, 1280px × 520, 819px × ko/en/ja × Setup/General/Account/Api = 168 passing cases (`extended.json`).
- Checks: button/input intersections within the same scroll owner, button text clipping, horizontal overflow, last control scroll reachability and center hit-testing.
- Inspected screenshots: API and Account at regular height; Setup, General and API at 375×520.
- Related Node tests: 20 passed across runtime-settings-ui, license-settings-ui, paste-settings and tts-credential-settings.
- Scope: styling only; settings controller behavior retained. New stylesheet owns drawer layout only, 83 lines; no data parsing, dependencies or type escape hatches introduced.
- Limit: Premiere host execution was not tested. Runtime check failures displayed in the browser fixture are simulated-host limitations.
