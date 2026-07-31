# Project Media Explorer browser evidence

## happy

- Command: `BASE_URL=http://127.0.0.1:5174 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario happy`
- Exit: `0`
- Assertions/actions: `8`
- Artifacts: `F:\CursorDevelopment\app\premirepro\.omo\evidence\ulw\session\G001-premiere-pro-cep-extension-feature-d\a1\browser\happy`
- Screenshots: `project-media-1280.png (1280x820)`

## edge

- Command: `BASE_URL=http://127.0.0.1:5191 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario edge`
- Exit: `0`
- Assertions/actions: `17`
- Artifacts: `F:\CursorDevelopment\app\premirepro\.omo\evidence\ulw\session\G001-premiere-pro-cep-extension-feature-d\a1\browser\edge`
- Screenshots: `cjk-375.png (375x720), cjk-row-visible-375.png (267x105), empty.png (1280x820), error.png (1280x820), extension-chip-focus-375.png (257x35), layout-761.png (761x720), layout-800.png (800x720), loading.png (1280x820), no-media.png (1280x820)`
- Final edge rerun at 23:35 KST used four real `Shift+Tab` presses from Bin to alphabetic OGM, asserted `:focus-visible`, and captured the 2px cyan chip outline.

## regression

- Command: `BASE_URL=http://127.0.0.1:5174 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario regression`
- Exit: `0`
- Assertions/actions: `5`
- Artifacts: `F:\CursorDevelopment\app\premirepro\.omo\evidence\ulw\session\G001-premiere-pro-cep-extension-feature-d\a1\browser\regression`
- Screenshots: `adjacent-tabs.png (980x820)`

## Cleanup

- Chromium closed after every scenario.
- The final exact-hash edge run used verified PID `129800` on port 5191; the worker stopped that PID and verified both process and listener absent.
- Root also verified earlier ports 5174, 5176, and 5177 clean. No Project Media harness bytecode remains.
- See `root-cleanup-receipt.md` and `edge-keyboard-final-receipt.md`.
