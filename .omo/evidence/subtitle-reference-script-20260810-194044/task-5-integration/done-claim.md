# Todo 5 integration DoneClaim

Outcome: Todo 5's assigned controller integration is implemented and its focused/relevant gates pass. The repository-wide run was also executed; it retains two failures in an untouched shared `client/index.html` surface, disclosed below.

## Scenario evidence

| Success criterion / scenario | Exact invocation | Binary observable | Captured artifact |
| --- | --- | --- | --- |
| TDD RED proves the integration seam was absent | `node --test tests/subtitle-reference-script-controller.test.js` before production edit | exit 1; 12 expected failures report missing `normalizeSubtitleReferenceRunSnapshot`; unrelated split/merge test passes | `tdd-red.tap` |
| OFF+empty and OFF+nonempty, managed worker and direct CLI | `node --test tests/subtitle-reference-script-controller.test.js` | exit 0; named OFF tests pass; analyzer count 0; payload/request/CLI/captions/history/backup/Premiere payload deep-equal | `focused-controller.tap` |
| ON+empty and ON+oversize typed skips | same focused invocation | exit 0; `empty-reference` and `reference-too-long` sidecars publish after result; alignment methods are not called | `focused-controller.tap` |
| ON+valid, single WhisperX, post-reflow analysis | same focused invocation | exit 0; one WhisperX call; pipeline asserts WhisperX -> reflow -> assert -> analyzer -> history -> result -> analysis publication | `focused-controller.tap` |
| Analyzer throw and low coverage | same focused invocation | exit 0; `REFERENCE_ANALYSIS_FAILED` / `low-anchor-coverage`; unchanged audio-only output; exact sanitized warning; no fixture reference in serialized boundaries | `focused-controller.tap` |
| Cancel during analysis | same focused invocation | exit 0; prior result restored; history writes 0; sidecar publications 0 | `focused-controller.tap` |
| Stale owner during analysis | same focused invocation | exit 0; result rolled back; history writes 0; old/new owner sidecars remain null | `focused-controller.tap` |
| ASR failure and history-save failure | same focused invocation | exit 0; prior result restored and pending analysis never publishes | `focused-controller.tap` |
| Result identity guard | same focused invocation | exit 0; a current owner/run with a different result object is rejected before the matching result is accepted | `focused-controller.tap` |
| Relevant model/UI/controller/panel regression | `node --test tests/subtitle-reference-script-model.test.js tests/subtitle-reference-script-ui.test.js tests/subtitle-reference-script-controller.test.js tests/panel-regressions.test.js` | exit 0; 290 tests, 290 pass, 0 fail | `relevant-tests.tap` |
| Executable privacy failure fixture | `$env:BASELINE_FIXTURE_MUTATION='worker-reference-leak'; node --test tests/subtitle-reference-script-controller.test.js` | expected exit 1; injected worker request leak is detected | `failure-fixture-worker-leak.tap`, `failure-fixture-summary.json` |
| Syntax and whitespace | `node --check client/index.js`; `node --check tests/subtitle-reference-script-controller.test.js`; `git diff --check -- client/index.js` | all exit 0 | `syntax-and-diff-check.txt` |
| Protected worker/host/runtime scope | `git diff -- client/whisperx-worker.py host/index.jsx runtime-lock.json` plus keyword scan | worker and runtime lock unchanged; pre-existing/shared host diff has 0 Todo 5 reference-analysis keyword hits | `protected-files-diff.patch`, `protected-files-summary.json` |
| Source identity / review material | SHA-256 over assigned and protected files; current Git diff/source extract | nonempty hashes and artifacts | `source-hashes.sha256`, `assigned-client-index-diff.patch`, `assigned-controller-test-snapshot.patch`, `integration-source-extract.txt` |

## Repository-wide run disclosure

Invocation: PowerShell discovers and sorts all 67 `tests/*.test.js` files, then runs `node --test $testFiles`.

Observable: exit 1; 988 tests, 985 pass, 2 fail, 1 skipped. Both failures reproduce independently in untouched Todo 5 paths and assert stale/shared `client/index.html` markup:

- `silence panel keeps live range rows without duplicate refresh choices`
- `subtitle delivery stage exclusively exposes caption and file export controls`

Artifacts: `full-node-tests.tap`, `preexisting-full-suite-failures.tap`, `full-suite-failure-ownership.txt`. The initially attempted unsupported `node --test tests` directory form is preserved as `full-node-tests-directory-invocation-failed.tap`.

## Matching-surface QA

The focused VM driver executes the extracted production `generateSubtitleFromSelection`, real reflow/assert logic, real reference model, real history serializer, managed-worker request builder, direct CLI builder, backup builder, and Premiere caption payload builder. It observes the run through success, warning, cancel, stale-owner, ASR-failure, and history-failure surfaces without a test-only production API.
