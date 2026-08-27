# Project Harnesses

This directory stores project-local portable automation harnesses.

## Active Harnesses

- `premiere-extension-docs-ops`: documentation operations for the Adobe official-docs research folder.
- `premiere-agent-runtime-qa`: runtime, installer, bridge, and UI regression QA for the Premiere Pro CEP extension.
- `offline-installer-release`: one-ZIP Inno setup plus BIN-slice packaging, offline runtime integrity, disconnected install, feature smoke, and lifecycle release gate.
- `subtitle-sequence-refresh-gate`: focused workflow for subtitle-tab project sequence list selection, explicit refresh gating, and stale multi-sequence state prevention.

## Contract

- Harness Contract Version: 0.3.0
- Keep core harness files tool-agnostic.
- Put tool-specific execution notes in `adapters/`.
- Put one-time execution output in `runs/`.
- Put durable workflow rules in `rules/`, `workflow.md`, or other stable harness files.

## Standard Structure

```text
harnesses/<harness-name>/
  README.md
  manifest.md
  intake.md
  workflow.md
  agents/
  rules/
  templates/
  qa/
  runs/
  improvements/
  adapters/
  maintenance/
```
