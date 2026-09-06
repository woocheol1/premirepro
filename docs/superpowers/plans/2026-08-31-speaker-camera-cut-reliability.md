# Speaker Camera Cut Reliability Implementation Plan

1. Extend `tests/multicam-host.test.js` with an idempotent QE timeline fixture and failing cases for adjacent boundaries, existing edits, both edit policies, native sources, and rollback.
2. Refactor `host/index.jsx` so application prepares frame-deduplicated boundaries once, accepts observable existing edits, snapshots clip visibility, rolls it back on failure, and rejects detectable native multicam sources.
3. Update `client/index.html`, `client/index.js`, `client/i18n.js`, and `DESIGN.md` to name the feature Speaker Camera Cuts, explain its pre-aligned ordinary-track contract, and disable actions for native multicam content.
4. Move CEP Node analyzer acquisition behind the non-empty candidate check and update `tests/multicam_audio_recovery_ui_harness.py` assertions for the clarified UI.
5. Run focused host tests, multicam model and panel regressions, the complete relevant Node suite, and the Playwright responsive flow; inspect the rendered screenshots and remove only task-owned debug artifacts.

