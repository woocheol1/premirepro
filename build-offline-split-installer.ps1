[CmdletBinding()]
param(
  [string] $OutputRoot = "dist\release",
  [string] $RuntimePackRoot = "dist\internal\self-contained-runtime-pack",
  [string] $Version = "",
  [int64] $DiskSliceSizeBytes = 2100000000,
  [switch] $SkipRuntimeManifestVerification
)

$ErrorActionPreference = "Stop"

$sourceRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$distRoot = Join-Path $sourceRoot "dist"
$outputPath = if ([System.IO.Path]::IsPathRooted($OutputRoot)) {
  [System.IO.Path]::GetFullPath($OutputRoot)
} else {
  [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $OutputRoot))
}
$packPath = if ([System.IO.Path]::IsPathRooted($RuntimePackRoot)) {
  [System.IO.Path]::GetFullPath($RuntimePackRoot)
} else {
  [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $RuntimePackRoot))
}
$installerSetRoot = Join-Path $distRoot "internal\offline-split-installer"

function Write-Step {
  param([string] $Message)
  Write-Host "[TF agent split offline installer] $Message"
}

function Test-InsideRoot {
  param([string] $Path, [string] $Root)
  $resolved = [System.IO.Path]::GetFullPath($Path).TrimEnd("\", "/")
  $resolvedRoot = [System.IO.Path]::GetFullPath($Root).TrimEnd("\", "/")
  return $resolved.Equals($resolvedRoot, [System.StringComparison]::OrdinalIgnoreCase) -or
    $resolved.StartsWith($resolvedRoot + "\", [System.StringComparison]::OrdinalIgnoreCase)
}

function Read-Version {
  $manifest = Get-Content -LiteralPath (Join-Path $sourceRoot "CSXS\manifest.xml") -Raw
  $match = [regex]::Match($manifest, 'ExtensionBundleVersion="([^"]+)"')
  if (!$match.Success) { throw "ExtensionBundleVersion is missing from CSXS manifest.xml" }
  return $match.Groups[1].Value
}

function Get-PowerShellRunner {
  $command = Get-Command "powershell.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) { return $command.Source }
  $command = Get-Command "pwsh.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) { return $command.Source }
  throw "PowerShell was not found."
}

function Test-RuntimeManifest {
  param([string] $Root)
  $manifestPath = Join-Path $Root "manifest.json"
  if (!(Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "Offline runtime manifest is missing: $manifestPath" }
  $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
  if ([int]$manifest.schemaVersion -ne 1 -or !$manifest.packId -or !$manifest.files) {
    throw "Offline runtime manifest is invalid: $manifestPath"
  }

  $entries = @($manifest.files)
  $actualFiles = @(Get-ChildItem -LiteralPath $Root -Recurse -File | Where-Object { $_.Name -ne "manifest.json" })
  if ($actualFiles.Count -ne $entries.Count) {
    throw "Runtime manifest file count mismatch. Manifest=$($entries.Count), actual=$($actualFiles.Count)"
  }

  Write-Step "Verifying $($entries.Count) runtime files against manifest size and SHA-256."
  $verified = 0
  foreach ($entry in $entries) {
    $relativePath = ([string]$entry.path).Replace("/", "\")
    $filePath = [System.IO.Path]::GetFullPath((Join-Path $Root $relativePath))
    if (!(Test-InsideRoot -Path $filePath -Root $Root)) { throw "Runtime manifest path escaped the pack: $($entry.path)" }
    if (!(Test-Path -LiteralPath $filePath -PathType Leaf)) { throw "Runtime manifest file is missing: $($entry.path)" }
    $file = Get-Item -LiteralPath $filePath
    if ([int64]$file.Length -ne [int64]$entry.bytes) { throw "Runtime manifest size mismatch: $($entry.path)" }
    $hash = (Get-FileHash -LiteralPath $filePath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($hash -ne ([string]$entry.sha256).ToLowerInvariant()) { throw "Runtime manifest SHA-256 mismatch: $($entry.path)" }
    $verified += 1
    if (($verified % 1000) -eq 0) { Write-Step "Verified $verified / $($entries.Count) runtime files" }
  }
  return $manifest
}

function New-InstallerZip {
  param([System.IO.FileInfo[]] $Files, [string] $Destination)
  Add-Type -AssemblyName System.IO.Compression
  if (Test-Path -LiteralPath $Destination) { Remove-Item -LiteralPath $Destination -Force }
  $stream = [System.IO.File]::Open($Destination, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
  $archive = New-Object System.IO.Compression.ZipArchive($stream, [System.IO.Compression.ZipArchiveMode]::Create, $false)
  try {
    foreach ($file in $Files) {
      Write-Step "Adding installer part to ZIP: $($file.Name)"
      $entry = $archive.CreateEntry($file.Name, [System.IO.Compression.CompressionLevel]::NoCompression)
      $input = [System.IO.File]::OpenRead($file.FullName)
      $output = $entry.Open()
      try { $input.CopyTo($output, 4194304) } finally { $output.Dispose(); $input.Dispose() }
    }
  } finally {
    $archive.Dispose()
    $stream.Dispose()
  }
}

if (!(Test-InsideRoot -Path $outputPath -Root $distRoot) -or !(Test-InsideRoot -Path $packPath -Root $distRoot)) {
  throw "All generated and runtime-pack paths must stay inside dist."
}
if ($DiskSliceSizeBytes -lt 262144) { throw "DiskSliceSizeBytes must be at least 262144." }
$version = if ($Version) { $Version } else { Read-Version }
if ($version -ne (Read-Version)) { throw "Requested version $version does not match CSXS manifest version $(Read-Version)." }

$runtimeManifest = if ($SkipRuntimeManifestVerification) {
  Get-Content -LiteralPath (Join-Path $packPath "manifest.json") -Raw | ConvertFrom-Json
} else {
  Test-RuntimeManifest -Root $packPath
}

Write-Step "Building Inno DiskSpanning installer set with $DiskSliceSizeBytes-byte slices."
& (Get-PowerShellRunner) -NoProfile -ExecutionPolicy Bypass -File (Join-Path $sourceRoot "build-windows-installer.ps1") `
  -OutputRoot $installerSetRoot `
  -Version $version `
  -BundledRuntimeRoot $packPath `
  -DiskSpanning `
  -DiskSliceSizeBytes $DiskSliceSizeBytes `
  -NoPackageZip
if ($LASTEXITCODE -ne 0) { throw "Split offline installer build failed with exit code $LASTEXITCODE" }

$setupName = "TF-agent-$version-offline-setup.exe"
$setupPath = Join-Path $installerSetRoot $setupName
$parts = @(Get-ChildItem -LiteralPath $installerSetRoot -File | Where-Object {
  $_.Name -eq $setupName -or $_.Name -like "TF-agent-$version-offline-setup-*.bin"
} | Sort-Object Name)
$bins = @($parts | Where-Object { $_.Extension -ieq ".bin" })
if (!(Test-Path -LiteralPath $setupPath -PathType Leaf) -or $bins.Count -lt 1) {
  throw "Inno did not create the expected setup EXE and BIN slices."
}
foreach ($bin in $bins) {
  if ($bin.Length -gt $DiskSliceSizeBytes) { throw "Installer slice exceeds DiskSliceSizeBytes: $($bin.Name)" }
}

$zipName = "TF-agent-$version-offline-setup.zip"
$stagedZip = Join-Path $installerSetRoot $zipName
New-InstallerZip -Files $parts -Destination $stagedZip

$zipStream = [System.IO.File]::OpenRead($stagedZip)
$zipArchive = New-Object System.IO.Compression.ZipArchive($zipStream, [System.IO.Compression.ZipArchiveMode]::Read, $false)
try {
  if ($zipArchive.Entries.Count -ne $parts.Count) { throw "Installer ZIP entry count mismatch." }
  foreach ($part in $parts) {
    $entry = $zipArchive.GetEntry($part.Name)
    if (!$entry -or [int64]$entry.Length -ne [int64]$part.Length) { throw "Installer ZIP entry mismatch: $($part.Name)" }
  }
} finally {
  $zipArchive.Dispose()
  $zipStream.Dispose()
}

$partEvidence = @($parts | ForEach-Object {
  [ordered]@{
    name = $_.Name
    bytes = [int64]$_.Length
    sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  }
})
$zipEvidence = [ordered]@{
  schemaVersion = 1
  version = $version
  runtimePackId = [string]$runtimeManifest.packId
  runtimeInstalledBytes = [int64]$runtimeManifest.installedBytes
  diskSliceSizeBytes = $DiskSliceSizeBytes
  parts = $partEvidence
  zip = [ordered]@{
    name = $zipName
    bytes = [int64](Get-Item -LiteralPath $stagedZip).Length
    sha256 = (Get-FileHash -LiteralPath $stagedZip -Algorithm SHA256).Hash.ToLowerInvariant()
  }
}
$zipEvidence | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $installerSetRoot "installer-set-manifest.json") -Encoding UTF8

if (Test-Path -LiteralPath $outputPath -PathType Container) {
  Get-ChildItem -LiteralPath $outputPath -Force | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }
} else {
  New-Item -ItemType Directory -Force -Path $outputPath | Out-Null
}
$releaseZip = Join-Path $outputPath $zipName
Move-Item -LiteralPath $stagedZip -Destination $releaseZip
Write-Step "Offline installer ZIP: $releaseZip"
Write-Step "ZIP contents: setup EXE + $($bins.Count) BIN slices ($($parts.Count) files total)"
