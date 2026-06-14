# Runtime QA Run Artifact

## Run ID

`2026-06-05-runtime-regression-sample`

## Input

Continue harness setup by creating a concrete runtime QA harness for `C:\CursorDevelopment\app\premirepro`.

## Operation

`regression-test`

## Assumptions

- This sample run is report-only.
- Runtime extension files are not modified.
- Install, uninstall, engine provisioning, and live Premiere checks are not executed.
- The local Node runtime is available.

## Commands

Working directory:

```text
C:\CursorDevelopment\app\premirepro
```

Candidate command that failed:

```powershell
node --test tests
```

Result: exit code 1. Node treated `tests` as a module path on this Windows workspace and raised `MODULE_NOT_FOUND`.

Final command:

```powershell
$files = Get-ChildItem -LiteralPath 'tests' -Filter '*.test.js' | ForEach-Object { $_.FullName }
node --test $files
```

Result: exit code 0.

Summary:

```text
tests 65
pass 65
fail 0
cancelled 0
skipped 0
todo 0
```

## Static Checks

- Confirmed the repo has Node test coverage for media search, panel regressions, silence UI model, subtitle installer, TTS installer, and uninstall scripts.
- Confirmed live installer execution was not needed for this sample.
- Confirmed the correct Windows-safe regression command should be recorded in `adapters/cli.md`.

## Final Output

Runtime regression sample passed with `65/65` tests after using the file-list test command. No runtime extension file changes were made. Manual Premiere verification remains outside this automated sample.

## QA Recommendation

Run QA for this sample and treat the corrected test invocation as a durable adapter detail, not a runtime code defect.
