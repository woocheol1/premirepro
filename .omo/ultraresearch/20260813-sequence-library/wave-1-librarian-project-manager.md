# Wave 1: Project Manager collection

- Adobe's 2026 UI workflow can collect/copy or consolidate/transcode selected sequences and make a copied project folder, with options for unused media, handles, preview and conform files.
- Legacy CEP exposes `app.projectManager.options` and `app.projectManager.process(app.project)` in Adobe's PProPanel sample. Current UXP has no Project Manager parity. The CEP path is underdocumented, synchronous/host-blocking, affected by reported bugs, and must be build-specific and postcondition-gated.
- Current Adobe source: https://helpx.adobe.com/uk/premiere/desktop/organize-media/transfer-files/copy-transcode-or-archive-project.html
- Nested sequences: https://helpx.adobe.com/premiere/desktop/edit-projects/edit-nested-sequences/about-nested-sequences.html

## EXPAND

- LEAD: compare legacy CEP Project Manager with the UI workflow, Export Selection as Premiere Project and third-party collectors.
- LEAD: empirically test dependency classes not guaranteed by docs: proxies, MOGRT, captions, fonts/plugins, multicam/merged, Dynamic Link.
- DEAD END: do not make legacy CEP Project Manager the default or claim UXP parity; use it only after live fixture validation.
