# Runtime notices — 2026-09-09

Plan:
1. Trace feature errors and localization (complete).
2. Add localized actionable runtime notices, preserve diagnostics, and stop automatic repair after confirmed GPU failure (complete).
3. Verify failure UI, bundled GPU inference, and setup authentication behavior; record remaining release gates (complete; scope limits in run-artifact.md).

Hypotheses: generic subtitle error truncation hides causes; async GPU errors bypass localization; absent GPU triggers unnecessary installer execution.
Evidence: subtitleGenerationErrorMessage collapses CUDA/torch failures; ensureTtsEngineReadyForGeneration invokes installer after an unsuccessful GPU probe.
Artifacts: tests/runtime-error-notices.test.js is a retained regression test; browser QA and runtime outputs under this run are retained harness evidence. No system installation or authentication changes.
