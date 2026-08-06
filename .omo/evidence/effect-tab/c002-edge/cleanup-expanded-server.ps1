$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '.')).Path
$pidPath = Join-Path $root 'server-final.pid'
$serverPid = [int](Get-Content -LiteralPath $pidPath -Raw).Trim()
$before = @(Get-Process -Id $serverPid -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
if ($before.Count -gt 0) { Stop-Process -Id $serverPid -Force -ErrorAction Stop }
$released = $false
for ($i = 0; $i -lt 30; $i++) {
  $conn = @(Get-NetTCPConnection -LocalPort 4179 -State Listen -ErrorAction SilentlyContinue)
  if ($conn.Count -eq 0) { $released = $true; break }
  Start-Sleep -Milliseconds 100
}
$after = @(Get-Process -Id $serverPid -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
$receipt = [ordered]@{
  pid = $serverPid
  processFoundBefore = ($before.Count -gt 0)
  stopped = ($before.Count -gt 0 -and $after.Count -eq 0)
  port = 4179
  portReleased = $released
  timestamp = (Get-Date).ToUniversalTime().ToString('o')
}
$receipt | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'expanded-visual-cleanup-receipt.json') -Encoding utf8
$receipt | ConvertTo-Json -Compress
