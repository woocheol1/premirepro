# Project Media chip keyboard-focus CSS evidence

## Scope and frozen identities

- Owned production file: `client/styles.css` only.
- CSS Git-object hash: `482af440391870c52bd055a57c032892a6278bb4`.
- Browser harness hash after its owner stabilized the keyboard assertion: `63ea7c19021e73264e05f0fef6a72d2f110672ce`.
- Panel regression hash: `8c9b847d54b224663e20c8792c1a7746c89b3c3e`.
- Source change: `client/styles.css:12361-12379`. The scroller keeps a one-pixel cyan context border and drops its inset ring. The focused chip uses a token-backed cyan border, surface-3/text contrast, a negative-offset cyan outline, and inset cyan paint. A focused selected chip restores the existing amber border.
- No width, height, margin, padding, or transform changes were introduced, so focus cannot shift layout. The negative outline offset and inset shadow stay within the chip box.

## Failing-first static scenario

- Scenario: focused OGM must own a chip-level visual signal; the scroller ring must be secondary; selected semantics must remain amber.
- Invocation: `node -e '<read client/styles.css; extract scroller/chip/selected focus rules; assert scrollerSecondary, chipBorder, chipSurface, chipInnerRing, selectedPreserved>'`.
- Binary observable before the CSS patch: exit `1`.
- Captured output:

  `FOCUS_VISUAL_PROOF={"scrollerSecondary":false,"chipBorder":false,"chipSurface":false,"chipInnerRing":false,"selectedPreserved":false}`

- Captured artifact: this file.

## Final static focus-cascade scenario

- Scenario: the post-cascade chip rule is visually dominant, painted inside bounds, preserves the later selected override, and changes no layout property.
- Exact invocation:

  `node -e 'const fs=require("fs");const css=fs.readFileSync("client/styles.css","utf8");const body=(re)=>((css.match(re)||[])[1]||"");const scroller=body(/\\.project-media-extension-filters:focus-within\\s*\\{([^}]*)\\}/);const chipSelector=".project-media-extension-filters button:focus-visible {";const selectedSelector=".project-media-extension-filters button[aria-pressed=\\\"true\\\"]:focus-visible {";const chip=body(/\\.project-media-extension-filters button:focus-visible\\s*\\{([^}]*)\\}/);const selected=body(/\\.project-media-extension-filters button\\[aria-pressed="true"\\]:focus-visible\\s*\\{([^}]*)\\}/);const proof={scrollerSecondary:/border-color:\\s*var\\(--cyan\\)/.test(scroller)&&/box-shadow:\\s*none/.test(scroller),chipDominant:/border-color:\\s*var\\(--cyan\\)/.test(chip)&&/background:\\s*var\\(--surface-3\\)/.test(chip)&&/color:\\s*var\\(--text\\)/.test(chip),insideBounds:/outline:\\s*2px solid var\\(--cyan\\)/.test(chip)&&/outline-offset:\\s*-[0-9]+px/.test(chip)&&/box-shadow:[^;]*inset[^;]*var\\(--cyan\\)/s.test(chip),selectedPreserved:/border-color:\\s*var\\(--accent\\)/.test(selected)&&css.indexOf(selectedSelector)>css.indexOf(chipSelector),paintOnly:!/(?:width|height|margin|padding|transform)\\s*:/.test(chip)};console.log("FOCUS_VISUAL_CASCADE_PROOF="+JSON.stringify(proof));process.exit(Object.values(proof).every(Boolean)?0:1);'`

- Binary observable: exit `0`.
- Captured output:

  `FOCUS_VISUAL_CASCADE_PROOF={"scrollerSecondary":true,"chipDominant":true,"insideBounds":true,"selectedPreserved":true,"paintOnly":true}`

- Captured artifact: this file.

## Focused regression scenario

- Scenario: the complete static Project Media explorer contract remains intact after the focus-only CSS change.
- Exact invocation: `node --test --test-name-pattern='project media explorer' tests/panel-regressions.test.js`.
- Binary observable: exit `0`; tests `1`, pass `1`, fail `0`.
- Captured artifact: this file.

## Real browser keyboard edge scenario

- Scenario: at 375x720 with all 13 extension chips, focus Bin and press Shift+Tab; OGM must receive actual keyboard focus, match `:focus-visible`, scroll fully into the sole horizontal scroller, and show the final computed chip-level paint.
- Exact invocation: `BASE_URL=http://127.0.0.1:5191 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario edge`.
- Binary observable: exit `0`.
- Computed observable: `focused=true`, `focusVisible=true`, `outline=rgb(86, 199, 216) solid 2px`, `border=1px solid rgb(86, 199, 216)`, `background=rgb(43, 48, 49)`, `scrollLeft=458`, `clientWidth=255`, `scrollWidth=713`; chip bounds `141.65625..192.015625` are within scroller bounds `109..366`.
- Captured artifacts:
  - `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge-keyboard-final-receipt.md`
  - `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/overflow.json`
  - `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/actions.json`
  - `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/edge/extension-chip-focus-375.png` (verified nonempty PNG, 257x35, 4,160 bytes)
- Cleanup observable: temporary server PID `129800` and listener were both absent after the run.

## Whitespace and diagnostics

- Exact invocation: `git diff --check -- client/styles.css`.
- Binary observable: exit `0`; only the existing LF-to-CRLF warning was emitted.
- Biome CSS LSP was unavailable and had previously been declined, so no LSP result is claimed.
