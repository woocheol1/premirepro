[CmdletBinding()]
param(
  [ValidateSet("Status", "Install")][string] $Mode = "Install",
  [switch] $NoDownload,
  [switch] $Force
)

$ErrorActionPreference = "Stop"
$commonPath = Join-Path $PSScriptRoot "runtime-common.ps1"
if (!(Test-Path -LiteralPath $commonPath -PathType Leaf)) { throw "runtime-common.ps1 is missing: $commonPath" }
. $commonPath

function Write-FfmpegStep {
  param([string] $Message)
  Write-Host "[TF agent FFmpeg] $Message"
}

function Test-FfmpegReady {
  $ffmpeg = Find-TFAgentFfmpeg
  if (!$ffmpeg -or !(Test-Path -LiteralPath $ffmpeg -PathType Leaf)) { return $false }
  try {
    & $ffmpeg -version *> $null
    return $LASTEXITCODE -eq 0
  } catch { return $false }
}

if ((Test-FfmpegReady) -and !$Force) {
  $readyPath = Find-TFAgentFfmpeg
  Write-FfmpegStep "READY: $readyPath"
  Set-TFAgentComponentState -Name "ffmpeg" -Ready $true -Version ([string] (Get-TFAgentRuntimeLock).ffmpeg.version) -Command $readyPath -Detail "Shared FFmpeg is ready." | Out-Null
  exit 0
}
if ($Mode -eq "Status") {
  Write-FfmpegStep "MISSING: run .\install-ffmpeg.ps1 -Mode Install"
  exit 1
}

$mutex = $null
try {
  $mutex = Enter-TFAgentRuntimeMutation -TimeoutSeconds 30 -Name "ffmpeg"
  if ((Test-FfmpegReady) -and !$Force) {
    Write-FfmpegStep "READY: another setup completed FFmpeg while this process waited."
    exit 0
  }
  $runtimeLock = Get-TFAgentRuntimeLock
  $ffmpegLock = $runtimeLock.ffmpeg
  $root = Get-TFAgentFfmpegRoot
  $versionRoot = Join-Path $root ([string] $ffmpegLock.version)
  $downloadRoot = Join-Path (Get-TFAgentCacheRoot -Name "downloads") "ffmpeg"
  $archiveName = "ffmpeg-$($ffmpegLock.version)-essentials_build.zip"
  $archivePath = Join-Path $downloadRoot $archiveName
  $packRoot = Get-TFAgentRuntimePackRoot
  $packArchive = if ($packRoot) { Join-Path $packRoot ("ffmpeg\" + $archiveName) } else { "" }
  New-Item -ItemType Directory -Force -Path $downloadRoot | Out-Null
  if ($packArchive -and (Test-Path -LiteralPath $packArchive -PathType Leaf)) {
    Write-FfmpegStep "Using local runtime pack: $packArchive"
    Copy-Item -LiteralPath $packArchive -Destination $archivePath -Force
  } elseif (!$NoDownload) {
    Write-FfmpegStep "Downloading pinned FFmpeg $($ffmpegLock.version)."
    Invoke-TFAgentDownload -Url ([string] $ffmpegLock.url) -Destination $archivePath
  } elseif (!(Test-Path -LiteralPath $archivePath -PathType Leaf)) {
    throw "Pinned FFmpeg archive is missing and downloads are disabled."
  }
  Test-TFAgentSha256 -Path $archivePath -Expected ([string] $ffmpegLock.sha256)

  $staging = Join-Path $root (".staging-" + [Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Force -Path $staging | Out-Null
  try {
    Write-FfmpegStep "Extracting verified FFmpeg archive."
    Expand-Archive -LiteralPath $archivePath -DestinationPath $staging -Force
    $candidate = Get-ChildItem -LiteralPath $staging -Recurse -File | Where-Object { $_.Name -ieq "ffmpeg.exe" } | Select-Object -First 1
    if (!$candidate) { throw "FFmpeg archive was extracted, but ffmpeg.exe was not found." }
    & $candidate.FullName -version *> $null
    if ($LASTEXITCODE -ne 0) { throw "Extracted ffmpeg.exe failed its version check." }
    if (Test-Path -LiteralPath $versionRoot) { Remove-Item -LiteralPath $versionRoot -Recurse -Force }
    Move-Item -LiteralPath $staging -Destination $versionRoot
  } finally {
    if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
  }
  $ffmpeg = Find-TFAgentFfmpeg
  if (!$ffmpeg) { throw "FFmpeg installation completed, but the managed executable was not resolved." }
  Set-TFAgentComponentState -Name "ffmpeg" -Ready $true -Version ([string] $ffmpegLock.version) -Command $ffmpeg -Detail "Shared FFmpeg is ready for all panel features." | Out-Null
  Write-FfmpegStep "READY: $ffmpeg"
} catch {
  try { Set-TFAgentComponentState -Name "ffmpeg" -Ready $false -Detail $_.Exception.Message | Out-Null } catch {}
  Write-FfmpegStep ("FAILED: " + $_.Exception.Message)
  exit 1
} finally {
  Exit-TFAgentRuntimeMutation -Mutex $mutex
}
