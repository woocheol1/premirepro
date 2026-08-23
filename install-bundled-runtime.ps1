[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string] $PackRoot
)

$ErrorActionPreference = "Stop"

function Write-Step {
  param([string] $Message)
  Write-Host "[TF agent bundled runtime] $Message"
}

function Test-InsideRoot {
  param([string] $Path, [string] $Root)
  $resolved = [System.IO.Path]::GetFullPath($Path).TrimEnd("\", "/")
  $resolvedRoot = [System.IO.Path]::GetFullPath($Root).TrimEnd("\", "/")
  return $resolved.StartsWith($resolvedRoot + "\", [System.StringComparison]::OrdinalIgnoreCase)
}

function Copy-RuntimeTree {
  param([string] $Source, [string] $Destination, [string] $Label)
  if (!(Test-Path -LiteralPath $Source -PathType Container)) { throw "$Label source is missing: $Source" }
  Write-Step "Installing $Label to $Destination"
  New-Item -ItemType Directory -Force -Path $Destination | Out-Null
  & robocopy.exe $Source $Destination /E /COPY:DAT /DCOPY:DAT /R:1 /W:1 /NFL /NDL /NP
  if ($LASTEXITCODE -gt 7) { throw "$Label copy failed with robocopy exit code $LASTEXITCODE" }
}

$resolvedPack = [System.IO.Path]::GetFullPath($PackRoot)
$manifestPath = Join-Path $resolvedPack "manifest.json"
if (!(Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "Bundled runtime manifest is missing: $manifestPath" }
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ([int]$manifest.schemaVersion -ne 1 -or !$manifest.packId -or !$manifest.files) { throw "Bundled runtime manifest is invalid: $manifestPath" }

Write-Step "Verifying $($manifest.files.Count) bundled files before installation."
$verified = 0
foreach ($entry in $manifest.files) {
  $source = Join-Path $resolvedPack ([string]$entry.path).Replace("/", "\")
  if (!(Test-InsideRoot -Path $source -Root $resolvedPack)) { throw "Manifest path escaped the runtime pack: $($entry.path)" }
  if (!(Test-Path -LiteralPath $source -PathType Leaf)) { throw "Bundled runtime file is missing: $($entry.path)" }
  $item = Get-Item -LiteralPath $source
  if ([int64]$item.Length -ne [int64]$entry.bytes) { throw "Bundled runtime size mismatch: $($entry.path)" }
  $hash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($hash -ne ([string]$entry.sha256).ToLowerInvariant()) { throw "Bundled runtime hash mismatch: $($entry.path)" }
  $verified += 1
  if (($verified % 1000) -eq 0) { Write-Step "Verified $verified / $($manifest.files.Count) files" }
}

$localData = [Environment]::GetFolderPath("LocalApplicationData")
if (!$localData) { throw "LOCALAPPDATA is unavailable for bundled runtime installation." }
$runtimeSource = Join-Path $resolvedPack "runtime-root\TFAgent"
$programSource = Join-Path $resolvedPack "runtime-root\Programs\OpenAI\Codex"
$tfAgentRoot = Join-Path $localData "TFAgent"
$codexRoot = Join-Path $localData "Programs\OpenAI\Codex"

foreach ($directory in @("runtime", "models", "tools", "tts")) {
  $source = Join-Path $runtimeSource $directory
  if (Test-Path -LiteralPath $source -PathType Container) {
    Copy-RuntimeTree -Source $source -Destination (Join-Path $tfAgentRoot $directory) -Label $directory
  }
}
Copy-RuntimeTree -Source $programSource -Destination $codexRoot -Label "standalone Codex CLI"

$stateRoot = Join-Path $tfAgentRoot "state"
New-Item -ItemType Directory -Force -Path $stateRoot | Out-Null
$state = [ordered]@{
  schemaVersion = 1
  version = [string]$manifest.version
  packId = [string]$manifest.packId
  installedUtc = [DateTime]::UtcNow.ToString("o")
  installedBytes = [int64]$manifest.installedBytes
}
$state | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stateRoot "bundled-runtime.json") -Encoding UTF8
Write-Step "Bundled runtime installation complete: $($manifest.packId)"
