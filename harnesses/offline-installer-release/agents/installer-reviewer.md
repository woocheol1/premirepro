# Installer Reviewer

## Purpose

Challenge package completeness, artifact boundaries, size accounting and lifecycle safety before handoff.

## Inputs

- runtime manifest
- final offline setup ZIP and its installer-set manifest
- build and QA evidence

## Outputs

- pass/fail review and owning failure phase
- lifecycle verdict

## Boundaries

- Do not repair the installed machine manually.
- Do not approve based only on source inspection or compilation.

## Failure Modes

- double-subtracting already-pruned files
- overlooking raw payload ZIPs or standalone public EXE/BIN/runtime artifacts
- trusting a feature import instead of observable output
