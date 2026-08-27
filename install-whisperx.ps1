[CmdletBinding()]
param(
  [ValidateSet("Status", "Install")]
  [string] $Mode = "Install",
  [string] $PythonVersion = "3.11",
  [switch] $Force
)

$ErrorActionPreference = "Stop"
$commonPath = Join-Path $PSScriptRoot "runtime-common.ps1"
if (!(Test-Path -LiteralPath $commonPath -PathType Leaf)) { throw "runtime-common.ps1 is missing: $commonPath" }
. $commonPath
$runtimeLock = Get-TFAgentRuntimeLock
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
  $userProfileRoot = if ($env:HOME) { $env:HOME } else { [Environment]::GetFolderPath("UserProfile") }
  $appRoot = Join-ChildPath $userProfileRoot @("Library", "Application Support", "TFAgent")
} else {
  $userProfileRoot = if ($env:HOME) { $env:HOME } else { [Environment]::GetFolderPath("UserProfile") }
  $appRoot = Join-ChildPath $userProfileRoot @(".local", "share", "TFAgent")
}

$managedToolLabel = "TFAgent\envs\whisperx"
$toolsRoot = Join-Path $appRoot "tools"
$toolRoot = Join-ChildPath $toolsRoot @("subtitle")
$pythonToolRoot = Get-TFAgentComponentRoot -Name "whisperx"
$venvDir = Get-TFAgentComponentVenv -Name "whisperx"
$ffmpegRoot = Get-TFAgentFfmpegRoot
$runnerCmd = if ($isWindows) { Join-Path $toolRoot "whisperx.cmd" } else { Join-Path $toolRoot "whisperx" }
$logPath = Join-Path $toolRoot "install.log"
$cudaTorchPackages = @(
  "torch==$($runtimeLock.python_packages.torch)",
  "torchvision==$($runtimeLock.python_packages.torchvision)",
  "torchaudio==$($runtimeLock.python_packages.torchaudio)"
)
$whisperxPackage = "whisperx==$($runtimeLock.python_packages.whisperx)"
$modelRoot = Get-TFAgentModelRoot -Name "whisperx"
$cacheRoot = Get-TFAgentCacheRoot -Name "whisperx"
$env:HF_HOME = Join-Path $modelRoot "huggingface"
$env:TORCH_HOME = Join-Path $modelRoot "torch"
$env:XDG_CACHE_HOME = $cacheRoot
$env:TF_AGENT_WHISPERX_MODEL_ROOT = $modelRoot
$runtimeMutex = $null

trap {
  $errorMessage = $_.Exception.Message
  if ($Mode -eq "Status") {
    Write-Host "[WhisperX Status] MISSING: status probe failed: $errorMessage"
    exit 1
  }
  try { Set-TFAgentComponentState -Name "whisperx" -Ready $false -Version ([string] $runtimeLock.python_packages.whisperx) -Detail $errorMessage | Out-Null } catch {}
  Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
  Write-Host ("[WhisperX Install] FAILED: " + $errorMessage)
  exit 1
}
$venvPython = Get-TFAgentComponentPython -Name "whisperx"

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

function Find-Python {
  Write-Step "Python checking"
  $managedPython = Resolve-TFAgentManagedPython
  Write-Step "Managed Python detected: $managedPython"
  return [PSCustomObject]@{ Command = $managedPython; Args = @(); Label = "TF agent managed Python $PythonVersion" }
}

function Test-WhisperXInstalled {
  if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
    return $false
  }
  try {
    & $venvPython -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('whisperx') else 1)" *> $null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

function Test-WhisperXImports {
  if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
    return $false
  }
  try {
    & $venvPython -c "import torch, torchaudio, whisperx" *> $null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

function Test-CudaPyTorch {
  if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
    return $false
  }
  try {
    & $venvPython -c "import torch, sys; sys.exit(0 if torch.cuda.is_available() else 1)" *> $null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

function Test-WhisperXPackageCompatible {
  return (Test-WhisperXImports) -and (Test-CudaPyTorch)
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
  $installer = Join-Path $PSScriptRoot "install-ffmpeg.ps1"
  if (!(Test-Path -LiteralPath $installer -PathType Leaf)) { throw "Shared FFmpeg installer is missing: $installer" }
  Write-Step "Installing shared FFmpeg component"
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $installer -Mode Install
  if ($LASTEXITCODE -ne 0) { throw "Shared FFmpeg installer failed with exit code $LASTEXITCODE." }
  $ffmpeg = Find-TFAgentFfmpeg
  if (!$ffmpeg -or !(Test-FfmpegAvailable -Path $ffmpeg)) { throw "Shared FFmpeg installation finished, but ffmpeg -version failed." }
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
  Invoke-Logged -FilePath $venvPython -Arguments (@("-m", "pip", "install", "--break-system-packages", "--upgrade") + $cudaTorchPackages + @("--index-url", "https://download.pytorch.org/whl/cu126"))
  if (!(Test-CudaPyTorch)) {
    throw "GPU is required for TF agent WhisperX. CUDA PyTorch installed, but torch.cuda.is_available() is false. Update the NVIDIA driver or install a compatible CUDA PyTorch build."
  }
}

function Install-PyTorch {
  Ensure-CudaPyTorchForWhisperX
}

function Prefetch-WhisperxModels {
  $workerPath = Join-ChildPath $PSScriptRoot @("client", "whisperx-worker.py")
  if (!(Test-Path -LiteralPath $workerPath -PathType Leaf)) { throw "WhisperX worker is missing: $workerPath" }
  Write-Step "Prefetching and verifying the default Korean WhisperX models"
  $request = '{"id":"install-prefetch","action":"prepare","model":"large-v3-turbo","language":"ko"}'
  $output = @($request | & $venvPython $workerPath)
  if ($LASTEXITCODE -ne 0 -or !(($output -join "`n") -match '"type"\s*:\s*"result"')) {
    throw "WhisperX default model prefetch did not return a successful worker result."
  }
}

function Test-WhisperXOfflinePrepare {
  if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
    return @{ Ready = $false; Detail = "Managed shared Python interpreter is missing: $venvPython" }
  }
  $workerPath = Join-ChildPath $PSScriptRoot @("client", "whisperx-worker.py")
  if (!(Test-Path -LiteralPath $workerPath -PathType Leaf)) {
    return @{ Ready = $false; Detail = "WhisperX worker is missing: $workerPath" }
  }
  $env:HF_HOME = Join-Path $modelRoot "huggingface"
  $env:TORCH_HOME = Join-Path $modelRoot "torch"
  $env:XDG_CACHE_HOME = $cacheRoot
  $env:TF_AGENT_WHISPERX_MODEL_ROOT = $modelRoot
  $env:HF_HUB_OFFLINE = "1"
  $env:TRANSFORMERS_OFFLINE = "1"
  $env:HF_DATASETS_OFFLINE = "1"
  $request = '{"id":"status-probe","action":"prepare","model":"large-v3-turbo","language":"ko"}'
  $previousErrorActionPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = "Continue"
    $output = @($request | & $venvPython $workerPath 2>&1)
    $exitCode = $LASTEXITCODE
  } catch {
    return @{ Ready = $false; Detail = "WhisperX offline prepare probe failed to start: $($_.Exception.Message)" }
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
  $lines = @($output | ForEach-Object { [string]$_ })
  $protocolPrefix = "TF_AGENT_WHISPERX "
  $resultLine = $lines | Where-Object { $_.StartsWith($protocolPrefix, [System.StringComparison]::Ordinal) } | Select-Object -Last 1
  if ($exitCode -ne 0) {
    $detail = "WhisperX offline prepare exited with code $exitCode"
    $lastLine = $lines | Where-Object { $_.Trim() } | Select-Object -Last 1
    if ($lastLine) { $detail += ": $lastLine" }
    return @{ Ready = $false; Detail = $detail }
  }
  if (!$resultLine) {
    return @{ Ready = $false; Detail = "WhisperX offline prepare returned no worker protocol result." }
  }
  try {
    $message = $resultLine.Substring($protocolPrefix.Length) | ConvertFrom-Json
    if ([string]$message.type -ne "result") {
      return @{ Ready = $false; Detail = "WhisperX offline prepare returned worker type '$($message.type)' instead of result." }
    }
  } catch {
    return @{ Ready = $false; Detail = "WhisperX offline prepare returned invalid worker protocol JSON." }
  }
  return @{ Ready = $true; Detail = "WhisperX worker prepared the cached ASR and Korean alignment engines offline." }
}

function Test-WhisperXModelSnapshot {
  param(
    [string] $CacheRoot,
    [string] $ModelDirectory,
    [string[]] $RequiredFiles
  )
  $modelRootPath = Join-Path $CacheRoot $ModelDirectory
  $snapshotsRoot = Join-Path $modelRootPath "snapshots"
  if (!(Test-Path -LiteralPath $snapshotsRoot -PathType Container)) {
    return $false
  }
  $snapshot = Get-ChildItem -LiteralPath $snapshotsRoot -Directory -Force -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
  if (!$snapshot) {
    return $false
  }
  foreach ($requiredFile in $RequiredFiles) {
    $filePath = Join-Path $snapshot.FullName $requiredFile
    if (!(Test-Path -LiteralPath $filePath -PathType Leaf)) {
      return $false
    }
    try {
      if ((Get-Item -LiteralPath $filePath).Length -le 0) {
        return $false
      }
    } catch {
      return $false
    }
  }
  return $true
}

function Test-WhisperXModelsPrefetched {
  $asrFiles = @("config.json", "model.bin", "preprocessor_config.json", "tokenizer.json", "vocabulary.json")
  $alignFiles = @("config.json", "model.safetensors", "preprocessor_config.json", "tokenizer_config.json", "vocab.json")
  $asrModelDirectory = "models--mobiuslabsgmbh--faster" + "-whisper-large-v3-turbo"
  $asrReady = Test-WhisperXModelSnapshot -CacheRoot $modelRoot -ModelDirectory $asrModelDirectory -RequiredFiles $asrFiles
  $huggingfaceHubRoot = Join-Path $env:HF_HOME "hub"
  $alignReady = Test-WhisperXModelSnapshot -CacheRoot $huggingfaceHubRoot -ModelDirectory "models--kresnik--wav2vec2-large-xlsr-korean" -RequiredFiles $alignFiles
  return $asrReady -and $alignReady
}

function Test-WhisperXRuntimeReady {
  try {
    if (!(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
      return @{ Ready = $false; Detail = "Managed shared Python interpreter is missing: $venvPython" }
    }
    if (!(Test-WhisperXInstalled)) {
      return @{ Ready = $false; Detail = "WhisperX package import is unavailable in shared Python." }
    }
    if (!(Test-WhisperXImports)) {
      return @{ Ready = $false; Detail = "WhisperX runtime imports failed in shared Python." }
    }
    if (!(Test-NvidiaGpu)) {
      return @{ Ready = $false; Detail = "NVIDIA GPU was not detected by nvidia-smi or the Windows video controller." }
    }
    if (!(Test-CudaPyTorch)) {
      return @{ Ready = $false; Detail = "Managed PyTorch reports torch.cuda.is_available() = false." }
    }
    $workerPath = Join-ChildPath $PSScriptRoot @("client", "whisperx-worker.py")
    if (!(Test-Path -LiteralPath $workerPath -PathType Leaf)) {
      return @{ Ready = $false; Detail = "WhisperX worker is missing: $workerPath" }
    }
    if (!(Test-Path -LiteralPath $runnerCmd -PathType Leaf)) {
      return @{ Ready = $false; Detail = "WhisperX runner is missing: $runnerCmd" }
    }
    $ffmpegPath = Get-ManagedFfmpegPath
    if (!$ffmpegPath -or !(Test-FfmpegAvailable -Path $ffmpegPath)) {
      return @{ Ready = $false; Detail = "Shared managed FFmpeg is missing or ffmpeg -version failed." }
    }
    try {
      & $runnerCmd "--help" *> $null
      $runnerExitCode = $LASTEXITCODE
    } catch {
      $runnerExitCode = 1
    }
    if ($runnerExitCode -ne 0) {
      return @{ Ready = $false; Detail = "WhisperX runner health probe failed with exit code ${runnerExitCode}: $runnerCmd" }
    }
    if (!(Test-WhisperXModelsPrefetched)) {
      return @{ Ready = $false; Detail = "Required Korean WhisperX ASR and alignment model snapshots are not fully prefetched." }
    }
    $prepareStatus = Test-WhisperXOfflinePrepare
    if (!$prepareStatus.Ready) {
      return @{ Ready = $false; Detail = $prepareStatus.Detail }
    }
    return @{ Ready = $true; Detail = "Shared Python, WhisperX CUDA runtime, FFmpeg, worker, runner, and offline-prepared Korean model engines are ready."; PythonPath = $venvPython }
  } catch {
    return @{ Ready = $false; Detail = "WhisperX status probe failed: $($_.Exception.Message)" }
  }
}

if ($Mode -eq "Status") {
  $status = Test-WhisperXRuntimeReady
  if ($status.Ready) {
    Write-Host "[WhisperX Status] READY: $($status.Detail)"
    exit 0
  }
  Write-Host "[WhisperX Status] MISSING: $($status.Detail)"
  exit 1
}

New-Item -ItemType Directory -Force -Path $toolRoot | Out-Null
New-Item -ItemType Directory -Force -Path $pythonToolRoot | Out-Null

Write-Step "Managed tools: $managedToolLabel"
Write-Step "Target shared Python: $venvDir"
Write-Step "Log file: $logPath"

$runtimeMutex = Enter-TFAgentRuntimeMutation -TimeoutSeconds 30 -Name "whisperx"
$python = Find-Python
$component = Ensure-TFAgentComponentVenv -Name "whisperx"
$venvPython = $component.Python

if ($Force) {
  Write-Step "Force requested. Reinstalling WhisperX packages in shared Python without deleting it."
}

$whisperxInstalled = Test-WhisperXInstalled
$whisperxPackageRepairNeeded = $false
if ($whisperxInstalled) {
  $whisperxPackageRepairNeeded = $Force -or !(Test-WhisperXPackageCompatible)
  if ($whisperxPackageRepairNeeded) {
    Write-Step "WhisperX package is present but its managed imports or CUDA runtime are incompatible. Repairing with a force reinstall."
    Invoke-Logged -FilePath $venvPython -Arguments @("-m", "pip", "install", "--break-system-packages", "--upgrade", "--force-reinstall", $whisperxPackage)
    Ensure-CudaPyTorchForWhisperX
    if (!(Test-WhisperXPackageCompatible)) {
      throw "WhisperX package repair completed, but the managed imports or CUDA runtime are still unhealthy."
    }
  } else {
    Write-Step "WhisperX package imports and CUDA runtime are already compatible in the managed environment."
  }
}

if (!$whisperxInstalled) {
  Write-Step "Using shared TF agent Python: $venvDir"

  Write-Step "Upgrading pip"
  Invoke-Logged -FilePath $venvPython -Arguments @("-m", "pip", "install", "--break-system-packages", "--upgrade", "pip", "wheel", "setuptools<82")
  Install-PyTorch

  Write-Step "Installing WhisperX"
  Invoke-Logged -FilePath $venvPython -Arguments @("-m", "pip", "install", "--break-system-packages", "--upgrade", $whisperxPackage)

  if (!(Test-WhisperXInstalled)) {
    throw "WhisperX import verification failed after installation."
  }
  Ensure-CudaPyTorchForWhisperX
  $whisperxInstalled = $true
}

if (!(Test-CudaPyTorch)) {
  Install-PyTorch
}
$ffmpegPath = Ensure-Ffmpeg
$runnerPath = Write-Runner -FfmpegPath $ffmpegPath
Write-Step "Installation verification"
& $venvPython -c "import whisperx; print('WhisperX import ok')" | Out-Null
& $ffmpegPath -version | Out-Null
Invoke-Logged -FilePath $runnerPath -Arguments @("--help")
Prefetch-WhisperxModels
Set-TFAgentComponentState -Name "whisperx" -Ready $true -Version ([string] $runtimeLock.python_packages.whisperx) -Command $venvPython -Detail "WhisperX and the default Korean models are ready." | Out-Null
Write-Step "WhisperX installation completed."
Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
$runtimeMutex = $null
