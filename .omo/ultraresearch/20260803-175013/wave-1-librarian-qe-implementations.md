# Wave 1: QE Implementations

## Findings

- Real scripts use `app.enableQE`, `getAudioEffectByName`, and `addAudioEffect`, but Adobe identifies QE as unsupported.
- A SHA-pinned open-source tool demonstrates component/property enumeration and individual `setValue(value,true)` calls.
- No public Pitch Shifter-specific QE implementation was found.

## Sources

- https://github.com/leancoderkavy/premiere-pro-mcp/blob/65c1fbce8b280eaa777e9e43b67dba16a94e3ff7/src/tools/scripting.ts#L6-L46
- https://github.com/leancoderkavy/premiere-pro-mcp/blob/65c1fbce8b280eaa777e9e43b67dba16a94e3ff7/src/tools/scripting.ts#L209-L245
- https://community.adobe.com/t5/premiere-pro-discussions/add-audio-effect-using-script/m-p/10559331
- Adobe CEP Samples SHA `e4946b73ac1e566dced8e95dba10811c31036927`.

## EXPAND

- LEAD: exact Pitch Shifter matchName/property names vary by runtime — WHY: only generic QE patterns are public — ANGLE: runtime enumeration rather than static aliases.
- DEAD END: no public Pitch Shifter-specific QE implementation surfaced.

