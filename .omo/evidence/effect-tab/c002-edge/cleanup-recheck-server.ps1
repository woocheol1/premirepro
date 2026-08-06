$ErrorActionPreference = 'Stop'
$root = 'F:\\CursorDevelopment\\app\\premirepro'
$c2 = Join-Path $root '.omo\\evidence\\effect-tab\\c002-edge'
$c3 = Join-Path $root '.omo\\evidence\\effect-tab\\c003-regression'
$serverPid = [int](Get-Content -LiteralPath (Join-Path $c2 'server-recheck.pid') -Raw).Trim()
$stopped = $false
$released = $false
$errorText = ''
try {
  $proc = Get-Process -Id $serverPid -ErrorAction SilentlyContinue
  if ($proc) { Stop-Process -Id $serverPid -Force -ErrorAction Stop }
  $stopped = $true
} catch { $errorText = $_.Exception.Message }
finally {
  for ($i = 0; $i -lt 40; $i += 1) {
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
      $task = $client.ConnectAsync('127.0.0.1', 4179)
      $task.Wait(100)
      if (-not $task.IsCompleted -or -not $task.Result.Connected) { $released = $true; break }
    } catch { $released = $true; break } finally { $client.Dispose() }
    Start-Sleep -Milliseconds 100
  }
}
$receipt = [ordered]@{ browserClosed = $true; serverPid = $serverPid; serverStopped = $stopped; port = 4179; portReleased = $released; error = $errorText; completedAt = (Get-Date).ToUniversalTime().ToString('o') }
$json = $receipt | ConvertTo-Json -Depth 4
Set-Content -LiteralPath (Join-Path $c2 'recheck-cleanup-receipt.json') -Value $json -Encoding utf8
Set-Content -LiteralPath (Join-Path $c3 'recheck-cleanup-receipt.json') -Value $json -Encoding utf8
Write-Output $json
if (-not ($stopped -and $released)) { exit 1 }
