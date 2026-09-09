[CmdletBinding()]
param(
  [ValidateSet("Auto", "Link", "Copy")]
  [string] $Mode = "Auto",

  [switch] $Force,

  [switch] $Reinstall,

  [switch] $SkipTtsSetup
)

$ErrorActionPreference = "Stop"

$extensionId = "com.dnal.premiereagent"
$legacyExtensionId = "com.dnal.aeagent"
$sourceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$installRoot = Join-Path $env:APPDATA "Adobe\CEP\extensions"
$installPath = Join-Path $installRoot $extensionId
$knownInstallRoots = @($installRoot)
$programFilesX86 = [Environment]::GetEnvironmentVariable("ProgramFiles(x86)")
$programFiles = [Environment]::GetFolderPath("ProgramFiles")
if ($programFilesX86) {
  $knownInstallRoots += (Join-Path $programFilesX86 "Common Files\Adobe\CEP\extensions")
}
if ($programFiles) {
  $knownInstallRoots += (Join-Path $programFiles "Common Files\Adobe\CEP\extensions")
}
$requiredFiles = @(
  "CSXS\manifest.xml",
  "client\index.html",
  "client\index.js",
  "client\styles.css",
  "client\zoom-in-model.js",
  "client\effect-palette.html",
  "client\effect-palette.css",
  "client\effect-palette.js",
  "client\effect-palette-overlay.ps1",
  "client\lib\CSInterface.js",
  "client\codex-adapter.js",
  "client\license-bridge-client.js",
  "client\license-feature-guard.js",
  "client\license-settings.js",
  "client\license-access-screen.js",
  "bridge\server.js",
  "bridge\codex-premiere-actions.schema.json",
  "bridge\license\license-backend.js",
  "bridge\license\license-config.js",
  "bridge\license\license-errors.js",
  "bridge\license\license-manager.js",
  "bridge\license\license-routes.js",
  "bridge\license\license-state.js",
  "bridge\license\license-store.js",
  "client\audio-tool-model.js",
  "client\media-search-model.js",
  "client\multicam-model.js",
  "client\multicam-audio-model.js",
  "client\silence-ui-model.js",
  "client\subtitle-codex-model.js",
  "client\subtitle-ng-model.js",
  "client\tts-text-model.js",
  "client\tts-provider-worker\main.py",
  "client\tts-provider-worker\runtime-manifest.json",
  "host\index.jsx",
  "runtime-common.ps1",
  "runtime-lock.json",
  "install-ffmpeg.ps1",
  "install-whisperx.ps1",
  "install-supertone3-tts.ps1",
  "install-cloud-tts.ps1",
  "remove-tf-agent-runtime.ps1"
)
$copyExcludedEntries = @(
  ".git",
  "node_modules",
  "after-effects-backup",
  "tests",
  "harnesses",
  "start-dev-preview.ps1",
  "dist"
)

function Write-Step {
  param([string] $Message)
  Write-Host "[TF agent] $Message"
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
    $resolvedPath.StartsWith($resolvedRoot + "\", [System.StringComparison]::OrdinalIgnoreCase)
}

function Test-ReparsePoint {
  param([string] $Path)
  if (!(Test-Path -LiteralPath $Path)) {
    return $false
  }
  $item = Get-Item -LiteralPath $Path -Force
  return (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
}

function Get-InstallerProcessTreeIds {
  $result = @{}
  $processId = [int] $PID

  while ($processId -gt 0 -and !$result.ContainsKey($processId)) {
    $result[$processId] = $true
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
    if (!$process -or [int] $process.ParentProcessId -le 0) {
      break
    }
    $processId = [int] $process.ParentProcessId
  }

  return $result
}

function Stop-PremiereAgentProcesses {
  $installerProcessTreeIds = Get-InstallerProcessTreeIds
  $processes = Get-CimInstance Win32_Process -Filter "Name = 'node.exe' OR Name = 'python.exe' OR Name = 'CEPHtmlEngine.exe' OR Name = 'powershell.exe' OR Name = 'pwsh.exe'" -ErrorAction SilentlyContinue | Where-Object {
    !$installerProcessTreeIds.ContainsKey([int] $_.ProcessId) -and $_.CommandLine -and (
      $_.CommandLine -like "*com.dnal.premiereagent*" -or
      $_.CommandLine -like "*com.dnal.premiereagent.panel*" -or
      $_.CommandLine -like "*com.dnal.aeagent*" -or
      $_.CommandLine -like "*com.dnal.aeagent.panel*" -or
      $_.CommandLine -like "*TFAgentEffectQuickHotkey*" -or
      $_.CommandLine -like "*effect-palette-hotkey.ps1*" -or
      $_.CommandLine -like "*effect-palette-overlay.ps1*" -or
      $_.CommandLine -like "*effect-palette-native-state.json*" -or
      $_.CommandLine -like "*bridge\server.js*" -or
      $_.CommandLine -like "*TFAgent\envs\*" -or
      $_.CommandLine -like "*whisperx-worker.py*"
    )
  }

  foreach ($process in $processes) {
    Write-Step "Stopping TF agent process: $($process.ProcessId) ($($process.Name))"
    Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
  }
}

function Remove-PathSafe {
  param(
    [string] $Path,
    [string[]] $AllowedRoots,
    [switch] $Required
  )

  if (!(Test-Path -LiteralPath $Path)) {
    return $false
  }

  $resolvedPath = Resolve-FullPath $Path
  $isAllowed = $false
  foreach ($root in $AllowedRoots) {
    if ($root -and (Test-IsPathInside -Path $resolvedPath -Root $root)) {
      $isAllowed = $true
      break
    }
  }
  if (!$isAllowed) {
    throw "Refusing to remove unexpected path: $resolvedPath"
  }

  try {
    $item = Get-Item -LiteralPath $resolvedPath -Force
    $isReparsePoint = (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
    if ($isReparsePoint) {
      try {
        Remove-Item -LiteralPath $resolvedPath -Force
      } catch {
        # Windows PowerShell can throw a null-reference error when removing
        # directory symlinks. Delete the reparse point itself without recursion.
        if ($item.PSIsContainer) {
          [System.IO.Directory]::Delete($resolvedPath, $false)
        } else {
          [System.IO.File]::Delete($resolvedPath)
        }
      }
    } else {
      Remove-Item -LiteralPath $resolvedPath -Recurse -Force
    }
    Write-Step "Removed stale path: $resolvedPath"
    return $true
  } catch {
    if ($Required) {
      throw
    }
    Write-Step "Could not remove stale path: $resolvedPath ($($_.Exception.Message))"
    return $false
  }
}

function Clear-CepCacheAndLogs {
  Write-Step "Cleaning CEP extension logs. Saved panel settings are preserved."

  $tempRoot = Resolve-FullPath $env:TEMP
  $targets = New-Object System.Collections.Generic.List[string]

  Get-ChildItem -LiteralPath $tempRoot -Force -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -match "^CEP\d+-PPRO\.log$" -or
    $_.Name -match "^CEPHtmlEngine\d+-PPRO-.+-com\.dnal\.premiereagent\.panel(-renderer)?\.log$" -or
    $_.Name -match "^CEPHtmlEngine\d+-PPRO-.+-com\.dnal\.aeagent\.panel(-renderer)?\.log$"
  } | ForEach-Object {
    $targets.Add($_.FullName)
  }

  foreach ($target in $targets) {
    Remove-PathSafe -Path $target -AllowedRoots @($tempRoot) | Out-Null
  }
}

function Remove-StaleExtensionInstalls {
  Write-Step "Cleaning stale extension folders."

  $removedCount = 0

  foreach ($root in $knownInstallRoots | Select-Object -Unique) {
    if (!(Test-Path -LiteralPath $root)) {
      continue
    }

    Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
      $_.Name -eq $extensionId -or
      $_.Name -eq $legacyExtensionId -or
      $_.Name -eq "$extensionId.panel" -or
      $_.Name -eq "$legacyExtensionId.panel" -or
      $_.Name -like "$extensionId.backup-*"
    } | ForEach-Object {
      if (Remove-PathSafe -Path $_.FullName -AllowedRoots @($root)) {
        $removedCount += 1
      }
    }
  }

  return $removedCount
}

function Remove-ExistingInstall {
  param([string] $Path)

  if (!(Test-Path -LiteralPath $Path)) {
    return
  }

  if (Test-ReparsePoint $Path) {
    Remove-PathSafe -Path $Path -AllowedRoots @($installRoot) -Required | Out-Null
    return
  }

  Remove-PathSafe -Path $Path -AllowedRoots @($installRoot) -Required | Out-Null
}

function Test-AnyExistingInstall {
  foreach ($root in $knownInstallRoots | Select-Object -Unique) {
    if (!(Test-Path -LiteralPath $root)) {
      continue
    }

    $match = Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
      $_.Name -eq $extensionId -or
      $_.Name -eq $legacyExtensionId -or
      $_.Name -eq "$extensionId.panel" -or
      $_.Name -eq "$legacyExtensionId.panel" -or
      $_.Name -like "$extensionId.backup-*"
    } | Select-Object -First 1
    if ($match) {
      return $true
    }
  }
  return $false
}

function Test-InstallerRunsFromInstallPath {
  if (!(Test-Path -LiteralPath $installPath)) {
    return $false
  }
  return (Resolve-FullPath $sourceRoot).TrimEnd("\", "/").Equals((Resolve-FullPath $installPath).TrimEnd("\", "/"), [System.StringComparison]::OrdinalIgnoreCase)
}

function Install-WithCopy {
  Write-Step "Installing with copy mode."
  Remove-ExistingInstall $installPath
  New-Item -ItemType Directory -Force -Path $installPath | Out-Null

  Get-ChildItem -LiteralPath $sourceRoot -Force | Where-Object {
    $_.Name -notin $copyExcludedEntries -and $_.Name -notlike ".*"
  } | ForEach-Object {
    $destination = Join-Path $installPath $_.Name
    Copy-Item -LiteralPath $_.FullName -Destination $destination -Recurse -Force
  }

  "Installed from $sourceRoot at $(Get-Date -Format 'o')" | Set-Content -LiteralPath (Join-Path $installPath ".premiere-agent-install-marker") -Encoding ASCII
  return "Copy"
}

function Install-WithLink {
  Write-Step "Installing with symlink mode."
  Remove-ExistingInstall $installPath
  New-Item -ItemType SymbolicLink -Path $installPath -Target $sourceRoot | Out-Null
  return "Link"
}

function Enable-CepDebugMode {
  Write-Step "Enabling CEP debug mode and verbose logging in HKCU."
  for ($version = 9; $version -le 30; $version += 1) {
    $key = "HKCU:\Software\Adobe\CSXS.$version"
    New-Item -Path $key -Force | Out-Null
    New-ItemProperty -Path $key -Name "PlayerDebugMode" -Value "1" -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $key -Name "LogLevel" -Value "6" -PropertyType String -Force | Out-Null
  }
}

function Test-RequiredFiles {
  foreach ($relativePath in $requiredFiles) {
    $fullPath = Join-Path $sourceRoot $relativePath
    if (!(Test-Path -LiteralPath $fullPath -PathType Leaf)) {
      throw "Required file is missing: $fullPath"
    }
  }
}

function Test-AdobeHosts {
  $adobeRoot = if ($programFiles) { Join-Path $programFiles "Adobe" } else { "" }
  $premiereInstall = $null
  if ($adobeRoot -and (Test-Path -LiteralPath $adobeRoot)) {
    $premiereInstall = Get-ChildItem -LiteralPath $adobeRoot -Directory -Filter "Adobe Premiere Pro*" -ErrorAction SilentlyContinue | Select-Object -First 1
  }
  if ($premiereInstall) {
    Write-Step "Premiere Pro install detected: $($premiereInstall.FullName)"
  } else {
    Write-Step "Premiere Pro was not found under the ProgramFiles Adobe folder. Install may still work if Premiere is installed elsewhere."
  }

  $premiereProcess = Get-Process -Name "Adobe Premiere Pro" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($premiereProcess) {
    Write-Step "Premiere Pro is currently running. Restart it before opening TF agent."
  }
}

function Install-TtsEngineIfAvailable {
  if ($SkipTtsSetup) {
    Write-Step "Optional Python, WhisperX, and TTS setup skipped. The base Premiere panel does not require Python."
    Write-Step "Optional setup guide: $(Join-Path $sourceRoot 'docs\INSTALL-MANUAL-KO.md')"
    return
  }

  $scriptPath = Join-Path $sourceRoot "install-supertone3-tts.ps1"
  if (!(Test-Path -LiteralPath $scriptPath -PathType Leaf)) {
    Write-Step "TTS automatic setup script was not found. The panel can still open."
    return
  }

  Write-Step "Running TTS automatic setup. This can take several minutes on the first install."
  try {
    $powershell = if (Get-Command "powershell.exe" -ErrorAction SilentlyContinue) { "powershell.exe" } else { "pwsh" }
    & $powershell -NoProfile -ExecutionPolicy Bypass -File $scriptPath
    if ($LASTEXITCODE -ne 0) {
      throw "install-supertone3-tts.ps1 exited with code $LASTEXITCODE"
    }
    Write-Step "TTS automatic setup completed."
  } catch {
    Write-Step "TTS automatic setup did not complete: $($_.Exception.Message)"
    Write-Step "TF agent is still installed. Fix Python/NVIDIA/Supertonic access, then use TTS > TTS engine install/repair."
  }
}

function Install-CloudTtsIfAvailable {
  if ($SkipTtsSetup) { return }
  $scriptPath = Join-Path $sourceRoot "install-cloud-tts.ps1"
  if (!(Test-Path -LiteralPath $scriptPath -PathType Leaf)) { Write-Step "Cloud TTS setup script was not found."; return }
  try {
    $powershell = if (Get-Command "powershell.exe" -ErrorAction SilentlyContinue) { "powershell.exe" } else { "pwsh" }
    & $powershell -NoProfile -ExecutionPolicy Bypass -File $scriptPath -Mode Install
    if ($LASTEXITCODE -ne 0) { throw "install-cloud-tts.ps1 exited with code $LASTEXITCODE" }
    Write-Step "Typecast/ElevenLabs runtime setup completed."
  } catch {
    Write-Step "Cloud TTS setup failed: $($_.Exception.Message)"
    Write-Step "TF agent is installed. Run .\install-cloud-tts.ps1 -Mode Install after installing uv."
  }
}

try {
  Write-Step "Source: $sourceRoot"
  Write-Step "Destination: $installPath"
  if (Test-InstallerRunsFromInstallPath) {
    throw "Run install-premiere-agent.ps1 from the TF agent source folder, not from the installed CEP extension folder."
  }

  if ($Reinstall) {
    $Force = $true
    Write-Step "Reinstall option accepted for compatibility. Installer always removes any existing TF agent install before copying the fresh version."
  }

  Test-RequiredFiles
  New-Item -ItemType Directory -Force -Path $installRoot | Out-Null
  Stop-PremiereAgentProcesses
  Clear-CepCacheAndLogs
  if (Test-AnyExistingInstall) {
    Write-Step "Existing TF agent install detected. Removing it before fresh install."
  } else {
    Write-Step "No existing TF agent install found. Installing directly."
  }
  $removedInstallCount = Remove-StaleExtensionInstalls
  if ($removedInstallCount -gt 0) {
    Write-Step "Removed $removedInstallCount existing extension folder(s)."
  }
  Enable-CepDebugMode

  $method = $null
  if ($Mode -eq "Copy") {
    $method = Install-WithCopy
  } elseif ($Mode -eq "Link") {
    $method = Install-WithLink
  } else {
    try {
      $method = Install-WithLink
    } catch {
      Write-Step "Symlink failed: $($_.Exception.Message)"
      Write-Step "Falling back to copy mode."
      $method = Install-WithCopy
    }
  }

  Test-AdobeHosts
  Install-TtsEngineIfAvailable
  Install-CloudTtsIfAvailable

  Write-Host ""
  Write-Step "Installed by $method mode."
  Write-Step "Open Premiere Pro, then use Window > Extensions (Legacy) > TF agent."
  exit 0
} catch {
  Write-Error $_.Exception.Message
  exit 1
}

