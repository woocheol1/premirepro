# Wave 1: Official Adobe repository deep dive

## Findings

- Pinned SHAs: `AdobeDocs/uxp-premiere-pro-samples@08366381094c599cb5a2065574567d105a7dd322`; `AdobeDocs/uxp-premiere-pro@80ebed56ee15661a5ca6be917a10ae28d853ee2a`.
- `ObjectMaskUtils.hasObjectMask` is presence detection only: https://github.com/AdobeDocs/uxp-premiere-pro/blob/80ebed56ee15661a5ca6be917a10ae28d853ee2a/src/pages/ppro-reference/classes/objectmaskutils.md#L11-L29
- Supported keyframe chain: `ComponentParam` → typed `Keyframe` → create action → `project.executeTransaction` inside `project.lockedAccess`.
- Official samples contain no tracker, mask-geometry or mask-path editing APIs.

## EXPAND

- No official symbols named `tracker`, `tracking`, or mask-geometry/path editing were found.
- `ObjectMaskUtils` does not expose creation, vertices, tracking controls, or per-frame data.
- `PointKeyframe` is documented and carries `PointF`; Action itself is opaque.
- Open question: private/newer builds may expose capabilities absent from public 26.3 docs.

