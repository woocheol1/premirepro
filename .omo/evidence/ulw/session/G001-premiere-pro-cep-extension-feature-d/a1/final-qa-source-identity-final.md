# Final current-source identity

Final stable `client/index.js` hash: `863169017c606b9eefd9da1043c6b33eb49f7987` (stable across a 6-second four-sample window). Other final hashes: `client/index.html` `98d2dcd917fddddf4dcfb09ce543dba4119975f8`, `client/styles.css` `54f82838b6a538af6024f7fb8ea06dd6f30cec06`, `host/index.jsx` `0a331c890698897e89c88b8d5641bd0bad32b7fd`, `client/project-media-model.js` `e2a50633cc9957b04ee0dee263f6448fc4ead9e3`, `tests/project_media_explorer_ui_harness.py` `f3826d76075debbe8680139c80f3784022eace95`, and `tests/panel-regressions.test.js` `b91e39b36ef6aa96db2d7b7b242f12263bbb8af6`.

The final source was observed after two concurrent `client/index.js` updates during QA (`d7aab16...` → `ccc4dcef...` → `863169017...`). QA did not edit, stage, or commit production/test source. Assigned-file `git diff --check` exited 0 with only line-ending notices.
