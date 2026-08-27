# Verified Claims Digest

- UXP keyframe/effect ComponentParam surface begins at Premiere 25.6, with host action/transaction semantics.
- Premiere 26.3 exposes Object Mask presence detection only; no supported public mutation/tracking/path API was found.
- Public Premiere scripting selects interpolation modes but does not expose velocity, influence, or tangent handles.
- Premiere 26.0 had a Transform interpolation reset regression fixed in 26.2; a separate new-key inheritance issue remained publicly unresolved after being reproduced in 26.2.3.
- This repository currently uses QE for effect insertion, ExtendScript for editable Transform values/keys, plugin-owned fixed curve math for `TFZoomEffect`, and raster RGBA PNG output for cutout.
- Current cutout is not a Track Matte workflow; Track Matte Key would be a new implementation.

