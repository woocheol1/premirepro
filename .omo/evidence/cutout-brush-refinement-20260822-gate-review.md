# Cutout Brush Refinement Gate Review

- recommendation: APPROVE
- verdict: PASS
- reviewRole: final gate reviewer, read-only source review
- reviewedAt: 2026-08-23 Asia/Seoul
- reportPath: `.omo/evidence/cutout-brush-refinement-20260822-gate-review.md`
- blockers: []

## Original Intent

Fix the Premiere CEP cutout failure `root is not defined`; add a visible circular brush cursor that remains geometrically aligned with the brush at every supported zoom; keep the painted source readable by limiting only the presentation overlay to 50% opacity; and preserve a fully opaque exported keep mask.

## Desired Outcome

The cutout editor opens and resolves runtime paths without throwing, displays a real DOM cursor centered under the pointer with the zoom-adjusted brush diameter, keeps the original image visible beneath a 50% green overlay, exports an opaque keep-mask PNG, supports brush/eraser behavior, and remains usable without horizontal overflow at 1280, 876, 768, and 375 pixels.

## Criteria

- C1: `runtime.paths()` does not throw from an undefined browser `root`.
- C2: A visible circular cursor is a DOM presentation element and is not painted into either mask canvas.
- C3: Cursor center and diameter track pointer and brush geometry after zoom.
- C4: Visible overlay opacity is exactly 0.5 while mask pixels and exported keep-mask pixels can reach alpha 255.
- C5: Brush and eraser operate inversely, with an eraser-specific cursor state and decreasing painted alpha area.
- C6: Cutout controls and content remain responsive at 1280, 876, 768, and 375 pixels.
- C7: Relevant source remains readable, uses the existing design tokens, and introduces no criterion-breaking overfit/slop or scope drift.

## User Outcome Review

- C1 PASS: `client/cutout-runtime.js:1` injects the environment root into the factory; `findWorker()` reads the factory parameter at `client/cutout-runtime.js:85`. The targeted Node test and live browser harness both call `runtime.paths()` successfully.
- C2 PASS: `client/index.html:782` defines `#cutoutBrushCursor` as a sibling `<span>` above the image/canvas stage. `client/cutout.css:220` makes it non-interactive with `pointer-events: none`. `client/cutout-mask-editor.js:95` paints only `maskContext` and `overlayContext`; cursor updates only DOM styles.
- C3 PASS: `client/cutout-mask-editor.js:37` derives display scale from `canvas.getBoundingClientRect().width / canvas.width`, then uses the same scale for center coordinates and brush diameter. The reproduced browser harness passed diameter delta `<0.2px`, pointer-center delta `<1.5px`, and the 150% zoom capture visibly shows the cursor at the brush location.
- C4 PASS: `client/cutout.css:218` limits only `#cutoutMaskCanvas` presentation opacity to `0.5`. `client/cutout-mask-editor.js:19` maintains a separate internal canvas; `configureStroke()` uses fully opaque colors and `exportMaskBase64()` serializes that internal canvas at `client/cutout-mask-editor.js:195`. A fresh real-stroke browser probe observed computed opacity `0.5`, visible backing max alpha `255`, exported mask max alpha `255`, and 13,156 nonzero exported pixels.
- C5 PASS: `destination-out` is selected only for eraser mode at `client/cutout-mask-editor.js:87`, and `client/cutout.css:246` gives the eraser cursor a distinct tokenized dashed state. The reproduced browser harness confirmed the eraser class and a strict decrease in nonzero alpha area.
- C6 PASS: Both the full cutout browser harness and the dedicated responsive harness were reproduced successfully at 1280, 876, 768, and 375 pixels. The dedicated harness checks body overflow, panel overflow, positive control widths, and control containment within the input card. Fresh complete and 768 error captures show intact Korean glyphs and clean wrapping; lower 375 actions remain reachable by vertical scroll rather than clipping horizontally.
- C7 PASS: The editor separates runtime resolution, mask state, presentation canvas, and DOM cursor behavior into direct named functions. CSS uses existing tokens including `--line`, `--surface`, `--accent`, `--green`, and `--text`. No criterion-breaking production extraction, parsing, normalization, or unrelated behavior was introduced in the reviewed cutout seams.

## Visual Review

- Opened `.omo/evidence/cutout-brush-refinement-20260822/cutout-brush-before-reference.png` and `.omo/evidence/cutout-brush-refinement-20260822/cutout-brush-zoom-1280.png` at original detail.
- The actual capture adds the expected small circular cursor over the painted fox while preserving the prior layout, controls, typography, and source visibility.
- Native crops of hotspot `(3,3)` at `(480,307,160,103)` and `(3,4)` at `(480,410,160,102)` were opened for both captures. In `(3,3)`, the saturated ring and contrasting halo remain visible over orange/cream fur, while the eye, nose, mouth, fur shading, and green painted diagonal remain readable. Hotspot `(3,4)` is visually stable with only a few changed edge pixels.
- `.omo/evidence/cutout-brush-refinement-20260822/brush-cursor-visual-diff.json` reports matching 1280x820 dimensions, 670 differing pixels, ratio 0.0006, similarity 100, intact alpha, and two localized hotspots. Independent exact-pixel comparison reproduces the full totals but calculates hotspot ratios `0.0398` and `0.0009`; this arithmetic discrepancy is recorded below and does not change the visual result.

## Reproduced Evidence

- `node --test tests/cutout-runtime.test.js tests/cutout-model.test.js tests/cutout-edge-refiner.test.js tests/cutout-worker-contract.test.js`: 17 tests, 17 pass, 0 fail.
- Full `tests/cutout_ui_harness.py`, redirected to a temporary evidence directory outside the workspace: PASS.
- `tests/cutout_responsive_ui_harness.py`, redirected to a temporary evidence directory outside the workspace: PASS with widths `[1280, 876, 768, 375]`.
- Browser assertions reproduced by the full harness: runtime paths, cursor visibility, overlay opacity, cursor diameter/center tolerance, painted max alpha, eraser state and alpha reduction, zoom state, and responsive no-overflow checks.
- Independent fresh-stroke export probe: expected diameter `5.103668px`, rendered diameter `5.10367px`, center delta `0.003125px` per axis, opacity `0.5`, display max alpha `255`, export max alpha `255`, and export nonzero pixels `13156`.

## Direct Remove-AI-Slops / Programming Pass

- No deletion-only tests or tests whose sole purpose is proving a requested removal.
- No tautological expected values derived from the result under test.
- No production-only extraction, parser, normalizer, or compatibility layer added for a single assertion.
- `tests/cutout-worker-contract.test.js` contains implementation-shape regex checks and therefore provides weaker confidence by itself. This is a NOTE, not a blocker, because the real browser harness exercises the user-visible runtime, cursor geometry, opacity, eraser behavior, and responsive layout end to end.
- The focused runtime regression test is behavior-oriented (`doesNotThrow` plus resolved worker path), and the browser harness independently exercises the CEP-style DOM environment.
- Relevant production JS stays below the programming skill's 250-line ceiling (`cutout-runtime.js` 119 lines; `cutout-mask-editor.js` 211 lines). The CSS is tokenized and scoped to the feature.

## Checked Artifact Paths

- `client/cutout-runtime.js`
- `client/cutout-mask-editor.js`
- `client/cutout.css`
- `client/index.html`
- `tests/cutout-runtime.test.js`
- `tests/cutout-model.test.js`
- `tests/cutout-edge-refiner.test.js`
- `tests/cutout-worker-contract.test.js`
- `tests/cutout_ui_harness.py`
- `tests/cutout_responsive_ui_harness.py`
- `docs/superpowers/specs/2026-08-22-cutout-brush-refinement-design.md`
- `.omo/evidence/cutout-brush-refinement-20260822/cutout-brush-before-reference.png`
- `.omo/evidence/cutout-brush-refinement-20260822/cutout-brush-zoom-1280.png`
- `.omo/evidence/cutout-brush-refinement-20260822/brush-cursor-visual-diff.json`
- `.omo/evidence/cutout-brush-refinement-20260822/two-fox-selected.png.json`
- `.omo/evidence/cutout-brush-refinement-20260822/two-fox-codex-selected.png.json`

## Evidence Gaps

- `omo ulw-loop status --json` could not run because the `omo` executable is unavailable. The existing ULW evidence tree contains a different goal, so the required fallback report path was used.
- No task-specific code review report was present. Direct `programming` and `remove-ai-slops` checks were completed in this gate review, so this is non-blocking under the gate policy.
- No separate task-specific manual-QA matrix or notepad path was provided. The executable browser harnesses provide the stated manual/browser scenario coverage; absence is not tied to a stated success criterion.
- Three relevant production files are untracked and therefore have no Git baseline diff; `client/index.html` also contains unrelated working-tree changes. Review was restricted to the named cutout seams and artifacts. No stated criterion requires an isolated patch file.
- The supplied hotspot ratios (`0.0402` and `0.0008`) are not arithmetically reproducible from the supplied PNGs and declared rectangles. Exact comparison finds 656/16,480 = `0.0398` for `(3,3)` and 14/16,320 = `0.0009` for `(3,4)`. The full-image total reproduces exactly at 670 changed pixels, so this reporting discrepancy is non-blocking.
- The independent `exportMaskBase64()` decode was observed directly in the gate session but has no separate persisted raw-log artifact. The exact reproduced values are recorded above; no stated criterion requires an additional standalone receipt.

## Notes

- No blockers found.
- Recommendation is APPROVE; user-facing visual verdict is PASS.
