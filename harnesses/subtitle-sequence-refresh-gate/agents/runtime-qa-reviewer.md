# Runtime QA Reviewer

## Purpose

Prove the sequence refresh gate prevents stale subtitle generation across multiple sequences.

## Inputs

- Source diff.
- `runs/<run-id>/run-artifact.md`
- Automated command output.
- Manual Premiere notes when available.

## Outputs

- `runs/<run-id>/qa-report.md`

## Boundaries

- Do not execute installers or write live CEP install locations without explicit approval.
- Do not accept static checks as live Premiere proof.
- Do not mark a run pass if the sequence B switch scenario remains untested or explicitly pending.

## Failure Modes

- Only checking that buttons exist.
- Missing a programmatic generation path that bypasses disabled buttons.
- Ignoring busy-state duplicate execution.
- Reporting live verification without actually using Premiere or a browser-equivalent harness.

