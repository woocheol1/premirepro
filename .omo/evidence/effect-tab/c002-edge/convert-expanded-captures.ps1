$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '.')).Path
$ffmpeg = (Get-Command ffmpeg.exe -ErrorAction Stop).Source
$names = @('expanded-scroll-before-375','expanded-scroll-after-375')
foreach ($name in $names) {
  $png = Join-Path $root ($name + '.png')
  $jpg = Join-Path $root ($name + '.qa-source.jpg')
  Copy-Item -LiteralPath $png -Destination $jpg -Force
  & $ffmpeg -hide_banner -loglevel error -y -i $jpg -frames:v 1 $png
  Remove-Item -LiteralPath $jpg -Force
}
Write-Output 'converted expanded captures to true PNG'
