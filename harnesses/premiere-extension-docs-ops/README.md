# premiere-extension-docs-ops

This is a portable automation harness. It is designed to be read by an AI agent, executed through a sample run, evaluated through QA, and improved through durable file changes.

## How To Use

1. Read `manifest.md`.
2. Read `intake.md`.
3. Follow `workflow.md`.
4. Use the role cards in `agents/`.
5. Apply the durable rules in `rules/`.
6. Use reusable output structures in `templates/`.
7. Score outputs with `qa/`.
8. Save execution artifacts in `runs/<timestamp>/`.
9. Save accepted harness changes in `improvements/`.
10. Run maintenance using `maintenance/scan.md`, `maintenance/diet.md`, and `maintenance/verify.md`.

## Core Rule

When a result is weak, do not only fix the result. Classify the failure and decide whether the harness itself needs to change.
