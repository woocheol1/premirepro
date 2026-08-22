# Video Analysis Improvements — Clone / Design-System Fidelity Review

- recommendation: **REQUEST_CHANGES**
- verdict: **FAIL**
- confidence: **high**
- review mode: read-only production/source inspection; this report is the only reviewer-authored artifact
- target references:
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-Fr5UAq.png` — 1123×1239, SHA-256 `7F5B45D94265556E20B6260B42D39E2BDECF9E51A39C85B5A4FD8A32C6B346EB`
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-h2udNM.png` — 1141×1231, SHA-256 `C2C4050A6E12790298B59D452742ED0744AFA5C8FF1884EDD71C7DF9946A4394`

## Outcome

The implementation is a real, interactive DOM/controller surface—not a pasted screenshot or background-image fake—and it materially improves queue selection, visible posters, analysis progress, the scene list, and timeline seeking. Approval is blocked by two HIGH findings: the global error badge can say that analysis is complete while simultaneously styled as an error, and the Analysis styling is not yet a rigorous numeric-token system. The supplied screenshot comparison also does not establish strict reference fidelity because neither reference matches the actual capture dimensions or framing.

## Findings

### CRITICAL

None.

### HIGH

#### H1 — The global error state gives a contradictory completion message

- Evidence: `client/video-analysis-controller.js:695-697` assigns `data-state="error"` when `runState === "error"`, but chooses the visible text only from `busy` and `hasResults`. Any partial-result error therefore renders a red error badge whose text is `Codex 분석 완료`.
- Visible artifact: `.omo/evidence/video-analysis-improvements-qa/analysis-error.png` shows the red global badge saying analysis is complete while the selected source is labeled `오류` and the dock reports that one video could not be read.
- Why blocking: global operational state is a core hierarchy element. A red “complete” message is semantically self-contradictory and weakens the requested error/active-analysis clarity.
- Required correction: derive both badge color and copy from one state mapping that distinguishes `error`, `partial`, `complete`, `running`, and `idle`.

#### H2 — Numeric styling is still one-off rather than token-driven

- Evidence: `DESIGN.md:7-19` defines color tokens and broad prose ranges, while the Analysis CSS hardcodes control height, radius, font size, and transition timing at `client/styles.css:21350-21364`; banner geometry at `client/styles.css:21400-21412`; queue track/card geometry at `client/styles.css:21482-21510`; tab geometry at `client/styles.css:21609-21629`; and list-row geometry at `client/styles.css:21681-21692`.
- Examples include raw `30px`, `6px`, `10.5px`, `140ms`, `34px`, `7px`, `280px`, `174px`, `54px`, and `310px` values. The colors correctly use `var(--*)`, but spacing, type, radius, sizing, and motion do not trace to reusable Analysis/shared tokens.
- Why blocking: the clone/design-system gate requires colors, spacing, and typography to be token-driven. A scoped class family plus tokenized colors is not sufficient for a rigorous design system.
- Required correction: declare the reusable dense-control, type, spacing, radius, queue, and motion tokens in `DESIGN.md`/`:root`, then consume them throughout `.video-analysis-*` instead of repeating raw values.

### MEDIUM

#### M1 — The provided “reference-size” capture is not a matched reference comparison

- Reference 1 is 1123×1239 and reference 2 is 1141×1231; `.omo/evidence/video-analysis-improvements-qa/analysis-user-reference-size.png` is 1141×1239.
- The actual includes the 128px tool navigation and reports only a 1013px Analysis detail width / 977px workspace width in `.omo/evidence/video-analysis-improvements-qa/browser-qa.json`; the references present the Analysis surface without that same framing.
- A supplemental in-memory intersection comparison found 55.0809% and 48.6310% of pixels differ by more than 8 RGB levels respectively. Media content contributes heavily to those numbers, so they are not a standalone design verdict, but they confirm that the current evidence is not a strict pixel-match proof.
- Required correction: capture the Analysis detail at the exact dimensions and crop/framing of each reference, then produce a region-by-region header/queue/preview/inspector/timeline/dock comparison.

#### M2 — The narrow layout hides the explicit timeline seek affordance

- `client/styles.css:1574-1577` hides `.video-analysis-readonly-badge` at 620px and below. That badge carries the visible `클릭·드래그 탐색` instruction from `client/index.html:1146-1156`.
- The remaining desktop cue is `cursor: ew-resize` at `client/styles.css:21721-21724`, which is absent on touch and reads as resize/trim rather than scrub/seek.
- `analysis-375.png` and `analysis-empty.png` prove containment but do not show an alternate mobile seek hint.
- Required correction: retain a compact touch-friendly seek label or another visible scrub affordance on narrow panels; do not use a resize cursor for a read-only seek action.

#### M3 — Focus/hover evidence covers only one control and uses the browser-default ring

- `.omo/evidence/video-analysis-improvements-qa/analysis-focus-hover.png` verifies a visible focus outline on the add-files button and one hovered/selected scene, but does not verify select-all, sort, source remove, scene tabs, transport, zoom, cancel, or export.
- The Analysis-specific CSS has hover/active rules at `client/styles.css:21767-21776` but no shared token-backed `.video-analysis-detail :focus-visible` rule. The captured add-files ring is the browser-default white outline, not the established accent focus language.
- Required correction: provide one reusable focus-visible primitive for all Analysis controls and capture a keyboard focus matrix plus representative hover/pressed states.

#### M4 — Tall-view density drifts from the references

- `.omo/evidence/video-analysis-improvements-qa/analysis-user-reference-size.png` leaves a large unused lower timeline surface because `client/styles.css:21422-21424` makes the timeline `flex: 1 0 210px` after its tracks finish.
- The hierarchy remains understandable, but the 1141×1239 layout is visibly looser than both references and spends substantially more height on blank surface instead of results or compact working area.
- Required correction: cap or content-size the timeline panel in tall viewports while preserving the internal scroll and status dock.

### LOW

None that affect approval beyond the items above.

## Design-system and fidelity matrix

| Dimension | Result | Evidence |
|---|---|---|
| Real component tree, not a raster fake | PASS | Semantic HTML sections at `client/index.html:1022-1180`; controller creates live source cards, tabs, scene rows, tracks, playhead, and waveform at `client/video-analysis-controller.js:201-316`, `419-449`, and `530-643`. Raster assets are legitimate user-media posters/frames, not UI substitution. |
| Reused primitives | PARTIAL | Shared `primary-action` and global surface/color tokens are reused, but most numeric Analysis styling remains one-off. |
| Queue layout and thumbnail visibility | PASS | `analysis-user-reference-size.png`, `analysis-1280.png`, `analysis-768.png`, and `analysis-375.png`; poster rendering at `client/video-analysis-controller.js:248-287`; auto-fill queue at `client/styles.css:21482-21494`. |
| Selected-only affordance | PASS | Per-source checkbox and selected count at `client/video-analysis-controller.js:201-215`, `258-268`; only checked candidates run at `client/video-analysis-controller.js:187-194`; visual opacity/check state in desktop/tablet/narrow captures. |
| Active analysis clarity | PASS for running; FAIL for error | Strong cyan banner, current-card progress, and active dock in `analysis-running.png`; contradictory global error badge in `analysis-error.png`. |
| Scene list | PASS | Four chronological rows and selected row in `analysis-scene-list.png`; selection seeks at `client/video-analysis-controller.js:765-779` and delegated click at `1482-1486`. |
| Timeline seek mechanics | PASS | All ruler/track lanes carry `data-timeline-seek-lane` at `client/video-analysis-controller.js:472-505`; pointer capture and drag seek at `1230-1268`; browser evidence moved the player to 16.32s and cleared the range guard. |
| Timeline seek affordance | PARTIAL | Desktop/tablet label exists; narrow layout hides it and the cursor semantics are misleading. |
| Responsive/CJK/overflow | PASS | `browser-qa.json` reports body/document widths exactly equal to 1280, 1141, 768, and 375 viewports; 768/375 queues use internal vertical scroll; `koreanTitle` is exactly `분석 타임라인`; browser errors are empty. |
| Focus/hover | PARTIAL | One visible focused/hovered control is captured, but no complete interaction-state matrix or shared focus token exists. |

## Objective evidence inspected

- User references listed at the top of this report.
- `.omo/evidence/video-analysis-improvements-qa/analysis-user-reference-size.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-1280.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-768.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-768-timeline.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-375.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-running.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-error.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-empty.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-scene-list.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-focus-hover.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-reference-side-by-side.png`
- `.omo/evidence/video-analysis-improvements-qa/analysis-reference-diff.png`
- `.omo/evidence/video-analysis-improvements-qa/browser-qa.json` — final inspected SHA-256 `A016E9E37DD4B63331EBD2E62113E1C5AAB242D55110AE211E108ED65D35E867`
- `DESIGN.md`, `client/index.html`, `client/styles.css`, `client/video-analysis-controller.js`, `client/video-analysis-model.js`, `client/video-analysis-runtime.js`
- Focused verification: `node --test tests/video-analysis-model.test.js tests/video-analysis-runtime.test.js tests/video-analysis-controller.test.js tests/video-analysis-ui.test.js` — 53 tests, 53 pass, 0 fail.

## What is good and must not regress

- The surface is live DOM with real controls, accessible names, semantic sections, real video playback, generated poster/frame media, SVG waveform, and controller-driven states.
- Queue thumbnails are visible at every tested breakpoint; unchecked sources dim without losing their visible checkbox or filename context.
- Running analysis is highly legible through redundant banner, badge, card, percentage, progress bar, and dock treatment.
- Scene detail/list tabs, chronological rows, selected-row styling, lane drag seek, and exact selected-range playback are implemented and exercised.
- Final browser evidence has zero browser errors, preserves Korean text, and shows no document-level horizontal overflow.

## Blockers before approval

1. Make the global error/partial/complete badge copy and styling derive from the same state mapping.
2. Replace one-off Analysis numeric styling with declared reusable design tokens for spacing, type, radii, control sizes, queue geometry, and motion.
3. Produce matched-dimension, matched-framing reference comparisons after the fixes; the current “reference-size” capture is not comparable to either supplied reference.

