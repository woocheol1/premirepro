$ErrorActionPreference = 'Stop'
$repo = (Get-Location).Path
$run = Join-Path $repo 'harnesses/offline-installer-release/runs/2026-09-09-latest-dist'
$manifestPath = Join-Path $repo 'dist/internal/offline-split-installer/installer-set-manifest.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $run 'installer-set-manifest.json')
$zip = Join-Path $repo ('dist/release/' + $manifest.zip.name)
if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $manifest.zip.sha256) { throw 'ZIP hash mismatch' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$extract = Join-Path $repo 'dist/internal/latest-candidate-extracted'
if (!(Test-Path -LiteralPath $extract)) { [IO.Compression.ZipFile]::ExtractToDirectory($zip, $extract) }
foreach ($part in $manifest.parts) {
  $file = Get-Item -LiteralPath (Join-Path $extract $part.name)
  if ($file.Length -ne $part.bytes) { throw ('Size mismatch: ' + $part.name) }
  if ((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant() -ne $part.sha256) { throw ('Hash mismatch: ' + $part.name) }
  Write-Output ('Verified extracted installer part: ' + $part.name + ' bytes=' + $file.Length)
}
$payload = Get-ChildItem -LiteralPath (Join-Path $repo 'dist/internal/source-verify') -Directory | Select-Object -First 1
$count = 0
foreach ($dir in @('client', 'bridge', 'host', 'CSXS')) {
  Get-ChildItem -LiteralPath (Join-Path $payload.FullName $dir) -Recurse -File | ForEach-Object {
    $relative = $_.FullName.Substring($payload.FullName.Length + 1)
    $source = Join-Path $repo $relative
    if ((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash) { throw ('Source mismatch: ' + $relative) }
    $count++
  }
}
Write-Output ('Latest source payload files matched: ' + $count)
$public = @(Get-ChildItem -LiteralPath (Join-Path $repo 'dist/release') -Force)
if ($public.Count -ne 1 -or $public[0].Name -ne $manifest.zip.name) { throw 'Unexpected public artifacts' }
Write-Output ('ZIP bytes=' + $manifest.zip.bytes + ' SHA256=' + $manifest.zip.sha256)
Write-Output 'ARCHIVE AND LATEST SOURCE INTEGRITY PASS; INSTALL QA NOT PERFORMED'
