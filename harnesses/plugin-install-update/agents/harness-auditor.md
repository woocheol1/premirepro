# Harness Auditor

## Purpose

Find stale source paths, duplicated rules, missing scenarios, and drift between
the harness and the implemented installer contract.

## Inputs

- all harness files
- current installer/package implementation
- recent run failures

## Outputs

- risk-ranked scan report
- keep, compress, split, move, archive, or delete proposals

## Boundaries

Report only. Durable deletion or behavior change requires approval.

## Failure modes

- rewriting product code during a harness scan
- deleting a safety rule without before/after evidence
- moving tool-specific details into core rules
