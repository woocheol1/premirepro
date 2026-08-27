# Wave 1: official sample deep dive

- Pinned Adobe sample SHA: `08366381094c599cb5a2065574567d105a7dd322` (2026-08-19).
- Keyframe mutations use `project.lockedAccess()` and `executeTransaction()`; interpolation uses symbolic `Constants.InterpolationMode.BEZIER`.
- Effect insertion uses `VideoFilterFactory.createComponent()` plus component-chain actions.
- Object Mask sample only calls `ObjectMaskUtils.hasObjectMask()`.
- Pinned source: https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/08366381094c599cb5a2065574567d105a7dd322/sample-panels/premiere-api/src/keyframe.ts
- EXPAND: package declarations are external npm dependency; no mask editing implementation.

