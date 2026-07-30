# Codex Adapter

## Execution Notes

- Use a task plan for phases in `workflow.md`.
- Use parallel file reads for source inspection when possible.
- Use `apply_patch` for manual source or harness edits.
- Keep run-specific notes under `runs/<run-id>/`.
- Do not require subagents, but when the user asks for them, map roles to independent investigations:
  - Sequence State Mapper: trace UI/state/host sequence identity.
  - UI Gate Implementer: draft or patch the gate.
  - Runtime QA Reviewer: propose and run checks.

## Suggested Search Commands

```powershell
rg -n "subtitleRefreshGate|subtitleSequenceSelect|refreshSubtitleSequences|ensureFreshSubtitleTargetsForAction|generateSubtitleFromSelection|recognizeSequenceCaptions" client/index.html client/index.js tests/panel-regressions.test.js
rg -n "sequenceIdentity|listProjectSequences|openProjectSequence|listSubtitleRanges" host/index.jsx tests/panel-regressions.test.js
```

## Required Reporting

- Changed files.
- Sequence identity decision.
- Gate condition.
- Verification commands and results.
- Live Premiere checks completed or pending.

