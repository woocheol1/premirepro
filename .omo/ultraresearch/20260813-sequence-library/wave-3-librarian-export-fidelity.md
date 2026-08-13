# Wave 3: exportAsProject fidelity boundary

- Adobe documents `Sequence.exportAsProject(outputPath)` as creating a new project containing only the sequence and its constituent media, returning boolean success.
- Source: https://ppro-scripting.docsforadobe.dev/sequence/sequence/#sequenceexportasproject
- The contract does not define physical media copying, nested traversal, captions, MOGRTs, proxies, merged/multicam, Dynamic Link, unused items, bins, output collisions or failure diagnostics.
- Therefore the product may guarantee a native project subset after verification, but may not call it a self-contained portable media package without explicit collection and QA.

## EXPAND

none — documentation boundary is exhausted; remaining behavior is empirical-only and has a defined fixture.

