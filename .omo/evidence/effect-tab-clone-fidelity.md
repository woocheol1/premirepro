# Premiere Effects Tab — Clone / Design-System Fidelity Review

## Recommendation

`REQUEST_CHANGES`

The live component structure is genuine, and the requested Korean `효과` tab is correctly placed directly above `Paste`. Approval is blocked by a visible design-system mismatch, a CJK wrapping defect in the reviewed navigation, and evidence that is stale and incomplete for the current shared worktree.

## Evidence inspected

- `DESIGN.md`
- `client/index.html`
- `client/index.js`
- `client/styles.css`
- `client/effect-palette.html`
- `client/effect-palette.css`
- `client/effect-palette.js`
- `.omo/evidence/effect-tab/c001-premiere-happy/action-log.md`
- `.omo/evidence/effect-tab/c002-edge/effect-open-375-final.png`
- `.omo/evidence/effect-tab/c002-edge/effect-open-768-final.png`
- `.omo/evidence/effect-tab/c002-edge/effect-open-1280-final.png`
- `.omo/evidence/effect-tab/c002-edge/search-crop-375-final.png`
- `.omo/evidence/effect-tab/c002-edge/film-look-manual-375-final.png`
- `.omo/evidence/effect-tab/c002-edge/crop-apply-error-375-final.png`
- `.omo/evidence/effect-tab/c002-edge/final-browser-actions.json`
- `.omo/evidence/effect-tab/c002-edge/final-375-open-state.json`
- `.omo/evidence/effect-tab/c002-edge/final-768-state.json`
- `.omo/evidence/effect-tab/c002-edge/final-1280-state.json`
- `.omo/evidence/effect-tab/c003-regression/paste-modal-open-375.png`
- `.omo/evidence/effect-tab/c003-regression/silence-active-375-final.png`
- `.omo/evidence/effect-tab/c003-regression/final-browser-actions.json`
- `.omo/evidence/effect-tab/c003-regression/final-direct-silence-state.json`

## CRITICAL

None.

## HIGH

### H1 — Effects iframe visibly diverges from the canonical TF Agent token system

The parent navigation uses the documented orange active accent, while the embedded Effects palette renders selected rows and primary apply controls with a separate blue-accent theme. This is visible in all three final open captures. The palette redeclares incompatible base tokens (`--bg: #111315`, `--accent: #7cc7ff`) and reverses the documented font stack at `client/effect-palette.css:1-16`; `DESIGN.md` specifies `--bg: #161718`, `--accent: #ffb03a`, and `"Bahnschrift", "Segoe UI", sans-serif`. Numerous component colors remain one-off literals rather than the palette tokens, including `client/effect-palette.css:94-107`, `181-185`, `207-211`, `243-249`, `300-329`, and `430-455`.

This makes the new tab read as a nested foreign surface rather than an extension of the repo design system and is blocking under the token-driven styling criterion.

### H2 — Final visual evidence is not fresh for the current worktree and has invalid file signatures

The authoritative screenshots were captured at approximately 00:36-00:40 on 2026-08-05, while current `client/effect-palette.js` was modified at 01:03:28. Its current SHA-256 is `F234E9438CCF6ABDC735F211508F99C91F88BD526B633A3FFE4FD8E96D0EE1FE`, which also differs from the repository hash recorded in the Premiere action log (`06F5D457...`). Therefore neither the Premiere observation nor the browser captures certify the current shared worktree.

Every inspected `.png` capture in `c002-edge` and `c003-regression` begins with JPEG/JFIF signature `FF D8 FF E0 00 10 4A 46`, not the PNG signature. They decode for human inspection but are invalid as the claimed PNG/pixel-diff artifacts. A current-build PASS cannot be issued from these artifacts.

### H3 — Requested long-label and scroll-stability cases are absent from the final visual set

The final fixture contains only `Crop`, `Lumetri Color`, `Pitch Shifter`, and `Film Look`; `.omo/evidence/effect-tab/c002-edge/final-browser-actions.json` confirms those are the only four row labels. No final capture exercises a genuinely long English effect name, and four rows do not exercise results-list scrolling or scroll-position stability. The responsive CSS contains wrapping rules, but those requested visual criteria are not demonstrated.

## MEDIUM

### M1 — CJK navigation text produces a one-syllable orphan at the narrow viewport

In `.omo/evidence/effect-tab/c002-edge/effect-open-375-final.png`, the adjacent Korean navigation label `프로젝트 미디어` breaks with `어` alone on the next line. The same navigation is visible in the 768/1280 captures with awkward wrapping. The narrow rule at `client/styles.css:16225-16231` enables `overflow-wrap: anywhere`, which permits this semantic break. This is within the reviewed tab hierarchy and fails the CJK precision rule even though the new `효과` label itself renders correctly.

## LOW

None.

## Verified good

- The UI is live DOM, not a pasted screenshot: `client/index.html:121-134` contains real navigation buttons and `client/index.html:1792-1795` mounts a live, lazy iframe; `client/effect-palette.html:59-105` contains real controls, listbox, status, log, and footer elements.
- `효과` renders correctly and is directly above `Paste` in both source (`client/index.html:121-134`) and the 375/768/1280 screenshots.
- The measured 375/768/1280 states report matching viewport/document/iframe widths and no horizontal overflow.
- The long Crop failure status wraps visibly without clipping in `crop-apply-error-375-final.png`.
- The final Effects-to-Silence evidence shows a hidden, zero-sized Effects iframe and no stale Effects pixels in `silence-active-375-final.png` and `final-direct-silence-state.json`.

## Blockers before approval

1. Align the embedded palette with the canonical TF Agent design tokens and primary-action visual language.
2. Re-capture the complete visual set from the current shared worktree as true PNG files.
3. Include a genuinely long English effect label and a populated/scrolling list with before/after scroll-position evidence.
4. Eliminate the one-syllable Korean navigation orphan in the reviewed narrow hierarchy.
