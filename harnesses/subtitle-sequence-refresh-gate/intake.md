# Intake

## Use This Harness When

Use this harness for requests that change how the subtitle generation tab chooses, refreshes, validates, or reuses Premiere sequences.

## Inputs To Collect

- User-facing symptom: disabled generation, wrong sequence timing, stale target ranges, refresh confusion, or multi-sequence collision.
- Target files named by the request.
- Whether the request requires source-only changes or live installed CEP sync.
- Whether live Premiere Pro verification is available.
- Existing test failures or screenshots if provided.

## Initial Classification

- `implementation`: change UI, state, host bridge, or generation guards.
- `review`: inspect whether current implementation prevents stale sequence reuse.
- `qa`: verify a completed change using automated and manual checks.
- `harness-improvement`: update this harness after a repeated miss.

## Required Context Checks

Read these before implementation or review:

1. `client/index.html` subtitle create panel around `subtitleRefreshGate` and `subtitleSequenceSelect`.
2. `client/index.js` around `openSubtitleWorkflow`, `refreshSubtitleSequences`, `refreshSubtitleSources`, `ensureFreshSubtitleTargetsForAction`, and `generateSubtitleFromSelection`.
3. `host/index.jsx` around `sequenceIdentity`, `listProjectSequences`, `openProjectSequence`, and `listSubtitleRanges`.
4. `tests/panel-regressions.test.js` tests covering subtitle sequence identity and stale sequence behavior.

## Out Of Scope By Default

- Releasing or packaging installers.
- Changing WhisperX model behavior.
- Changing Codex subtitle correction or translation prompts unless sequence identity is the reported problem.
- Editing unrelated utility subtitle-removal behavior.

