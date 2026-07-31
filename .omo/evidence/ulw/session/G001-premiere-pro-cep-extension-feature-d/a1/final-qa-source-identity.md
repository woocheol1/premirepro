# Project Media Explorer final-QA source identity

Captured 2026-07-31 after the final fresh browser and focused-test runs. QA did not edit, stage, or commit production/test source.

The prior lane audit (`browser/ui/final-source-audit.txt`) recorded SHA-1 `git hash-object` values for DESIGN.md, client/index.html, client/index.js, client/styles.css, and tests/panel-regressions.test.js. The current worktree values are:

| Path | Current hash | Prior audit hash | Identity |
| --- | --- | --- | --- |
| DESIGN.md | `99d22df8188754bc47c5ce6374b7cbbe4a3bd234` | `442e23d8b0820603929fed4e00fbecb319533539` | changed before this QA lane |
| client/index.html | `98d2dcd917fddddf4dcfb09ce543dba4119975f8` | `042f73986496494702c99a0bc0ac3f98a9f3521a` | changed before this QA lane |
| client/index.js | `ccc4dcef84c308bf6d3d2b64c72e82df06053729` | `6325c8d1fca4b08393e6bf45e7016c471aae115c` | changed before this QA lane; concurrent update observed during QA |
| client/styles.css | `54f82838b6a538af6024f7fb8ea06dd6f30cec06` | `adc9537c53ff4e7f51a0a959ab2df42796130963` | changed before this QA lane |
| tests/panel-regressions.test.js | `b91e39b36ef6aa96db2d7b7b242f12263bbb8af6` | `6e1462fea437132e1dc467298e8753eeffb3ec02` | changed before this QA lane |
| host/index.jsx | `0a331c890698897e89c88b8d5641bd0bad32b7fd` | not recorded | current |
| client/project-media-model.js | `e2a50633cc9957b04ee0dee263f6448fc4ead9e3` | not recorded | current |
| tests/project_media_explorer_ui_harness.py | `eb1cdaf69f9558a2acafbc3b975735dcff1992e6` | not recorded | current |

The mismatches are classified as pre-existing concurrent worktree drift; the first browser/test pass used the earlier stable hash, then QA detected and reran after the current `client/index.js` hash stabilized at `ccc4dcef...`. The final browser and focused/full-suite observations target this current source identity. `git diff --check` for the assigned source/test paths exited 0 (only normal LF-to-CRLF notices).
