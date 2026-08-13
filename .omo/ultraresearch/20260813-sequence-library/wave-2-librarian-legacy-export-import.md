# Wave 2: supported CEP export/import

- Critical finding: legacy `Sequence.exportAsProject(outputPath)` directly creates a project containing the sequence and constituent media. This is the clean CEP save primitive.
- `Project.importSequences(path, sequenceIDs)` is the matching restore primitive; `sequenceID` is preferred over unstable ordinal `id`.
- Official/community-maintained API docs: https://ppro-scripting.docsforadobe.dev/sequence/sequence/#sequenceexportasproject , https://ppro-scripting.docsforadobe.dev/general/project/#projectimportsequences
- Adobe pinned samples: https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/TypeScript/PProPanel-vscode/dom_app/src/Premiere.jsx#L95-L116
- `importFiles(.prproj)` is the wrong API; `saveAs` copies the whole current project; `createSubsequence` is for in/out-range subset preparation.

## EXPAND

- LEAD: exported sequence-ID discovery and import postcondition remain to be closed.
- LEAD: `exportAsProject` media inclusion/relative paths need target-version empirical QA.
- DEAD END: no menu-command ID or QE automation should be required.

