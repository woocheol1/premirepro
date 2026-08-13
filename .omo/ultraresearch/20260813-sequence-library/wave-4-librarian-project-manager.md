# Wave 4: legacy CEP Project Manager

- Adobe's CEP sample configures `app.projectManager.options`, selects affected sequences, copy/transcode mode, preset, handles, unused media, previews/audio, destination and conversion options, then calls `app.projectManager.process(app.project)` and reads `errors`.
- Pinned source: https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L1800-L1847
- Surface reference: https://ppro-scripting.docsforadobe.dev/general/projectmanager/
- Adobe community bug evidence reports CEP transcode behaving as copy-only; Adobe says ExtendScript bug work is deprioritized and current UXP Project Manager parity is absent.
- Decision: optional experimental CEP collector only. Default remains explicit dependency discovery and verified filesystem copy. Never report copy/transcode success from return/errors alone; verify destination files and project relinks.

## EXPAND

none — capability boundary established; reliability is explicitly build/fixture-gated.
