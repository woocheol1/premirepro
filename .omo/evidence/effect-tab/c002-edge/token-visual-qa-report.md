# Effects visual QA - current worktree

Fresh server PID 29756 and real Chrome/Playwright via browser-client at http://127.0.0.1:4179/index.html?effectQa=1. Viewports 375x820, 768x900, 1280x900; two 34ms frame intervals plus 500ms settled each tab and runtime rows awaited. Browser captures were converted from connector JPEG encoding to true PNG with ffmpeg; pixels were visually inspected after conversion.

## Findings

- PASS: Effects is directly above Paste at all viewports (375: effect y 627 < paste y 687; 768/1280: effect y 683 < paste y 753).
- PASS: Canonical orange tokens: --accent #ffb03a, --accent-strong #f08d18; computed active border rgba(255, 176, 58, 0.42) and orange palette visibly present.
- PASS: Korean 프로젝트 미디어 wraps as a complete label without an isolated syllable; the 375 screenshot visibly shows the two-word label.
- PASS: Crop no-selection error wraps in a visible 55.5px block and the full red message is visible.
- PASS: Silence regression hides the parent Effects iframe (hidden=true, zero rect) and shows Silence; screenshot has no Effects pixels.
- BLOCKED: Authorized in-page fixture injection is unavailable on this browser-client surface: element/frame evaluate proxies are read-only, and javascript: navigation is blocked by browser URL policy. No fake long-name or tall-list evidence was created.
- FAIL (coverage): the real runtime list is 4 rows and not scrollable: before/after wheel metrics are scrollHeight 434, clientHeight 434, scrollTop 0. The before/after captures are valid PNGs but do not prove a tall populated list.

## PNG validation

| artifact | bytes | magic | PNG | JFIF |
|---|---:|---|---|---|
| token-375.png | 189975 | 137 80 78 71 13 10 26 10 | PASS | NO |
| token-768.png | 202603 | 137 80 78 71 13 10 26 10 | PASS | NO |
| token-1280.png | 225476 | 137 80 78 71 13 10 26 10 | PASS | NO |
| crop-error-wrap-375.png | 209158 | 137 80 78 71 13 10 26 10 | PASS | NO |
| silence-regression-375.png | 95318 | 137 80 78 71 13 10 26 10 | PASS | NO |
| scroll-before-375.png | 189561 | 137 80 78 71 13 10 26 10 | PASS | NO |
| scroll-after-375.png | 189782 | 137 80 78 71 13 10 26 10 | PASS | NO |

## Current worktree SHA-256

- client/index.html: 483e7dd96c424798b84a8846a02ebb826cc355e12ae1c6785ab85497697b7a9c
- client/index.js: 06dbf06fba3f3d1e91c47e6ee5ce7f2850b1ebfb17e1f62b8d9fd6dd1450863f
- client/styles.css: e35f1556eb37d7355d9006b9811c2a88a6fa53706c122d8813d157a4c960554f
- client/effect-palette.html: cb9f19bc60993c4b0a511f848ff287753a5c548ef102612a42313f009602d407
- client/effect-palette.js: 8270b7ff1653d847589ce7133993bf27567988f39a4f3b38e207f2bcd790c9f5
- client/effect-palette.css: 42b13324888540b2d5a750dd6f4f42fc5f122644edc58e24c69cc2ae8ec9ba02
- tests/fixtures/dev-preview-cep-mock.js: f35c9b0855a907eaccb63590240a5defa234b26f02e677ae4c0de6c74bb3574e

## Evidence paths

- Actions: F:/CursorDevelopment/app/premirepro/.omo/evidence/effect-tab/c002-edge/token-visual-actions.json
- Errors: F:/CursorDevelopment/app/premirepro/.omo/evidence/effect-tab/c002-edge/token-page-errors.json
- Server: F:/CursorDevelopment/app/premirepro/.omo/evidence/effect-tab/c002-edge/server-final.log

## Current-tree expanded fixture follow-up (authoritative latest run)

Invocation: real Chrome via browser-client against `http://127.0.0.1:4179/index.html?effectQa=1`, viewport `375x820`, Effects tool opened with `#effectToolButton`; source fixture now renders 37 rows (32 QA scroll rows plus the four base rows and one long English row).

- PASS: Populated-list scroll. Before: `scrollHeight=2306`, `clientHeight=434`, `scrollTop=0`, `childRows=37`; after a natural CUA wheel scroll: `scrollHeight=2306`, `clientHeight=434`, `scrollTop=600`, `childRows=37`. The after capture visibly shows QA Runtime Scroll Effects 06-12 and the list scrollbar.
- FAIL: Long English label wrapping without clipping. The 108-character `Third-Party Cinematic Chromatic Aberration and Volumetric Light Rays Controller` wraps to a 112.56px text block (`scrollHeight=113`) while its `.effect-row` remains fixed at 56px (`row bottom 493.78`, text bottom 557.34). The before capture visibly shows the label running beneath the action button and overlapping the next row; this is a real layout defect, not an inferred failure.
- PASS: No horizontal overflow. Effect iframe document/body width is 245px with `scrollWidth=clientWidth`; outer page body is 375px with `scrollWidth=clientWidth`. Korean `프로젝트 미디어` remains a complete two-line navigation label (52px high) in the same capture.
- PASS: Browser console/page health. `dev.logs({levels:["error","warn"]})` returned zero entries.
- PASS: Durable screenshot evidence. `expanded-scroll-before-375.png` and `expanded-scroll-after-375.png` were saved from browser screenshot bytes and converted from connector JPEG to true PNG; both have magic `89-50-4E-47-0D-0A-1A-0A` and `JFIF=false`. Both were visually inspected.

Evidence: `expanded-visual-actions.json`, `expanded-page-errors.json`, `expanded-scroll-before-375.png`, `expanded-scroll-after-375.png`. The earlier four-row coverage failure above is historical; the expanded fixture resolves that coverage gap, while the long-row clipping failure remains current.

Current source SHA-256 (latest run):

- `client/index.html`: `483e7dd96c424798b84a8846a02ebb826cc355e12ae1c6785ab85497697b7a9c`
- `client/index.js`: `06dbf06fba3f3d1e91c47e6ee5ce7f2850b1ebfb17e1f62b8d9fd6dd1450863f`
- `client/styles.css`: `e35f1556eb37d7355d9006b9811c2a88a6fa53706c122d8813d157a4c960554f`
- `client/effect-palette.html`: `cb9f19bc60993c4b0a511f848ff287753a5c548ef102612a42313f009602d407`
- `client/effect-palette.js`: `8270b7ff1653d847589ce7133993bf27567988f39a4f3b38e207f2bcd790c9f5`
- `client/effect-palette.css`: `42b13324888540b2d5a750dd6f4f42fc5f122644edc58e24c69cc2ae8ec9ba02`
- `tests/fixtures/dev-preview-cep-mock.js`: `7f45683006c224d94d042a1dfcb0bc8f6377d622a31ac5948565be74e84989f4`
- `tests/effect-tab-preview-contract.test.js`: `6a928f03f397f8a742bedf6fb2b2f517981ec4ee3044f9d0985be3a921d4959b`

## Current-tree after-CSS-fix follow-up (authoritative latest run)

Invocation: real Chrome via browser-client at `http://127.0.0.1:4179/index.html?effectQa=1`, viewport capability `375x820`, Effects opened with `#effectToolButton`; fixture rendered 37 rows.

- PASS: Long English label now grows its row. The 108-character `Third-Party Cinematic Chromatic Aberration and Volumetric Light Rays Controller` text block is 112.56px high; its row is 126.56px high, with 6px separation before the next row. The action button is adjacent (x=172) rather than overlapping the text (text ends x=168), and the true-PNG before capture visibly shows all wrapped lines without clipping.
- PASS: Populated-list scroll. Before: `scrollHeight=3193`, `clientHeight=434`, `scrollTop=0`, `childRows=37`; after natural CUA wheel scroll: `scrollHeight=3193`, `clientHeight=434`, `scrollTop=600`, `childRows=37`. The after capture visibly shows QA Runtime Scroll Effects 03-07 and the list scrollbar.
- PASS: No horizontal overflow. Outer document/body are 375px wide with `scrollWidth=clientWidth`; effect list is 214px wide with `scrollWidth=clientWidth`. Korean `프로젝트 미디어` remains a complete two-line navigation label.
- PASS: Browser console/page health. `dev.logs({levels:["error","warn"]})` returned zero entries.
- PASS: Durable screenshot evidence. `after-fix-expanded-before-375.png` and `after-fix-expanded-after-375.png` were saved from browser screenshot bytes and converted from connector JPEG to true PNG; both have magic `89-50-4E-47-0D-0A-1A-0A` and `JFIF=false`. Both were visually inspected.

After-fix evidence: `after-fix-visual-actions.json`, `after-fix-page-errors.json`, `after-fix-expanded-before-375.png`, `after-fix-expanded-after-375.png`.

After-fix source SHA-256 includes the CSS fix: `client/effect-palette.css` = `a9e6d693bcc2ef26d61ebc35784a923e1123ed982954808526e6672652e58597`; all other hashes are recorded in `after-fix-visual-actions.json`.

## Current-tree final inline-color cleanup follow-up (authoritative latest run)

Invocation: real Chrome via browser-client against `http://127.0.0.1:4179/index.html?effectQa=1`, viewport `375x820`, Effects opened with `#effectToolButton`; current fixture rendered 37 rows.

- PASS: Computed `html`, `body`, and `main` backgrounds are `rgb(22, 23, 24)`; canonical computed text is `rgb(242, 240, 234)` on body/html/main and `.effect-row strong`.
- PASS: Long label is contained: text block `112.56px`, row `126.56px`, next-row gap `6px`; action button x=`172` is adjacent to text ending x=`168`.
- PASS: 37-row list remains scrollable: before `scrollHeight=3193`, `clientHeight=434`, `scrollTop=0`; after natural CUA wheel `scrollTop=600`; list `scrollWidth=clientWidth=214`.
- PASS: No horizontal overflow: outer document/body `scrollWidth=clientWidth=375`.
- PASS: Browser console/page health: zero error/warn entries.
- PASS: True PNG screenshots were converted with ffmpeg, have magic `89-50-4E-47-0D-0A-1A-0A`, `JFIF=false`, and were visually inspected.

Evidence: `final-color-cleanup-actions.json`, `final-color-cleanup-page-errors.json`, `final-color-cleanup-375.png`, `final-color-cleanup-scroll-after-375.png`.

Current source SHA-256 is recorded in `final-color-cleanup-actions.json`; the updated `client/effect-palette.html` hash is `67dee53a5266616d4317908c81792922f3e33f9fd25faf11b13c2692a43c32c1`.
