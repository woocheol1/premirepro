# Run Artifact: <run-id>

## Request

<Paste the user request or task summary.>

## Classification

- Operation: implementation | review | qa | harness-improvement
- Live Premiere available: yes | no | unknown
- Live CEP install sync requested: yes | no

## Sequence State Map

- Active sequence source:
- Project sequence list source:
- Selected sequence fields:
- Validated sequence fields:
- Target sequence fields:
- Generation guard:
- Caption recognition guard:
- Failure/busy handling:

## Design Decision

- Gate condition:
- Refresh action:
- Sequence switch behavior:
- Refresh failure behavior:
- Fallback identity:

## Changed Files

- `<path>`: <purpose>

## Validation Commands

```text
<command>
<summary output>
```

## Manual Checks

- [ ] A before refresh blocked
- [ ] A after refresh enabled
- [ ] B switch blocked
- [ ] B after refresh enabled
- [ ] Busy/failure path blocks duplicate execution and stale reuse

## Failures

- <failure, root cause, retry action>

## Next Action

<One concrete next action or "Ready for QA report".>

