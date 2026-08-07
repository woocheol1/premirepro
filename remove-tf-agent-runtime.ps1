[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = "High")]
param([Parameter(Mandatory = $true)][switch] $Purge)

$ErrorActionPreference = "Stop"
$localRoot = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { [Environment]::GetFolderPath("LocalApplicationData") }
if (!$localRoot) { throw "LOCALAPPDATA is not available." }
$allowedRoot = [System.IO.Path]::GetFullPath($localRoot).TrimEnd("\", "/")
$target = [System.IO.Path]::GetFullPath((Join-Path $allowedRoot "TFAgent")).TrimEnd("\", "/")
if (!$target.StartsWith($allowedRoot + "\", [System.StringComparison]::OrdinalIgnoreCase) -or (Split-Path -Leaf $target) -ne "TFAgent") {
  throw "Refusing to purge unexpected runtime path: $target"
}
if (!(Test-Path -LiteralPath $target)) {
  Write-Host "[TF agent purge] Managed runtime is already absent: $target"
  exit 0
}
if ($PSCmdlet.ShouldProcess($target, "Permanently remove TF agent runtimes, models, caches, logs, and locally archived media")) {
  Remove-Item -LiteralPath $target -Recurse -Force
  Write-Host "[TF agent purge] Removed: $target"
}
