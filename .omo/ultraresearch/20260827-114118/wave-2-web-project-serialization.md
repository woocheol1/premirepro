# Wave 2: Project serialization

## Findings

- `.prproj` is a gzip stream containing one `PremiereData` XML object graph with object/ref IDs: https://github.com/geekshootjack/re-prproj/blob/14a27717f3377ee90f9c8ba95f017fece8022504/README.md#L7-L11
- Regular tracking creates frame-varying mask data, but Adobe publishes neither the XML schema nor serialized parameter names.
- Object Mask is a distinct external `<Project Name> Masks` data path; regular vector masks should not be assumed to use it.
- No public inspectable `.prproj` with decoded regular tracked-mask path payloads was found.
- The save requirement strongly supports, but does not prove, the inference that the plugin reads persisted project state.

## EXPAND

- Inspect real projects before/after standard mask tracking and diff decompressed XML.
- Compare a regular mask project with an Object Mask project/external directory.
- Treat regular-mask storage under Object Mask folder as unsupported unless byte-level samples prove it.
- Open questions: exact XML names, whether save is hard requirement or hand-off boundary, Object Mask binary references.

