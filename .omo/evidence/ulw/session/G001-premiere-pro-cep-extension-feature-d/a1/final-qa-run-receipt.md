# Project Media Explorer final-QA run receipt

## Browser surface

- Initial stable-source pass: exact local HTTP server on `127.0.0.1:5187`, listener PID `135120`, launcher PID `135948`; happy, edge, and regression each exited `0`.
- Final current-source pass: exact local HTTP server on `127.0.0.1:5188`, listener PID `132864`, launcher PID `132476`; `BASE_URL=http://127.0.0.1:5188 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario happy` -> exit `0`; edge -> exit `0`; regression -> exit `0`.
- Fresh action logs, screenshots, host-state, layout metrics, overflow, and page-error files are in `browser/{happy,edge,regression}`. Each harness closes its Chromium browser; each `page-errors.json` is empty.

## Focused code surfaces

- `node --check client/index.js` -> exit `0` (`ui/final-qa-syntax-client.log`).
- `node -e "const fs=require('fs'); new Function(fs.readFileSync('host/index.jsx','utf8'));"` -> exit `0` (`host/final-qa-syntax-host.log`).
- `node --test tests/project-media-model.test.js tests/project-media-host.test.js` -> `18/18` pass, exit `0` (`ui/final-qa-model-host-tests.log`).
- `node --test --test-name-pattern="project media explorer" tests/panel-regressions.test.js` -> `1/1` pass, exit `0` (`ui/final-qa-panel-project-media.log`).

## Full-suite classification

- The first source identity produced the known unrelated Library failure; it is classified in `ui/final-qa-known-unrelated-library-failure.md` and was not edited by QA.
- Final current-source run: `node --test tests/*.test.js` -> `529` tests, `528` pass, `0` fail, `1` skip, exit `0` (`ui/final-qa-full-node-suite.log`).
