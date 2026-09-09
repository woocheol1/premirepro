[CmdletBinding()]
param(
  [ValidateSet("Menu", "Status", "RuntimeStatus", "RepairRuntimes", "InstallPanel", "SetupRequired", "SetupAll", "Links")]
  [string] $Mode = "SetupAll",

  [switch] $NoInstall,

  [switch] $OfflineOnly
)

$ErrorActionPreference = "Stop"

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$scriptRoot = [System.IO.Path]::GetFullPath($scriptRoot)
$commonPath = Join-Path $scriptRoot "runtime-common.ps1"
if (!(Test-Path -LiteralPath $commonPath -PathType Leaf)) { throw "runtime-common.ps1 is missing: $commonPath" }
. $commonPath

function Write-Setup {
  param([string] $Message)
  Write-Host "[TF agent setup] $Message"
}

function Test-CommandExists {
  param([string] $Name)
  return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Get-CommandSource {
  param([string[]] $Names)
  foreach ($name in $Names) {
    $command = Get-Command $name -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($command) {
      return $command.Source
    }
  }
  return ""
}

function Invoke-Capture {
  param(
    [string] $FilePath,
    [string[]] $Arguments = @()
  )

  $previousErrorActionPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = "Continue"
    $output = & $FilePath @Arguments 2>&1
    $exitCode = $LASTEXITCODE
    $ErrorActionPreference = $previousErrorActionPreference
    if ($exitCode -ne 0) {
      return ""
    }
    return (($output | Select-Object -First 1) -join "").Trim()
  } catch {
    $ErrorActionPreference = $previousErrorActionPreference
    return ""
  }
}

function Invoke-CaptureResult {
  param(
    [string] $FilePath,
    [string[]] $Arguments = @()
  )

  $previousErrorActionPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = "Continue"
    $output = @(& $FilePath @Arguments 2>&1)
    $exitCode = $LASTEXITCODE
    return @{ ExitCode = $exitCode; Output = (($output | ForEach-Object { [string] $_ }) -join "`n").Trim() }
  } catch {
    return @{ ExitCode = 1; Output = $_.Exception.Message }
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
}

function ConvertTo-RedactedCodexDiagnostic {
  param([string] $Text)
  if (!$Text) { return "" }
  $value = $Text
  $value = [regex]::Replace($value, '(?i)\b(api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|authorization)\b\s*[:=]\s*[^\s]+', '$1=<redacted>')
  $value = [regex]::Replace($value, '(?i)\bbearer\s+[a-z0-9._~+/=-]+', 'Bearer <redacted>')
  $value = [regex]::Replace($value, '(?i)\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b', '<redacted-email>')
  if ($value.Length -gt 600) { return $value.Substring($value.Length - 600) }
  return $value
}

function Test-CodexVersionText {
  param([string] $Version)
  return [bool]($Version -and ($Version -match "(?i)\bcodex(?:-cli)?\b"))
}

function Get-FirstExistingFile {
  param([string[]] $Paths)

  foreach ($path in $Paths) {
    if ($path -and (Test-Path -LiteralPath $path -PathType Leaf)) {
      return $path
    }
  }
  return ""
}

function Get-WindowsRegisteredCodexCandidates {
  $candidates = @()
  if (!(Test-TFAgentWindowsPlatform)) { return $candidates }
  foreach ($location in @(
    @{ Hive = [Microsoft.Win32.Registry]::CurrentUser; Path = "Environment" },
    @{ Hive = [Microsoft.Win32.Registry]::LocalMachine; Path = "SYSTEM\CurrentControlSet\Control\Session Manager\Environment" }
  )) {
    $key = $null
    try {
      $key = $location.Hive.OpenSubKey($location.Path)
      $pathValue = if ($key) { [Environment]::ExpandEnvironmentVariables([string] $key.GetValue("Path", "")) } else { "" }
      foreach ($directory in $pathValue.Split([System.IO.Path]::PathSeparator)) {
        $root = $directory.Trim().Trim('"')
        if (!$root) { continue }
        foreach ($name in @("codex.exe", "codex.cmd", "codex.bat", "codex.ps1", "codex")) {
          $candidates += Join-Path $root $name
        }
      }
    } catch {
      continue
    } finally {
      if ($key) { $key.Dispose() }
    }
  }
  return $candidates
}

function Get-CodexCommonCandidates {
  $candidates = @()
  $userProfileRoot = if ($env:HOME) { $env:HOME } else { [Environment]::GetFolderPath("UserProfile") }
  $npmPrefix = if ($env:npm_config_prefix) { $env:npm_config_prefix } elseif ($env:NPM_CONFIG_PREFIX) { $env:NPM_CONFIG_PREFIX } else { "" }
  if ($env:CODEX_INSTALL_DIR) {
    $candidates += Join-Path $env:CODEX_INSTALL_DIR "codex"
    $candidates += Join-Path $env:CODEX_INSTALL_DIR "codex.exe"
    $candidates += Join-Path $env:CODEX_INSTALL_DIR "codex.cmd"
    $candidates += Join-Path $env:CODEX_INSTALL_DIR "codex.bat"
    $candidates += Join-Path $env:CODEX_INSTALL_DIR "codex.ps1"
  }
  if ($env:APPDATA) {
    $npmRoot = Join-Path $env:APPDATA "npm"
    $candidates += Join-Path $npmRoot "codex.cmd"
    $candidates += Join-Path $npmRoot "codex.bat"
    $candidates += Join-Path $npmRoot "codex.ps1"
  }
  if ($npmPrefix) {
    $candidates += Join-Path (Join-Path $npmPrefix "bin") "codex"
  }
  if ($userProfileRoot) {
    $candidates += Join-Path (Join-Path (Join-Path $userProfileRoot ".npm-global") "bin") "codex"
    $candidates += Join-Path (Join-Path (Join-Path $userProfileRoot ".local") "bin") "codex"
  }
  if ($env:LOCALAPPDATA) {
    foreach ($standaloneRoot in @(
      (Join-Path $env:LOCALAPPDATA "Programs\OpenAI\Codex\bin"),
      (Join-Path $env:LOCALAPPDATA "Programs\Codex\bin"),
      (Join-Path $env:LOCALAPPDATA "Programs\codex")
    )) {
      $candidates += Join-Path $standaloneRoot "codex.exe"
      $candidates += Join-Path $standaloneRoot "codex.cmd"
      $candidates += Join-Path $standaloneRoot "codex.bat"
      $candidates += Join-Path $standaloneRoot "codex.ps1"
    }
  }
  if ($env:ProgramFiles) {
    $candidates += Join-Path $env:ProgramFiles "nodejs\codex.cmd"
    $candidates += Join-Path $env:ProgramFiles "OpenAI\Codex\bin\codex.exe"
    $candidates += Join-Path $env:ProgramFiles "OpenAI\Codex\bin\codex.cmd"
    $candidates += Join-Path $env:ProgramFiles "OpenAI\Codex\bin\codex.bat"
    $candidates += Join-Path $env:ProgramFiles "Codex\bin\codex.exe"
    $candidates += Join-Path $env:ProgramFiles "Codex\bin\codex.cmd"
    $candidates += Join-Path $env:ProgramFiles "Codex\bin\codex.bat"
  }
  $candidates += "/opt/homebrew/bin/codex"
  $candidates += "/usr/local/bin/codex"
  $candidates += Get-WindowsRegisteredCodexCandidates
  return @($candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) })
}

function Get-CodexCommonCandidate {
  return Get-FirstExistingFile -Paths (Get-CodexCommonCandidates)
}

function Get-CodexConfiguredCandidate {
  $settingsPaths = @()
  if ($env:TFAGENT_CODEX_CONFIG) {
    $settingsPaths += $env:TFAGENT_CODEX_CONFIG
  }
  if ($env:APPDATA) {
    $settingsPaths += Join-Path $env:APPDATA "TFAgent\settings.json"
    $settingsPaths += Join-Path $env:APPDATA "PremiereAgent\settings.json"
  }
  if ($env:LOCALAPPDATA) {
    $settingsPaths += Join-Path $env:LOCALAPPDATA "TFAgent\settings.json"
  }
  if ($env:XDG_CONFIG_HOME) {
    $settingsPaths += Join-Path (Join-Path $env:XDG_CONFIG_HOME "TFAgent") "settings.json"
    $settingsPaths += Join-Path (Join-Path $env:XDG_CONFIG_HOME "PremiereAgent") "settings.json"
  }
  if ($env:HOME) {
    $appSupport = Join-Path (Join-Path $env:HOME "Library") "Application Support"
    $configHome = Join-Path $env:HOME ".config"
    $settingsPaths += Join-Path (Join-Path $appSupport "TFAgent") "settings.json"
    $settingsPaths += Join-Path (Join-Path $appSupport "PremiereAgent") "settings.json"
    $settingsPaths += Join-Path (Join-Path $configHome "TFAgent") "settings.json"
    $settingsPaths += Join-Path (Join-Path $configHome "PremiereAgent") "settings.json"
  }

  foreach ($settingsPath in $settingsPaths) {
    if (!(Test-Path -LiteralPath $settingsPath -PathType Leaf)) {
      continue
    }
    try {
      $settings = Get-Content -Raw -LiteralPath $settingsPath | ConvertFrom-Json
      foreach ($key in @("codexPath", "codexBin", "codexBinary", "codexCliPath")) {
        $value = $settings.$key
        if ($value -and (Test-Path -LiteralPath $value -PathType Leaf)) {
          return $value
        }
      }
    } catch {
      continue
    }
  }
  return ""
}

function Get-PremiereStatus {
  $programFiles = [Environment]::GetFolderPath("ProgramFiles")
  $adobeRoot = if ($programFiles) { Join-Path $programFiles "Adobe" } else { "" }
  if ($adobeRoot -and (Test-Path -LiteralPath $adobeRoot)) {
    $premiere = Get-ChildItem -LiteralPath $adobeRoot -Directory -Filter "Adobe Premiere Pro*" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($premiere) {
      return @{ Ready = $true; Detail = $premiere.FullName }
    }
  }
  return @{ Ready = $false; Detail = "Install Adobe Premiere Pro first." }
}

function Get-LocalDataRoot {
  $localRoot = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { [Environment]::GetFolderPath("LocalApplicationData") }
  if (!$localRoot) {
    return ""
  }
  return Join-Path $localRoot "TFAgent"
}

function Get-ComponentVenvPythonPath {
  param([ValidateSet("whisperx", "supertonic", "cloud-tts", "cutout")][string] $Name)
  return Get-TFAgentComponentPython -Name $Name
}

function Get-LegacyManagedPythonPath {
  $root = Get-LocalDataRoot
  if (!$root) { return "" }
  if (Test-TFAgentWindowsPlatform) {
    return Join-Path $root "tools\python\.venv\Scripts\python.exe"
  }
  return Join-Path $root "tools/python/.venv/bin/python"
}

function Get-WhisperXPythonCandidates {
  $candidates = @(
    (Get-ComponentVenvPythonPath -Name "whisperx"),
    (Get-LegacyManagedPythonPath)
  )
  return @($candidates | Where-Object { $_ } | Select-Object -Unique)
}

function Test-PythonModulesInstalled {
  param(
    [string[]] $Modules,
    [ValidateSet("whisperx", "supertonic", "cloud-tts", "cutout")][string] $Component,
    [string] $PythonPath = ""
  )

  $venvPython = if ($PythonPath) { $PythonPath } else { Get-ComponentVenvPythonPath -Name $Component }
  if (!$venvPython -or !(Test-Path -LiteralPath $venvPython -PathType Leaf)) {
    return $false
  }
  $moduleList = ($Modules | ForEach-Object { "'$_'" }) -join ","
  $code = "import importlib.util, sys; missing=[m for m in [$moduleList] if importlib.util.find_spec(m) is None]; sys.exit(1 if missing else 0)"
  try {
    & $venvPython -c $code | Out-Null
    return $LASTEXITCODE -eq 0
  } catch {
    return $false
  }
}

function Get-CodexStatus {
  $candidates = @()
  $envWarning = ""
  if ($env:CODEX_BIN) {
    if (Test-Path -LiteralPath $env:CODEX_BIN -PathType Leaf) {
      $candidates += $env:CODEX_BIN
    } else {
      $envWarning = "CODEX_BIN points to a missing file: $env:CODEX_BIN"
    }
  }
  $configured = Get-CodexConfiguredCandidate
  if ($configured) { $candidates += $configured }
  $pathSource = Get-CommandSource @("codex", "codex.cmd", "codex.exe", "codex.bat", "codex.com", "codex.ps1")
  if ($pathSource) { $candidates += $pathSource }
  $candidates += Get-CodexCommonCandidates
  $uniqueCandidates = @()
  foreach ($candidate in $candidates) {
    if (!$candidate) { continue }
    if (!($uniqueCandidates | Where-Object { $_.Equals($candidate, [System.StringComparison]::OrdinalIgnoreCase) })) {
      $uniqueCandidates += $candidate
    }
  }
  if ($uniqueCandidates.Count -eq 0) {
    $detail = "Not found. Recommended setup installs it, or set CODEX_BIN."
    if ($envWarning) {
      $detail = "$envWarning. $detail"
    }
    return @{ Ready = $false; Detail = $detail; InstallNeeded = $true }
  }
  $source = ""
  $version = ""
  $probeFailures = @()
  foreach ($candidate in $uniqueCandidates) {
    $result = Invoke-CaptureResult -FilePath $candidate -Arguments @("--version")
    $firstLine = (($result.Output -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -First 1)
    if ($result.ExitCode -eq 0 -and (Test-CodexVersionText -Version $firstLine)) {
      $source = $candidate
      $version = $firstLine.Trim()
      break
    }
    $probeFailures += (ConvertTo-RedactedCodexDiagnostic -Text $result.Output)
  }
  if (!$source) {
    $detail = "Codex candidates were found, but every 'codex --version' probe failed. The installer will repair the CLI without deleting login data."
    $diagnostic = $probeFailures | Where-Object { $_ } | Select-Object -First 1
    if ($diagnostic) { $detail += " First error: $diagnostic" }
    return @{ Ready = $false; Detail = $detail; InstallNeeded = $true }
  }
  $authResult = Invoke-CaptureResult -FilePath $source -Arguments @("login", "status")
  if ($authResult.ExitCode -ne 0) {
    $authDiagnostic = ConvertTo-RedactedCodexDiagnostic -Text $authResult.Output
    $expired = $authDiagnostic -match "(?i)expired"
    $knownMissing = $expired -or $authDiagnostic -match "(?i)not logged|not authenticated|unauthenticated|sign in|login"
    if ($knownMissing -or !$authDiagnostic) {
      $reason = if ($expired) { "login expired" } else { "login required" }
      return @{ Ready = $false; Detail = "Codex CLI $reason at $source. Existing CLI files will be preserved; run an interactive login only."; AuthRequired = $true; Source = $source; Version = $version }
    }
    return @{ Ready = $false; Detail = "Codex CLI authentication probe failed at ${source}: $authDiagnostic"; AuthUnknown = $true; Source = $source; Version = $version }
  }
  return @{ Ready = $true; Detail = "$source ($version; login ready)"; Source = $source; Version = $version }
}

function Get-WhisperXStatus {
  $root = Get-LocalDataRoot
  if (!$root) {
    return @{ Ready = $false; Detail = "LOCALAPPDATA is not available." }
  }
  $script = Join-Path $scriptRoot "install-whisperx.ps1"
  if (!(Test-Path -LiteralPath $script -PathType Leaf)) {
    return @{ Ready = $false; Detail = "install-whisperx.ps1 is missing." }
  }
  $powershell = Get-Command "powershell.exe" -ErrorAction SilentlyContinue
  if (!$powershell) {
    return @{ Ready = $false; Detail = "Windows PowerShell is unavailable for the WhisperX status check." }
  }
  $result = Invoke-CaptureResult -FilePath $powershell.Source -Arguments @(
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    $script,
    "-Mode",
    "Status"
  )
  if ($result.ExitCode -eq 0) {
    return @{ Ready = $true; Detail = "Managed WhisperX runtime, worker, runner, FFmpeg, CUDA, and prefetched models are ready." }
  }
  $detail = "Not installed or unhealthy. Full automatic setup installs or repairs it after Python and NVIDIA GPU are ready."
  if ($result.Output) {
    $lastStatusLine = (($result.Output -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -Last 1)
    if ($lastStatusLine) { $detail += " Status: $lastStatusLine" }
  }
  return @{ Ready = $false; Detail = $detail }
}

function Get-TtsStatus {
  $root = Get-LocalDataRoot
  if (!$root) {
    return @{ Ready = $false; Detail = "LOCALAPPDATA is not available." }
  }
  $script = Join-Path $scriptRoot "install-supertone3-tts.ps1"
  if (!(Test-Path -LiteralPath $script -PathType Leaf)) {
    return @{ Ready = $false; Detail = "install-supertone3-tts.ps1 is missing." }
  }
  $powershell = Get-Command "powershell.exe" -ErrorAction SilentlyContinue
  if (!$powershell) {
    return @{ Ready = $false; Detail = "Windows PowerShell is unavailable for the TTS status check." }
  }
  $result = Invoke-CaptureResult -FilePath $powershell.Source -Arguments @(
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    $script,
    "-Mode",
    "Status"
  )
  if ($result.ExitCode -eq 0) {
    return @{ Ready = $true; Detail = "Supertonic engine, CUDA provider, and samples are ready." }
  }
  $detail = "Not installed or unhealthy. Full automatic setup installs or repairs it after Python and NVIDIA GPU are ready."
  if ($result.Output) {
    $lastStatusLine = (($result.Output -split "`r?`n") | Where-Object { $_.Trim() } | Select-Object -Last 1)
    if ($lastStatusLine) { $detail += " Status: $lastStatusLine" }
  }
  return @{ Ready = $false; Detail = $detail }
}

function Get-CloudTtsStatus {
  $script = Join-Path $scriptRoot "install-cloud-tts.ps1"
  if (!(Test-Path -LiteralPath $script -PathType Leaf)) { return @{ Ready = $false; Detail = "install-cloud-tts.ps1 is missing." } }
  & $script -Mode Status *> $null
  if ($LASTEXITCODE -eq 0) { return @{ Ready = $true; Detail = "Typecast/ElevenLabs worker dependencies are ready." } }
  return @{ Ready = $false; Detail = "Not installed. Run install-cloud-tts.ps1 -Mode Install." }
}

function Get-CutoutStatus {
  $script = Join-Path $scriptRoot "install-background-removal.ps1"
  if (!(Test-Path -LiteralPath $script -PathType Leaf)) { return @{ Ready = $false; Detail = "install-background-removal.ps1 is missing." } }
  & $script -Mode Status *> $null
  if ($LASTEXITCODE -eq 0) { return @{ Ready = $true; Detail = "Precision and fast cutout models are ready." } }
  return @{ Ready = $false; Detail = "Not installed. Run install-background-removal.ps1 -Mode Install." }
}

function Get-PythonStatus {
  $runtimeRoot = Join-Path (Get-TFAgentRoot) "runtime\python"
  $python = if (Test-Path -LiteralPath $runtimeRoot -PathType Container) {
    Get-ChildItem -LiteralPath $runtimeRoot -Recurse -File -Filter "python.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  } else { $null }
  if ($python) { return @{ Ready = $true; Detail = $python.FullName } }
  return @{ Ready = $false; Detail = "Not installed. Selected Python features install a private TF agent Python 3.11 automatically." }
}

function Get-FfmpegStatus {
  $ffmpeg = Find-TFAgentFfmpeg
  if ($ffmpeg) {
    try {
      & $ffmpeg -version *> $null
      if ($LASTEXITCODE -eq 0) { return @{ Ready = $true; Detail = $ffmpeg } }
    } catch {}
  }
  return @{ Ready = $false; Detail = "Not installed. Recommended setup installs the shared media runtime." }
}

function Get-NvidiaStatus {
  $smi = Get-CommandSource @("nvidia-smi")
  if (!$smi) {
    return @{ Ready = $false; Detail = "nvidia-smi not found. WhisperX/TTS GPU features need NVIDIA driver/CUDA." }
  }
  $version = Invoke-Capture -FilePath $smi
  return @{ Ready = $true; Detail = if ($version) { $version } else { $smi } }
}

function Get-PanelStatus {
  $installPath = Join-Path $env:APPDATA "Adobe\CEP\extensions\com.dnal.premiereagent"
  $manifest = Join-Path $installPath "CSXS\manifest.xml"
  if (Test-Path -LiteralPath $manifest -PathType Leaf) {
    return @{ Ready = $true; Detail = $installPath }
  }
  return @{ Ready = $false; Detail = "Not installed. Recommended setup installs it." }
}

function Get-SetupStatus {
  param([switch] $ShowProgress)

  if ($ShowProgress) { Write-Setup "FINAL CHECK: Premiere Pro" }
  $premiere = Get-PremiereStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: TF agent panel" }
  $panel = Get-PanelStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: Codex CLI" }
  $codex = Get-CodexStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: FFmpeg" }
  $ffmpeg = Get-FfmpegStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: Background removal" }
  $cutout = Get-CutoutStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: Managed Python" }
  $python = Get-PythonStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: NVIDIA GPU" }
  $nvidia = Get-NvidiaStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: WhisperX (deep engine check; this can take several minutes)" }
  $whisperx = Get-WhisperXStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: TTS engine (deep engine check; this can take several minutes)" }
  $tts = Get-TtsStatus
  if ($ShowProgress) { Write-Setup "FINAL CHECK: Cloud TTS providers" }
  $cloudTts = Get-CloudTtsStatus

  return [ordered]@{
    "Premiere Pro" = $premiere
    "TF agent panel" = $panel
    "Codex CLI" = $codex
    "FFmpeg" = $ffmpeg
    "Background removal" = $cutout
    "Managed Python" = $python
    "NVIDIA GPU" = $nvidia
    "WhisperX" = $whisperx
    "TTS engine" = $tts
    "Cloud TTS providers" = $cloudTts
  }
}

function New-RuntimeStatusItem {
  param(
    [hashtable] $Status,
    [bool] $Applicable = $true
  )
  return [ordered]@{
    ready = [bool]($Applicable -and $Status.Ready)
    applicable = $Applicable
    detail = [string]$Status.Detail
  }
}

function Get-RuntimeSetupStatus {
  $codex = Get-CodexStatus
  $ffmpeg = Get-FfmpegStatus
  $python = Get-PythonStatus
  $nvidia = Get-NvidiaStatus
  $whisperx = if ($nvidia.Ready) { Get-WhisperXStatus } else { @{ Ready = $false; Detail = $nvidia.Detail } }
  $tts = if ($nvidia.Ready) { Get-TtsStatus } else { @{ Ready = $false; Detail = $nvidia.Detail } }
  $cloudTts = Get-CloudTtsStatus
  $cutout = Get-CutoutStatus
  $components = [ordered]@{
    codex = New-RuntimeStatusItem -Status $codex
    ffmpeg = New-RuntimeStatusItem -Status $ffmpeg
    python = New-RuntimeStatusItem -Status $python
    nvidia = New-RuntimeStatusItem -Status $nvidia -Applicable ([bool]$nvidia.Ready)
    whisperx = New-RuntimeStatusItem -Status $whisperx -Applicable ([bool]$nvidia.Ready)
    supertonic = New-RuntimeStatusItem -Status $tts -Applicable ([bool]$nvidia.Ready)
    cloudTts = New-RuntimeStatusItem -Status $cloudTts
    cutout = New-RuntimeStatusItem -Status $cutout
  }
  $ready = $true
  foreach ($item in $components.Values) {
    if ($item.applicable -and !$item.ready) { $ready = $false }
  }
  return [ordered]@{
    schemaVersion = 1
    ready = $ready
    checkedAt = [DateTime]::UtcNow.ToString("o")
    components = $components
  }
}

function Show-RuntimeStatusTable {
  $status = Get-RuntimeSetupStatus
  Write-Host ""
  Write-Host "TF agent runtime status"
  Write-Host "======================="
  foreach ($name in $status.components.Keys) {
    $item = $status.components[$name]
    $mark = if (!$item.applicable) { "NOT APPLICABLE" } elseif ($item.ready) { "OK" } else { "NEEDS SETUP" }
    Write-Host ("{0,-16} {1,-16} {2}" -f $name, $mark, $item.detail)
  }
  $finalMessage = if ($status.ready) { "Final runtime status: READY" } else { "Final runtime status: NEEDS SETUP" }
  Write-Setup $finalMessage
}

function Write-RuntimeStatusJson {
  Get-RuntimeSetupStatus | ConvertTo-Json -Depth 8 -Compress
}

function Show-StatusTable {
  $status = Get-SetupStatus -ShowProgress
  Write-Host ""
  Write-Host "TF agent setup center"
  Write-Host "====================="
  foreach ($name in $status.Keys) {
    $item = $status[$name]
    $mark = if ($item.Ready) { "OK" } elseif ($name -eq "Codex CLI" -and $item.AuthRequired) { "USER_ACTION_REQUIRED" } else { "NEEDS SETUP" }
    Write-Host ("{0,-16} {1,-12} {2}" -f $name, $mark, $item.Detail)
    if ($name -eq "Codex CLI" -and $item.AuthRequired) { Write-Setup (Get-CodexAuthenticationNotice) }
  }
  Write-Host ""
}

function Confirm-Step {
  param(
    [string] $Question,
    [switch] $AssumeYes
  )
  if ($NoInstall) {
    Write-Setup "NoInstall mode: $Question"
    return $false
  }
  if ($AssumeYes) {
    Write-Setup "Auto-approved: $Question"
    return $true
  }
  $answer = Read-Host "$Question [y/N]"
  return $answer -match "^(y|yes)$"
}

function Invoke-InstallerScript {
  param(
    [string] $ScriptName,
    [string[]] $Arguments = @()
  )

  $scriptPath = Join-Path $scriptRoot $ScriptName
  if (!(Test-Path -LiteralPath $scriptPath -PathType Leaf)) {
    throw "Required setup script is missing: $scriptPath"
  }
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $scriptPath @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$ScriptName failed with exit code $LASTEXITCODE"
  }
}

function Install-Panel {
  param([switch] $AssumeYes)

  if (!(Confirm-Step -Question "Install the TF agent Premiere panel now?" -AssumeYes:$AssumeYes)) {
    return
  }
  Invoke-InstallerScript -ScriptName "install-premiere-agent.ps1" -Arguments @("-Mode", "Copy", "-SkipTtsSetup")
}

function Install-CodexCli {
  param([switch] $AssumeYes)

  $status = Get-CodexStatus
  if ($status.Ready) {
    Write-Setup "Codex CLI is already installed and logged in. Skipping install/update to preserve the working CLI and session."
    return
  }
  if ($status.AuthRequired) {
    if (!(Confirm-Step -Question "Start interactive Codex login with the existing CLI? No install or update will run." -AssumeYes:$AssumeYes)) {
      Write-Setup $status.Detail
      return
    }
    Write-Setup "Starting Codex login with the existing CLI. TF agent never reads or copies the login token."
    & $status.Source login
    if ($LASTEXITCODE -ne 0) { throw "Codex login failed with exit code $LASTEXITCODE. Existing CLI and login files were not removed." }
    $afterLogin = Get-CodexStatus
    if (!$afterLogin.Ready) { throw "Codex login finished, but status is not ready: $($afterLogin.Detail)" }
    Write-Setup "Codex login is ready."
    return
  }
  if ($status.AuthUnknown) {
    throw "Codex CLI is installed, but its authentication state could not be classified. No install/update was attempted. Detail: $($status.Detail)"
  }
  if (!(Confirm-Step -Question "Install Codex CLI using the official OpenAI Windows installer?" -AssumeYes:$AssumeYes)) {
    Open-SetupLinks
    return
  }
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm https://chatgpt.com/codex/install.ps1 | iex"
  if ($LASTEXITCODE -ne 0) {
    throw "Codex CLI installer failed. See https://developers.openai.com/codex/cli"
  }
  $installedStatus = Get-CodexStatus
  if ($installedStatus.AuthRequired) {
    Write-Setup "Codex CLI installed. Starting the required interactive login without reinstalling or updating again."
    & $installedStatus.Source login
    if ($LASTEXITCODE -ne 0) { throw "Codex CLI installed, but login failed with exit code $LASTEXITCODE." }
    $installedStatus = Get-CodexStatus
  }
  if (!$installedStatus.Ready) { throw "Codex CLI setup finished, but final status is not ready: $($installedStatus.Detail)" }
  Write-Setup "Codex CLI installed and login is ready."
}

function Install-PythonRuntime {
  param([switch] $AssumeYes)

  if ((Get-PythonStatus).Ready) {
    Write-Setup "TF agent managed Python already found."
    return
  }
  if (!(Confirm-Step -Question "Install the private TF agent Python 3.11 runtime?" -AssumeYes:$AssumeYes)) { return }
  $python = Resolve-TFAgentManagedPython
  Write-Setup "Managed Python ready: $python"
}

function Install-WhisperXEngine {
  param([switch] $AssumeYes)

  if (!(Confirm-Step -Question "Install or repair the WhisperX subtitle engine now? This can take several minutes." -AssumeYes:$AssumeYes)) {
    return
  }
  Invoke-InstallerScript -ScriptName "install-whisperx.ps1"
}

function Install-FfmpegRuntime {
  param([switch] $AssumeYes)
  if ((Get-FfmpegStatus).Ready) { Write-Setup "Shared FFmpeg already found."; return }
  if (!(Confirm-Step -Question "Install the shared TF agent FFmpeg runtime?" -AssumeYes:$AssumeYes)) { return }
  Invoke-InstallerScript -ScriptName "install-ffmpeg.ps1" -Arguments @("-Mode", "Install")
}

function Install-TtsEngine {
  param([switch] $AssumeYes)

  if (!(Confirm-Step -Question "Install or repair the TTS engine now? This can download large GPU packages." -AssumeYes:$AssumeYes)) {
    return
  }
  Invoke-InstallerScript -ScriptName "install-supertone3-tts.ps1"
}

function Install-CloudTtsRuntime {
  Invoke-InstallerScript -ScriptName "install-cloud-tts.ps1" -Arguments @("-Mode", "Install")
}

function Install-CutoutRuntime {
  Invoke-InstallerScript -ScriptName "install-background-removal.ps1" -Arguments @("-Mode", "Install")
}

function Open-Url {
  param([string] $Url)
  try {
    Start-Process $Url | Out-Null
  } catch {
    Write-Setup $Url
  }
}

function Open-SetupLinks {
  Write-Setup "Opening setup links for manual install."
  Open-Url "https://developers.openai.com/codex/cli"
  Open-Url "https://www.python.org/downloads/windows/"
  Open-Url "https://nodejs.org/en/download"
  Open-Url "https://www.nvidia.com/Download/index.aspx"
}

function Get-CodexAuthenticationNotice {
  switch ((Get-UICulture).TwoLetterISOLanguageName) {
    "ko" { return [regex]::Unescape("Codex CLI\ub294 \uc124\uce58\ub418\uc5b4 \uc788\uc9c0\ub9cc \ub85c\uadf8\uc778\uc774 \ud544\uc694\ud558\uac70\ub098 \ub9cc\ub8cc\ub418\uc5c8\uc2b5\ub2c8\ub2e4. \uc124\uce58 \uc624\ub958\uac00 \uc544\ub2d9\ub2c8\ub2e4. AI \uae30\ub2a5\uc744 \uc0ac\uc6a9\ud558\uae30 \uc804\uc5d0 \ud130\ubbf8\ub110\uc5d0\uc11c codex login\uc744 \uc2e4\ud589\ud574 \uc778\uc99d\ud55c \ub4a4 \ud328\ub110 \uc124\uc815\uc5d0\uc11c \uc5f0\uacb0 \uc0c1\ud0dc\ub97c \ud655\uc778\ud558\uc138\uc694. \uc778\uc99d \uc804\uc5d0\ub294 AI \uae30\ub2a5\uc744 \uc0ac\uc6a9\ud560 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4.") }
    "ja" { return [regex]::Unescape("Codex CLI \u306f\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u6e08\u307f\u3067\u3059\u304c\u3001\u30ed\u30b0\u30a4\u30f3\u304c\u5fc5\u8981\u304b\u671f\u9650\u5207\u308c\u3067\u3059\u3002\u30a4\u30f3\u30b9\u30c8\u30fc\u30eb\u30a8\u30e9\u30fc\u3067\u306f\u3042\u308a\u307e\u305b\u3093\u3002AI \u6a5f\u80fd\u3092\u4f7f\u3046\u524d\u306b\u30bf\u30fc\u30df\u30ca\u30eb\u3067 codex login \u3092\u5b9f\u884c\u3057\u3001\u30d1\u30cd\u30eb\u8a2d\u5b9a\u3067\u63a5\u7d9a\u72b6\u614b\u3092\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044\u3002\u8a8d\u8a3c\u3059\u308b\u307e\u3067 AI \u6a5f\u80fd\u306f\u4f7f\u7528\u3067\u304d\u307e\u305b\u3093\u3002") }
    default { return "Codex CLI is installed, but login is required or expired. This is not an installation error. Before using AI features, run codex login in a terminal, then check the connection in panel settings. AI features remain unavailable until authenticated." }
  }
}

function Invoke-RequiredSetupStep {
  param(
    [string] $Name,
    [scriptblock] $Status,
    [scriptblock] $Install,
    [System.Collections.Generic.List[string]] $Failures
  )

  $current = & $Status
  if ($current.Ready) {
    Write-Setup "SKIP ${Name}: already ready. $($current.Detail)"
    return
  }

  if ($Name -eq "Codex CLI" -and $current.AuthRequired) {
    Write-Setup "USER_ACTION_REQUIRED ${Name}: $(Get-CodexAuthenticationNotice) $($current.Detail)"
    return
  }

  Write-Setup "INSTALL ${Name}: $($current.Detail)"
  if ($OfflineOnly) {
    $message = "$Name FAILED: bundled offline runtime item is missing or unhealthy. $($current.Detail)"
    Write-Setup $message
    $Failures.Add($message) | Out-Null
    return
  }
  if ($NoInstall) {
    Write-Setup "NoInstall mode: would install $Name."
    return
  }

  try {
    & $Install
    $after = & $Status
    if (!$after.Ready) {
      throw "$Name installer finished, but the item is still not ready. $($after.Detail)"
    }
    Write-Setup "OK ${Name}: $($after.Detail)"
  } catch {
    $message = "$Name FAILED: $($_.Exception.Message)"
    Write-Setup $message
    $Failures.Add($message) | Out-Null
  }
}

function Invoke-AutomaticSetup {
  param([switch] $IncludeOptional)

  if ($IncludeOptional) {
    Write-Setup "Full automatic setup: checking and installing missing required and optional items."
  } else {
    Write-Setup "Automatic required setup: checking and installing missing required items."
  }
  $failures = [System.Collections.Generic.List[string]]::new()

  Write-Setup "CHECK [1/7] TF agent panel"
  Invoke-RequiredSetupStep -Name "TF agent panel" -Status { Get-PanelStatus } -Install { Install-Panel -AssumeYes } -Failures $failures
  Write-Setup "CHECK [2/7] Codex CLI"
  Invoke-RequiredSetupStep -Name "Codex CLI" -Status { Get-CodexStatus } -Install { Install-CodexCli -AssumeYes } -Failures $failures
  Write-Setup "CHECK [3/7] Shared FFmpeg"
  Invoke-RequiredSetupStep -Name "Shared FFmpeg" -Status { Get-FfmpegStatus } -Install { Install-FfmpegRuntime -AssumeYes } -Failures $failures
  Write-Setup "CHECK [4/7] Background removal"
  Invoke-RequiredSetupStep -Name "Background removal" -Status { Get-CutoutStatus } -Install { Install-CutoutRuntime } -Failures $failures

  if ($IncludeOptional) {
    $nvidiaStatus = Get-NvidiaStatus
    Write-Setup "CHECK [5/7] WhisperX subtitles"
    if ($nvidiaStatus.Ready) {
      Invoke-RequiredSetupStep -Name "WhisperX subtitles" -Status { Get-WhisperXStatus } -Install { Install-WhisperXEngine -AssumeYes } -Failures $failures
      Write-Setup "CHECK [6/7] TTS voice engine"
      Invoke-RequiredSetupStep -Name "TTS voice engine" -Status { Get-TtsStatus } -Install { Install-TtsEngine -AssumeYes } -Failures $failures
    } else {
      Write-Setup "NOT_APPLICABLE WhisperX subtitles: $($nvidiaStatus.Detail)"
      Write-Setup "CHECK [6/7] TTS voice engine"
      Write-Setup "NOT_APPLICABLE TTS voice engine: $($nvidiaStatus.Detail)"
    }
    Write-Setup "CHECK [7/7] Typecast/ElevenLabs runtime"
    Invoke-RequiredSetupStep -Name "Typecast/ElevenLabs runtime" -Status { Get-CloudTtsStatus } -Install { Install-CloudTtsRuntime } -Failures $failures
  }

  if ($failures.Count -gt 0) {
    Write-Host ""
    Write-Setup "Required setup finished with errors:"
    foreach ($failure in $failures) {
      Write-Host " - $failure"
    }
  }

  Write-Setup "FINAL CHECK: validating every installed component. Deep GPU checks can take several minutes."
  Show-StatusTable
  if (!$IncludeOptional) {
    Write-Setup "Optional next steps: menu item 2 for full setup, or 6 for WhisperX and 7 for TTS."
  }

  if ($failures.Count -gt 0) {
    throw "Automatic setup failed for $($failures.Count) item(s). See the error list above."
  }
}

function Invoke-RequiredSetup {
  Invoke-AutomaticSetup
}

function Invoke-FullSetup {
  Invoke-AutomaticSetup -IncludeOptional
}

function Invoke-RuntimeRepair {
  Write-Setup "Runtime repair: checking each component and installing only missing or unhealthy items in dependency order."
  Show-RuntimeStatusTable
  $failures = [System.Collections.Generic.List[string]]::new()
  Invoke-RequiredSetupStep -Name "Codex CLI" -Status { Get-CodexStatus } -Install { Install-CodexCli -AssumeYes } -Failures $failures
  Invoke-RequiredSetupStep -Name "Shared FFmpeg" -Status { Get-FfmpegStatus } -Install { Install-FfmpegRuntime -AssumeYes } -Failures $failures
  Invoke-RequiredSetupStep -Name "Background removal" -Status { Get-CutoutStatus } -Install { Install-CutoutRuntime } -Failures $failures
  $nvidiaStatus = Get-NvidiaStatus
  if ($nvidiaStatus.Ready) {
    Invoke-RequiredSetupStep -Name "WhisperX subtitles" -Status { Get-WhisperXStatus } -Install { Install-WhisperXEngine -AssumeYes } -Failures $failures
    Invoke-RequiredSetupStep -Name "TTS voice engine" -Status { Get-TtsStatus } -Install { Install-TtsEngine -AssumeYes } -Failures $failures
  } else {
    Write-Setup "NOT_APPLICABLE WhisperX subtitles: $($nvidiaStatus.Detail)"
    Write-Setup "NOT_APPLICABLE TTS voice engine: $($nvidiaStatus.Detail)"
  }
  Invoke-RequiredSetupStep -Name "Typecast/ElevenLabs runtime" -Status { Get-CloudTtsStatus } -Install { Install-CloudTtsRuntime } -Failures $failures
  Show-RuntimeStatusTable
  if ($failures.Count -gt 0) {
    throw "Runtime repair failed for $($failures.Count) item(s): $($failures -join ' / ')"
  }
}

function Show-SetupMenu {
  while ($true) {
    Show-StatusTable
    Write-Host "FIRST TIME? Press Enter or 1. This installs the required items."
    Write-Host ""
    Write-Host "[Enter] Recommended setup (panel + Codex CLI + shared FFmpeg + background removal)"
    Write-Host "1. Recommended setup (panel + Codex CLI + shared FFmpeg + background removal)"
    Write-Host "2. Full automatic setup (recommended + shared WhisperX/TTS runtime)"
    Write-Host "3. Install/repair the Premiere panel only"
    Write-Host "4. Install Codex CLI for AI features"
    Write-Host "5. Install/repair shared FFmpeg"
    Write-Host "6. Install/repair precision cutout models"
    Write-Host "7. Optional: Install/repair WhisperX subtitles"
    Write-Host "8. Optional: Install/repair TTS voice engine"
    Write-Host "9. Optional: Install cloud TTS runtime"
    Write-Host "10. Open official download/help links"
    Write-Host "0. Exit"
    $choice = Read-Host "Press Enter for recommended setup, or choose a number"
    switch ($choice) {
      "" { Invoke-RequiredSetup }
      "1" { Invoke-RequiredSetup }
      "2" { Invoke-FullSetup }
      "3" { Install-Panel }
      "4" { Install-CodexCli }
      "5" { Install-FfmpegRuntime }
      "6" { Install-CutoutRuntime }
      "7" { Install-WhisperXEngine }
      "8" { Install-TtsEngine }
      "9" { Install-CloudTtsRuntime }
      "10" { Open-SetupLinks }
      "0" { return }
      default { Write-Setup "Unknown selection: $choice" }
    }
  }
}

switch ($Mode) {
  "Status" { Show-StatusTable }
  "RuntimeStatus" { Write-RuntimeStatusJson }
  "RepairRuntimes" { Invoke-RuntimeRepair }
  "InstallPanel" { Install-Panel }
  "SetupRequired" { Invoke-RequiredSetup }
  "SetupAll" { Invoke-FullSetup }
  "Links" { Open-SetupLinks }
  default { Invoke-FullSetup }
}
