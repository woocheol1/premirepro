# Wave 1: OSS mask/keyframe deep dive

## Findings

- `leancoderkavy/premiere-pro-mcp@ce66c32ef8ba18a70e96739a0dbbc0f74a313e68` shows generic Premiere keyframe read/write, not mask paths: https://github.com/leancoderkavy/premiere-pro-mcp/blob/ce66c32ef8ba18a70e96739a0dbbc0f74a313e68/src/tools/keyframes.ts#L191-L209
- `re-prproj@14a27717f3377ee90f9c8ba95f017fece8022504` parses gzip-compressed PremiereData XML and object references, currently media-focused.
- AE scripts expose `ADBE Mask Shape`; that is not evidence of Premiere accessibility.
- Adobe community history explicitly reports no Premiere ExtendScript mask-path access.

## EXPAND

- Search/inspect commercial Mask To Transform's serialized-data pathway; no public source found.
- Investigate `.prproj` XML effect parameter nodes beyond media traversal.
- Inspect AE mask interpolation only as an algorithm lead, not Premiere API evidence.
- Premiere Object Mask creation/tracking/editing remains unsupported in current OSS MCP code.

