# Wave 2: Clip vs Frame mask semantics

- Clip-level applies an adjustment across the clip; Frame-level writes current-frame adjustments and auto-creates keyframes.
- Public UXP exposes no Clip/Frame getter/setter, and ExtendScript has no mask control-point access.
- Automation cannot preflight the mode through supported APIs; UI automation must explicitly choose Frame and verify two distinct sampled values.
- Sources: https://helpx.adobe.com/premiere/desktop/add-video-effects/work-with-masks/mask-tracking-tools.html#adjust-masks-at-the-clip-or-frame-level-in-premiere ; https://community.adobe.com/questions-729/extendscript-access-to-mask-paths-1369301
- EXPAND: exact serialized mode and selector remain unknown.

