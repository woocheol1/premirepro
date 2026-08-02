# Browser surface visual inspection

- Scenario: execute `auto-edit-model.js` followed by `auto-edit-planner.js` in installed Google Chrome via Playwright, render the returned acceptance JSON into a real DOM, and capture the full page.
- Invocation: `uv run .omo/evidence/openmontage-auto-edit/task-3/browser-surface-qa.py`.
- Binary observable: exit 0; `window.TFAutoEditModel` and `window.TFAutoEditPlanner` both present; three presets ready with 1/2/3 operations; Korean free-form ready; offline free-form state actionable; zero console errors; zero page errors.
- Visual observable: `browser-surface.png` visibly renders the Korean labels `자연스럽게`, `빠른 전개`, and `핵심만` with readable JSON and no missing-glyph boxes.
- Screenshot artifact: `browser-surface.png`, 27,590 bytes.
- Machine-readable artifact: `current-browser-surface.stdout.json`.
