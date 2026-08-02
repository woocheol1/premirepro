# Frozen source and verification stamp

Captured after the row-aligned extension-panel and Korean selection-error fixes.

## SHA-256

- `DESIGN.md`: `af71472ed93a3032ec0c1a3204a01d0bd2a336450d88cea7f396ee4fa98a5adc`
- `client/index.html`: `f50e7f0588f8c29867ab2b442a579c8ff9491e10bf04fcee1c7b26729da77d33`
- `client/index.js`: `335294d680a41226f28e97be6c2d263b34795fb6b2f8b046b827d0ca44f6e80a`
- `client/styles.css`: `f49b73302674f64df1c06e74c09b7db86ffb4c929d7b9f23b03a6adfb1695b93`
- `host/index.jsx`: `581e318bc61ffe3d6159fa162394b2fbf10882bd02eb510898c41d6c01ba0359`
- `tests/project-media-host.test.js`: `8a7f71b81d8599747eb3672ed35fda16de33c722a26a489f93474fae3ed9a1d7`
- `tests/panel-regressions.test.js`: `98a90dc9ac2a97fded42ba8bc4f9fdbb1980245024a2103bc205d0eb696ae481`
- `tests/project_media_browser_fixture.py`: `a775a1e17d1314b6d6e2e718fdf95541c765ddd7d74c73a92a0223cd29127cfd`
- `tests/project_media_browser_report.py`: `be4b542bb426727b320542d3a9253b0cc14ac819a80b6cd7dc9ffe057b107728`
- `tests/project_media_explorer_ui_harness.py`: `d6865463a2e8d2898338439fb9807143a83032c95e9b107715dc45953caf0784`

## Verification

- Focused model/host tests: 22 passed, 0 failed.
- Focused panel contract: 1 passed, 0 failed.
- Full Node suite: 550 tests, 549 passed, 0 failed, 1 skipped.
- Real Chrome scenarios: happy, edge, and regression all exited 0.
- Python no-excuse audit: no violations in 3 files.
- `git diff --check`: passed.
- QA server cleanup: port 5187 has no listener.
