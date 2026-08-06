$ErrorActionPreference = 'Continue'
$out = Join-Path $PSScriptRoot 'panel-regressions.txt'
Remove-Item -LiteralPath $out -Force -ErrorAction SilentlyContinue
& node --test (Join-Path (Get-Location) 'tests/panel-regressions.test.js') 2>&1 | Out-File -LiteralPath $out -Encoding utf8
Get-Content -Raw $out
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
