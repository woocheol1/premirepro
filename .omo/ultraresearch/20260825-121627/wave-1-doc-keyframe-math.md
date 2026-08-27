# Wave 1: keyframe math/API

- Premiere UI has temporal velocity/influence handles, but public ExtendScript/UXP only selects coarse interpolation mode.
- UXP symbolic constants should be read at runtime; hard-coded numeric mapping is a legacy assumption.
- After Effects exposes rich in/out temporal ease and spatial tangents; Premiere does not.
- Sources: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/constants/ ; https://helpx.adobe.com/ca/premiere/desktop/add-video-effects/control-effects-and-transitions-using-keyframes/adjust-effect-speed.html ; https://forums.creativeclouddeveloper.com/t/feature-request-read-write-keyframe-easing-and-selection-properties/11858
- EXPAND: enum discovery, UI round-trip, project persistence, 25.6/26.x probes.

