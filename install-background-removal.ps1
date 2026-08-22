[CmdletBinding()]
param([ValidateSet("Status", "Install")][string] $Mode = "Install")

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$commonPath = Join-Path $root "runtime-common.ps1"
if (!(Test-Path -LiteralPath $commonPath -PathType Leaf)) { throw "runtime-common.ps1 is missing: $commonPath" }
. $commonPath
$runtimeLock = Get-TFAgentRuntimeLock
$worker = Join-Path $root "client\cutout-worker.py"
$python = Get-TFAgentComponentPython -Name "cutout"
$modelRoot = Get-TFAgentModelRoot -Name "rembg"
$runtimeMutex = $null
$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"

function Write-Cutout { param([string] $Message) Write-Host "[TF agent cutout] $Message" }

function Test-CutoutReady {
  if (!(Test-Path -LiteralPath $python -PathType Leaf)) { return $false }
  if (!(Test-Path -LiteralPath $worker -PathType Leaf)) { return $false }
  try {
    & $python $worker --status --model-home $modelRoot *> $null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

trap {
  $detail = $_.Exception.Message
  Write-Cutout ("Background removal setup could not finish: " + $detail)
  try { Set-TFAgentComponentState -Name "cutout" -Ready $false -Version ([string]$runtimeLock.python_packages.rembg) -Detail $detail | Out-Null } catch {}
  Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
  exit 1
}

if (Test-CutoutReady) {
  Set-TFAgentComponentState -Name "cutout" -Ready $true -Version ([string]$runtimeLock.python_packages.rembg) -Command $python -Detail "U2Net background removal is ready." | Out-Null
  Write-Cutout "READY: U2Net background removal and model are installed."
  exit 0
}

if ($Mode -eq "Status") {
  Write-Cutout "MISSING: run .\install-background-removal.ps1 -Mode Install"
  exit 1
}

$runtimeMutex = Enter-TFAgentRuntimeMutation -TimeoutSeconds 30 -Name "cutout"
$component = Ensure-TFAgentComponentVenv -Name "cutout"
$python = $component.Python
$uv = $component.Uv
$packages = @(
  ("rembg==" + [string]$runtimeLock.python_packages.rembg),
  ("onnxruntime==" + [string]$runtimeLock.python_packages.onnxruntime),
  ("Pillow==" + [string]$runtimeLock.python_packages.pillow),
  ("typer==" + [string]$runtimeLock.python_packages.typer)
)

Write-Cutout "Installing pinned U2Net background removal packages."
& $uv pip install --python $python @packages
if ($LASTEXITCODE -ne 0) { throw "Background removal dependency installation failed." }

Write-Cutout "Downloading the U2Net model to the per-user model cache."
$packRoot = Get-TFAgentRuntimePackRoot
if ($packRoot) {
  $packModel = Join-Path $packRoot "models\rembg\models\u2net\u2net.onnx"
  if (!(Test-Path -LiteralPath $packModel -PathType Leaf)) {
    $packModel = Join-Path $packRoot "models\u2net.onnx"
  }
  if (Test-Path -LiteralPath $packModel -PathType Leaf) {
    $destModel = Join-Path $modelRoot "models\u2net\u2net.onnx"
    $destDir = Split-Path -Parent $destModel
    New-Item -ItemType Directory -Force -Path $destDir | Out-Null
    Copy-Item -LiteralPath $packModel -Destination $destModel -Force
  }
}
$userHomeModel = Join-Path (if ($env:USERPROFILE) { $env:USERPROFILE } else { $env:HOME }) ".u2net\u2net.onnx"
if ((Test-Path -LiteralPath $userHomeModel -PathType Leaf) -and !(Test-Path -LiteralPath (Join-Path $modelRoot "models\u2net\u2net.onnx") -PathType Leaf)) {
  $destModel = Join-Path $modelRoot "models\u2net\u2net.onnx"
  $destDir = Split-Path -Parent $destModel
  New-Item -ItemType Directory -Force -Path $destDir | Out-Null
  Copy-Item -LiteralPath $userHomeModel -Destination $destModel -Force
}
& $python $worker --install-model --model-home $modelRoot
if ($LASTEXITCODE -ne 0) { throw "U2Net model download or verification failed." }
if (!(Test-CutoutReady)) { throw "Background removal installed, but final status verification failed." }

Set-TFAgentComponentState -Name "cutout" -Ready $true -Version ([string]$runtimeLock.python_packages.rembg) -Command $python -Detail "U2Net background removal is ready." | Out-Null
Write-Cutout "READY: U2Net background removal and model are installed."
Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
$runtimeMutex = $null
