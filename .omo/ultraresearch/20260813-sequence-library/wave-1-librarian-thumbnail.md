# Wave 1: thumbnail export

- UXP 25.6+ officially provides `Exporter.exportSequenceFrame(sequence, time, filename, filepath, width, height)` with common still formats.
- `TickTime` supports frame-accurate alignment. Current community reports expose filename/extension edge cases, so output existence/size validation remains necessary.
- Adobe sources: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/exporter , https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/ticktime , https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/main/sample-panels/premiere-api/README.md
- Legacy CEP has an Adobe PProPanel non-QE frame-export sample; QE frame export is unsupported/unstable. External FFmpeg cannot reproduce Premiere effects/compositing without a render.

## EXPAND

- LEAD: inspect the pinned PProPanel implementation and identify the actual legacy API call.
- LEAD: specify version-gated UXP/CEP thumbnail backends and user-selected CTI/marker frame semantics.
- DEAD END: panel/monitor screenshots are not frame-accurate rendered sequence thumbnails.

