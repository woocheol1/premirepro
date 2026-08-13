# Wave 3: import semantics

- Documented CEP contract: `app.project.importSequences(path, sequenceIDs)` and return `0` on success. No documented error codes or duplicate/nest/bin/relink semantics.
- Sources: https://ppro-scripting.docsforadobe.dev/general/project/ , https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/TypeScript/PProPanel-vscode/payloads/api_doc.html#L933-L935
- Use GUID-like `sequenceID`, never display name or ordinal ID. Imported sequences can get new identities; safe receipt is before/after sequence and project-item tree delta plus expected structural fingerprint.
- Existing project import UI preserves hierarchy in a source-project-named bin, but API parity must be tested: https://helpx.adobe.com/premiere/desktop/organize-media/import-files/import-selected-premiere-sequences.html

## EXPAND

none — undocumented outcomes are closed as empirical-only with an explicit verification receipt and fixture.

