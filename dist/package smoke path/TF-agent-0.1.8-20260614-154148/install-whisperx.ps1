[CmdletBinding()]
param(
  [string] $PythonVersion = "3.11",
  [switch] $Force
)

$ErrorActionPreference = "Stop"
$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"
$env:PIP_DISABLE_PIP_VERSION_CHECK = "1"
$env:HF_HUB_DISABLE_SYMLINKS_WARNING = "1"

$isWindows = [System.IO.Path]::DirectorySeparatorChar -eq "\"
$isMac = $false
if (!$isWindows) {
  try {
    $isMac = ((& uname -s 2>$null) -eq "Darwin")
  } catch {
    $isMac = $false
  }
}

function Join-ChildPath {
  param(
    [string] $Root,
    [string[]] $Children
  )
  $path = $Root
  foreach ($child in $Children) {
    $path = Join-Path $path $child
  }
  return $path
}

if ($isWindows) {
  $appRoot = if ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "TFAgent" } else { Join-Path ([Environment]::GetFolderPath("LocalApplicationData")) "TFAgent" }
} elseif ($isMac) {
  $home = if ($env:HOME) { $env:HOME } else { [Environment]::GetFolderPath("UserProfile") }
  $appRoot = Join-ChildPath $home @("Library", "Application Support", "TFAgent")
} else {
  $home = if ($env:HOME) { $env:HOME } else { [Environment]::GetFolderPath("UserProfile") }
  $appRoot = Join-ChildPath $home @(".local", "share", "TFAgent")
}

$managedToolLabel = "TFAgent\tools\subtitle"
$toolsRoot = Join-Path $appRoot "tools"
$toolRoot = Join-ChildPath $toolsRoot @("subtitle")
$pythonToolRoot = Join-ChildPath $toolsRoot @("python")
$venvDir = Join-Path $pythonToolRoot ".venv"
$ffmpegRoot = Join-Path $toolRoot "ffmpeg"
$runnerCmd = if ($isWindows) { Join-Path $toolRoot "whisperx.cmd" } else { Join-Path $toolRoot "whisperx" }
$logPath = Join-Path $toolRoot "install.log"
$cudaTorchPackages = @("torch==2.8.0+cu126", "torchvision==0.23.0+cu126", "torchaudio==2.8.0+cu126")
$venvPython = if ($isWindows) {
  Join-ChildPath $venvDir @("Scripts", "python.exe")
} else {
  Join-ChildPath $venvDir @("bin", "python")
}

New-Item -ItemType Directory -Force -Path $toolRoot | Out-Null
New-Item -ItemType Directory -Force -Path $pythonToolRoot | Out-Null

function Write-Step {
  param([string] $Message)
  $line = "[WhisperX Install] $Message"
  Write-Host $line
  Add-Content -LiteralPath $logPath -Value $line -Encoding UTF8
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
    $resolvedPath.StartsWith($resolvedRoot + "\", [System.StringComparison]::OrdinalIgnoreCase) -or
    $resolvedPath.StartsWith($resolvedRoot + "/", [System.StringComparison]::Ordinal)
}

function Remove-ManagedPath {
  param(
    [string] $Path,
    [string] $Root
  )
  if (!(Test-Path -LiteralPath $Path)) {
    return
  }
  if (!$Root) {
    $Root = $toolRoot
  }
  if (!(Test-IsPathInside -Path $Path -Root $Root)) {
    throw "Refusing to remove path outside managed root: $Path"
  }
  Write-Step "Removing managed path: $Path"
  Remove-Item -LiteralPath $Path -Recurse -Force
}

function Find-CommandPath {
  param([string] $Name)
  $command = Get-Command $Name -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) {
    return $command.Source
  }
  return ""
}

function Invoke-Logged {
  param(
    [string] $FilePath,
    [string[]] $Arguments
  )
  Write-Step ("> " + $FilePath + " " + ($Arguments -join " "))
  $previousErrorActionPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $FilePath @Arguments 2>&1 | ForEach-Object {
      Write-Step ([string] $_)
    }
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
  if ($LASTEXITCODE -ne 0) {
    throw "$FilePath failed with exit code $LASTEXITCODE"
  }
}

function Test-PythonCandidate {
  param(
    [string] $Command,
    [string[]] $PrefixArgs
  )
  $args = @()
  if ($PrefixArgs) {
    $args += $PrefixArgs
  }
  $args += @("-c", "import sys; raise SystemExit(0 if (3,10) <= sys.version_info[:2] < (3,14) else 1)")
  try {
    & $Command @args | Out-Null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

function Find-Python {
  Write-Step "Python checking"
  $candidates = @()
  if ($env:PREMIERE_AGENT_PYTHON) {
    $candidates += [PSCustomObject]@{ Command = $env:PREMIERE_AGENT_PYTHON; Args = @(); Label = $env:PREMIERE_AGENT_PYTHON }
  }
  $py = Find-CommandPath "py"
  if ($py) {
    $candidates += [PSCustomObject]@{ Command = $py; Args = @("-$PythonVersion"); Label = "py -$PythonVersion" }
    $candidates += [PSCustomObject]@{ Command = $py; Args = @("-3"); Label = "py -3" }
  }
  $python = Find-CommandPath "python"
  if ($python) {
    $candidates += [PSCustomObject]@{ Command = $python; Args = @(); Label = $python }
  }
  $python3 = Find-CommandPath "python3"
  if ($python3) {
    $candidates += [PSCustomObject]@{ Command = $python3; Args = @(); Label = $python3 }
  }
  foreach ($candidate in $candidates) {
    if (Test-PythonCandidate -Command $candidate.Command -PrefixArgs $candidate.Args) {
      Write-Step "Python detected: $($candidate.Label)"
      return $candidate
    }
  }
  throw "Python was not found. Install Python 3.10+ first, then run this installer again."
}

function Test-WhisperXInstalled {
  if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
    return $false
  }
  & $venvPython -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('whisperx') else 1)" | Out-Null
  return $LASTEXITCODE -eq 0
}

function Test-CudaPyTorch {
  if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
    return $false
  }
  & $venvPython -c "import torch, sys; sys.exit(0 if torch.cuda.is_available() else 1)" | Out-Null
  return $LASTEXITCODE -eq 0
}

function Test-NvidiaGpu {
  $nvidia = Find-CommandPath "nvidia-smi"
  if (!$nvidia -and $isWindows) {
    $systemCandidate = "C:\Windows\System32\nvidia-smi.exe"
    $programFiles = if ($env:ProgramFiles) { $env:ProgramFiles } else { "C:\Program Files" }
    $programCandidate = Join-Path $programFiles "NVIDIA Corporation\NVSMI\nvidia-smi.exe"
    if (Test-Path -LiteralPath $systemCandidate -PathType Leaf) {
      $nvidia = $systemCandidate
    } elseif (Test-Path -LiteralPath $programCandidate -PathType Leaf) {
      $nvidia = $programCandidate
    }
  }
  if ($nvidia) {
    try {
      & $nvidia --query-gpu=name --format=csv,noheader | Select-Object -First 1 | Out-Null
      if ($LASTEXITCODE -eq 0) {
        return $true
      }
    } catch {}
  }
  if ($isWindows) {
    try {
      $gpu = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match "NVIDIA" } |
        Select-Object -First 1
      return [bool] $gpu
    } catch {
      return $false
    }
  }
  return $false
}

function Test-FfmpegAvailable {
  param([string] $Path)
  $candidate = $Path
  if (!$candidate) {
    $candidate = Find-CommandPath "ffmpeg"
  }
  if (!$candidate) {
    return $false
  }
  try {
    & $candidate -version | Out-Null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

function Get-ManagedFfmpegPath {
  if (!(Test-Path -LiteralPath $ffmpegRoot)) {
    return ""
  }
  $match = Get-ChildItem -LiteralPath $ffmpegRoot -Recurse -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -ieq "ffmpeg.exe" -or $_.Name -eq "ffmpeg" } |
    Select-Object -First 1
  if ($match) {
    return $match.FullName
  }
  return ""
}

function Install-FfmpegWindows {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $zipUrl = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
  $zipPath = Join-Path $ffmpegRoot "ffmpeg-release-essentials.zip"
  $extractRoot = Join-Path $ffmpegRoot "extract"
  New-Item -ItemType Directory -Force -Path $ffmpegRoot | Out-Null
  if (Test-Path -LiteralPath $extractRoot) {
    Remove-ManagedPath -Path $extractRoot
  }
  Write-Step "Downloading FFmpeg from $zipUrl"
  Invoke-WebRequest -Uri $zipUrl -OutFile $zipPath -UseBasicParsing
  Write-Step "Extracting FFmpeg"
  Expand-Archive -LiteralPath $zipPath -DestinationPath $extractRoot -Force
  $ffmpeg = Get-ManagedFfmpegPath
  if (!$ffmpeg -or !(Test-FfmpegAvailable -Path $ffmpeg)) {
    throw "FFmpeg extraction finished, but ffmpeg -version failed."
  }
  Write-Step "FFmpeg ready: $ffmpeg"
  return $ffmpeg
}

function Install-FfmpegMac {
  $brew = Find-CommandPath "brew"
  if (!$brew) {
    throw "FFmpeg is missing and Homebrew was not found. Install Homebrew or FFmpeg, then run this installer again."
  }
  Write-Step "Running brew install ffmpeg"
  Invoke-Logged -FilePath $brew -Arguments @("install", "ffmpeg")
  $ffmpeg = Find-CommandPath "ffmpeg"
  if (!$ffmpeg -or !(Test-FfmpegAvailable -Path $ffmpeg)) {
    throw "brew install ffmpeg finished, but ffmpeg -version failed."
  }
  return $ffmpeg
}

function Ensure-Ffmpeg {
  Write-Step "FFmpeg checking"
  $envPath = if ($env:PREMIERE_AGENT_FFMPEG) { $env:PREMIERE_AGENT_FFMPEG } else { $env:FFMPEG_PATH }
  if ($envPath -and (Test-FfmpegAvailable -Path $envPath)) {
    Write-Step "FFmpeg detected from environment: $envPath"
    return $envPath
  }
  $managed = Get-ManagedFfmpegPath
  if ($managed -and (Test-FfmpegAvailable -Path $managed)) {
    Write-Step "FFmpeg detected in managed tools: $managed"
    return $managed
  }
  $pathFfmpeg = Find-CommandPath "ffmpeg"
  if ($pathFfmpeg -and (Test-FfmpegAvailable -Path $pathFfmpeg)) {
    Write-Step "FFmpeg detected on PATH: $pathFfmpeg"
    return $pathFfmpeg
  }
  if ($isWindows) {
    return (Install-FfmpegWindows)
  }
  return (Install-FfmpegMac)
}

function Write-Runner {
  param([string] $FfmpegPath)
  $ffmpegBin = Split-Path -Parent $FfmpegPath
  $venvBin = Split-Path -Parent $venvPython
  if ($isWindows) {
    $whisperxExe = Join-Path $venvBin "whisperx.exe"
    $content = @"
@echo off
set "PREMIERE_AGENT_FFMPEG=$FfmpegPath"
set "FFMPEG_BINARY=$FfmpegPath"
set "PATH=$ffmpegBin;%PATH%"
if exist "$whisperxExe" (
  "$whisperxExe" %*
) else (
  "$venvPython" -m whisperx %*
)
"@
    Set-Content -LiteralPath $runnerCmd -Value $content -Encoding ASCII
    Write-Step "Runner written: $runnerCmd"
    return $runnerCmd
  }
  $whisperxCli = Join-Path $venvBin "whisperx"
  $content = @"
#!/usr/bin/env sh
export PREMIERE_AGENT_FFMPEG="$FfmpegPath"
export FFMPEG_BINARY="$FfmpegPath"
export PATH="${ffmpegBin}:`$PATH"
if [ -x "$whisperxCli" ]; then
  exec "$whisperxCli" "`$@"
fi
exec "$venvPython" -m whisperx "`$@"
"@
  Set-Content -LiteralPath $runnerCmd -Value $content -Encoding ASCII
  try { chmod +x $runnerCmd } catch {}
  Write-Step "Runner written: $runnerCmd"
  return $runnerCmd
}

function Ensure-CudaPyTorchForWhisperX {
  if (!(Test-NvidiaGpu)) {
    throw "GPU is required for TF agent WhisperX. NVIDIA/CUDA GPU was not detected. Install or update the NVIDIA driver, confirm nvidia-smi works, then run this installer again."
  }
  Write-Step "NVIDIA GPU detected. Installing WhisperX-compatible PyTorch CUDA 12.6 wheels."
  Write-Step "Installing torch torchvision torchaudio"
  Invoke-Logged -FilePath $venvPython -Arguments (@("-m", "pip", "install", "--upgrade") + $cudaTorchPackages + @("--index-url", "https://download.pytorch.org/whl/cu126"))
  if (!(Test-CudaPyTorch)) {
    throw "GPU is required for TF agent WhisperX. CUDA PyTorch installed, but torch.cuda.is_available() is false. Update the NVIDIA driver or install a compatible CUDA PyTorch build."
  }
}

function Install-PyTorch {
  Ensure-CudaPyTorchForWhisperX
}

Write-Step "Managed tools: $managedToolLabel"
Write-Step "Target venv: $venvDir"
Write-Step "Log file: $logPath"

$python = Find-Python

if ($Force) {
  Write-Step "Force requested. Reinstalling packages in the shared TF agent Python venv without deleting it."
}

if (Test-WhisperXInstalled) {
  Write-Step "WhisperX is already installed in the managed environment."
  if (!(Test-CudaPyTorch)) {
    Write-Step "Existing environment does not expose CUDA PyTorch. Repairing GPU packages."
    Install-PyTorch
  }
  $ffmpegPath = Ensure-Ffmpeg
  $runnerPath = Write-Runner -FfmpegPath $ffmpegPath
  Write-Step "Installation verification"
  & $venvPython -c "import whisperx; print('WhisperX import ok')" | Out-Null
  & $ffmpegPath -version | Out-Null
  Invoke-Logged -FilePath $runnerPath -Arguments @("--help")
  Write-Step "WhisperX and FFmpeg verification completed."
  exit 0
}

Write-Step "Creating or checking venv"
if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
  $venvArgs = @()
  $venvArgs += $python.Args
  $venvArgs += @("-m", "venv", $venvDir)
  Invoke-Logged -FilePath $python.Command -Arguments $venvArgs
} else {
  Write-Step "Using existing shared venv: $venvDir"
}

Write-Step "Upgrading pip"
Invoke-Logged -FilePath $venvPython -Arguments @("-m", "pip", "install", "--upgrade", "pip", "wheel", "setuptools<82")
Install-PyTorch

Write-Step "Installing WhisperX"
Invoke-Logged -FilePath $venvPython -Arguments @("-m", "pip", "install", "--upgrade", "whisperx")

if (!(Test-WhisperXInstalled)) {
  throw "WhisperX import verification failed after installation."
}

Ensure-CudaPyTorchForWhisperX
$ffmpegPath = Ensure-Ffmpeg
$runnerPath = Write-Runner -FfmpegPath $ffmpegPath
Write-Step "Installation verification"
& $venvPython -c "import whisperx; print('WhisperX import ok')" | Out-Null
& $ffmpegPath -version | Out-Null
Invoke-Logged -FilePath $runnerPath -Arguments @("--help")
Write-Step "WhisperX installation completed."
