# Library card/list and hover preview design QA

## Artifacts

- Source visual truth:
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-gnQi7R.png` (`798 × 799`, small-window layout defect reference)
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-BhYVRc.png` (`772 × 789`, final folder-catalog color and geometry reference)
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-ShtRdv.png` (`768 × 745`, dense card grid)
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-easNUi.png` (`766 × 789`, AEVIEWER MOGRT grid)
- Browser-rendered implementation:
  - `.omo/evidence/library-responsive-qa/798x799-final.png` (`798 × 799`, compact source workbench and expanded asset browser)
  - `.omo/evidence/library-responsive-qa/reference-vs-final.png` (`1596 × 839`, same-size before/after comparison)
  - `.omo/evidence/library-responsive-qa/620x720-list.png` (`620 × 720`, narrow list mode)
  - `.omo/evidence/library-responsive-qa/480x720-verified.png` (`480 × 720`, minimum practical compact catalog)
  - `.omo/evidence/library-visual-fidelity/catalog-current.png` (`772 × 789`, production CSS and ImageGen assets)
  - `.omo/evidence/library-visual-fidelity/reference-vs-current.png` (`1544 × 829`, same-size side-by-side comparison)
  - `.omo/evidence/library-aeviewer-qa/card-1048x555.jpg` (`1048 × 555`)
  - `.omo/evidence/library-aeviewer-qa/list-1048x555.jpg` (`1048 × 555`)
  - `.omo/evidence/library-aeviewer-qa/card-768x757.jpg` (`768 × 757`)
  - `.omo/evidence/library-aeviewer-qa/card-375x757.jpg` (`375 × 757`)
- CSS viewport / density: final folder comparison `772 × 789`; existing responsive checks at `1048 × 555`, `768 × 757`, and `375 × 757`; device scale factor `1`.
- State: dark theme, connected source folders, mixed folder/GIF/MOGRT/MP4/PNG catalog, card and list views.
- Normalization: source images are catalog-only crops, while the implementation evidence includes the existing TF agent shell. The comparison therefore judges the shared catalog region and its controls rather than treating shell chrome as design drift.

## Findings

- No actionable P0, P1, or P2 differences remain.
- Small-window usability: at `798 × 799`, the source area fell from roughly 380px in the defect reference to 176px, while the scrollable catalog grew to 442px. At `620 × 720` and `480 × 720`, the toolbar is 113px, the pager is 70px, and the catalog retains 303px without document-level horizontal overflow.
- Fonts and typography: the implementation keeps the product's existing Korean UI font stack and compact weights. Asset names truncate instead of colliding with badges or adjacent columns.
- Spacing and layout rhythm: square cards, one-pixel separators, tight metadata, and a dense grid match the supplied catalog direction. The 1048-pixel view shows no toolbar overlap. The 768- and 375-pixel views keep the pager, size slider, and view selector visible without horizontal overflow.
- Colors and visual tokens: the final folder catalog uses the reference's measured `rgb(38, 38, 38)` canvas and `rgb(26, 26, 26)` one-pixel dividers. Selection is a complete one-pixel blue outline, with no amber thumbnail tint.
- Image quality and asset fidelity: folder and parent cards use transparent ImageGen PNG assets optimized to 512px; media cards continue to use the real PNG, GIF, video frame, or MOGRT preview media. No text symbol, emoji, handcrafted SVG, or CSS-drawn substitute is visible.
- Copy and content: visible controls use `설정`, `닫기`, `카드형`, and `리스트형`. MOGRT files carry an explicit `MOGRT` badge.
- Interaction states: GIF creates its animated hover layer; MP4 and MOGRT hover videos played with `paused=false` and advancing `currentTime`; source-folder drag reorder persisted after reload; card/list pressed state changed correctly.
- Accessibility: the two view choices expose a named `role="group"` and `aria-pressed`; source folders expose drag-purpose labels; the settings trigger and close control have exact Korean accessible names.

## Full-view comparison evidence

- The dense source grid, AEVIEWER MOGRT grid, and `card-1048x555.jpg` were opened together in one comparison input.
- The final `772 × 789` source and implementation were also placed side by side in `reference-vs-current.png`; background, three-column geometry, 172px rows, centered labels, folder scale, up arrow, separators, and selected state were judged from that single comparison.
- Card borders, radii, thumbnail prominence, small format badges, and row density follow the references.
- The implementation intentionally retains the TF agent source-folder rail, toolbar, and bottom pager because those are existing product navigation and controls outside the catalog-only reference crop.

## Focused region comparison evidence

- `card-1048x555.jpg`: verifies the compact mixed-asset grid, MOGRT badge, video frames, non-overlapping toolbar, bottom-right slider, and segmented card/list control.
- `list-1048x555.jpg`: verifies thumbnail, name, type, date, and size columns plus the active list control.
- `card-768x757.jpg` and `card-375x757.jpg`: verify responsive stacking, visible bottom controls, and zero document-level horizontal overflow.

## Comparison history

- Pass 1: detected the inherited amber folder-thumbnail gradient, undersized folder silhouette, oversized up arrow, and incomplete selected border.
- Pass 2: replaced the inherited tint with the measured flat canvas, corrected image scale/color, matched the 172px row, and changed selection to a complete blue outline. No actionable P0/P1/P2 mismatch remains.
- Responsive pass 1: capped the stacked source area and split its controls into a two-column workbench; the `798 × 799` catalog became immediately usable.
- Responsive pass 2: the first `620px` layout still spent 148px on filters and 125px on the pager. The final pass changed filters to three columns and reduced the pager to a 70px two-row control, restoring another 90px to the catalog.

## Manual interaction evidence

- Primary interactions tested: open Library, render real folder entries through the production scanner, switch card/list and verify `aria-pressed`, move the thumbnail slider from 92px to 164px and verify its live accessible value, confirm generated folder/up asset URLs, drag a source folder below another source folder, reload and verify order, hover GIF, hover MP4, hover MOGRT, open Settings, close Settings.
- Responsive browser matrix: `1280 × 900`, `1024 × 768`, `980 × 800`, `798 × 799`, `760 × 640`, `760 × 500`, `620 × 720`, `480 × 720`, and `375 × 667`. All nine reported zero document-level horizontal overflow.
- Browser console errors: none.

## Border-state correction pass

- Source visual truth:
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-rdRrna.png` (`768 × 837`, bottom-only blue asset-hover indicator)
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-IAVK1H.png` (`488 × 128`, bottom-only orange card/list selection indicator)
- [P2] The asset hover inset shadow was painted below the card's opaque thumbnail and information children, leaving only fragments of the intended outline visible. It was replaced with a four-sided inset outline above card content.
- [P2] The active card/list segment intentionally used a bottom-only inset shadow. It was replaced with a four-sided inset accent outline and raised stacking order.
- Automated evidence: the panel regression suite checks both exact four-sided state declarations and passes.
- Browser-rendered implementation screenshot: unavailable because the connected Browser session was no longer available after the CSS fix. A same-state post-fix capture and console check remain required.

final result: blocked

# TTS selected-voice hybrid design QA

## Artifacts

- Source visual truth: `docs/design/tts-voice-concepts/03-pinned-hybrid.png` (`1157 × 1360`).
- Browser-rendered implementation: `docs/design/tts-voice-concepts/desktop-default-pass2.png` (`1157 × 1360`) and `docs/design/tts-voice-concepts/narrow-default-pass2.png` (`560 × 1000`).
- Full-view comparison: `.omo/evidence/tts-voice-hybrid-20260801/reference-vs-implementation-pass2.png` (`2314 × 1360`).
- Focused comparison: `.omo/evidence/tts-voice-hybrid-20260801/reference-vs-implementation-focus-pass2.png` (`2008 × 900`).
- Provider-state evidence: `docs/design/tts-voice-concepts/desktop-remote-filters-pass2.png` (`1157 × 1360`).
- Viewports: desktop `1157 × 1360`, narrow `560 × 1000`, device scale factor `1`.
- State: TTS voice tab, Supertonic selected, F1 selected, all local voices visible; remote evidence uses Typecast with the advanced filter disclosure open.

## Findings

- No actionable P0, P1, or P2 visual differences remain for the selected hybrid direction.
- Information hierarchy: provider, engine status, workflow stage, pinned selected voice, and discovery list retain the same top-to-bottom order as the source.
- Density: the implemented selected-voice strip is 69px high at desktop. Ten local voices fit in a two-column 342px scroll region with one compact preview action per row.
- Selection: the active card and pinned strip use the existing accent border, while code, name, gender group, and sample metadata remain legible without a duplicate selection button.
- Discovery: search, local gender filters, count, and provider status share one compact row. Remote facets move into a collapsed disclosure and do not permanently consume height.
- Responsiveness: the `560px` viewport reflows to one `406px` list column, a `115px` pinned strip, and no document-level horizontal overflow.
- Visual language: the implementation reuses the product's existing background, surface, border, accent, typography, button, and audio-control treatment. No new image asset is required for this information-dense control surface.
- Environment limitation: local Supertonic audio generation and remote catalog fetch cannot complete in a standalone `file:` browser because CEP Node integration is unavailable. Both visible controls dispatch their existing handlers; this limitation is outside the layout change.

## Comparison history

- Pass 1: the desktop catalog expanded to three narrow columns, and a failed remote provider load left the previous local voice in the pinned strip.
- Pass 2: the catalog was corrected to two columns with eight remote voices per wide page, and provider changes now refresh the pinned summary immediately. The combined source/implementation comparison shows the selected hybrid structure at higher working density without clipped controls.

## Manual interaction evidence

- Card click and keyboard Enter changed the pinned selection and maintained exactly one `aria-selected="true"` option.
- Search for `지훈` reduced the list to one result and reported `표시 1 / 10개`.
- The male filter reduced the list to five results, reported `표시 5 / 10개`, and exposed `aria-pressed="true"`.
- Typecast switched the pinned summary to `TC / 미선택`, opened four advanced filter selects, and showed the remote pager without horizontal overflow.
- Browser console errors: none. Page errors: none.

final result: passed
