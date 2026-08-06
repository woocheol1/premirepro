$ErrorActionPreference = 'Stop'
$root = 'F:\\CursorDevelopment\\app\\premirepro'
$out = Join-Path $PSScriptRoot 'server-recheck.log'
$err = Join-Path $PSScriptRoot 'server-recheck.err.log'
Remove-Item -LiteralPath $out,$err -Force -ErrorAction SilentlyContinue
$ps = (Get-Command powershell.exe).Source
$proc = Start-Process -FilePath $ps -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $root 'start-dev-preview.ps1'),'-Serve','-Port','4179','-RepositoryRoot',$root) -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err -PassThru
$proc.Id | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'server-recheck.pid')
$ready = $false
for ($i = 0; $i -lt 80; $i += 1) {
  try {
    $health = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:4179/__tf_agent_preview_health' -TimeoutSec 1
    if ($health.StatusCode -eq 200) { $ready = $true; break }
  } catch {}
  Start-Sleep -Milliseconds 100
}
if (-not $ready) { throw 'recheck server not ready' }
Write-Output "PID=$($proc.Id)"
