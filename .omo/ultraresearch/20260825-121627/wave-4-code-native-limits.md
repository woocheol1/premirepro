# Wave 4: native TFZoomEffect limits

- Only BGRA 8-bit render format is supported; all 12 controls are static/non-animatable.
- Native `bezier` is smoothstep, while `matched` is a fixed cubic; neither is Premiere tangent equivalence.
- Host response always reports matched cubic control points even for smoothstep/linear: confirmed metadata bug.
- Standalone MSVC `zoom_math_test` passed, but no registration/render/host test exists.
- EXPAND closed for research; implementation corrections listed in worker return.

