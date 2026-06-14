# Run Notes

## Harness

- Harness: `harnesses/premiere-agent-runtime-qa`
- Mode: `change-intake`, `regression-test`, `ui-regression-review`, `improve`

## Changes Covered

- `client/ai-edit-model.js`
- `host/index.jsx`
- `tests/ai-edit-advanced.test.js`
- `tests/ai-edit-panel.test.js`
- `tests/ai_edit_ui_harness.py`
- `harnesses/premiere-agent-runtime-qa/improvements/2026-06-13-ai-edit-target-duration-caption-sync.md`

## Commands

```powershell
python -m py_compile tests\ai_edit_ui_harness.py
```

Result: pass.

```powershell
node --test tests\ai-edit-advanced.test.js tests\ai-edit-panel.test.js
```

Initial RED: 3 expected failures before implementation.

After implementation: 45 tests passed.

Follow-up after improving prompt alignment and duplicate validation messaging: 47 focused tests passed.

```powershell
node --test tests\utility-subtitle-removal.test.js tests\tts-text-model.test.js tests\tts-engine-install.test.js tests\subtitle-ng-model.test.js tests\subtitle-engine-install.test.js tests\subtitle-codex-model.test.js tests\silence-ui-model.test.js tests\panel-regressions.test.js tests\multicam-model.test.js tests\media-search-model.test.js tests\install-scripts.test.js tests\audio-tool-model.test.js tests\ai-edit-panel.test.js tests\ai-edit-model.test.js tests\ai-edit-advanced.test.js tests\after-effects-typomotion.test.js
```

Initial result: 306 tests passed.

Follow-up after prompt/UI message improvements: 308 tests passed.

```powershell
python <webapp-testing-with_server.py> --server "python -m http.server 5173 --bind 127.0.0.1" --port 5173 -- python tests\ai_edit_ui_harness.py
```

Result: pass. Local server started and stopped cleanly.

Follow-up after prompt/UI message improvements: pass. Local server started and stopped cleanly.

## Artifacts

- `harnesses/premiere-agent-runtime-qa/runs/ai-edit-ui-harness-latest/ai-edit-target-duration-blocked.png`
- `harnesses/premiere-agent-runtime-qa/runs/ai-edit-ui-harness-latest/ai-edit-plan-success.png`
- `harnesses/premiere-agent-runtime-qa/runs/ai-edit-ui-harness-latest/frame-ai-timeout-ready-output.png`
