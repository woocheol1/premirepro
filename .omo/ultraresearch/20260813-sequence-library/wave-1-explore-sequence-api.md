# Wave 1: existing sequence APIs

- Host can list, identify and open sequences (`host/index.jsx:94-180, 1340-1447`), enumerate/import project items (`:4190-5201, 5921-6110`), insert/overwrite them (`:8303-8354`), and create a sequence from selected clips (`:9321-9337`).
- CEP exports these calls at `host/index.jsx:14833-14868`; `client/index.js` already has several list/open workflows.
- No generic project open/save/saveAs, selected-sequence clone/export, or sequence-project import implementation exists in production code.
- Sources: repository SHA `aa46605a3bbcb581b63c1f8e22de527beb995fb9`, official-doc mirror under `docs/premiere-pro-extension-plugin-official-docs`.

## EXPAND

- LEAD: inspect Adobe's current `Project.importSequences`, `Sequence.createCloneAction`, `Project.saveAs` APIs and official samples.
- LEAD: determine a safe import contract for a packaged `.prproj` and selected sequence identity.
- DEAD END: production UXP source is absent; current product is CEP/ExtendScript.

