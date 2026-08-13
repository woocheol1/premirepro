# Wave 1: current Adobe UI surfaces

- Adobe's UI can import selected sequences from another `.prproj`, and calls that the way to transfer complete sequence/clip information. Adobe recommends consolidating the source first.
- Source: https://helpx.adobe.com/premiere/desktop/organize-media/import-files/import-selected-premiere-sequences.html
- Project Manager and “Selection as Premiere Project” remain UI workflows; no documented UXP endpoint for either. The latter has historical version regressions and needs live smoke testing.
- Sources: https://helpx.adobe.com/uk/premiere/desktop/organize-media/transfer-files/copy-transcode-or-archive-project.html , https://community.adobe.com/questions-729/export-selection-as-premiere-project-1392536
- Project Shortcuts link another project rather than copying content: https://helpx.adobe.com/in/premiere/desktop/organize-media/import-files/import-projects-as-project-shortcuts.html

## EXPAND

- LEAD: smoke-test Selection as Premiere Project on target Premiere versions.
- LEAD: choose documented sequence import as the restore boundary, with UI fallback on legacy CEP.
- DEAD END: EncoderManager exports media, not `.prproj`.

