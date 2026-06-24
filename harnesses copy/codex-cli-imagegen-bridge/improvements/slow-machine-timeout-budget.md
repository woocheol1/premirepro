# Improvement: slow-machine Codex CLI timeout budget

## Trigger

Codex CLI text generation can work on a fast development machine while failing on slower machines because probe and execution timeouts are tuned as fixed local assumptions.

## Failure Pattern

```text
fast machine validates Codex CLI path
-> slow machine pays npm shim / first-run / model latency cost
-> fixed short timeout fires
-> UI reports provider failure or wrong missing-key class
```

## Root Cause

Timeout budgets were not separated by operation type:

- binary/version probe
- auth/status probe
- real text generation execution
- Windows wrapper process cleanup

The harness already protected parser input from stdout tail trimming, but it did not require slow-machine timeout evidence.

## Durable Rule

- Probe defaults must be long enough for slow Windows startup and configurable.
- Text generation defaults must use a generation budget of at least 300 seconds unless a task-specific budget is longer.
- Title, synopsis, character, script, and reference Codex text paths must use consistent provider timeout reasoning.
- A timeout must remain a Codex CLI timeout. Do not fall back to Google text generation in Codex CLI mode.
- Windows `.cmd`/`.bat` timeout handling must clean up the process tree.

## Verification

- Fake-runner test for default text generation timeout.
- Fake-runner test for env/config timeout override.
- Fake-runner test for version/auth probe timeout override.
- Process cleanup test for Windows process tree termination.
- Existing long JSONL plus trailing metadata parser regression remains required.
