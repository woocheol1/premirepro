# Default Offline Spanned ZIP

## Problem

The successful 0.1.10 candidate used one distributable ZIP containing an Inno setup EXE and adjacent BIN slices, but durable harness files still described a direct setup EXE as the default. Future agents could therefore choose the old builder and omit the complete offline runtime.

## Improvement

- Make `TF-agent-<version>-offline-setup.zip` the default and only public artifact.
- Make `build-offline-split-installer.ps1` the default build command.
- Require whole-ZIP extraction and setup-only execution with every BIN slice adjacent.
- Record ZIP and per-entry sizes and SHA-256 values in run evidence.
- Keep connected/direct single-EXE releases as explicit exceptions only.
- Preserve cleanup rules for duplicate internal installer and QA copies.

## Regression Guard

`tests/self-contained-installer.test.js` verifies that project instructions, harness intake, workflow, Codex adapter, and run template all retain this default contract.
