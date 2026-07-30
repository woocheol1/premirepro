# CLI Adapter

Run commands from the repository root.

## Syntax Checks

```powershell
node --check client\index.js
node -e "const fs=require('fs'); new Function(fs.readFileSync('host/index.jsx','utf8'));"
```

## Targeted Regression

```powershell
node --test tests\panel-regressions.test.js
```

## Full Regression

```powershell
$tests = Get-ChildItem tests -Filter *.test.js | ForEach-Object { $_.FullName }
node --test $tests
```

## Optional Installed CEP Check

Only run after explicit user approval to sync or inspect live install state.

```powershell
$install = Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.dnal.premiereagent'
Get-FileHash client\index.js
Get-FileHash (Join-Path $install 'client\index.js')
```

## Manual Premiere Scenario

1. Open Premiere Pro with at least two sequences.
2. Open TF agent subtitle tab.
3. Confirm sequence list appears.
4. Select sequence A and confirm generation is blocked before refresh.
5. Refresh A and confirm generation/caption recognition becomes available.
6. Select sequence B and confirm the gate returns.
7. Refresh B and confirm B is the target.
8. Attempt busy/failure paths and confirm no duplicate generation or stale A target reuse.

