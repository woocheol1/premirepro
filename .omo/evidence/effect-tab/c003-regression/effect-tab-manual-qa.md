# Effect tab manual QA (C003 regression)

## surfaceEvidence

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| C3-BROWSER | C003 | Real Google Chrome, 375x820, fresh tab and final lifecycle | Playwright via Chrome browser-client: fresh tab; Effects -> direct Silence once; wait two 34 ms frame intervals plus 500 ms; assert parent iframe hidden and rect 0; visually inspect final Silence screenshot | PASS | A-C3-FINAL-ACTIONS, A-C3-SILENCE-FINAL, A-C3-FINAL-PAGEERR |
| C3-FOCUSED | C003 | Node test runner | `node --test tests/paste-host-json-compat.test.js tests/dev-preview.test.js` | PASS (4/4) | A-C3-FOCUSED |
| C3-PANEL | C003 | Node panel regression suite | `node --test tests/panel-regressions.test.js` | PASS (baseline preserved: 235 total, 230 pass, 5 known pre-existing failures; no effect/Paste failure) | A-C3-PANEL |

## adversarialCases

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| C3-A1 | C003 | adjacent-workflow regression | Visiting Effects does not break Paste modal opening/closing or Silence activation | PASS | A-C3-ACTIONS, A-C3-PASTE, A-C3-SILENCE |
| C3-A2 | C003 | baseline failure-set drift | Panel regression count remains exactly 235 tests, 230 pass, and the same five subtitle/TTS failures; no new effect/Paste failure appears | PASS | A-C3-PANEL |
| C3-A3 | C003 | browser runtime errors | Browser console warning/error capture remains empty during the regression flow | PASS | A-C3-PAGEERR |

## artifactRefs

| id | kind | description | path |
|---|---|---|---|
| A-C3-ACTIONS | json | Browser regression actions and assertions | `.omo/evidence/effect-tab/c003-regression/browser-actions.json` |
| A-C3-EFFECT | screenshot | Effects active before adjacent workflow checks | `.omo/evidence/effect-tab/c003-regression/effects-regression-375.png` |
| A-C3-PASTE | screenshot | Paste modal visible after Effects | `.omo/evidence/effect-tab/c003-regression/paste-modal-open-375.png` |
| A-C3-SILENCE | screenshot | Earlier Silence screenshot; superseded after visual recheck | `.omo/evidence/effect-tab/c003-regression/silence-active-375.png` |
| A-C3-SILENCE-RECHECK | screenshot | Prior recheck screenshot; superseded by final | `.omo/evidence/effect-tab/c003-regression/silence-active-375-recheck.png` |
| A-C3-SILENCE-FINAL | screenshot | Final direct Effects -> Silence screenshot; zero Effects pixels, visually inspected | `.omo/evidence/effect-tab/c003-regression/silence-active-375-final.png` |
| A-C3-PAGEERR | json | Chrome console warning/error capture (empty) | `.omo/evidence/effect-tab/c003-regression/page-errors.json` |
| A-C3-FOCUSED | log | Focused Paste/dev-preview test transcript (4/4 pass) | `.omo/evidence/effect-tab/c003-regression/focused-tests.txt` |
| A-C3-PANEL | log | Full panel regression transcript with baseline 235/230/5 summary | `.omo/evidence/effect-tab/c003-regression/panel-regressions.txt` |
| A-C3-SERVER | log | Fixed-port preview server transcript | `.omo/evidence/effect-tab/c003-regression/server.log` |
| A-C3-CLEANUP | json | Browser/server/port cleanup receipt | `.omo/evidence/effect-tab/c003-regression/cleanup-receipt.json` |
| A-C3-VISUAL-RECHECK | markdown | Fresh screenshot inspection and supersession record | `.omo/evidence/effect-tab/c003-regression/visual-recheck-report.md` |
| A-C3-FINAL-ACTIONS | json | Authoritative final direct Silence action/state log | `.omo/evidence/effect-tab/c003-regression/final-browser-actions.json` |
| A-C3-FINAL-PAGEERR | json | Authoritative final Chrome console warning/error capture (empty) | `.omo/evidence/effect-tab/c003-regression/final-page-errors.json` |
| A-C3-FINAL-CLEANUP | json | Final browser/server/port cleanup receipt | `.omo/evidence/effect-tab/c003-regression/final-cleanup-receipt.json` |
| A-C3-FINAL-VISUAL | markdown | Personal inspection record for all final PNGs and resolved hidden-iframe state | `.omo/evidence/effect-tab/c003-regression/final-visual-report.md` |
