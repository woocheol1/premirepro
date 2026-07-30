[CmdletBinding()]
param(
  [ValidateSet("Menu", "Status", "InstallPanel", "SetupRequired", "SetupAll", "Links")]
  [string] $Mode = "Menu",

  [switch] $NoInstall
)

$ErrorActionPreference = "Stop"

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$scriptRoot = [System.IO.Path]::GetFullPath($scriptRoot)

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

function Get-CodexCommonCandidate {
  $candidates = @()
  $home = if ($env:HOME) { $env:HOME } else { "" }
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
  if ($home) {
    $candidates += Join-Path (Join-Path (Join-Path $home ".npm-global") "bin") "codex"
    $candidates += Join-Path (Join-Path (Join-Path $home ".local") "bin") "codex"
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
  return Get-FirstExistingFile -Paths $candidates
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

function Get-SharedVenvPythonPath {
  $root = Get-LocalDataRoot
  if (!$root) {
    return ""
  }
  return Join-Path $root "tools\python\.venv\Scripts\python.exe"
}

function Test-PythonModulesInstalled {
  param([string[]] $Modules)

  $venvPython = Get-SharedVenvPythonPath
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
  $source = ""
  $envWarning = ""
  if ($env:CODEX_BIN) {
    if (Test-Path -LiteralPath $env:CODEX_BIN -PathType Leaf) {
      $source = $env:CODEX_BIN
    } else {
      $envWarning = "CODEX_BIN points to a missing file: $env:CODEX_BIN"
    }
  }
  if (!$source) {
    $source = Get-CodexConfiguredCandidate
  }
  if (!$source) {
    $source = Get-CommandSource @("codex", "codex.cmd", "codex.exe", "codex.bat", "codex.com", "codex.ps1")
  }
  if (!$source) {
    $source = Get-CodexCommonCandidate
  }
  if (!$source -and $env:CODEX_BIN -and (Test-Path -LiteralPath $env:CODEX_BIN)) {
    $source = $env:CODEX_BIN
  }
  if (!$source) {
    $detail = "Not found. Recommended setup installs it, or set CODEX_BIN."
    if ($envWarning) {
      $detail = "$envWarning. $detail"
    }
    return @{ Ready = $false; Detail = $detail }
  }
  $version = Invoke-Capture -FilePath $source -Arguments @("--version")
  if (!(Test-CodexVersionText -Version $version)) {
    return @{ Ready = $false; Detail = "Found candidate, but it did not report a Codex CLI version: $source"; InstallNeeded = $true }
  }
  $authStatus = Invoke-Capture -FilePath $source -Arguments @("login", "status")
  if (!$authStatus) {
    return @{ Ready = $false; Detail = "Codex CLI found at $source, but login is required. Run 'codex login' or 'codex login --device-auth'."; AuthRequired = $true }
  }
  return @{ Ready = $true; Detail = "$source ($version; login ready)" }
}

function Get-WhisperXStatus {
  $root = Get-LocalDataRoot
  if (!$root) {
    return @{ Ready = $false; Detail = "LOCALAPPDATA is not available." }
  }
  $runner = Join-Path $root "tools\subtitle\whisperx.cmd"
  if ((Test-Path -LiteralPath $runner -PathType Leaf) -and (Test-PythonModulesInstalled @("whisperx"))) {
    return @{ Ready = $true; Detail = $runner }
  }
  return @{ Ready = $false; Detail = "Not installed. Full automatic setup installs it after Python and NVIDIA GPU are ready." }
}

function Get-TtsStatus {
  $root = Get-LocalDataRoot
  if (!$root) {
    return @{ Ready = $false; Detail = "LOCALAPPDATA is not available." }
  }
  $manifest = Join-Path $root "tts\samples\samples-manifest.json"
  if ((Test-Path -LiteralPath $manifest -PathType Leaf) -and (Test-PythonModulesInstalled @("torch", "supertonic", "onnxruntime"))) {
    return @{ Ready = $true; Detail = $manifest }
  }
  return @{ Ready = $false; Detail = "Not installed. Full automatic setup installs it after Python and NVIDIA GPU are ready." }
}

function Get-CloudTtsStatus {
  $script = Join-Path $scriptRoot "install-cloud-tts.ps1"
  if (!(Test-Path -LiteralPath $script -PathType Leaf)) { return @{ Ready = $false; Detail = "install-cloud-tts.ps1 is missing." } }
  & $script -Mode Status *> $null
  if ($LASTEXITCODE -eq 0) { return @{ Ready = $true; Detail = "Typecast/ElevenLabs worker dependencies are ready." } }
  return @{ Ready = $false; Detail = "Not installed. Run install-cloud-tts.ps1 -Mode Install." }
}

function Get-PythonStatus {
  $py = Get-CommandSource @("py")
  if ($py) {
    $version = Invoke-Capture -FilePath $py -Arguments @("-3", "--version")
    if ($version) {
      return @{ Ready = $true; Detail = "py -3: $version" }
    }
  }
  $python = Get-CommandSource @("python", "python3", "python.exe")
  if ($python) {
    $version = Invoke-Capture -FilePath $python -Arguments @("--version")
    return @{ Ready = $true; Detail = if ($version) { "$python ($version)" } else { $python } }
  }
  return @{ Ready = $false; Detail = "Not found. Recommended setup installs Python 3.11." }
}

function Get-NvidiaStatus {
  $smi = Get-CommandSource @("nvidia-smi")
  if (!$smi) {
    return @{ Ready = $false; Detail = "nvidia-smi not found. WhisperX/TTS GPU features need NVIDIA driver/CUDA." }
  }
  $version = Invoke-Capture -FilePath $smi
  return @{ Ready = $true; Detail = if ($version) { $version } else { $smi } }
}

function Get-NodeStatus {
  $node = Get-CommandSource @("node")
  if (!$node) {
    return @{ Ready = $false; Detail = "Optional. Needed for npm Codex install and developer verification." }
  }
  $version = Invoke-Capture -FilePath $node -Arguments @("--version")
  return @{ Ready = $true; Detail = if ($version) { "$node ($version)" } else { $node } }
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
  return [ordered]@{
    "Premiere Pro" = Get-PremiereStatus
    "TF agent panel" = Get-PanelStatus
    "Codex CLI" = Get-CodexStatus
    "Python 3" = Get-PythonStatus
    "NVIDIA GPU" = Get-NvidiaStatus
    "Node.js" = Get-NodeStatus
    "WhisperX" = Get-WhisperXStatus
    "TTS engine" = Get-TtsStatus
    "Cloud TTS providers" = Get-CloudTtsStatus
  }
}

function Show-StatusTable {
  $status = Get-SetupStatus
  Write-Host ""
  Write-Host "TF agent setup center"
  Write-Host "====================="
  foreach ($name in $status.Keys) {
    $item = $status[$name]
    $mark = if ($item.Ready) { "OK" } else { "NEEDS SETUP" }
    Write-Host ("{0,-16} {1,-12} {2}" -f $name, $mark, $item.Detail)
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
    Write-Setup "Codex CLI already found."
    return
  }
  if ($status.AuthRequired) {
    Write-Setup $status.Detail
    return
  }
  if (!(Confirm-Step -Question "Install Codex CLI using the official OpenAI Windows installer?" -AssumeYes:$AssumeYes)) {
    Open-SetupLinks
    return
  }
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm https://chatgpt.com/codex/install.ps1 | iex"
  if ($LASTEXITCODE -ne 0) {
    throw "Codex CLI installer failed. See https://developers.openai.com/codex/cli"
  }
  Write-Setup "Run 'codex' once in PowerShell to sign in if the panel reports login required."
}

function Install-WithWinget {
  param(
    [string] $Id,
    [string] $Label,
    [switch] $AssumeYes
  )

  if (!(Test-CommandExists "winget")) {
    $message = "winget was not found. Install $Label manually or open setup links from the menu."
    if ($AssumeYes) {
      throw $message
    }
    Write-Setup $message
    Open-SetupLinks
    return
  }
  if (!(Confirm-Step -Question "Install $Label with winget package '$Id'?" -AssumeYes:$AssumeYes)) {
    return
  }
  $wingetArgs = @("install", "--id", $Id, "-e")
  if ($AssumeYes) {
    $wingetArgs += @("--accept-package-agreements", "--accept-source-agreements")
  }
  & winget @wingetArgs
  if ($LASTEXITCODE -ne 0) {
    throw "winget install failed for $Id"
  }
}

function Install-PythonRuntime {
  param([switch] $AssumeYes)

  if ((Get-PythonStatus).Ready) {
    Write-Setup "Python already found."
    return
  }
  Install-WithWinget -Id "Python.Python.3.11" -Label "Python 3.11" -AssumeYes:$AssumeYes
}

function Install-NodeRuntime {
  param([switch] $AssumeYes)

  if ((Get-NodeStatus).Ready) {
    Write-Setup "Node.js already found."
    return
  }
  Install-WithWinget -Id "OpenJS.NodeJS.LTS" -Label "Node.js LTS" -AssumeYes:$AssumeYes
}

function Install-WhisperXEngine {
  param([switch] $AssumeYes)

  if (!(Confirm-Step -Question "Install or repair the WhisperX subtitle engine now? This can take several minutes." -AssumeYes:$AssumeYes)) {
    return
  }
  Invoke-InstallerScript -ScriptName "install-whisperx.ps1"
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

  Write-Setup "INSTALL ${Name}: $($current.Detail)"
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
  Show-StatusTable

  $failures = [System.Collections.Generic.List[string]]::new()

  Invoke-RequiredSetupStep -Name "TF agent panel" -Status { Get-PanelStatus } -Install { Install-Panel -AssumeYes } -Failures $failures
  Invoke-RequiredSetupStep -Name "Codex CLI" -Status { Get-CodexStatus } -Install { Install-CodexCli -AssumeYes } -Failures $failures
  Invoke-RequiredSetupStep -Name "Python 3.11" -Status { Get-PythonStatus } -Install { Install-PythonRuntime -AssumeYes } -Failures $failures

  if ($IncludeOptional) {
    Invoke-RequiredSetupStep -Name "Node.js LTS" -Status { Get-NodeStatus } -Install { Install-NodeRuntime -AssumeYes } -Failures $failures
    Invoke-RequiredSetupStep -Name "WhisperX subtitles" -Status { Get-WhisperXStatus } -Install { Install-WhisperXEngine -AssumeYes } -Failures $failures
    Invoke-RequiredSetupStep -Name "TTS voice engine" -Status { Get-TtsStatus } -Install { Install-TtsEngine -AssumeYes } -Failures $failures
    Invoke-RequiredSetupStep -Name "Typecast/ElevenLabs runtime" -Status { Get-CloudTtsStatus } -Install { Install-CloudTtsRuntime } -Failures $failures
  }

  if ($failures.Count -gt 0) {
    Write-Host ""
    Write-Setup "Required setup finished with errors:"
    foreach ($failure in $failures) {
      Write-Host " - $failure"
    }
  }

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

function Show-SetupMenu {
  while ($true) {
    Show-StatusTable
    Write-Host "FIRST TIME? Press Enter or 1. This installs the required items."
    Write-Host ""
    Write-Host "[Enter] Recommended setup (panel + Codex CLI + Python)"
    Write-Host "1. Recommended setup (panel + Codex CLI + Python)"
    Write-Host "2. Full automatic setup (recommended + Node.js + WhisperX + TTS)"
    Write-Host "3. Install/repair the Premiere panel only"
    Write-Host "4. Install Codex CLI for AI features"
    Write-Host "5. Install Python 3.11 for WhisperX/TTS"
    Write-Host "6. Optional: Install Node.js LTS"
    Write-Host "7. Optional: Install/repair WhisperX subtitles"
    Write-Host "8. Optional: Install/repair TTS voice engine"
    Write-Host "9. Open official download/help links"
    Write-Host "0. Exit"
    $choice = Read-Host "Press Enter for recommended setup, or choose a number"
    switch ($choice) {
      "" { Invoke-RequiredSetup }
      "1" { Invoke-RequiredSetup }
      "2" { Invoke-FullSetup }
      "3" { Install-Panel }
      "4" { Install-CodexCli }
      "5" { Install-PythonRuntime }
      "6" { Install-NodeRuntime }
      "7" { Install-WhisperXEngine }
      "8" { Install-TtsEngine }
      "9" { Open-SetupLinks }
      "0" { return }
      default { Write-Setup "Unknown selection: $choice" }
    }
  }
}

switch ($Mode) {
  "Status" { Show-StatusTable }
  "InstallPanel" { Install-Panel }
  "SetupRequired" { Invoke-RequiredSetup }
  "SetupAll" { Invoke-FullSetup }
  "Links" { Open-SetupLinks }
  default { Show-SetupMenu }
}
