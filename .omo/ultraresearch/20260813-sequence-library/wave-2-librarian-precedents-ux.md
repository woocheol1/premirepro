# Wave 2: packaging UX precedents

- PlumePack's useful patterns are source-read-only operation, destination-first copy, analysis/preflight, explicit Copy/Trim/No-Process modes, resumable checkpoints and detailed reports.
- Sources: https://www.autokroma.com/PlumePack/User_Guide , https://www.autokroma.com/blog/PlumePack-How-to-Use_Queue_For_Batch_Process , https://notcdn.autokroma.com/blog/PlumePack-Options-Explained/
- Project Manager is the native baseline; Export Selection is project-subset extraction, not a reliable media archive.
- V1 should expose a small set of honest modes rather than hide trim/transcode policies.

## EXPAND

- LEAD: define v1 scope versus advanced queue/checkpoint phases.
- LEAD: explicit collision, output-structure, partial-output and cleanup semantics.
