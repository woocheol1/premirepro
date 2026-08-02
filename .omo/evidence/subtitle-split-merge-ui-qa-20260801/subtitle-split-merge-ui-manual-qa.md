# Subtitle split/merge manual QA

## Verdict

Browser split/merge behavior PASS on the local client; no Enter/Shift+Enter conflict reproduced. One existing subtitle node contract test FAILS reproducibly because it cannot find the delivery-stage markup.

## manualQa

### surfaceEvidence

| scenario id | criterion reference | surface | exact invocation | verdict | artifactRefs |
|---|---|---|---|---|---|
| SM-UI-01 | split uses internal word timing | Chromium UI at `127.0.0.1:8765` | `$env:BASE_URL='http://127.0.0.1:8765'; uv run tests/subtitle_split_merge_ui_harness.py` | PASS | A1, A2 |
| SM-UI-02 | button-only entry and focus safety | Chromium UI | Same harness; focus `[data-subtitle-preview-action="split-merge"]` without click | PASS; focus leaves `aria-pressed=false`, no boundaries/editor opened | A1, A2 |
| SM-UI-03 | merge-next / merge-last disabled and history restore | Chromium UI | Same harness; open split/merge controls, inspect last-row disabled state, merge first+next, call restore history | PASS | A1, A2 |
| SM-UI-04 | text edit updates SRT/export source | Chromium UI | Same harness; edit row 0, fill `first revised caption`, press Tab | PASS | A1, A2 |
| SM-UI-05 | empty and one-word safety | Chromium UI | Same harness empty edit case; fresh page with one-word `single` caption and click split/merge | PASS | A1, A5 |
| SM-UI-06 | responsive/mobile and no overflow | Chromium UI at 375, 768, 1280 widths | Same harness; capture keyboard-focus and split/merge screenshots and assert `scrollWidth-clientWidth <= 1` | PASS | A1, A3 |
| SM-UI-07 | browser runtime errors | Chromium UI | Playwright page-error/console-error listeners while running core harness scenarios | PASS; zero page or console errors | A4 |
| SM-UI-08 | existing node regression suite | Node CLI | `node --test tests/panel-regressions.test.js` | PASS (226/226) | A2 |
| SM-UI-09 | subtitle model/sequence tests | Node CLI | `node --test tests/subtitle-codex-model.test.js tests/subtitle-history-model.test.js tests/subtitle-ng-model.test.js tests/subtitle-sequence-sync.test.js tests/subtitle-engine-install.test.js tests/subtitle-insight-platforms.test.js` | FAIL (70 pass, 1 fail: stale delivery-stage markup assertion) | A2 |

### adversarialCases

| scenario id | criterion reference | adversarial class | expected behavior | verdict | artifactRefs |
|---|---|---|---|---|---|
| ADV-SM-01 | empty caption side | empty/one-word boundary | Reject split that creates an empty side; preserve original text/timing | PASS | A1, A5 |
| ADV-SM-02 | terminal Enter | keyboard boundary | Enter at terminal caret must not create an empty caption | PASS | A6 |
| ADV-SM-03 | Shift+Enter merge shortcut | keyboard conflict | Shift+Enter should merge current caption with next, matching UI hint | PASS; merged to one row, 0-4s; no conflict | A6 |
| ADV-SM-04 | narrow viewport | responsive overflow | Preview must remain contained at 375px, 768px, and 1280px | PASS | A3 |
| ADV-SM-05 | malformed/stale node contract | regression | Existing subtitle tests should agree with current delivery markup | FAIL; `subtitle-sequence-sync.test.js:54` reports missing delivery stage | A2 |

### artifactRefs

| id | kind | description | path |
|---|---|---|---|
| A1 | command-log | Local subtitle split/merge UI harness exit-0 evidence | [.omo/evidence/subtitle-split-merge-ui-qa-20260801/harness-pass.txt](harness-pass.txt) |
| A2 | command-log | Node panel and subtitle test results | [.omo/evidence/subtitle-split-merge-ui-qa-20260801/node-tests.txt](node-tests.txt) |
| A3 | screenshot-set | Fresh desktop/tablet/mobile keyboard-focus and split/merge screenshots | [harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest](../../../harnesses/premiere-agent-runtime-qa/runs/subtitle-split-merge-ui-latest) |
| A4 | runtime-log | Playwright page/console error capture | [.omo/evidence/subtitle-split-merge-ui-qa-20260801/page-errors.json](page-errors.json) |
| A5 | runtime-log | One-word caption safety result | [.omo/evidence/subtitle-split-merge-ui-qa-20260801/one-word-safety.json](one-word-safety.json) |
| A6 | runtime-log | Enter, middle-caret Enter, and Shift+Enter behavior | [.omo/evidence/subtitle-split-merge-ui-qa-20260801/keyboard-enter-shift-enter.json](keyboard-enter-shift-enter.json) |
