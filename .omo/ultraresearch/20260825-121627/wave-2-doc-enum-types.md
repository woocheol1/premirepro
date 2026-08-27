# Wave 2: enum/type declarations

- UXP methods accept numeric modes, but current declarations expose only symbolic constants typed as `number`.
- Generated TypeScript enum uses implicit 0..5 ordering, conflicting with official sample runtime table (Linear 0, Hold 4, Bezier 5, Time 6, transitions 7/8).
- Safe rule: use host runtime `ppro.Constants.InterpolationMode.*`, then read back with `getTemporalInterpolationMode()`.
- Sources: https://github.com/adobe/premierepro-types/blob/0ef644c92f422b4f01cddffd9d2be01dba6660a7/src/premierepro.d.ts#L1851-L1887 ; https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/08366381094c599cb5a2065574567d105a7dd322/sample-panels/premiere-api/src/keyframe.ts#L194-L242
- EXPAND: inspect generator/history and possible Adobe acknowledgment.

