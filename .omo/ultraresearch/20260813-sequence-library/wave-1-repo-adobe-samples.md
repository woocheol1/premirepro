# Wave 1: official sample repos

- Pinned UXP samples: `AdobeDocs/uxp-premiere-pro-samples@f924f04d0983e06b8126c2486d6c37bb8e52fb42`.
- Pinned CEP samples: `Adobe-CEP/Samples@e4946b73ac1e566dced8e95dba10811c31036927`.
- UXP directly wraps `project.importSequences(sourcePath, Guid[])`, `project.saveAs`, `sequence.createSubsequence(true)`, and `Exporter.exportSequenceFrame`.
- CEP PProPanel documents `app.project.importSequences(path, ids)`, a save-copy/reopen-original pattern, subsequence cloning, and a fragile one-frame encoder workaround.
- Permalinks: https://github.com/AdobeDocs/uxp-premiere-pro-samples/blob/f924f04d0983e06b8126c2486d6c37bb8e52fb42/sample-panels/premiere-api/src/import.ts#L33-L46 , https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L298-L305 , https://github.com/Adobe-CEP/Samples/blob/e4946b73ac1e566dced8e95dba10811c31036927/PProPanel/jsx/PPRO/Premiere.jsx#L808-L830

## EXPAND

- LEAD: validate invalid-ID/source-project errors and post-import sequence discovery.
- LEAD: avoid PProPanel's fixed 0.033-second frame approximation; use timebase-aware math.

