# Project Media UI evidence manifest

All paths are relative to the repository root.

| Success criterion / exact scenario | Invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Focused contract is genuinely RED before production: inspect ordered/accessibile host-backed inventory seams with production absent | `node --test --test-name-pattern="project media explorer" tests/panel-regressions.test.js` | exit 1; 1 test, 0 pass, 1 fail; failure lists missing Project Media production contracts | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/red-project-media-ui.log` |
| Final client controller parses | `node --check client/index.js` | exit 0 | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/green-project-media-ui.log` |
| Model normalization/filter/sort, host traversal/error/no-project behavior, and panel script/nav/accessibility/state/render/responsive contracts all pass together | `node --test tests/project-media-model.test.js tests/project-media-host.test.js tests/panel-regressions.test.js` | exit 0; 221 tests, 221 pass, 0 fail | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/green-project-media-ui.log` |
| Assigned-file whitespace/patch hygiene | `git diff --check -- DESIGN.md client/index.html client/index.js client/styles.css tests/panel-regressions.test.js` | exit 0; overall gate exit 0 (Git line-ending notices only) | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/green-project-media-ui.log` |
| Post-write architecture boundary and safety review | Direct inspection of the final Project Media markup/state/wiring/controller/style/test hunks | no blocking finding; no follow-up source change required | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/architecture-review.md` |
| Newly added lane-only production pure LOC | exact `awk` range/count invocation recorded with the measurement | 85 HTML + 285 JS + 376 CSS = 746 production pure LOC | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/loc-review.txt` |
| Final lane scope and source identity audit | lane-scoped `git status`, `git hash-object`, and unchanged-source `git diff --check` invocations | only the five assigned source/test paths plus this lane's evidence directory are reported; source hashes recorded; diff check exit 0 | `.omo/evidence/ulw/session/G001-premiere-pro-cep-extension-feature-d/a1/ui/final-source-audit.txt` |

Browser QA is intentionally not claimed here: the assignment explicitly reserves real browser validation for a later, separate lane and forbids this lane from starting servers or running the Python harness.
