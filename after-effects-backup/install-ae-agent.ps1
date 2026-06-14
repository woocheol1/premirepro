[CmdletBinding()]
param(
  [ValidateSet("Auto", "Link", "Copy")]
  [string] $Mode = "Auto",

  [switch] $Force,

  [switch] $Reinstall
)

$ErrorActionPreference = "Stop"

$extensionId = "com.dnal.aeagent"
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
  "client\lib\CSInterface.js",
  "host\index.jsx",
  "bridge\server.js",
  "bridge\codex-ae-actions.schema.json"
)

function Write-Step {
  param([string] $Message)
  Write-Host "[AE Agent] $Message"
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

function Stop-AeAgentProcesses {
  $processes = Get-CimInstance Win32_Process -Filter "Name = 'node.exe' OR Name = 'CEPHtmlEngine.exe'" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -and (
      $_.CommandLine -like "*com.dnal.aeagent*" -or
      $_.CommandLine -like "*com.dnal.aeagent.panel*" -or
      $_.CommandLine -like "*bridge\server.js*"
    )
  }

  foreach ($process in $processes) {
    Write-Step "Stopping AE Agent process: $($process.ProcessId) ($($process.Name))"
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
  Write-Step "Cleaning CEP cache and AE Agent logs."

  $tempRoot = Resolve-FullPath $env:TEMP
  $targets = New-Object System.Collections.Generic.List[string]
  $cepCache = Join-Path $tempRoot "cep_cache"
  if (Test-Path -LiteralPath $cepCache) {
    $targets.Add($cepCache)
  }

  Get-ChildItem -LiteralPath $tempRoot -Force -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -match "^CEP\d+-AEFT\.log$" -or
    $_.Name -match "^CEPHtmlEngine\d+-AEFT-.+-com\.dnal\.aeagent\.panel(-renderer)?\.log$"
  } | ForEach-Object {
    $targets.Add($_.FullName)
  }

  foreach ($target in $targets) {
    Remove-PathSafe -Path $target -AllowedRoots @($tempRoot) | Out-Null
  }
}

function Remove-StaleExtensionInstalls {
  Write-Step "Cleaning stale AE Agent extension folders."

  foreach ($root in $knownInstallRoots | Select-Object -Unique) {
    if (!(Test-Path -LiteralPath $root)) {
      continue
    }

    Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
      $_.Name -eq $extensionId -or
      $_.Name -eq "$extensionId.panel" -or
      $_.Name -like "$extensionId.backup-*"
    } | ForEach-Object {
      Remove-PathSafe -Path $_.FullName -AllowedRoots @($root) | Out-Null
    }
  }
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

  $marker = Join-Path $Path ".ae-agent-install-marker"
  if ((Test-Path -LiteralPath $marker) -or $Force) {
    Remove-PathSafe -Path $Path -AllowedRoots @($installRoot) -Required | Out-Null
    return
  }

  $backupPath = "$Path.backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  Move-Item -LiteralPath $Path -Destination $backupPath -Force
  Write-Step "Existing folder was moved to: $backupPath"
}

function Install-WithCopy {
  Write-Step "Installing with copy mode."
  Remove-ExistingInstall $installPath
  New-Item -ItemType Directory -Force -Path $installPath | Out-Null

  Get-ChildItem -LiteralPath $sourceRoot -Force | Where-Object {
    $_.Name -notin @(".git", "node_modules")
  } | ForEach-Object {
    $destination = Join-Path $installPath $_.Name
    Copy-Item -LiteralPath $_.FullName -Destination $destination -Recurse -Force
  }

  "Installed from $sourceRoot at $(Get-Date -Format 'o')" | Set-Content -LiteralPath (Join-Path $installPath ".ae-agent-install-marker") -Encoding ASCII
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

function Test-Codex {
  $codex = Get-Command codex.cmd -ErrorAction SilentlyContinue
  if (!$codex) {
    $codex = Get-Command codex -ErrorAction SilentlyContinue
  }

  if (!$codex) {
    Write-Step "Codex CLI was not found on PATH. The panel can still open, but Codex runs need @openai/codex installed."
    return
  }

  try {
    $version = & $codex.Source --version 2>$null
    Write-Step "Codex detected: $($codex.Source) ($version)"
  } catch {
    Write-Step "Codex was found but version check failed: $($codex.Source)"
  }
}

function Test-AfterEffects {
  $aeInstall = Get-ChildItem -LiteralPath "C:\Program Files\Adobe" -Directory -Filter "Adobe After Effects*" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($aeInstall) {
    Write-Step "After Effects install detected: $($aeInstall.FullName)"
  } else {
    Write-Step "After Effects was not found under C:\Program Files\Adobe. Install may still work if AE is installed elsewhere."
  }

  $aeProcess = Get-Process -Name "AfterFX" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($aeProcess) {
    Write-Step "After Effects is currently running. Restart it before opening AE Agent."
  }
}

try {
  Write-Step "Source: $sourceRoot"
  Write-Step "Destination: $installPath"
  if ($Reinstall) {
    $Force = $true
    Write-Step "Reinstall requested. Existing AE Agent copies and CEP cache will be cleaned first."
  }

  Test-RequiredFiles
  New-Item -ItemType Directory -Force -Path $installRoot | Out-Null
  Stop-AeAgentProcesses
  Clear-CepCacheAndLogs
  Remove-StaleExtensionInstalls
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

  Test-AfterEffects
  Test-Codex

  Write-Host ""
  Write-Step "Installed by $method mode."
  Write-Step "Open After Effects, then use Window > Extensions (Legacy) > AE Agent."
  Write-Step "In AE, enable Edit > Preferences > Scripting & Expressions > Allow Scripts To Write Files And Access Network."
  exit 0
} catch {
  Write-Error $_.Exception.Message
  exit 1
}
