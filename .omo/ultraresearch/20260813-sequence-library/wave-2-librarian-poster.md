# Wave 2: version-gated poster backend

- UXP 25.6+ is reliable: exact `TickTime`, explicit dimensions, awaitable `Exporter.exportSequenceFrame`.
- CEP uses an asynchronous encoder workaround with an `.epr` preset; the Adobe sample's fixed `+0.033` and immediate restore are correctness hazards.
- Sources: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/exporter , https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/f924f04d0983e06b8126c2486d6c37bb8e52fb42/sample-panels/premiere-api/src/export.ts#L22-L42 , https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L128-L165
- Unified request should carry sequence ID, ticks, dimensions, format, color/proxy policy and cache key; result should carry verified path/backend/warnings.

## EXPAND

- LEAD: empirically validate CEP encoder completion, `.epr` presets, HDR/PAR/proxy/frame boundaries.
- DEAD END: fixed seconds offset and immediate output use are unsafe.

