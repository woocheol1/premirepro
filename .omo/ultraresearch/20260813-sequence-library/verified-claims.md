# Verified claims

- CEP primitives: `Sequence.exportAsProject` and `Project.importSequences` exist in Adobe's scripting reference and official samples.
- UXP primitives: `Project.importSequences` and `Exporter.exportSequenceFrame` exist from Premiere 25.6.
- Native project import is Adobe's path for complete sequence/clip information; interchange formats are lossy fallbacks.
- Project Manager is an official UI workflow and has a legacy CEP `app.projectManager` automation surface; current UXP parity is absent and the CEP path is optional/test-gated.
- Exported sequence GUID equality is not assumed; supported save/import flow opens the emitted project and enumerates its actual sequence GUIDs before later import.
- Special dependencies require explicit manifest/warnings or flatten/render fallbacks.
