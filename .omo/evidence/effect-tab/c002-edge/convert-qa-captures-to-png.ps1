$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$names = @('token-375','token-768','token-1280','crop-error-wrap-375','silence-regression-375','scroll-before-375','scroll-after-375')
$ffmpeg = (Get-Command ffmpeg.exe).Source
foreach ($name in $names) {
  $src = Join-Path $root ($name + '.png')
  $jpg = Join-Path $root ($name + '.qa-source.jpg')
  Copy-Item -LiteralPath $src -Destination $jpg -Force
  & $ffmpeg -hide_banner -loglevel error -y -i $jpg -frames:v 1 $src
  if ($LASTEXITCODE -ne 0) { throw "ffmpeg conversion failed for $name" }
  Remove-Item -LiteralPath $jpg -Force
}
Write-Output 'converted'
