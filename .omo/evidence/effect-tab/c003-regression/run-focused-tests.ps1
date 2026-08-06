$ErrorActionPreference = 'Continue'
$out = Join-Path $PSScriptRoot 'focused-tests.txt'
Remove-Item -LiteralPath $out -Force -ErrorAction SilentlyContinue
& node --test (Join-Path (Get-Location) 'tests/paste-host-json-compat.test.js') (Join-Path (Get-Location) 'tests/dev-preview.test.js') 2>&1 | Out-File -LiteralPath $out -Encoding utf8
Get-Content -Raw $out
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
