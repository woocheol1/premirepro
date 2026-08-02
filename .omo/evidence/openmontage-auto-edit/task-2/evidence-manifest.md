# Todo 2 evidence manifest

All paths are relative to the repository root. The `verification-fix/` receipts are the authoritative post-repair evidence; same-named receipts at the task root preserve the initial implementation run and are historical. Invalid capture attempts are explicitly excluded from the claim.

## Verifier-repair final matrix

| Criterion | Exact scenario and invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Failing-first coverage | Run the four named verifier regressions before modifying production: `node --test --test-name-pattern="legacy 32-bit\|another normalized snapshot\|non-array track\|zero or negative rational" tests/auto-edit-model.test.js` | exit 1; 4 tests, 0 pass, 4 fail for collision count, missing stale exception, missing container exception, and missing frame-rate exception | `red-verifier-regressions.log` |
| Focused verifier GREEN | Re-run the same four named regressions after the fix | exit 0; 4 pass, 0 fail/cancel/skip | `verification-fix/green-verifier-regressions.log` |
| Collision safety | `node .omo/evidence/openmontage-auto-edit/task-2/verifier-regression-qa.js` with the two exact legacy-FNV collision discriminators | exit 0; 2 occurrences, 2 keep candidates, unique IDs | `verifier-regression-qa.js`, `verification-fix/verifier-regression-qa.log` |
| Snapshot provenance | Same direct replay with features from a structurally different normalized snapshot and a forged normalized hash | exit 0; `AUTO_EDIT_STALE_FEATURES` and `AUTO_EDIT_INVALID_INPUT`; no foreign candidate | `verifier-regression-qa.js`, `verification-fix/verifier-regression-qa.log` |
| Strict malformed containers | Same direct replay with string/number root, video, audio, and signal containers | exit 0; three `AUTO_EDIT_INVALID_TRACK` and one `AUTO_EDIT_INVALID_SIGNAL` | `verifier-regression-qa.js`, `verification-fix/verifier-regression-qa.log` |
| Finite rational frame rates | Same direct replay through `snapToFrame` for 0/0, 24/0, 24/-1, and `"0/0"`, plus `analyze` at 0/0 | exit 0; all public calls throw `AUTO_EDIT_INVALID_FRAME_RATE`; no `NaN` result | `verifier-regression-qa.js`, `verification-fix/verifier-regression-qa.log` |
| Full Todo 2 suite | `node --test tests/auto-edit-model.test.js` | exit 0; 18 pass, 0 fail/cancel/skip | `verification-fix/green-auto-edit-model.log` |
| Executable syntax | `node --check` on production, test, and verifier replay driver | all three exit 0 | `verification-fix/syntax-check.log` |
| Real-module manual QA | `node .omo/evidence/openmontage-auto-edit/task-2/manual-qa-cli.js` | intended exit 17 after ae2 sequence hash and all keep/remove/split/move/place Korean reasons; typed `AUTO_EDIT_INVALID_CLIP` on stderr | `verification-fix/manual-qa.log` |
| Browser/CommonJS equality | `node .omo/evidence/openmontage-auto-edit/task-2/browser-umd-qa.js` | exit 0; `SURFACE_EQUAL true` | `verification-fix/browser-umd-qa.log` |
| Live Todo 4 boundary | Run `host-boundary-compat-qa.js`, then `node --test tests/auto-edit-host-snapshot.test.js`, against refreshed fixture SHA-256 `45BC...C63` | exit 0; model driver green and host suite 12/12; opaque containing-project/protected-timeline fields remain ignored; linked video/audio and empty snapshots remain accepted | `verification-fix/host-boundary-refresh-qa.log` |
| Scope, purity, and LOC | Read-only Node fs/regex/crypto audit over production and tests | exit 0; exactly 250 pure production LOC; zero dependency/import, DOM, host/Codex, mutation, debug, or whitespace findings; frozen final hashes | `verification-fix/source-audit.log` |
| Neighbor regression | `node --test tests/project-media-model.test.js` | exit 0; 11 pass, 0 fail/cancel/skip | `verification-fix/baseline-neighbor-export.log` |
| Dirty-tree attribution | Scoped `git status`, repository `git diff --check`, and debug-marker scan | exit 0; only the assigned new paths listed; diff check and debug scan clean | `verification-fix/scoped-diff-audit.log` |
| Evidence integrity | Read-only Node fs/crypto validation over every prerequisite authoritative receipt and frozen product/test identities | exit 0; every prerequisite file exists, is non-empty, has zero null bytes, contains every named observable, and final hashes match | `verification-fix/evidence-validation-final.log` |

## Initial implementation receipts

| Criterion | Exact scenario and invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| Neighbor export baseline | `node --test tests/project-media-model.test.js` | exit 0; 11 pass, 0 fail | `baseline-neighbor-export.log` |
| TDD RED | `node --test tests/auto-edit-model.test.js` before the production file existed | exit 1; `MODULE_NOT_FOUND`; 0 pass, 12 fail | `red-auto-edit-model.log` |
| Host-contract TDD RED | `node --test --test-name-pattern="identity-rich host snapshot" tests/auto-edit-model.test.js` | exit 1; unknown lock state remained eligible before the fix | `red-host-contract-compat.log` |
| Linked/visual TDD RED | `node --test --test-name-pattern="overlapping multi-track|staggered linked" tests/auto-edit-model.test.js` | exit 1; 0 pass, 2 fail before linked-range/provenance hardening | `red-linked-visual-safety.log` |
| Focused GREEN | `node --test tests/auto-edit-model.test.js` | exit 0; 14 pass, 0 fail/cancel/skip | `green-auto-edit-model.log` |
| Syntax | `node --check client/auto-edit-model.js`; `node --check tests/auto-edit-model.test.js` | both exit 0 | `syntax-check.log` |
| Real-module manual QA | `node .omo/evidence/openmontage-auto-edit/task-2/manual-qa-cli.js` | intended exit 17 after happy output; sequence hash plus keep/remove/split/move/place IDs and Korean reasons on stdout; typed `AUTO_EDIT_INVALID_CLIP` on stderr | `manual-qa-command.txt`, `manual-qa.stdout.log`, `manual-qa.stderr.log` |
| Browser/CommonJS equality | `node .omo/evidence/openmontage-auto-edit/task-2/browser-umd-qa.js` | exit 0; `SURFACE_EQUAL true` | `browser-umd-qa.log` |
| Live Todo 4 boundary | `node .omo/evidence/openmontage-auto-edit/task-2/host-boundary-compat-qa.js` | exit 0; schema 1; 1 video + 1 audio; identical link group; empty snapshot accepted; caption metadata not consumed | `host-boundary-compat-qa.log` |
| Scope and LOC | PowerShell `Get-Content`/`Select-String` audit over the production module | exit 0; 238 pure LOC; zero dependency, DOM, host/Codex, transcript/caption data-read, or mutation calls | `source-audit.log` |
| Dirty-tree attribution | `git status --short -- client/auto-edit-model.js tests/auto-edit-model.test.js .omo/evidence/openmontage-auto-edit/task-2` | exit 0; only assigned new paths listed | `scoped-git-status.log` |
| Read-only source consultation | SHA-256 over the three cited OpenMontage behavior-contract files | exit 0; identities recorded; no target dependency introduced | `consulted-source-hashes.log` |

Excluded receipts:

- `baseline-neighbor-export-attempt1-invalid.log`: `Tee-Object` parameter-set failure; never used as evidence.
- `source-audit-attempt1-invalid.log`: overly broad regex counted `Error.message`; corrected audit is `source-audit.log`.
- `verifier-repro-before-attempt1-invalid.log`: Windows quoting stripped fixture strings; corrected pre-fix replay is `verifier-repro-before.log`.
