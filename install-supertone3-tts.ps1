param(
  [ValidateSet("Status", "Install")]
  [string]$Mode = "Install",
  [string]$PythonVersion = "3.11",
  [switch]$Repair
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
$env:ORT_LOG_SEVERITY_LEVEL = "3"

$cudaTorchPackages = @(
  "torch==$($runtimeLock.python_packages.torch)",
  "torchvision==$($runtimeLock.python_packages.torchvision)",
  "torchaudio==$($runtimeLock.python_packages.torchaudio)"
)
$onnxRuntimeGpuVersion = [string] $runtimeLock.python_packages.onnxruntime_gpu
$onnxRuntimeCpuPackage = "onnxruntime==$onnxRuntimeGpuVersion"
$onnxRuntimeGpuPackage = "onnxruntime-gpu==$onnxRuntimeGpuVersion"
$supertonicPackage = "supertonic==$($runtimeLock.python_packages.supertonic)"
$guidePath = Join-Path $PSScriptRoot "docs\INSTALL-MANUAL-KO.md"
$ttsSampleTextBase64 = "7JWI64WV7ZWY7IS47JqULiDsg5jtlIwg7J2M7ISx7J6F64uI64ukLg=="
$ttsSampleText = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($ttsSampleTextBase64))
$ttsSampleMode = "natural"
$ttsVoiceIds = @("F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5")
$ttsSampleManifestName = "samples-manifest.json"
$runtimeMutex = $null

trap {
  $errorMessage = $_.Exception.Message
  if ($Mode -eq "Status") {
    Write-Host "[TF agent TTS] MISSING: status probe failed: $errorMessage"
    exit 1
  }
  Write-Host ""
  Write-Step ("TTS setup could not finish: " + $errorMessage)
  Write-Step "The base Premiere panel is still installed and usable."
  Write-Step "Guide: docs\INSTALL-MANUAL-KO.md"
  try { Set-TFAgentComponentState -Name "supertonic" -Ready $false -Version ([string] $runtimeLock.python_packages.supertonic) -Detail $errorMessage | Out-Null } catch {}
  Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
  exit 1
}

function Write-Step {
  param([string]$Message)
  Write-Host "[TF agent TTS] $Message"
}

function Invoke-Checked {
  param(
    [string]$FilePath,
    [string[]]$Arguments
  )
  Write-Step ("Running: " + $FilePath + " " + ($Arguments -join " "))
  & $FilePath @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw ("Command failed with exit code " + $LASTEXITCODE + ": " + $FilePath)
  }
}

function Invoke-PythonScript {
  param(
    [string]$PythonPath,
    [string]$Code,
    [string]$Name,
    [string[]]$Arguments = @()
  )
  $scriptPath = Join-Path $root $Name
  $scriptArgs = @($scriptPath)
  if ($Arguments) {
    $scriptArgs += $Arguments
  }
  Set-Content -LiteralPath $scriptPath -Value $Code -Encoding ASCII
  try {
    Invoke-Checked $PythonPath $scriptArgs
  } finally {
    Remove-Item -LiteralPath $scriptPath -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-PythonCodeResult {
  param(
    [string]$PythonPath,
    [string]$Code
  )
  try {
    $encodedCode = [System.Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($Code))
    $bootstrap = "import base64; exec(compile(base64.b64decode('$encodedCode'), '<tf-agent-probe>', 'exec'))"
    $output = @(& $PythonPath "-c" $bootstrap 2>&1)
    return @{
      ExitCode = $LASTEXITCODE
      Output = (($output | ForEach-Object { [string]$_ }) -join "`n").Trim()
    }
  } catch {
    return @{ ExitCode = 1; Output = $_.Exception.Message }
  }
}

function Find-Python {
  $managedPython = Resolve-TFAgentManagedPython
  return @{ File = $managedPython; Args = @() }
}

function Resolve-ManagedRoot {
  return Get-TFAgentComponentRoot -Name "supertonic"
}

function Resolve-TtsSampleRoot {
  if (Test-TFAgentWindowsPlatform) {
    $localRoot = $env:LOCALAPPDATA
    if (-not $localRoot) {
      throw "LOCALAPPDATA is not available."
    }
    return (Join-Path $localRoot "TFAgent\tts\samples")
  }
  if ($IsMacOS) {
    return (Join-Path $HOME "Library/Application Support/TFAgent/tts/samples")
  }
  return (Join-Path $HOME ".local/share/TFAgent/tts/samples")
}

function Test-TtsEngineReady {
  param([switch]$Detailed)
  if (-not (Test-Path -LiteralPath $venvPython)) {
    if ($Detailed) { return @{ Ready = $false; Detail = "Managed shared Python interpreter is missing: $venvPython" } }
    return $false
  }
  $readyCode = @"
import contextlib, importlib.util, io, os, sys
missing = [name for name in ("torch", "supertonic", "onnxruntime") if importlib.util.find_spec(name) is None]
if missing:
    raise SystemExit(1)
import torch
if not torch.cuda.is_available():
    raise SystemExit(2)
import onnxruntime
if onnxruntime.__version__ != "$onnxRuntimeGpuVersion":
    raise SystemExit(4)
onnxruntime.set_default_logger_severity(3)
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    try:
        onnxruntime.preload_dlls()
    except Exception:
        pass
providers = onnxruntime.get_available_providers()
if "CUDAExecutionProvider" not in providers:
    raise SystemExit(3)
os.environ["HF_HUB_OFFLINE"] = "1"
import supertonic.loader as loader
loader.DEFAULT_ONNX_PROVIDERS = ["CUDAExecutionProvider"]
from supertonic import TTS
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    tts = TTS(model="supertonic-3")
session_providers = [
    tts.model.dp_ort.get_providers(),
    tts.model.text_enc_ort.get_providers(),
    tts.model.vector_est_ort.get_providers(),
    tts.model.vocoder_ort.get_providers(),
]
if not all("CUDAExecutionProvider" in item for item in session_providers):
    raise SystemExit("TTS sessions did not bind to CUDAExecutionProvider: " + repr(session_providers))
raise SystemExit(0)
"@
  $probe = Invoke-PythonCodeResult -PythonPath $venvPython -Code $readyCode
  if ($probe.ExitCode -eq 0) {
    if ($Detailed) { return @{ Ready = $true; Detail = "Supertonic engine and all ONNX sessions are bound to CUDAExecutionProvider." } }
    return $true
  }
  $detail = "Supertonic engine probe failed"
  if ($probe.Output) {
    $lastProbeLine = (($probe.Output -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -Last 1)
    if ($lastProbeLine) { $detail += ": $lastProbeLine" }
  }
  if ($Detailed) {
    return @{ Ready = $false; Detail = $detail }
  }
  return $false
}

function Test-TtsSamplesReady {
  param([string]$SampleRoot)
  if (-not (Test-Path -LiteralPath $SampleRoot)) {
    return $false
  }
  $manifestPath = Join-Path $SampleRoot $ttsSampleManifestName
  if (-not (Test-Path -LiteralPath $manifestPath)) {
    return $false
  }
  try {
    $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
  } catch {
    return $false
  }
  if ([string]$manifest.sampleText -ne $ttsSampleText) {
    return $false
  }
  if ([string]$manifest.sampleMode -ne $ttsSampleMode) {
    return $false
  }
  foreach ($voiceId in $ttsVoiceIds) {
    $samplePath = Join-Path $SampleRoot ("sample-" + $voiceId + ".wav")
    if (-not (Test-Path -LiteralPath $samplePath -PathType Leaf)) {
      return $false
    }
    try {
      if ((Get-Item -LiteralPath $samplePath).Length -le 44) {
        return $false
      }
    } catch {
      return $false
    }
  }
  return $true
}

Write-Step "Checking NVIDIA GPU with nvidia-smi."
$nvidiaSmi = Get-Command "nvidia-smi" -ErrorAction SilentlyContinue
if (-not $nvidiaSmi) {
  throw "nvidia-smi was not found. TTS is GPU-only. Install or update the NVIDIA driver first."
}
& $nvidiaSmi.Source --query-gpu=name,driver_version --format=csv,noheader | Select-Object -First 1 | ForEach-Object { Write-Step ("GPU: " + $_) }

$root = Resolve-ManagedRoot
$venv = Get-TFAgentComponentVenv -Name "supertonic"
$venvPython = Get-TFAgentComponentPython -Name "supertonic"
$modelRoot = Get-TFAgentModelRoot -Name "supertonic"
$env:SUPERTONIC_CACHE_DIR = Join-Path $modelRoot "supertonic3"
$env:HF_HOME = Join-Path $modelRoot "huggingface"
$env:TORCH_HOME = Join-Path $modelRoot "torch"
$env:XDG_CACHE_HOME = Get-TFAgentCacheRoot -Name "supertonic"
$sampleRoot = Resolve-TtsSampleRoot

if ($Mode -eq "Status") {
  $statusMutex = $null
  $statusExitCode = 1
  try {
    $statusMutex = Enter-TFAgentRuntimeMutation -TimeoutSeconds 30 -Name "supertonic"
    $engineStatus = Test-TtsEngineReady -Detailed
    $samplesReady = Test-TtsSamplesReady -SampleRoot $sampleRoot
    if ($engineStatus.Ready -and $samplesReady) {
      Write-Step "READY: Supertonic engine, CUDA provider, and samples are ready."
      $statusExitCode = 0
    } else {
      $detail = if (!$engineStatus.Ready) { $engineStatus.Detail } else { "Required Korean TTS samples are missing or invalid." }
      Write-Step ("MISSING: " + $detail)
    }
  } finally {
    Exit-TFAgentRuntimeMutation -Mutex $statusMutex
  }
  exit $statusExitCode
}

$runtimeMutex = Enter-TFAgentRuntimeMutation -TimeoutSeconds 30 -Name "supertonic"

if ($Repair -and (Test-Path $venv)) {
  Write-Step "Repair requested. Reinstalling Supertonic packages in shared Python without deleting it."
}

New-Item -ItemType Directory -Force -Path $root | Out-Null
$python = Find-Python
$component = Ensure-TFAgentComponentVenv -Name "supertonic"
$venvPython = $component.Python
Write-Step ("Using shared TF agent Python: " + $venv)

if (-not (Test-Path $venvPython)) {
  throw ("shared Python was not created: " + $venvPython)
}

$engineReady = $false
$samplesReady = $false
if (-not $Repair) {
  $engineReady = Test-TtsEngineReady
  $samplesReady = Test-TtsSamplesReady -SampleRoot $sampleRoot
  if ($engineReady -and $samplesReady) {
    Set-TFAgentComponentState -Name "supertonic" -Ready $true -Version ([string] $runtimeLock.python_packages.supertonic) -Command $venvPython -Detail "Supertonic engine and samples are ready." | Out-Null
    Write-Step "TTS engine already ready. Skipping automatic setup."
    Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
    $runtimeMutex = $null
    exit 0
  }
}

if (-not $engineReady) {
  Write-Step "Upgrading pip tooling."
  Invoke-Checked $venvPython @("-m", "pip", "install", "--break-system-packages", "--upgrade", "pip", "wheel", "setuptools<82")

  Write-Step "Installing PyTorch CUDA 12.6 runtime for ONNX Runtime GPU DLL preload."
  Invoke-Checked $venvPython (@("-m", "pip", "install", "--break-system-packages", "--upgrade") + $cudaTorchPackages + @("--index-url", "https://download.pytorch.org/whl/cu126"))

  Write-Step "Installing TTS adapter dependencies."
  Invoke-Checked $venvPython @("-m", "pip", "install", "--break-system-packages", "--upgrade", $supertonicPackage, "numpy", "soundfile", "hf-xet", $onnxRuntimeCpuPackage)

  Write-Step "Installing CUDA 12 compatible onnxruntime-gpu so it owns the onnxruntime module."
  Invoke-Checked $venvPython @("-m", "pip", "install", "--break-system-packages", "--upgrade", "--force-reinstall", $onnxRuntimeGpuPackage, "protobuf<7")

  Write-Step "Verifying supertonic and onnxruntime-gpu CUDA provider."
  $verifyCode = @"
import contextlib, importlib.util, io, json, sys
missing = [name for name in ("torch", "supertonic", "onnxruntime") if importlib.util.find_spec(name) is None]
if missing:
    raise SystemExit("Missing packages: " + ", ".join(missing))
import torch
if not torch.cuda.is_available():
    raise SystemExit("PyTorch CUDA runtime is not available.")
import onnxruntime
if onnxruntime.__version__ != "$onnxRuntimeGpuVersion":
    raise SystemExit("Unexpected ONNX Runtime version: " + onnxruntime.__version__)
onnxruntime.set_default_logger_severity(3)
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    try:
        onnxruntime.preload_dlls()
    except Exception:
        pass
providers = onnxruntime.get_available_providers()
if "CUDAExecutionProvider" not in providers:
    raise SystemExit("CUDAExecutionProvider is not available in onnxruntime-gpu. Providers: " + ", ".join(providers))
import supertonic.loader as loader
loader.DEFAULT_ONNX_PROVIDERS = ["CUDAExecutionProvider"]
from supertonic import TTS
tts = TTS(model="supertonic-3")
session_providers = [
    tts.model.dp_ort.get_providers(),
    tts.model.text_enc_ort.get_providers(),
    tts.model.vector_est_ort.get_providers(),
    tts.model.vocoder_ort.get_providers(),
]
if not all("CUDAExecutionProvider" in item for item in session_providers):
    raise SystemExit("TTS sessions did not bind to CUDAExecutionProvider: " + repr(session_providers))
print(json.dumps({"ok": True, "providers": providers, "sessions": session_providers}, ensure_ascii=False))
"@
  Invoke-PythonScript -PythonPath $venvPython -Code $verifyCode -Name "verify-tts-engine.py"
} else {
  Write-Step "TTS Python engine already ready. Reusing installed packages."
}

Write-Step "Preparing fixed Korean TTS voice samples."
New-Item -ItemType Directory -Force -Path $sampleRoot | Out-Null
if ((-not $Repair) -and (Test-TtsSamplesReady -SampleRoot $sampleRoot)) {
  Write-Step "Fixed Korean TTS voice samples already exist. Reusing them."
} else {
  $sampleCode = @"
import contextlib, io, json, os, sys
import numpy as np

sample_root = sys.argv[1]
sample_text = "\uc548\ub155\ud558\uc138\uc694. \uc0d8\ud50c \uc74c\uc131\uc785\ub2c8\ub2e4."

import torch
if not torch.cuda.is_available():
    raise SystemExit("PyTorch CUDA runtime is not available.")
import onnxruntime
onnxruntime.set_default_logger_severity(3)
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    try:
        onnxruntime.preload_dlls()
    except Exception:
        pass
import supertonic.loader as loader
loader.DEFAULT_ONNX_PROVIDERS = ["CUDAExecutionProvider"]
from supertonic import TTS

os.makedirs(sample_root, exist_ok=True)
tts = TTS(model="supertonic-3")
voice_ids = ["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"]
created = []
for voice_id in voice_ids:
    output = os.path.join(sample_root, f"sample-{voice_id}.wav")
    style = tts.get_voice_style(voice_id)
    wav, _duration = tts.synthesize(sample_text, voice_style=style, total_steps=8, speed=1.0, lang="ko")
    audio = np.asarray(wav).squeeze()
    if audio.shape[0] > 0:
        limit = max(float(np.max(np.abs(audio))) * 0.01, 0.006)
        active = np.where(np.abs(audio) > limit)[0]
        if active.size:
            end = min(audio.shape[0], int(active[-1]) + int(tts.sample_rate * 0.12))
            audio = audio[:end]
    tts.save_audio(audio, output)
    duration_value = float(audio.shape[0]) / float(tts.sample_rate) if audio.shape[0] else 0.0
    created.append({"voiceId": voice_id, "path": output, "duration": duration_value})
manifest = {"ok": True, "sampleText": sample_text, "sampleMode": "natural", "voiceIds": voice_ids, "samples": created}
with open(os.path.join(sample_root, "samples-manifest.json"), "w", encoding="utf-8") as handle:
    json.dump(manifest, handle, ensure_ascii=False, indent=2)
print(json.dumps(manifest, ensure_ascii=False))
"@
  Invoke-PythonScript -PythonPath $venvPython -Code $sampleCode -Name "prepare-tts-samples.py" -Arguments @($sampleRoot)
}

Write-Step ("TTS engine installed: " + $root)
Set-TFAgentComponentState -Name "supertonic" -Ready $true -Version ([string] $runtimeLock.python_packages.supertonic) -Command $venvPython -Detail "Supertonic engine and samples are ready." | Out-Null
Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
$runtimeMutex = $null
