[CmdletBinding()]
param([switch] $Apply)
$ErrorActionPreference = 'Stop'
$sourceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..')).TrimEnd('\')
$installRoot = [IO.Path]::GetFullPath((Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.dnal.premiereagent')).TrimEnd('\')
if (!(Test-Path -LiteralPath (Join-Path $installRoot 'CSXS\manifest.xml'))) { throw 'Existing TF agent development installation was not found.' }
if ((Get-Item -LiteralPath $installRoot -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing to copy into a linked installation; inspect its target first.' }
$files = @(
  'client\license-bridge-client.js', 'client\license-feature-guard.js', 'client\license-access-screen.js',
  'client\license-settings.js', 'client\styles.css', 'client\i18n.js',
  'client\effect-palette.html', 'client\effect-palette.js',
  'client\premiere-preset-palette.html', 'client\premiere-preset-palette-host.js',
  'client\cutout-controller.js', 'client\video-analysis-controller.js', 'client\video-scene-split-controller.js'
)
$files += Get-ChildItem -LiteralPath (Join-Path $sourceRoot 'bridge') -File -Recurse | ForEach-Object { $_.FullName.Substring($sourceRoot.Length + 1) }
$files += @('client\index.js', 'client\index.html')
$plan = foreach ($relative in $files) {
  $source = [IO.Path]::GetFullPath((Join-Path $sourceRoot $relative))
  $target = [IO.Path]::GetFullPath((Join-Path $installRoot $relative))
  if (!$source.StartsWith($sourceRoot + '\', [StringComparison]::OrdinalIgnoreCase) -or !$target.StartsWith($installRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Copy path escaped the explicit source or installation root.' }
  if (!(Test-Path -LiteralPath $source -PathType Leaf)) { throw "Required source file missing: $relative" }
  $sourceHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
  $beforeHash = if (Test-Path -LiteralPath $target -PathType Leaf) { (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash } else { $null }
  [pscustomobject]@{ relative=$relative; source=$source; target=$target; sourceHash=$sourceHash; beforeHash=$beforeHash; changed=($sourceHash -ne $beforeHash) }
}
$plan | Select-Object relative,changed | ConvertTo-Json | Write-Output
if (!$Apply) { return }
$backupRoot = Join-Path $PSScriptRoot ('installed-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $backupRoot | Out-Null
$plan | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $backupRoot 'copy-plan.json') -Encoding UTF8
foreach ($item in $plan) {
  if (!$item.changed) { continue }
  if ($item.beforeHash) {
    $backup = Join-Path $backupRoot $item.relative
    New-Item -ItemType Directory -Path (Split-Path -Parent $backup) -Force | Out-Null
    Copy-Item -LiteralPath $item.target -Destination $backup -Force
  }
  New-Item -ItemType Directory -Path (Split-Path -Parent $item.target) -Force | Out-Null
  Copy-Item -LiteralPath $item.source -Destination $item.target -Force
}
$verified = foreach ($item in $plan) {
  $actual = (Get-FileHash -LiteralPath $item.target -Algorithm SHA256).Hash
  if ($actual -ne $item.sourceHash) { throw "Installed hash mismatch: $($item.relative)" }
  [pscustomobject]@{ file=$item.relative; sha256=$actual; verified=$true }
}
[pscustomobject]@{ installRoot=$installRoot; backupRoot=$backupRoot; files=$verified; count=$verified.Count; changed=(@($plan | Where-Object changed).Count) } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'installed-sync.json') -Encoding UTF8
Write-Output "Verified $($verified.Count) installed files. Backup: $backupRoot"
