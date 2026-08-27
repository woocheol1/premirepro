# Wave 1: repo mask paths

- Production chain: `client/effect-palette.js` -> CEP host dispatch -> `host/effects.jsx` -> QE effect lookup/application -> supported `clip.components` property reads/writes.
- No production Premiere-native mask/tracking path. `client/cutout-mask-editor.js` creates raster PNG guidance; UXP code is probe-only; AE backup mask code is not Premiere code.
- Main evidence: `host/effects.jsx:668,709,963,1065,1126`; `host/index.jsx:7533,7569,7661,7797,7923`; `tests/fixtures/premiere-uxp-speed-probe/main.js:146`.
- EXPAND: none.

