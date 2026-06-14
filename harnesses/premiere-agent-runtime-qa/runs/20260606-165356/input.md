# Run Input

## Mode

run

## Harness

premiere-agent-runtime-qa

## Request

Subtitle timing in the TF agent Premiere CEP panel no longer matches the currently selected sequence after generating subtitles in another sequence, creating a nested sequence, and then generating subtitles for a different clip/sequence. Investigate stale sequence/target state and prevent old sequence timing ranges from being applied to the current active sequence.

## Target Files

- client/index.js
- host/index.jsx
- client/subtitle-ng-model.js
- tests/*.test.js

