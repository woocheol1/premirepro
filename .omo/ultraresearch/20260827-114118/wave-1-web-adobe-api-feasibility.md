# Wave 1: Adobe API feasibility

## Findings

- Official UXP reference: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/
- UXP is official from Premiere 25.6. Public sequence selection/playhead and component keyframe APIs exist.
- `ObjectMaskUtils.hasObjectMask` (26.3+) only detects object-mask presence. It does not enumerate or expose geometry/tracking.
- No documented API was found for mask enumeration, invoking tracking, reading/writing mask paths, or mask-tracking keyframes.
- Legacy ExtendScript can enumerate track-item components and write exposed scalar/vector component keyframes, but mask path remains unsupported/undocumented.

## EXPAND

- Verify exact legacy `ComponentParam` keyframe signatures (`isTimeVarying`, `getKeys`, `getValueAtKey`, `setValueAtKey`, `addKey`) directly from the scripting guide.
- Test whether intrinsic Motion parameters are reachable by localized display name or stable match name.
- Treat QE DOM and undocumented menu-command automation as unsupported, version-fragile fallbacks.
- Confirm whether 26.x beta declarations expose any undocumented mask types absent from generated web reference.

