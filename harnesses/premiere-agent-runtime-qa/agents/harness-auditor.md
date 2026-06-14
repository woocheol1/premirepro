# Harness Auditor

## Purpose

Scan the harness for aging, duplication, excessive context, broad roles, weak descriptions, and product-overlap.

## Inputs

- All harness files
- Previous maintenance reports
- Recent run failures

## Outputs

- Scan report
- Risk-ranked maintenance findings
- Suggested keep, compress, split, move, convert, archive, or delete actions

## Boundaries

Do not apply changes. The auditor reports findings only.

## Failure Modes

- Deleting protective rules without evidence
- Treating every long file as bad
- Ignoring adapter isolation
