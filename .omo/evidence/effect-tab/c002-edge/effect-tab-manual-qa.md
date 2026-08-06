# Effect tab manual QA (C002 edge)

## surfaceEvidence

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-375 | C002 | Real Google Chrome, 375x820, `http://127.0.0.1:4179/index.html?effectQa=1` | Playwright via Chrome browser-client: fresh tab; `viewport.set({width:375,height:820})`; click `#effectToolButton`; wait two 34 ms frame intervals plus 500 ms; assert iframe scrollWidth ≤ clientWidth; capture final open/search/Film/Crop states | PASS | A-C2-FINAL-ACTIONS, A-C2-EFFECT-375-FINAL, A-C2-SEARCH-FINAL, A-C2-FILM-FINAL, A-C2-CROP-FINAL, A-C2-FINAL-PAGEERR |
| C2-768 | C002 | Real Google Chrome, 768x900 (fresh tab) | Playwright via Chrome browser-client: fresh tab; `viewport.set({width:768,height:900})`; click `#effectToolButton`; wait two 34 ms frame intervals plus 500 ms and runtime rows; assert outer/iframe widths and capture final | PASS | A-C2-FINAL-ACTIONS, A-C2-EFFECT-768-FINAL, A-C2-FINAL-PAGEERR |
| C2-1280 | C002 | Real Google Chrome, 1280x900 (fresh tab) | Playwright via Chrome browser-client: fresh tab; `viewport.set({width:1280,height:900})`; click `#effectToolButton`; wait two 34 ms frame intervals plus 500 ms and runtime rows; assert outer/iframe widths and capture final | PASS | A-C2-FINAL-ACTIONS, A-C2-EFFECT-1280-FINAL, A-C2-FINAL-PAGEERR |
| C2-PASTE-SILENCE | C002 | Real Google Chrome, 375x820 | Playwright via Chrome browser-client: click `#pasteToolButton`, verify `#pasteImageModal` visible, close with `#closePasteImageModalButton`, click `#silenceToolButton`; inspect pressed/display state | PASS | A-C2-PASTE-OPEN, A-C2-PASTE-CLOSED, A-C2-SILENCE, A-C2-ACTIONS |

## adversarialCases

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-A1 | C002 | whitespace + mixed-case search | Trim/case-normalize `   cRoP   ` and leave exactly the runtime Crop row; Film Look is absent | PASS | A-C2-SEARCH |
| C2-A2 | C002 | unsupported preset capability | Film Look apply control is disabled, label is `수동`, and title/reason is non-empty | PASS | A-C2-FILM |
| C2-A3 | C002 | no selected Premiere timeline clip | Crop apply exposes visible exact no-selection error text | PASS | A-C2-CROP |
| C2-A4 | C002 | responsive overflow | At 375, 768, and 1280, body/document widths equal viewport width; Effect y is above Paste y | PASS | A-C2-ACTIONS |
| C2-A5 | C002 | tab-only overlay controls | Frame mode is `tab`; close and close-after-apply controls are hidden | PASS | A-C2-ACTIONS |

## artifactRefs

| id | kind | description | path |
|---|---|---|---|
| A-C2-ACTIONS | json | Browser action log with viewport metrics, row counts, mode and state assertions | `.omo/evidence/effect-tab/c002-edge/browser-actions.json` |
| A-C2-EFFECT-375 | screenshot | Prior 375 screenshot; superseded by final | `.omo/evidence/effect-tab/c002-edge/effect-open-375.png` |
| A-C2-EFFECT-375-FINAL | screenshot | Final 375 Effects surface, visually inspected | `.omo/evidence/effect-tab/c002-edge/effect-open-375-final.png` |
| A-C2-EFFECT-768 | screenshot | Prior 768 screenshot; superseded after visual recheck | `.omo/evidence/effect-tab/c002-edge/effect-open-768.png` |
| A-C2-EFFECT-768-RECHECK | screenshot | Prior recheck; superseded by final | `.omo/evidence/effect-tab/c002-edge/effect-open-768-recheck.png` |
| A-C2-EFFECT-768-FINAL | screenshot | Final 768 Effects surface, visually inspected | `.omo/evidence/effect-tab/c002-edge/effect-open-768-final.png` |
| A-C2-EFFECT-1280 | screenshot | Prior 1280 screenshot; superseded by final | `.omo/evidence/effect-tab/c002-edge/effect-open-1280.png` |
| A-C2-EFFECT-1280-FINAL | screenshot | Final 1280 Effects surface, visually inspected | `.omo/evidence/effect-tab/c002-edge/effect-open-1280-final.png` |
| A-C2-SEARCH | screenshot | Prior Crop search screenshot; superseded by final | `.omo/evidence/effect-tab/c002-edge/search-crop-375.png` |
| A-C2-SEARCH-FINAL | screenshot | Final Crop search screenshot, visually inspected | `.omo/evidence/effect-tab/c002-edge/search-crop-375-final.png` |
| A-C2-FILM | screenshot | Prior Film Look screenshot; superseded by final | `.omo/evidence/effect-tab/c002-edge/film-look-manual-375.png` |
| A-C2-FILM-FINAL | screenshot | Final Film Look manual-only screenshot, visually inspected | `.omo/evidence/effect-tab/c002-edge/film-look-manual-375-final.png` |
| A-C2-CROP | screenshot | Prior Crop error screenshot; superseded by final | `.omo/evidence/effect-tab/c002-edge/crop-apply-error-375.png` |
| A-C2-CROP-FINAL | screenshot | Final Crop no-selection error screenshot, visually inspected | `.omo/evidence/effect-tab/c002-edge/crop-apply-error-375-final.png` |
| A-C2-PASTE-OPEN | screenshot | Paste modal visible | `.omo/evidence/effect-tab/c002-edge/paste-modal-open-375.png` |
| A-C2-PASTE-CLOSED | screenshot | Paste modal closed | `.omo/evidence/effect-tab/c002-edge/paste-modal-closed-375.png` |
| A-C2-SILENCE | screenshot | Silence active, Effects inactive | `.omo/evidence/effect-tab/c002-edge/silence-active-375.png` |
| A-C2-PAGEERR | json | Chrome console warning/error capture (empty) | `.omo/evidence/effect-tab/c002-edge/page-errors.json` |
| A-C2-SERVER | log | Fixed-port preview server transcript | `.omo/evidence/effect-tab/c002-edge/server.log` |
| A-C2-CLEANUP | json | Browser/server/port cleanup receipt | `.omo/evidence/effect-tab/c002-edge/cleanup-receipt.json` |
| A-C2-RECHECK-768 | json | Fresh 768 computed display/bounding-box state and action log | `.omo/evidence/effect-tab/c002-edge/recheck-768-state.json`; `.omo/evidence/effect-tab/c002-edge/recheck-browser-actions.json` |
| A-C2-FINAL-ACTIONS | json | Authoritative final browser actions and viewport/iframe metrics | `.omo/evidence/effect-tab/c002-edge/final-browser-actions.json` |
| A-C2-FINAL-PAGEERR | json | Authoritative final Chrome console warning/error capture (empty) | `.omo/evidence/effect-tab/c002-edge/final-page-errors.json` |
| A-C2-FINAL-CLEANUP | json | Final browser/server/port cleanup receipt | `.omo/evidence/effect-tab/c002-edge/final-cleanup-receipt.json` |

## Expanded fixture follow-up (latest authoritative run)

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-EXPANDED-375 | C002 edge follow-up | Real Google Chrome, 375x820, `http://127.0.0.1:4179/index.html?effectQa=1` | Open Effects; await 37 `.effect-row` nodes; capture browser screenshot bytes before scroll; perform CUA wheel `scrollY=600` at x=220/y=460; read `#effectPaletteList` scroll metrics; capture after screenshot; inspect PNGs | FAIL (long-label clipping; scroll/overflow/error subcriteria pass) | A-C2-EXPANDED-ACTIONS, A-C2-EXPANDED-BEFORE, A-C2-EXPANDED-AFTER, A-C2-EXPANDED-ERRORS |

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-EXP-A1 | C002 edge follow-up | long-content wrapping | >70-char English label wraps fully inside its row with no overlap/clipping | FAIL: text block is 112.56px tall but row is fixed 56px; screenshot shows overlap beneath action button and next row | A-C2-EXPANDED-BEFORE, A-C2-EXPANDED-ACTIONS |
| C2-EXP-A2 | C002 edge follow-up | populated-list scrolling | 32 QA scroll rows produce `scrollHeight > clientHeight`; natural wheel changes `scrollTop` | PASS: 37 rows; 2306 > 434; `scrollTop` 0 -> 600; after screenshot shows QA rows 06-12 and scrollbar | A-C2-EXPANDED-ACTIONS, A-C2-EXPANDED-AFTER |
| C2-EXP-A3 | C002 edge follow-up | responsive overflow | No horizontal document/body overflow at 375px | PASS: iframe and outer body `scrollWidth === clientWidth` | A-C2-EXPANDED-ACTIONS |
| C2-EXP-A4 | C002 edge follow-up | browser error surface | No console/page errors or warnings | PASS: zero entries | A-C2-EXPANDED-ERRORS |

| id | kind | description | path |
|---|---|---|---|
| A-C2-EXPANDED-ACTIONS | json | Latest 37-row DOM metrics, long-row bounds, scroll before/after, overflow, source hashes | `.omo/evidence/effect-tab/c002-edge/expanded-visual-actions.json` |
| A-C2-EXPANDED-BEFORE | screenshot | True PNG 375px before-scroll capture; visibly shows long-label overlap | `.omo/evidence/effect-tab/c002-edge/expanded-scroll-before-375.png` |
| A-C2-EXPANDED-AFTER | screenshot | True PNG 375px after-scroll capture; visibly shows populated QA rows and scrollbar | `.omo/evidence/effect-tab/c002-edge/expanded-scroll-after-375.png` |
| A-C2-EXPANDED-ERRORS | json | Latest Chrome error/warning capture (empty) | `.omo/evidence/effect-tab/c002-edge/expanded-page-errors.json` |
| A-C2-EXPANDED-CLOSE | json | Browser close/finalize receipt | `.omo/evidence/effect-tab/c002-edge/expanded-browser-close-receipt.json` |
| A-C2-EXPANDED-CLEANUP | json | Server PID 56776 stopped and port 4179 released | `.omo/evidence/effect-tab/c002-edge/expanded-visual-cleanup-receipt.json` |

## Expanded fixture after-CSS-fix follow-up

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-EXPANDED-FIX-375 | C002 edge follow-up | Real Google Chrome, 375x820, `http://127.0.0.1:4179/index.html?effectQa=1` | Set viewport capability to 375x820; click `#effectToolButton`; await 37 rows; capture before; CUA wheel `scrollY=600`; read list metrics; capture after; inspect true PNGs | PASS | A-C2-EXP-FIX-ACTIONS, A-C2-EXP-FIX-BEFORE, A-C2-EXP-FIX-AFTER, A-C2-EXP-FIX-ERRORS |

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-EXP-FIX-A1 | C002 edge follow-up | long-content wrapping | >70-char English label grows its row and does not overlap button/next row | PASS: text 112.56px, row 126.56px, 6px next-row gap, adjacent button | A-C2-EXP-FIX-ACTIONS, A-C2-EXP-FIX-BEFORE |
| C2-EXP-FIX-A2 | C002 edge follow-up | populated-list scrolling | 37 rows remain scrollable after row growth | PASS: 3193 > 434 and `scrollTop` 0 -> 600 | A-C2-EXP-FIX-ACTIONS, A-C2-EXP-FIX-AFTER |
| C2-EXP-FIX-A3 | C002 edge follow-up | responsive overflow | No horizontal document/body/list overflow | PASS: all measured scroll widths equal client widths | A-C2-EXP-FIX-ACTIONS |
| C2-EXP-FIX-A4 | C002 edge follow-up | browser error surface | No console/page errors or warnings | PASS: zero entries | A-C2-EXP-FIX-ERRORS |

| id | kind | description | path |
|---|---|---|---|
| A-C2-EXP-FIX-ACTIONS | json | After-fix 37-row geometry, scroll, overflow, and source hashes | `.omo/evidence/effect-tab/c002-edge/after-fix-visual-actions.json` |
| A-C2-EXP-FIX-BEFORE | screenshot | True PNG before-scroll capture with fully wrapped long label | `.omo/evidence/effect-tab/c002-edge/after-fix-expanded-before-375.png` |
| A-C2-EXP-FIX-AFTER | screenshot | True PNG after-scroll capture with populated QA rows and scrollbar | `.omo/evidence/effect-tab/c002-edge/after-fix-expanded-after-375.png` |
| A-C2-EXP-FIX-ERRORS | json | After-fix Chrome error/warning capture (empty) | `.omo/evidence/effect-tab/c002-edge/after-fix-page-errors.json` |

## Current-tree final inline-color cleanup follow-up (authoritative latest run)

### surfaceEvidence

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-FINAL-COLOR-375 | C002 edge follow-up | Real Google Chrome, 375x820, `http://127.0.0.1:4179/index.html?effectQa=1` | Set viewport capability to 375x820; click `#effectToolButton`; inspect computed colors; await 37 rows; capture before; CUA wheel `scrollY=600`; read list/outer overflow metrics; capture after; inspect true PNGs | PASS | A-C2-FINAL-COLOR-ACTIONS, A-C2-FINAL-COLOR-BEFORE, A-C2-FINAL-COLOR-AFTER, A-C2-FINAL-COLOR-ERRORS |

### adversarialCases

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| C2-FINAL-COLOR-A1 | C002 edge follow-up | canonical inline colors | First paint and computed html/body/main backgrounds use `rgb(22, 23, 24)` and canonical text uses `rgb(242, 240, 234)` | PASS | A-C2-FINAL-COLOR-ACTIONS |
| C2-FINAL-COLOR-A2 | C002 edge follow-up | long-content wrapping | Long English label remains fully contained with no button/next-row overlap | PASS | A-C2-FINAL-COLOR-ACTIONS, A-C2-FINAL-COLOR-BEFORE |
| C2-FINAL-COLOR-A3 | C002 edge follow-up | populated-list scrolling | 37 rows produce `scrollHeight > clientHeight`; natural wheel changes `scrollTop` | PASS | A-C2-FINAL-COLOR-ACTIONS, A-C2-FINAL-COLOR-AFTER |
| C2-FINAL-COLOR-A4 | C002 edge follow-up | responsive overflow | No horizontal overflow at 375px | PASS | A-C2-FINAL-COLOR-ACTIONS |
| C2-FINAL-COLOR-A5 | C002 edge follow-up | browser error surface | No console/page errors or warnings | PASS | A-C2-FINAL-COLOR-ERRORS |

### artifactRefs

| id | kind | description | path |
|---|---|---|---|
| A-C2-FINAL-COLOR-ACTIONS | json | Current-tree computed colors, 37-row geometry, scroll/overflow metrics, source SHA-256 | `.omo/evidence/effect-tab/c002-edge/final-color-cleanup-actions.json` |
| A-C2-FINAL-COLOR-BEFORE | screenshot | True PNG 375px before-scroll capture with contained long label | `.omo/evidence/effect-tab/c002-edge/final-color-cleanup-375.png` |
| A-C2-FINAL-COLOR-AFTER | screenshot | True PNG 375px after-scroll capture with populated QA rows and scrollbar | `.omo/evidence/effect-tab/c002-edge/final-color-cleanup-scroll-after-375.png` |
| A-C2-FINAL-COLOR-ERRORS | json | Current-tree Chrome error/warning capture (empty) | `.omo/evidence/effect-tab/c002-edge/final-color-cleanup-page-errors.json` |
