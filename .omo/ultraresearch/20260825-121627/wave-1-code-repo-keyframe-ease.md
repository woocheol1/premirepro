# Wave 1: repo keyframe ease

- `host/index.jsx:7958-7966` maps linear to 0 and both ease/bezier to 5; therefore keyframe mode cannot distinguish the two.
- Native `TF Agent Zoom` has three distinct fixed curve modes; editable Position/Scale path does not control tangents/velocity and labels spatial interpolation as an unverified Premiere default.
- Mocks prove call contracts, not actual Premiere 25/26 graph behavior. Likely failure seams include hidden keys, addKey no-op, neighboring-key influence, short-clip rounding, and host constant assumptions.
- EXPAND: real-version write/read-back probe; Effect Controls visual observation; inspect exact call semantics.

