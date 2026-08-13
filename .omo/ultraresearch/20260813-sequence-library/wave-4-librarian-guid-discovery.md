# Wave 4: exported-project GUID discovery

- Never assume `exportAsProject` preserves the source sequence GUID.
- CEP: capture original path/document ID, export, `app.openDocument` the emitted project, enumerate `app.project.sequences`, record actual IDs, reopen exact original path, close only the exact exported project. Adobe's sample demonstrates the restore/close transaction.
- UXP: `Project.open()` and `getSequences()` expose actual `sequence.guid`; Adobe's sample retains the original, opens source, enumerates GUIDs, restores original, then imports them.
- Sources: https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L821-L832 , https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/f924f04d0983e06b8126c2486d6c37bb8e52fb42/sample-panels/premiere-api/index.ts#L2496-L2532

## EXPAND

none — supported discovery transaction established; exact failure behavior remains a live fixture gate.

