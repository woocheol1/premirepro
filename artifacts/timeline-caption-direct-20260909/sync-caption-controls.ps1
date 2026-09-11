[CmdletBinding()]
param([switch] $Apply)
$ErrorActionPreference = 'Stop'
$sourceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..')).TrimEnd('\')
$installRoot = [IO.Path]::GetFullPath((Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.dnal.premiereagent')).TrimEnd('\')
if (!(Test-Path -LiteralPath (Join-Path $installRoot 'CSXS\manifest.xml'))) { throw 'Installed TF agent panel not found.' }
if ((Get-Item -LiteralPath $installRoot -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Installation is a link; inspect before writing.' }
$files = @('client\index.js', 'client\index.html', 'client\styles.css')
$plan = foreach ($relative in $files) {
  $source = [IO.Path]::GetFullPath((Join-Path $sourceRoot $relative))
  $target = [IO.Path]::GetFullPath((Join-Path $installRoot $relative))
  if (!$source.StartsWith($sourceRoot + '\', [StringComparison]::OrdinalIgnoreCase) -or !$target.StartsWith($installRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Update path escaped intended root.' }
  $before = Join-Path $PSScriptRoot ($relative.Replace('\','__') + '.before-button-removal')
  $beforeHash = (Get-FileHash -LiteralPath $before -Algorithm SHA256).Hash
  $targetHash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
  $sourceHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
  if ($targetHash -ne $beforeHash -and $targetHash -ne $sourceHash) { throw "Installed file changed since inspection: $relative" }
  [pscustomobject]@{ relative=$relative; source=$source; target=$target; sourceHash=$sourceHash; beforeHash=$targetHash; changed=($targetHash -ne $sourceHash) }
}
$plan | Select-Object relative,changed | ConvertTo-Json | Write-Output
if (!$Apply) { return }
$backupRoot = Join-Path $PSScriptRoot ('installed-controls-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $backupRoot | Out-Null
$plan | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $backupRoot 'copy-plan.json') -Encoding UTF8
foreach ($item in $plan) {
  if (!$item.changed) { continue }
  $backup = Join-Path $backupRoot $item.relative
  New-Item -ItemType Directory -Path (Split-Path -Parent $backup) -Force | Out-Null
  Copy-Item -LiteralPath $item.target -Destination $backup
  Copy-Item -LiteralPath $item.source -Destination $item.target -Force
}
$verified = foreach ($item in $plan) {
  $actual = (Get-FileHash -LiteralPath $item.target -Algorithm SHA256).Hash
  if ($actual -ne $item.sourceHash) { throw "Installed hash mismatch: $($item.relative)" }
  [pscustomobject]@{ file=$item.relative; sha256=$actual }
}
[pscustomobject]@{ installRoot=$installRoot; backupRoot=$backupRoot; verified=$verified; scope='Existing development panel controls only; no installer/runtime/project changes'; reload='Running CEP panel must reload to use new client code' } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $PSScriptRoot 'installed-controls-sync.json') -Encoding UTF8
Write-Output 'Updated and hash-verified 3 installed panel files.'
