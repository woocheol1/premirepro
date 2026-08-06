# Final visual QA report

Fresh real-Chrome lifecycle after the tab-only narrow CSS and parent iframe hidden fixes.

- `effect-open-375-final.png`: title, search, full Crop/Lumetri/Pitch/Film rows, and footer are contained at 375x820; no left/right clipping. Inner iframe `scrollWidth=245`, `clientWidth=245`.
- `search-crop-375-final.png`: only Crop remains and the row is fully contained.
- `film-look-manual-375-final.png`: Film Look is visible with disabled `수동` apply control; reason is present in DOM state.
- `crop-apply-error-375-final.png`: full red no-selection error is visible after the async apply log naturally settled.
- `silence-active-375-final.png`: direct single Effects -> Silence click; screenshot contains only Silence. `#effectDetail` and `#effectTabFrame` are hidden/zero-sized, while `#silenceDetail` is visible at 275x820.
- `effect-open-768-final.png` and `effect-open-1280-final.png`: all four runtime rows are visible, contained, and have no horizontal overflow.

These final PNGs are authoritative. Earlier screenshots in the C002/C003 directories remain only as superseded historical evidence.
