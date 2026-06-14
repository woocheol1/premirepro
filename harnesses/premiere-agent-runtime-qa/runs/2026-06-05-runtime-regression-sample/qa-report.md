# QA Report

## Run

`2026-06-05-runtime-regression-sample`

## Score

| Category | Score | Rationale |
| --- | --- | --- |
| Operation fit | 2 | Runtime QA creation needed a concrete `regression-test` sample |
| Canonical context | 2 | Read project instructions, README, tests, installers, bridge, client, and host entry points |
| Regression evidence | 2 | Recorded failed candidate command, final command, exit code, and `65/65` pass count |
| Integration coverage | 2 | Identified relevant client, host, bridge, schema, installer, and test surfaces for future runs |
| Safety boundaries | 2 | Did not execute install, uninstall, engine provisioning, or live Premiere actions |
| Manual coverage handling | 2 | Clearly marked live Premiere verification as not performed |
| Result clarity | 2 | Outcome and residual manual verification are explicit |
| Improvement path | 2 | The Windows-safe test command was captured in `adapters/cli.md` |

Total: 16/16

## Defects

None in the runtime sample output.

## Failure Classification

No runtime code defect. The failed candidate test command was a test-environment discovery and has been handled as an adapter detail.

## Root Cause

`node --test tests` is not portable for this Windows workspace. Passing explicit `.test.js` file paths is reliable.

## Recommended File To Patch

Already patched: `adapters/cli.md`.

## Whether User Approval Or Fresh External Verification Is Needed

No approval is needed for report-only tests. Explicit approval is required before any install, uninstall, engine provisioning, cache write, or live Premiere execution.
