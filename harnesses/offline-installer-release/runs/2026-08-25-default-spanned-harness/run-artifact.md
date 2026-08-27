# Default Spanned Offline ZIP Harness Update

## Run Identity

- Run ID: `2026-08-25-default-spanned-harness`
- Mode: harness improve
- Requested behavior: future public installers use one distributable ZIP containing one setup EXE and adjacent BIN slices with the complete offline runtime

## Durable Contract Changes

- `AGENTS.md` now makes `TF-agent-<version>-offline-setup.zip` the default public release artifact.
- `build-offline-split-installer.ps1` is the default build command.
- Harness README, manifest, intake, core rules, workflow, roles, QA rubric, sample tasks, run template, and Codex adapter use the same default.
- Main README and distribution guide document whole-ZIP extraction, adjacent BIN slices, and setup-EXE-only execution.
- Direct or connected single-EXE output remains an explicit non-default exception.
- Internal cleanup preserves the runtime pack, wheelhouse, native output, run evidence, and public ZIP while removing duplicate installer/QA outputs.

## Regression Evidence

- Red observed: the new durable-contract test failed because `AGENTS.md` still named the direct setup EXE as the default.
- Intermediate full suite: 44/46 passed; two existing documentation tests still required the old direct-EXE command and wording.
- Final installer/runtime contract suite: 46/46 passed.
- Harness structure validator: PASS.
- Durable-contract scan: no non-run harness instruction retains the old default build command or one-EXE public-folder rule.

## Verdict

PASS. Future standard public installer runs must produce one offline setup ZIP containing the setup EXE and all required BIN slices.
