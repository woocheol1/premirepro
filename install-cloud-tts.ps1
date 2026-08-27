[CmdletBinding()]
param([ValidateSet("Status", "Install")][string] $Mode = "Install")

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$commonPath = Join-Path $root "runtime-common.ps1"
if (!(Test-Path -LiteralPath $commonPath -PathType Leaf)) { throw "runtime-common.ps1 is missing: $commonPath" }
. $commonPath
$runtimeLock = Get-TFAgentRuntimeLock
$worker = Join-Path $root "client\tts-provider-worker"
$requirements = Join-Path $worker "requirements.txt"
$entrypoint = Join-Path $worker "main.py"
$managedRoot = Get-TFAgentComponentRoot -Name "cloud-tts"
$venv = Get-TFAgentComponentVenv -Name "cloud-tts"
$python = Get-TFAgentComponentPython -Name "cloud-tts"
$guidePath = Join-Path $root "docs\INSTALL-MANUAL-KO.md"
$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"
$runtimeMutex = $null

function Write-CloudTts { param([string] $Message) Write-Host "[TF agent cloud TTS] $Message" }
trap {
  Write-Host ""
  Write-CloudTts ("Cloud TTS setup could not finish: " + $_.Exception.Message)
  Write-CloudTts "The base Premiere panel is still installed and usable."
  Write-CloudTts "Guide: docs\INSTALL-MANUAL-KO.md"
  try { Set-TFAgentComponentState -Name "cloud-tts" -Ready $false -Version "1" -Detail $_.Exception.Message | Out-Null } catch {}
  Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
  exit 1
}
function Test-CloudTtsReady {
  if (!(Test-Path -LiteralPath $python -PathType Leaf)) { return $false }
  $statusRequest = '{"version":1,"command":"status"}'
  try {
    $statusOutput = @($statusRequest | & $python $entrypoint 2>$null)
    $statusExitCode = $LASTEXITCODE
  } catch { return $false }
  if ($statusExitCode -ne 0 -or $statusOutput.Count -ne 1) { return $false }
  try { $status = $statusOutput[0] | ConvertFrom-Json }
  catch { return $false }
  if ($status.version -ne 1 -or $status.ok -ne $true) { return $false }
  if ($status.result.typecast_key_present -isnot [bool]) { return $false }
  if ($status.result.elevenlabs_key_present -isnot [bool]) { return $false }
  return $true
}

if (Test-CloudTtsReady) {
  Set-TFAgentComponentState -Name "cloud-tts" -Ready $true -Version "1" -Command $python -Detail "Cloud TTS worker dependencies are ready." | Out-Null
  Write-CloudTts "READY: cloud TTS worker dependencies are installed."
  exit 0
}
if ($Mode -eq "Status") { Write-CloudTts "MISSING: run .\install-cloud-tts.ps1 -Mode Install"; exit 1 }
$runtimeMutex = Enter-TFAgentRuntimeMutation -TimeoutSeconds 30 -Name "cloud-tts"
$uv = Resolve-TFAgentUv
New-Item -ItemType Directory -Force -Path $managedRoot | Out-Null
$component = Ensure-TFAgentComponentVenv -Name "cloud-tts"
$python = $component.Python
Write-CloudTts "Installing pinned cloud TTS worker requirements with uv."
& $uv pip install --python $python --system --break-system-packages --requirements $requirements
if ($LASTEXITCODE -ne 0) { throw "Cloud TTS dependency install failed while installing requirements." }
if (!(Test-CloudTtsReady)) { throw "Cloud TTS dependency install completed, but worker status verification failed." }
Set-TFAgentComponentState -Name "cloud-tts" -Ready $true -Version "1" -Command $python -Detail "Cloud TTS worker dependencies are ready." | Out-Null
Write-CloudTts "READY: cloud TTS worker dependencies are installed."
Exit-TFAgentRuntimeMutation -Mutex $runtimeMutex
$runtimeMutex = $null
