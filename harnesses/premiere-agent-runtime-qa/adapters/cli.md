# CLI Adapter

Use this adapter when executing the harness through a generic terminal.

## Invocation

1. Read `manifest.md`, `intake.md`, `workflow.md`, and relevant rules.
2. Execute the selected operation manually.
3. Save artifacts under `runs/<timestamp>/`.
4. Run QA with `qa/rubric.md`.

## Regression Test Command

From the project root in PowerShell:

```powershell
$files = Get-ChildItem -LiteralPath 'tests' -Filter '*.test.js' | ForEach-Object { $_.FullName }
node --test $files
```

For a single focused test file:

```powershell
node --test tests\panel-regressions.test.js
```

Do not rely on `node --test tests` on this Windows workspace; it can treat the directory as a test file and fail with `MODULE_NOT_FOUND`.

## Known Runtime Files

- Bridge action schema: `bridge/codex-premiere-actions.schema.json`

## Safety Notes

- Review install and uninstall scripts as text by default.
- Execute install, uninstall, or engine provisioning scripts only after explicit user approval.
- Keep run artifacts free of real provider API keys, auth tokens, and private machine-specific secrets.
