# Todo 4 verification

## Controller boundary

Invocation: `node --test tests/subtitle-reference-script-controller.test.js`

Exit code: `0`

```text
tests 7
pass 7
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 320.8489
```

Passing scenarios:

- initial load OFF/empty; paste-only remains OFF; explicit ON; uncheck retains draft; clear resets `{enabled:false,text:"",analysis:null,runToken:null}`;
- exact strong owner isolation for A -> B -> A even when A and B share a weak sequence key;
- regenerate replaces the run token and rejects the older analysis result;
- cancel preserves checkbox/draft and invalidates analysis/run token; unload removes every owner session;
- real Generate captures one frozen owner/run-bound snapshot while actual history and localStorage capture contain no fixed sentinel;
- Todo 1 managed-worker, direct-CLI, and split/merge baselines remain green.

## Reference UI and panel regressions

Invocation: `node --test tests/subtitle-reference-script-controller.test.js tests/subtitle-reference-script-ui.test.js tests/panel-regressions.test.js`

Exit code: `0`

```text
tests 257
pass 257
fail 0
duration_ms 1916.6213
```

## Non-stale sequence-sync assertions

Invocation: `node --test --test-name-pattern='subtitle guided workbench|subtitle review integrates|subtitle sequence refresh|subtitle range refresh' tests/subtitle-sequence-sync.test.js`

Exit code: `0`

```text
tests 4
pass 4
fail 0
duration_ms 112.5689
```

## Syntax and whitespace

Invocations:

- `node --check client/index.js`
- `node --check tests/subtitle-reference-script-controller.test.js`
- `node --check .omo/evidence/subtitle-reference-script-20260810-194044/task-4-session/manual-session-fixture.js`
- `git diff --check -- client/index.js tests/subtitle-reference-script-controller.test.js`

All exit codes: `0`. `git diff --check` emitted only Git's existing LF-to-CRLF working-copy warning and no whitespace error.

