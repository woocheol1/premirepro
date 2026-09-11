$ErrorActionPreference = 'Stop'
$repoRoot = (Get-Location).Path
$runRoot = Join-Path $repoRoot 'harnesses/offline-installer-release/runs/2026-09-09-korean-local-launcher'
$fixture = Join-Path $runRoot '한글 경로 & 공백'
New-Item -ItemType Directory -Force -Path $fixture | Out-Null
$launcher = Join-Path $fixture 'install-premiere-agent.cmd'
$installer = Join-Path $fixture 'install-premiere-agent.ps1'
Copy-Item -LiteralPath (Join-Path $repoRoot 'install-premiere-agent.cmd') -Destination $launcher
$utf8 = New-Object System.Text.UTF8Encoding($false)
foreach ($expected in @(0, 7)) {
  $stub = 'param([string]$Mode, [switch]$SkipTtsSetup)' + "`r`n" + 'if ($Mode -ne "Copy" -or !$SkipTtsSetup) { exit 90 }' + "`r`nexit $expected`r`n"
  [IO.File]::WriteAllText($installer, $stub, $utf8)
  $output = & cmd.exe /d /c "call `"$launcher`" <nul" 2>&1
  $actual = $LASTEXITCODE
  $output | Set-Content -LiteralPath (Join-Path $runRoot "exit-$expected.log") -Encoding UTF8
  if ($actual -ne $expected) { throw "Expected exit $expected, received $actual" }
  Write-Output "PASS: exit $expected, Korean/spaced/ampersand path, Copy and SkipTtsSetup arguments"
}
Remove-Item -LiteralPath $installer
$output = & cmd.exe /d /c "call `"$launcher`" <nul" 2>&1
$actual = $LASTEXITCODE
$output | Set-Content -LiteralPath (Join-Path $runRoot 'missing-script.log') -Encoding UTF8
if ($actual -ne 1) { throw "Expected missing-file exit 1, received $actual" }
Write-Output 'PASS: missing installer reports failure and exit 1'
