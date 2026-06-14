# Run Notes

## Reproduction

Used a Playwright harness against `client/index.html` through a local HTTP server. The harness injected a test-only hook into `client/index.js`, then drove the real UI:

1. Open AI편집.
2. Enter a request and select content/style/intensity settings.
3. Stub Codex planning success and verify summary, reviewed segments, highlights, and actions render in the tab.
4. Open Frame AI.
5. Stub a Codex timeout while the expected generated PNG already exists.
6. Verify the UI recovers the output instead of staying in failed generation state.

Initial result before the fix:

```text
AssertionError: Frame AI should recover a verified output file after a Codex timeout, but status was: imagegen2 생성 실패: Codex CLI 실행 시간이 초과되었습니다
```

## Root Cause

`generateFrameAiImage()` started output polling, but if `runCodexCli()` rejected with a timeout/error before polling had marked `state.frameAiGenerated`, the catch path immediately set the tab to failed. It did not synchronously verify the known `outputPath`, even though the generated PNG could already exist and be stable.

## Fix

In `client/index.js`, the Frame AI catch path now:

- tries `verifyFrameAiOutputFileReady()` for the expected output path before declaring failure;
- sets `state.frameAiGenerated` and shows a recoverable success status when the file is valid;
- continues automatic timeline add only after verified recovery when auto-add is enabled;
- keeps a user-facing retry hint for timeout cases where the output is not ready yet.

Follow-up hardening for low-spec machines:

- `runCodexCli()` now supports a `softTimeoutMs` callback that reports slow progress without killing the process.
- AI편집 plan generation uses the existing 8 minute planning timeout as a soft threshold and a separate 30 minute hard cap, so long subtitles or slower machines get a progress message instead of an immediate process kill.
- Frame AI uses a 10 minute soft timeout and a separate 45 minute hard cap, so slower machines keep generating while the UI continues polling the output file.
- The hard cap remains to prevent unbounded background processes.

## Verification

Commands run:

```powershell
python C:\Users\User\.codex\skills\webapp-testing\scripts\with_server.py --server "python -m http.server 5173 --bind 127.0.0.1" --port 5173 -- python tests\ai_edit_ui_harness.py
node --check client\index.js
node --check client\ai-edit-codex-adapter.js
node --test tests\ai-edit-panel.test.js
node --test tests\ai-edit-advanced.test.js
node --test tests\ai-edit-model.test.js
$files = Get-ChildItem -LiteralPath 'tests' -Filter '*.test.js' | ForEach-Object { $_.FullName }
node --test $files
```

Results:

- Playwright UI harness: pass
- Syntax checks: pass
- Focused AI edit tests: `46/46` pass
- Full Node suite after timeout hardening: `296/296` pass

## Artifacts

Screenshots from the final Playwright harness run were written under:

- `harnesses/premiere-agent-runtime-qa/runs/ai-edit-ui-harness-latest/ai-edit-plan-success.png`
- `harnesses/premiere-agent-runtime-qa/runs/ai-edit-ui-harness-latest/frame-ai-timeout-ready-output.png`
