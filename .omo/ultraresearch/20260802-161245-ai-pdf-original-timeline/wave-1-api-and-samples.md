# Wave 1: API and Sample Implementations

- Community-maintained legacy scripting reference: `Project.importFiles` imports supplied paths into a target bin and returns true/false; `ProjectItem.getMediaPath` returns the path for atomic media; Track/Sequence insertion accepts a `ProjectItem`.
- Official Adobe PProPanel sample at SHA `e4946b73ac1e566dced8e95dba10811c31036927` converts selected `File` objects to `fsName`, calls `app.project.importFiles`, then inserts/overwrites the imported item.
- Its proxy workflow imports selected originals and later associates generated media proxies; it does not replace an unsupported document with a PNG while treating the PNG as the original.
- No `.ai`, `.pdf`, or `sourcePath` special handling was found in PProPanel.
- A credible OSS CEP project (`rnag/zoom-chat-to-ppro-markers`, SHA `ac215e47ccb3c58e2f3d2ee973b160917b982c8a`) follows the same original-path import pattern and later reads the ProjectItem media path.
- Adobe's PProPanel README says CEP was superseded by UXP in Premiere 25.6, with CEP retained during a transition period. This affects extension architecture, not documented media-format support.

Sources:

- https://ppro-scripting.docsforadobe.dev/general/project/#projectimportfiles
- https://ppro-scripting.docsforadobe.dev/item/projectitem/#projectitemgetmediapath
- https://ppro-scripting.docsforadobe.dev/sequence/track/#trackinsertclip
- https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L444-L466
- https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L1660-L1679
- https://github.com/rnag/zoom-chat-to-ppro-markers/blob/ac215e47ccb3c58e2f3d2ee973b160917b982c8a/lib/ImportFilesWithMarkers.ts#L125-L162

## Expansion lead

Confirm whether the current UXP API changes format acceptance or merely exposes the same Project/ProjectItem import boundary.
