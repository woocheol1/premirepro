# Wave 1: OSS and third-party packagers

- `.prproj` is gzip-wrapped XML, but public parsers reveal an object-reference graph with version assumptions. Direct mutation is structurally possible and semantically unsafe without Premiere validation.
- Source: https://github.com/sergeiventurinov/PRPROJ-READER/blob/a51a2a5b1095b8bdead114c812e85132a5eb26e0/PRPROJ-READER.py#L76-L104 and #L559-L605.
- Protio exports FCP7 XML and converts with OTIO rather than editing `.prproj`: https://github.com/boredstiff/protio/blob/37f50be177c9204fc0a2ac413e2745fa32cfcaf7/src/jsx/opentimeline.jsx#L27-L43
- PlumePack documents recursive nested, Dynamic Link, MOGRT/aegraphic and plugin-related dependency handling beyond basic Project Manager: https://www.autokroma.com/PlumePack/User_Guide and https://www.build5.autokroma.com/blog/PlumePack-Limitations-Known-Issues/

## EXPAND

- LEAD: model dependencies as a graph with provenance and class-specific policies.
- LEAD: Premiere-assisted export/collection plus external filesystem verification is safer than raw project mutation.
- DEAD END: do not make direct `.prproj` XML editing the production path.

