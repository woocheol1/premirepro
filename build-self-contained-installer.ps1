[CmdletBinding()]
param(
  [string] $OutputRoot = "dist\release",
  [string] $RuntimePackRoot = "dist\internal\self-contained-runtime-pack",
  [string] $Version = "",
  [switch] $SkipRuntimePackBuild
)

$ErrorActionPreference = "Stop"

$sourceRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$distRoot = Join-Path $sourceRoot "dist"
$outputPath = [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $OutputRoot))
$packPath = [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $RuntimePackRoot))
$internalRoot = Join-Path $distRoot "internal\self-contained-build"
$coreRoot = Join-Path $internalRoot "core"
$payloadZip = Join-Path $internalRoot "self-contained-payload.zip"
$bootstrapExe = Join-Path $internalRoot "TF-agent-bootstrap.exe"
$bootstrapSource = Join-Path $sourceRoot "installer\self-contained-bootstrap.cs"

function Write-Step {
  param([string] $Message)
  Write-Host "[TF agent self-contained installer] $Message"
}

function Test-InsideDist {
  param([string] $Path)
  $resolved = [System.IO.Path]::GetFullPath($Path).TrimEnd("\", "/")
  $root = [System.IO.Path]::GetFullPath($distRoot).TrimEnd("\", "/")
  return $resolved.StartsWith($root + "\", [System.StringComparison]::OrdinalIgnoreCase)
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

function Compile-Bootstrap {
  $framework = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
  $csc = Join-Path $framework "csc.exe"
  if (!(Test-Path -LiteralPath $csc -PathType Leaf)) { throw "64-bit .NET Framework C# compiler is missing: $csc" }
  $arguments = @(
    "/nologo",
    "/target:winexe",
    "/optimize+",
    "/platform:anycpu",
    "/out:$bootstrapExe",
    "/reference:$framework\System.IO.Compression.dll",
    "/reference:$framework\System.IO.Compression.FileSystem.dll",
    "/reference:$framework\System.Windows.Forms.dll",
    "/reference:$framework\System.Drawing.dll",
    $bootstrapSource
  )
  & $csc @arguments
  if ($LASTEXITCODE -ne 0) { throw "Self-contained bootstrap compilation failed with exit code $LASTEXITCODE" }
}

function Add-DirectoryToArchive {
  param(
    [System.IO.Compression.ZipArchive] $Archive,
    [string] $Source,
    [string] $Prefix
  )
  $files = @(Get-ChildItem -LiteralPath $Source -Recurse -File)
  $index = 0
  foreach ($file in $files) {
    $relative = $file.FullName.Substring($Source.Length + 1).Replace("\", "/")
    $entryName = if ($Prefix) { $Prefix.TrimEnd("/") + "/" + $relative } else { $relative }
    $entry = $Archive.CreateEntry($entryName, [System.IO.Compression.CompressionLevel]::Optimal)
    $input = [System.IO.File]::OpenRead($file.FullName)
    $output = $entry.Open()
    try { $input.CopyTo($output, 1048576) } finally { $output.Dispose(); $input.Dispose() }
    $index += 1
    if (($index % 500) -eq 0) { Write-Step "Archived $index / $($files.Count) files from $Prefix" }
  }
}

function New-PayloadArchive {
  Add-Type -AssemblyName System.IO.Compression
  if (Test-Path -LiteralPath $payloadZip) { Remove-Item -LiteralPath $payloadZip -Force }
  $stream = [System.IO.File]::Open($payloadZip, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
  $archive = New-Object System.IO.Compression.ZipArchive($stream, [System.IO.Compression.ZipArchiveMode]::Create, $false)
  try {
    $coreInstaller = Get-ChildItem -LiteralPath $coreRoot -File -Filter "TF-agent-*-setup.exe" | Select-Object -First 1
    if (!$coreInstaller) { throw "Core Inno installer was not created under $coreRoot" }
    $entry = $archive.CreateEntry("TF-agent-core-setup.exe", [System.IO.Compression.CompressionLevel]::Optimal)
    $input = [System.IO.File]::OpenRead($coreInstaller.FullName)
    $output = $entry.Open()
    try { $input.CopyTo($output, 1048576) } finally { $output.Dispose(); $input.Dispose() }
    Add-DirectoryToArchive -Archive $archive -Source $packPath -Prefix "optional-runtime-pack"
  } finally {
    $archive.Dispose()
    $stream.Dispose()
  }
}

function Join-BootstrapAndPayload {
  param([string] $Destination)
  $output = [System.IO.File]::Open($Destination, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
  try {
    $bootstrap = [System.IO.File]::OpenRead($bootstrapExe)
    try { $bootstrap.CopyTo($output, 1048576) } finally { $bootstrap.Dispose() }
    $offset = $output.Position
    $payload = [System.IO.File]::OpenRead($payloadZip)
    try { $payload.CopyTo($output, 1048576) } finally { $payload.Dispose() }
    $length = $output.Position - $offset
    $writer = New-Object System.IO.BinaryWriter($output, [System.Text.Encoding]::ASCII, $true)
    try {
      $writer.Write([System.Text.Encoding]::ASCII.GetBytes("TFAPACK1"))
      $writer.Write([int64]$offset)
      $writer.Write([int64]$length)
    } finally { $writer.Dispose() }
  } finally { $output.Dispose() }
}

if (!(Test-InsideDist -Path $outputPath) -or !(Test-InsideDist -Path $packPath)) { throw "All generated paths must stay inside dist." }
$version = if ($Version) { $Version } else { Read-Version }
if (Test-Path -LiteralPath $internalRoot) { Remove-Item -LiteralPath $internalRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $internalRoot, $coreRoot, $outputPath | Out-Null

if (!$SkipRuntimePackBuild) {
  Write-Step "Building the complete offline shared runtime."
  & (Get-PowerShellRunner) -NoProfile -ExecutionPolicy Bypass -File (Join-Path $sourceRoot "build-offline-runtime-pack.ps1") -OutputRoot $RuntimePackRoot -Version $version
  if ($LASTEXITCODE -ne 0) { throw "Offline runtime pack build failed with exit code $LASTEXITCODE" }
}
if (!(Test-Path -LiteralPath (Join-Path $packPath "manifest.json") -PathType Leaf)) { throw "Offline runtime pack manifest is missing: $packPath" }

Write-Step "Building the signed-surface core installer."
& (Get-PowerShellRunner) -NoProfile -ExecutionPolicy Bypass -File (Join-Path $sourceRoot "build-windows-installer.ps1") -OutputRoot $coreRoot -Version $version -NoPackageZip
if ($LASTEXITCODE -ne 0) { throw "Core installer build failed with exit code $LASTEXITCODE" }

Write-Step "Compiling the Zip64 extraction bootstrap."
Compile-Bootstrap
Write-Step "Compressing the core installer and offline runtime."
New-PayloadArchive

Get-ChildItem -LiteralPath $outputPath -Force | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }
$installerPath = Join-Path $outputPath "TF-agent-$version-setup.exe"
Write-Step "Creating single-file setup: $installerPath"
Join-BootstrapAndPayload -Destination $installerPath

$windowsExecutableLimit = ([int64] 4GB) - 1
$installerBytes = (Get-Item -LiteralPath $installerPath).Length
if ($installerBytes -gt $windowsExecutableLimit) {
  [System.IO.File]::Delete($installerPath)
  Remove-Item -LiteralPath $payloadZip -Force
  Remove-Item -LiteralPath $bootstrapExe -Force
  Remove-Item -LiteralPath $coreRoot -Recurse -Force
  throw "Self-contained setup is $installerBytes bytes and exceeds the Windows executable limit of $windowsExecutableLimit bytes. Publish the complete runtime as a separate offline runtime pack or reduce the approved runtime contents."
}

Remove-Item -LiteralPath $payloadZip -Force
Remove-Item -LiteralPath $bootstrapExe -Force
Remove-Item -LiteralPath $coreRoot -Recurse -Force
Write-Step "Self-contained Windows installer: $installerPath"
