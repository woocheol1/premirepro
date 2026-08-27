[CmdletBinding()]
param(
  [string] $OutputRoot = "dist\release",
  [string] $Version = "",
  [string] $BundledRuntimeRoot = "",
  [switch] $DiskSpanning,
  [int64] $DiskSliceSizeBytes = 2100000000,
  [switch] $SkipPackageVerify,
  [switch] $NoPackageZip
)

$ErrorActionPreference = "Stop"

$sourceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceRoot = [System.IO.Path]::GetFullPath($sourceRoot)
$outputRootPath = if ([System.IO.Path]::IsPathRooted($OutputRoot)) {
  [System.IO.Path]::GetFullPath($OutputRoot)
} else {
  [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $OutputRoot))
}
$stagingRoot = Join-Path $sourceRoot "dist\windows-installer-staging"
$distRoot = Join-Path $sourceRoot "dist"
$nativeEffectPath = Join-Path $sourceRoot "dist\internal\native\TFZoomEffect.prm"
$innoScript = Join-Path $sourceRoot "installer\TF-agent.iss"
$bundledRuntimePath = if ($BundledRuntimeRoot) {
  if ([System.IO.Path]::IsPathRooted($BundledRuntimeRoot)) {
    [System.IO.Path]::GetFullPath($BundledRuntimeRoot)
  } else {
    [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $BundledRuntimeRoot))
  }
} else { "" }

function Write-Step {
  param([string] $Message)
  Write-Host "[TF agent installer] $Message"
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

function Read-ManifestVersion {
  $manifestPath = Join-Path $sourceRoot "CSXS\manifest.xml"
  $manifestText = Get-Content -LiteralPath $manifestPath -Raw
  $match = [regex]::Match($manifestText, 'ExtensionBundleVersion="([^"]+)"')
  if ($match.Success -and $match.Groups[1].Value) {
    return $match.Groups[1].Value
  }
  return "0.0.0"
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

function Get-InnoCompiler {
  $candidates = New-Object System.Collections.Generic.List[string]
  if ($env:INNO_SETUP_ISCC) {
    $candidates.Add($env:INNO_SETUP_ISCC)
  }

  $pathCommand = Get-Command "iscc.exe" -ErrorAction SilentlyContinue
  if ($pathCommand) {
    $candidates.Add($pathCommand.Source)
  }

  $programFiles = [Environment]::GetFolderPath("ProgramFiles")
  $programFilesX86 = [Environment]::GetEnvironmentVariable("ProgramFiles(x86)")
  $localAppData = [Environment]::GetFolderPath("LocalApplicationData")
  foreach ($root in @($programFiles, $programFilesX86, $localAppData)) {
    if (!$root) {
      continue
    }
    $candidates.Add((Join-Path $root "Inno Setup 7\ISCC.exe"))
    $candidates.Add((Join-Path $root "Inno Setup 6\ISCC.exe"))
  }
  if ($localAppData) {
    $candidates.Add((Join-Path $localAppData "Programs\Inno Setup 7\ISCC.exe"))
    $candidates.Add((Join-Path $localAppData "Programs\Inno Setup 6\ISCC.exe"))
  }

  foreach ($candidate in $candidates | Select-Object -Unique) {
    if ($candidate -and (Test-Path -LiteralPath $candidate -PathType Leaf)) {
      return [System.IO.Path]::GetFullPath($candidate)
    }
  }

  throw "Inno Setup compiler was not found. Install Inno Setup 6/7, add iscc.exe to PATH, or set INNO_SETUP_ISCC to the full ISCC.exe path."
}

function Get-NewestPackageRoot {
  param([string] $PackageVersion)

  $pattern = "TF-agent-$PackageVersion-*"
  $packageRoot = Get-ChildItem -LiteralPath $stagingRoot -Directory -Filter $pattern -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTimeUtc -Descending |
    Select-Object -First 1
  if (!$packageRoot) {
    throw "Packaged payload folder was not created under $stagingRoot."
  }
  return $packageRoot.FullName
}

if (!(Test-Path -LiteralPath $innoScript -PathType Leaf)) {
  throw "Inno Setup script is missing: $innoScript"
}

if (!(Test-IsPathInside -Path $outputRootPath -Root $distRoot)) {
  throw "OutputRoot must be inside the TF agent dist root: $outputRootPath"
}
if (!(Test-Path -LiteralPath $nativeEffectPath -PathType Leaf)) {
  throw "Compiled native zoom effect is missing: $nativeEffectPath. Run build-native-zoom-effect.ps1 first."
}
if ($DiskSpanning) {
  if (!$bundledRuntimePath -or !(Test-Path -LiteralPath (Join-Path $bundledRuntimePath "manifest.json") -PathType Leaf)) {
    throw "DiskSpanning requires a bundled runtime pack with manifest.json."
  }
  if (!(Test-IsPathInside -Path $bundledRuntimePath -Root $distRoot)) {
    throw "BundledRuntimeRoot must stay inside the TF agent dist root: $bundledRuntimePath"
  }
  if ($DiskSliceSizeBytes -lt 262144) {
    throw "DiskSliceSizeBytes must be at least 262144."
  }
}

$manifestVersion = Read-ManifestVersion
if ($Version -and $Version -ne $manifestVersion) {
  throw "Requested installer version $Version does not match manifest version $manifestVersion."
}
$packageVersion = $manifestVersion
$packageScript = Join-Path $sourceRoot "package-premiere-agent.ps1"
$verifyScript = Join-Path $sourceRoot "verify-premiere-agent-package.ps1"
$powershellRunner = Get-PowerShellRunner

foreach ($generatedRoot in @($stagingRoot, $outputRootPath)) {
  if (!(Test-IsPathInside -Path $generatedRoot -Root $distRoot)) {
    throw "Generated artifact root escaped the dist directory: $generatedRoot"
  }
  if (Test-Path -LiteralPath $generatedRoot -PathType Container) {
    Get-ChildItem -LiteralPath $generatedRoot -Force | ForEach-Object {
      Remove-Item -LiteralPath $_.FullName -Recurse -Force
    }
  }
  New-Item -ItemType Directory -Force -Path $generatedRoot | Out-Null
}

Write-Step "Creating verified payload package."
$packageArgs = @(
  "-NoProfile",
  "-ExecutionPolicy",
  "Bypass",
  "-File",
  $packageScript,
  "-OutputRoot",
  $stagingRoot,
  "-Version",
  $packageVersion,
  "-NativeEffectPath",
  $nativeEffectPath
)
if ($NoPackageZip) {
  $packageArgs += "-NoZip"
}
if ($SkipPackageVerify) {
  $packageArgs += "-SkipVerify"
}
& $powershellRunner @packageArgs
if ($LASTEXITCODE -ne 0) {
  throw "Payload package creation failed with exit code $LASTEXITCODE"
}

$packageRoot = Get-NewestPackageRoot -PackageVersion $packageVersion
if (!$SkipPackageVerify) {
  Write-Step "Verifying installer payload."
  & $powershellRunner -NoProfile -ExecutionPolicy Bypass -File $verifyScript -PackagePath $packageRoot
  if ($LASTEXITCODE -ne 0) {
    throw "Installer payload verification failed with exit code $LASTEXITCODE"
  }
}

$iscc = Get-InnoCompiler
Write-Step "Using Inno Setup compiler: $iscc"
$outputBaseFilename = "TF-agent-$packageVersion-setup"
if ($DiskSpanning) { $outputBaseFilename = "TF-agent-$packageVersion-offline-setup" }
$isccArgs = @(
  "/Qp",
  "/DSourceDir=$packageRoot",
  "/DAppVersion=$packageVersion",
  "/DOutputDir=$outputRootPath",
  "/DOutputBaseFilename=$outputBaseFilename",
  $innoScript
)
if ($bundledRuntimePath) {
  $isccArgs = @(
    "/DBundledRuntimeDir=$bundledRuntimePath",
    "/DEnableDiskSpanning=1",
    "/DDiskSliceSize=$DiskSliceSizeBytes"
  ) + $isccArgs
}
& $iscc @isccArgs
if ($LASTEXITCODE -ne 0) {
  throw "Inno Setup compiler failed with exit code $LASTEXITCODE"
}

$installerPath = Join-Path $outputRootPath ($outputBaseFilename + ".exe")
if (!(Test-Path -LiteralPath $installerPath -PathType Leaf)) {
  throw "Expected setup installer was not created: $installerPath"
}
Write-Step "Windows setup installer: $installerPath"

if (Test-Path -LiteralPath $stagingRoot -PathType Container) {
  Remove-Item -LiteralPath $stagingRoot -Recurse -Force
}
