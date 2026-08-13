# Wave 1: runtime and storage boundaries

- Product is CEP/ExtendScript with Node/mixed context (`CSXS/manifest.xml:2-31,56-61`) targeting Premiere 14.0-99.9; filesystem/process APIs are runtime-detected (`client/index.js:572-579`).
- Generated data belongs under `%LOCALAPPDATA%\\TFAgent` or `%APPDATA%\\PremiereAgent`, not the installed extension payload (`client/index.js:4523-4562, 34821-34861`).
- FFmpeg discovery/output validation, loopback token protection and allowlisted host actions already exist.
- Public distribution is installer-first; sequence packages are user data, not release payloads.

## EXPAND

- LEAD: decide whether save/import is CEP-compatible now and UXP-ready later.
- LEAD: define atomic copies, checksums and recovery for large package writes.
- DEAD END: direct FFmpeg source-frame extraction cannot reproduce a composited Premiere sequence.

