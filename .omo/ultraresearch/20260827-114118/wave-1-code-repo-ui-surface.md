# Wave 1: Repository UI surface

## Findings

- Main panel is vanilla HTML/CSS/JS CEP: `CSXS/manifest.xml:22`, `client/index.html`, `client/index.js`.
- Closest UI pattern: `#zoomInDetail` (`client/index.html:2258`) for clip target/keyframe workflow; closest mask editor: Cutout (`client/index.html:747`, `client/cutout-mask-editor.js`).
- Exact first-class feature insertion points: sidebar `client/index.html:55`; state/element registry/listeners in `client/index.js:197,1165,2608`; opener around `7020`; `setToolDetail` at `11063`.
- Reuse `client/button-system.css` and theme tokens; complex feature CSS should be isolated like `client/cutout.css`.
- Host-side selected clip/keyframe precedent: `host/index.jsx:7445-8231`.

## EXPAND

- LEAD: Mask-to-Motion may belong under the existing Utility sub-tab architecture — WHY: Cutout already lives at `client/index.html:489,747` and has a dedicated controller/model/editor stack — ANGLE: Decide whether it is a peer sidebar tool or a Utility sub-tool based on expected workflow prominence.
- LEAD: Premiere mask property API availability is the main implementation risk — WHY: existing host code writes Transform keyframes and applies effects, but no obvious generic animated mask-path writer was found — ANGLE: Validate ExtendScript/QE property names and keyframe support before committing the host contract.
- LEAD: A dedicated feature stylesheet is preferable — WHY: Cutout isolates complex editor CSS in `client/cutout.css` while shared tokens remain centralized — ANGLE: Follow same split to avoid expanding the already-large `styles.css`.
- LEAD: Add static panel regression coverage early — WHY: panel/zoom/cutout tests assert IDs, wiring, host contracts, and state transitions — ANGLE: Prevent omissions.

