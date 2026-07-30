[CmdletBinding()]
param([ValidateSet("Status", "Install")][string] $Mode = "Install")

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$worker = Join-Path $root "client\tts-provider-worker"
$requirements = Join-Path $worker "requirements.txt"
$entrypoint = Join-Path $worker "main.py"
$managedRoot = Join-Path $env:LOCALAPPDATA "TFAgent\tools\python"
$venv = Join-Path $managedRoot ".venv"
$python = Join-Path $venv "Scripts\python.exe"
$guidePath = Join-Path $root "docs\INSTALL-MANUAL-KO.md"
$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"

function Write-CloudTts { param([string] $Message) Write-Host "[TF agent cloud TTS] $Message" }
trap {
  Write-Host ""
  Write-CloudTts ("Cloud TTS setup could not finish: " + $_.Exception.Message)
  Write-CloudTts "The base Premiere panel is still installed and usable."
  Write-CloudTts "Guide: docs\INSTALL-MANUAL-KO.md"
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

if (Test-CloudTtsReady) { Write-CloudTts "READY: cloud TTS worker dependencies are installed."; exit 0 }
if ($Mode -eq "Status") { Write-CloudTts "MISSING: run .\install-cloud-tts.ps1 -Mode Install"; exit 1 }
$uv = Get-Command "uv" -ErrorAction SilentlyContinue
if (!$uv) { throw "Cloud TTS dependency install failed at uv discovery. Install uv, then rerun .\install-cloud-tts.ps1 -Mode Install." }
New-Item -ItemType Directory -Force -Path $managedRoot | Out-Null
if (!(Test-Path -LiteralPath $python)) {
  Write-CloudTts "Creating the shared managed Python environment with uv."
  & $uv.Source venv --python 3.11 $venv
  if ($LASTEXITCODE -ne 0) { throw "Cloud TTS dependency install failed while creating the managed environment." }
}
Write-CloudTts "Installing pinned cloud TTS worker requirements with uv."
& $uv.Source pip install --python $python --requirements $requirements
if ($LASTEXITCODE -ne 0) { throw "Cloud TTS dependency install failed while installing requirements." }
if (!(Test-CloudTtsReady)) { throw "Cloud TTS dependency install completed, but worker status verification failed." }
Write-CloudTts "READY: cloud TTS worker dependencies are installed."
