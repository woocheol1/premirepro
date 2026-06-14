# Run Notes

## Harness

- Harness: `harnesses/premiere-agent-runtime-qa`
- Mode: runtime QA / static contract / UI harness
- Live Premiere: not run

## Changes

- Added shared soft timeout support to `client/index.js` `runProcess()`.
- Added subtitle/utility Codex hard timeout and output-file recovery to `client/index.js` `runCodexCli()`.
- Updated subtitle Codex correction/translation, utility chapter Codex, and utility subtitle-removal Codex calls to use soft 8m + hard 30m.
- Updated TTS generation to use soft 30m + hard 60m and recover a generated WAV only after size and RIFF/WAVE header checks.
- Updated WhisperX transcription to use soft 90m + hard 180m and recover if an SRT exists after a timeout exception.
- Updated subtitle audio ffmpeg mix and utility subtitle-removal ffmpeg jobs to show slow-machine status, use a hard cap, and verify output files after normal completion.
- Added regression coverage in `tests/panel-regressions.test.js`.

## Commands Run

```powershell
node --check client\index.js
node --check tests\panel-regressions.test.js
node --test tests\panel-regressions.test.js
node --test tests\ai-edit-panel.test.js
python C:\Users\User\.codex\skills\webapp-testing\scripts\with_server.py --server "python -m http.server 5173 --bind 127.0.0.1" --port 5173 -- python tests\ai_edit_ui_harness.py
$files = Get-ChildItem -LiteralPath 'tests' -Filter '*.test.js' | ForEach-Object { $_.FullName }
node --test $files
```

## Results

- `node --check client\index.js`: pass
- `node --check tests\panel-regressions.test.js`: pass
- `node --test tests\panel-regressions.test.js`: pass, 150/150
- `node --test tests\ai-edit-panel.test.js`: pass, 26/26
- Playwright UI harness: pass
- Full Node regression suite: pass, 298/298

## Artifacts

- AI/Frame UI screenshots remain under `harnesses/premiere-agent-runtime-qa/runs/ai-edit-ui-harness-latest/`.
- This run's risk matrix and QA report are in `harnesses/premiere-agent-runtime-qa/runs/2026-06-11-cross-feature-timeout-scan/`.
