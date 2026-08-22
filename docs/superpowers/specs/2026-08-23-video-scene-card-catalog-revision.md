# Video Scene Card Catalog Revision

## Approved behavior

- The scene-split picker accepts multiple originals into a compact selectable source strip.
- Source preparation and cut detection run sequentially. Each source shows its preparation, detecting, ready, or error state.
- Selecting an original shows only that source's scenes in the lower catalog. Selected, checked, and all bulk actions are scoped to that original.
- The separate preview panel is removed. Each Library-style card owns its exact midpoint thumbnail and becomes the only active inline video player when clicked.
- Card hover and keyboard focus reveal a direct timeline insertion action for that exact scene.
- Card sizing persists from 124 to 340 pixels in 8-pixel steps, with 220 pixels as the default and double-click reset.
- The controller retains all results, while the view mounts one source at a time in bounded batches. Thumbnails use lazy loading and async decoding, and cards use rendering containment to avoid a post-analysis layout stall.

## Verification

- Unit tests cover sequential processing, selected-source filtering, exact thumbnail frame selection, direct card insertion, and size normalization.
- Browser QA covers 375, 768, and 1280 pixel widths plus hover, focus, inline playback, source switching, slider resizing, large-result progressive mounting, and document overflow.
