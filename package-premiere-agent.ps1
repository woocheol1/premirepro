[CmdletBinding()]
param(
  [string] $OutputRoot = "dist",
  [string] $Version = "",
  [string] $NativeEffectPath = "dist\internal\native\TFZoomEffect.prm",
  [switch] $NoZip,
  [switch] $SkipVerify
)

$ErrorActionPreference = "Stop"

$sourceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceRoot = [System.IO.Path]::GetFullPath($sourceRoot)
$outputRootPath = if ([System.IO.Path]::IsPathRooted($OutputRoot)) {
  [System.IO.Path]::GetFullPath($OutputRoot)
} else {
  [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $OutputRoot))
}

$requiredEntries = @(
  "bridge\server.js",
  "bridge\codex-premiere-actions.schema.json",
  "bridge\license\license-backend.js",
  "bridge\license\license-config.js",
  "bridge\license\license-errors.js",
  "bridge\license\license-manager.js",
  "bridge\license\license-routes.js",
  "bridge\license\license-state.js",
  "bridge\license\license-store.js",
  "CSXS\manifest.xml",
  "after-effects",
  "client",
  "client\codex-adapter.js",
  "client\timeline-inventory-model.js",
  "host\index.jsx",
  "install-premiere-agent.ps1",
  "setup-tf-agent.ps1",
  "install-bundled-runtime.ps1",
  "runtime-common.ps1",
  "runtime-lock.json",
  "install-ffmpeg.ps1",
  "install-whisperx.ps1",
  "install-supertone3-tts.ps1",
  "install-cloud-tts.ps1",
  "install-background-removal.ps1",
  "remove-tf-agent-runtime.ps1",
  "client\tts-provider-worker",
  "verify-premiere-agent-package.ps1",
  "README.md",
  "docs\INSTALL-MANUAL-KO.md",
  "docs\INSTALL-MANUAL-MAC-KO.md",
  "docs\DISTRIBUTION_GUIDE.md"
)

$excludedEntries = @(
  ".git",
  "node_modules",
  "after-effects-backup",
  "tests",
  "harnesses",
  "dist"
)

function Write-Step {
  param([string] $Message)
  Write-Host "[TF agent package] $Message"
}

function Resolve-FullPath {
  param([string] $Path)
  return [System.IO.Path]::GetFullPath($Path)
}

function Test-IsPathInside {
  param(
    [string] $Path,
    [string] $Root
  )

  $resolvedPath = (Resolve-FullPath $Path).TrimEnd("\", "/")
  $resolvedRoot = (Resolve-FullPath $Root).TrimEnd("\", "/")
  return $resolvedPath.Equals($resolvedRoot, [System.StringComparison]::OrdinalIgnoreCase) -or
    $resolvedPath.StartsWith($resolvedRoot + "\", [System.StringComparison]::OrdinalIgnoreCase)
}

function Assert-RequiredEntries {
  foreach ($entry in $requiredEntries) {
    $fullPath = Join-Path $sourceRoot $entry
    if (!(Test-Path -LiteralPath $fullPath)) {
      throw "Required package entry is missing: $entry"
    }
  }
  $resolvedNativeEffectPath = if ([System.IO.Path]::IsPathRooted($NativeEffectPath)) {
    [System.IO.Path]::GetFullPath($NativeEffectPath)
  } else {
    [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $NativeEffectPath))
  }
  if (!(Test-Path -LiteralPath $resolvedNativeEffectPath -PathType Leaf)) {
    throw "Compiled native zoom effect is missing: $resolvedNativeEffectPath. Run build-native-zoom-effect.ps1 first."
  }
}

function Copy-NativeEffect {
  param([string] $PackageRoot)

  $resolvedNativeEffectPath = if ([System.IO.Path]::IsPathRooted($NativeEffectPath)) {
    [System.IO.Path]::GetFullPath($NativeEffectPath)
  } else {
    [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $NativeEffectPath))
  }
  $nativeDestination = Join-Path $PackageRoot "native\TFZoomEffect.prm"
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $nativeDestination) | Out-Null
  Copy-Item -LiteralPath $resolvedNativeEffectPath -Destination $nativeDestination -Force
}

function Read-ManifestVersion {
  $manifestPath = Join-Path $sourceRoot "CSXS\manifest.xml"
  $manifestText = Get-Content -LiteralPath $manifestPath -Raw
  $match = [regex]::Match($manifestText, 'ExtensionBundleVersion="([^"]+)"')
  if ($match.Success -and $match.Groups[1].Value) {
    return $match.Groups[1].Value
  }
  return "0.0.0"
}

function New-PackageName {
  $baseVersion = if ($Version) { $Version } else { Read-ManifestVersion }
  $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
  return "TF-agent-$baseVersion-$stamp"
}

function Copy-PackageEntry {
  param(
    [string] $Entry,
    [string] $PackageRoot
  )

  $sourcePath = Join-Path $sourceRoot $Entry
  $destinationPath = Join-Path $PackageRoot $Entry
  $sourceItem = Get-Item -LiteralPath $sourcePath
  if ($sourceItem.PSIsContainer -and (Test-Path -LiteralPath $destinationPath -PathType Container)) {
    return
  }
  $destinationParent = Split-Path -Parent $destinationPath
  if ($destinationParent -and !(Test-Path -LiteralPath $destinationParent)) {
    New-Item -ItemType Directory -Force -Path $destinationParent | Out-Null
  }
  Copy-Item -LiteralPath $sourcePath -Destination $destinationPath -Recurse -Force
}

function Remove-DevelopmentArtifacts {
  param([string] $PackageRoot)

  $blockedDirectoryNames = @("__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache")
  $blockedFileNames = @(".DS_Store", "Thumbs.db")
  $blockedExtensions = @(".pyc", ".pyo", ".log", ".tmp", ".bak")

  $directories = @(Get-ChildItem -LiteralPath $PackageRoot -Recurse -Directory -Force -ErrorAction Stop | Where-Object {
    $_.Name -in $blockedDirectoryNames
  } | Sort-Object { $_.FullName.Length } -Descending)

  foreach ($directory in $directories) {
    if (!(Test-IsPathInside -Path $directory.FullName -Root $PackageRoot)) {
      throw "Refusing to remove development directory outside package root: $($directory.FullName)"
    }
    Remove-Item -LiteralPath $directory.FullName -Recurse -Force
  }

  $files = @(Get-ChildItem -LiteralPath $PackageRoot -Recurse -File -Force -ErrorAction Stop | Where-Object {
    $_.Name -in $blockedFileNames -or $_.Extension.ToLowerInvariant() -in $blockedExtensions
  })

  foreach ($file in $files) {
    if (!(Test-IsPathInside -Path $file.FullName -Root $PackageRoot)) {
      throw "Refusing to remove development file outside package root: $($file.FullName)"
    }
    Remove-Item -LiteralPath $file.FullName -Force
  }
}

function Assert-ExcludedEntriesAbsent {
  param([string] $PackageRoot)

  foreach ($entry in $excludedEntries) {
    $blockedPath = Join-Path $PackageRoot $entry
    if (Test-Path -LiteralPath $blockedPath) {
      throw "Development-only entry was copied into the package: $entry"
    }
  }
}

function Get-PowerShellRunner {
  $windowsPowerShell = Get-Command "powershell.exe" -ErrorAction SilentlyContinue
  if ($windowsPowerShell) {
    return $windowsPowerShell.Source
  }

  $powerShellCore = Get-Command "pwsh" -ErrorAction SilentlyContinue
  if ($powerShellCore) {
    return $powerShellCore.Source
  }

  throw "PowerShell runner was not found. Install Windows PowerShell or PowerShell 7."
}

Assert-RequiredEntries

if (!(Test-IsPathInside -Path $outputRootPath -Root $sourceRoot)) {
  throw "OutputRoot must be inside the TF agent workspace: $outputRootPath"
}

New-Item -ItemType Directory -Force -Path $outputRootPath | Out-Null
$packageName = New-PackageName
$packageRoot = Join-Path $outputRootPath $packageName

if (Test-Path -LiteralPath $packageRoot) {
  if (!(Test-IsPathInside -Path $packageRoot -Root $outputRootPath)) {
    throw "Refusing to remove unexpected package path: $packageRoot"
  }
  Remove-Item -LiteralPath $packageRoot -Recurse -Force
}

New-Item -ItemType Directory -Force -Path $packageRoot | Out-Null

foreach ($entry in $requiredEntries) {
  Copy-PackageEntry -Entry $entry -PackageRoot $packageRoot
}
Copy-NativeEffect -PackageRoot $packageRoot

Remove-DevelopmentArtifacts -PackageRoot $packageRoot
Assert-ExcludedEntriesAbsent -PackageRoot $packageRoot

$verifyScript = Join-Path $sourceRoot "verify-premiere-agent-package.ps1"
if (!$SkipVerify) {
  Write-Step "Verifying package folder."
  $powershellRunner = Get-PowerShellRunner
  & $powershellRunner -NoProfile -ExecutionPolicy Bypass -File $verifyScript -PackagePath $packageRoot
  if ($LASTEXITCODE -ne 0) {
    throw "Package folder verification failed with exit code $LASTEXITCODE"
  }
}

$zipPath = ""
if (!$NoZip) {
  $zipPath = Join-Path $outputRootPath ($packageName + ".zip")
  if (Test-Path -LiteralPath $zipPath) {
    Remove-Item -LiteralPath $zipPath -Force
  }
  Compress-Archive -Path (Join-Path $packageRoot "*") -DestinationPath $zipPath -Force
  if (!$SkipVerify) {
    Write-Step "Verifying package zip."
    $powershellRunner = Get-PowerShellRunner
    & $powershellRunner -NoProfile -ExecutionPolicy Bypass -File $verifyScript -PackagePath $zipPath
    if ($LASTEXITCODE -ne 0) {
      throw "Package zip verification failed with exit code $LASTEXITCODE"
    }
  }
}

Write-Step "Package folder: $packageRoot"
if ($zipPath) {
  Write-Step "Package zip: $zipPath"
}
