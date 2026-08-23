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
    & $python $worker --status --quality all --model-home $modelRoot *> $null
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
  Set-TFAgentComponentState -Name "cutout" -Ready $true -Version ([string]$runtimeLock.python_packages.rembg) -Command $python -Detail "Precision and fast cutout models are ready." | Out-Null
  Write-Cutout "READY: U2Net, SAM, and BiRefNet General Lite are installed."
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
  ("onnxruntime-gpu==" + [string]$runtimeLock.python_packages.onnxruntime_gpu),
  "protobuf<7",
  ("Pillow==" + [string]$runtimeLock.python_packages.pillow),
  ("typer==" + [string]$runtimeLock.python_packages.typer)
)

Write-Cutout "Installing pinned precision cutout packages."
& $uv pip install --python $python --system --break-system-packages @packages
if ($LASTEXITCODE -ne 0) { throw "Background removal dependency installation failed." }

Write-Cutout "Preparing U2Net, SAM, and BiRefNet General Lite in the per-user model cache."
$packRoot = Get-TFAgentRuntimePackRoot
if ($packRoot) {
  $modelEntries = @(
    @{ Relative = "models\rembg\models\u2net\u2net.onnx"; Destination = "models\u2net\u2net.onnx" },
    @{ Relative = "models\rembg\models\sam\sam_vit_b_01ec64.encoder.onnx"; Destination = "models\sam\sam_vit_b_01ec64.encoder.onnx" },
    @{ Relative = "models\rembg\models\sam\sam_vit_b_01ec64.decoder.onnx"; Destination = "models\sam\sam_vit_b_01ec64.decoder.onnx" },
    @{ Relative = "models\rembg\models\birefnet-general-lite\birefnet-general-lite.onnx"; Destination = "models\birefnet-general-lite\birefnet-general-lite.onnx" }
  )
  foreach ($entry in $modelEntries) {
    $packModel = Join-Path $packRoot $entry.Relative
    if (!(Test-Path -LiteralPath $packModel -PathType Leaf)) { continue }
    $destModel = Join-Path $modelRoot $entry.Destination
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destModel) | Out-Null
    Copy-Item -LiteralPath $packModel -Destination $destModel -Force
  }
}
$userHome = if ($env:USERPROFILE) { $env:USERPROFILE } else { $env:HOME }
$userHomeModel = Join-Path $userHome ".u2net\u2net.onnx"
if ((Test-Path -LiteralPath $userHomeModel -PathType Leaf) -and !(Test-Path -LiteralPath (Join-Path $modelRoot "models\u2net\u2net.onnx") -PathType Leaf)) {
  $destModel = Join-Path $modelRoot "models\u2net\u2net.onnx"
  $destDir = Split-Path -Parent $destModel
  New-Item -ItemType Directory -Force -Path $destDir | Out-Null
  Copy-Item -LiteralPath $userHomeModel -Destination $destModel -Force
}
& $python $worker --install-model --quality all --model-home $modelRoot
if ($LASTEXITCODE -ne 0) { throw "U2Net, SAM, or BiRefNet model download and verification failed." }
if (!(Test-CutoutReady)) { throw "Background removal installed, but final status verification failed." }

Set-TFAgentComponentState -Name "cutout" -Ready $true -Version ([string]$runtimeLock.python_packages.rembg) -Command $python -Detail "Precision and fast cutout models are ready." | Out-Null
Write-Cutout "READY: U2Net, SAM, and BiRefNet General Lite are installed."
Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
$runtimeMutex = $null
