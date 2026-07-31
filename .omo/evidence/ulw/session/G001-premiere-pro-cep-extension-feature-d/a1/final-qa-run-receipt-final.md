# Final current-source QA run receipt

- Final source hash: `client/index.js` `863169017c606b9eefd9da1043c6b33eb49f7987`.
- Happy browser: `BASE_URL=http://127.0.0.1:5189 uv run --with playwright python tests/project_media_explorer_ui_harness.py --scenario happy` -> exit `0`.
- Regression browser: same command with `--scenario regression` -> exit `0`.
- Direct edge browser invocation on current harness: same command reached loading, empty/no-media, and host-error states, then timed out at harness line 201 waiting for impossible call count 6; exact classification is in `browser/final-edge-driver-receipt.md`.
- Faithful edge browser wrapper: `BASE_URL=http://127.0.0.1:5190 uv run --with playwright python .omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/browser/final-edge-driver.py` -> exit `0`; fresh edge screenshots/actions/overflow/host-state/page-errors are non-empty and page-errors is empty.
- Focused model/host: `node --test tests/project-media-model.test.js tests/project-media-host.test.js` -> 18/18 pass, exit `0`.
- Focused panel: `node --test --test-name-pattern="project media explorer" tests/panel-regressions.test.js` -> 1/1 pass, exit `0`.
- Syntax: client and host parse checks -> exit `0`.
- Final full suite: `node --test tests/*.test.js` -> 530 tests, 529 pass, 0 fail, 1 skip, exit `0`.
