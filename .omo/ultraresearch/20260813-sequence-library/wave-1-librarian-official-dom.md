# Wave 1: Adobe official DOM

- UXP 25.6+ documents project open/save/saveAs, sequence creation/enumeration/opening and media import. `Project.importSequences(projectPath, sequenceIds)` is the direct supported import-from-another-project API.
- `Sequence.getProjectItem()`, `createCloneAction()` and `createSubsequence()` are documented. UXP 26.2+ adds project validation and converters; 26.3 adds more APIs and changes selection sync behavior.
- Official sources: https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/project , https://developer.adobe.com/premiere-pro/uxp/ppro-reference/classes/sequence , https://developer.adobe.com/premiere-pro/uxp/changelog/ , https://github.com/AdobeDocs/uxp-premiere-pro-samples
- QE is absent from supported UXP docs and remains a legacy compatibility risk.

## EXPAND

- LEAD: inspect exact official sample implementations and pinned commits.
- LEAD: verify legacy CEP equivalent for importing a selected sequence/project.
- DEAD END: QE should not be the new feature's core.

