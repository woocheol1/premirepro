# Library card/list and hover preview design QA

## Artifacts

- Source visual truth:
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-ShtRdv.png` (`768 × 745`, dense card grid)
  - `C:\Users\PC\AppData\Local\Temp\codex-clipboard-easNUi.png` (`766 × 789`, AEVIEWER MOGRT grid)
- Browser-rendered implementation:
  - `.omo/evidence/library-aeviewer-qa/card-1048x555.jpg` (`1048 × 555`)
  - `.omo/evidence/library-aeviewer-qa/list-1048x555.jpg` (`1048 × 555`)
  - `.omo/evidence/library-aeviewer-qa/card-768x757.jpg` (`768 × 757`)
  - `.omo/evidence/library-aeviewer-qa/card-375x757.jpg` (`375 × 757`)
- CSS viewport / density: `1048 × 555`, `768 × 757`, and `375 × 757`; device scale factor `1`.
- State: dark theme, connected source folders, mixed folder/GIF/MOGRT/MP4/PNG catalog, card and list views.
- Normalization: source images are catalog-only crops, while the implementation evidence includes the existing TF agent shell. The comparison therefore judges the shared catalog region and its controls rather than treating shell chrome as design drift.

## Findings

- No actionable P0, P1, or P2 differences remain.
- Fonts and typography: the implementation keeps the product's existing Korean UI font stack and compact weights. Asset names truncate instead of colliding with badges or adjacent columns.
- Spacing and layout rhythm: square cards, one-pixel separators, tight metadata, and a dense grid match the supplied catalog direction. The 1048-pixel view shows no toolbar overlap. The 768- and 375-pixel views keep the pager, size slider, and view selector visible without horizontal overflow.
- Colors and visual tokens: the established charcoal surfaces, subtle dividers, amber active controls, and cyan selection treatment remain consistent with the existing TF agent design system.
- Image quality and asset fidelity: thumbnails use the real PNG, GIF, video frame, or MOGRT preview media. No placeholder illustration, custom SVG, emoji, or CSS-drawn substitute replaces a source asset.
- Copy and content: visible controls use `설정`, `닫기`, `카드형`, and `리스트형`. MOGRT files carry an explicit `MOGRT` badge.
- Interaction states: GIF creates its animated hover layer; MP4 and MOGRT hover videos played with `paused=false` and advancing `currentTime`; source-folder drag reorder persisted after reload; card/list pressed state changed correctly.
- Accessibility: the two view choices expose a named `role="group"` and `aria-pressed`; source folders expose drag-purpose labels; the settings trigger and close control have exact Korean accessible names.

## Full-view comparison evidence

- The dense source grid, AEVIEWER MOGRT grid, and `card-1048x555.jpg` were opened together in one comparison input.
- Card borders, radii, thumbnail prominence, small format badges, and row density follow the references.
- The implementation intentionally retains the TF agent source-folder rail, toolbar, and bottom pager because those are existing product navigation and controls outside the catalog-only reference crop.

## Focused region comparison evidence

- `card-1048x555.jpg`: verifies the compact mixed-asset grid, MOGRT badge, video frames, non-overlapping toolbar, bottom-right slider, and segmented card/list control.
- `list-1048x555.jpg`: verifies thumbnail, name, type, date, and size columns plus the active list control.
- `card-768x757.jpg` and `card-375x757.jpg`: verify responsive stacking, visible bottom controls, and zero document-level horizontal overflow.

## Comparison history

- Pass 1: no actionable P0/P1/P2 visual mismatch was found, so no post-comparison visual correction iteration was required.

## Manual interaction evidence

- Primary interactions tested: open Library, switch card/list, drag a source folder below another source folder, reload and verify order, hover GIF, hover MP4, hover MOGRT, open Settings, close Settings.
- Browser console errors: none.

final result: passed
