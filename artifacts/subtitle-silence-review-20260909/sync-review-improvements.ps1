[CmdletBinding()]
param([switch] $Apply)
$ErrorActionPreference = 'Stop'
$sourceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..')).TrimEnd('\')
$installRoot = [IO.Path]::GetFullPath((Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.dnal.premiereagent')).TrimEnd('\')
if (!(Test-Path -LiteralPath (Join-Path $installRoot 'CSXS\manifest.xml'))) { throw 'Existing TF agent panel not found.' }
if ((Get-Item -LiteralPath $installRoot -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Installation is a linked directory.' }
$baseline = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'before-hashes.json') -Raw | ConvertFrom-Json
$files = @('client\index.js','client\index.html','client\styles.css','client\silence-caption-context.js','client\silence-caption-source.js','client\silence-review-workspace.js','client\silence-review-workspace.css','client\subtitle-word-navigation.js')
$plan = foreach ($relative in $files) {
  $source = [IO.Path]::GetFullPath((Join-Path $sourceRoot $relative))
  $target = [IO.Path]::GetFullPath((Join-Path $installRoot $relative))
  if (!$source.StartsWith($sourceRoot + '\',[StringComparison]::OrdinalIgnoreCase) -or !$target.StartsWith($installRoot + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Copy path escaped source or installed panel root.' }
  $sourceHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
  $targetHash = if (Test-Path -LiteralPath $target -PathType Leaf) { (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash } else { $null }
  $record = $baseline | Where-Object { $_.file -eq $relative.Replace('\','/') }
  if ($targetHash -and $targetHash -ne $sourceHash -and (!$record -or $targetHash -ne $record.installed)) { throw "Installed file changed since task began: $relative" }
  [pscustomobject]@{ relative=$relative; source=$source; target=$target; sourceHash=$sourceHash; beforeHash=$targetHash; changed=($targetHash -ne $sourceHash) }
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
    Copy-Item -LiteralPath $item.target -Destination $backup
  }
  Copy-Item -LiteralPath $item.source -Destination $item.target -Force
}
$verified = foreach ($item in $plan) {
  $actual = (Get-FileHash -LiteralPath $item.target -Algorithm SHA256).Hash
  if ($actual -ne $item.sourceHash) { throw "Installed hash mismatch: $($item.relative)" }
  [pscustomobject]@{ file=$item.relative; sha256=$actual }
}
[pscustomobject]@{installRoot=$installRoot;backupRoot=$backupRoot;verified=$verified;scope='Subtitle/silence review feature update only; no runtime or public installer build';reload='Close and reopen TF agent panel'} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'installed-sync.json') -Encoding UTF8
Write-Output "Updated and verified $($verified.Count) installed panel files."
