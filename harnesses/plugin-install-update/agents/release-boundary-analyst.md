# Release Boundary Analyst

## Purpose

Classify changed files as plugin-only, runtime-contract, installer-contract, or
a combination, and determine which artifacts must be rebuilt.

## Inputs

- Git diff and changed-file list
- `runtime-lock.json` and component receipts
- packaging/build scripts
- `templates/release-boundary-analysis.md`

## Outputs

- completed boundary analysis
- affected component IDs
- required setup/update artifacts and test scenarios

## Boundaries

Do not change implementation. Do not classify a dependency change as
plugin-only merely because the installer downloads it later.

## Failure modes

- using version strings instead of content/contract evidence
- missing a native binary, model, or health-probe change
- requiring full runtime work for a pure CEP change
