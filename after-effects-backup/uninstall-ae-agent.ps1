[CmdletBinding()]
param(
  [switch] $Wait
)

$ErrorActionPreference = "Stop"

$extensionId = "com.dnal.aeagent"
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
$scriptPath = $MyInvocation.MyCommand.Path
$scriptRoot = Split-Path -Parent $scriptPath
$isRunningFromInstall = $false

try {
  $resolvedScriptRoot = [System.IO.Path]::GetFullPath($scriptRoot).TrimEnd("\", "/")
  $resolvedInstallPath = [System.IO.Path]::GetFullPath($installPath).TrimEnd("\", "/")
  $isRunningFromInstall = $resolvedScriptRoot.Equals($resolvedInstallPath, [System.StringComparison]::OrdinalIgnoreCase)
} catch {
  $isRunningFromInstall = $false
}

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
      Remove-Item -LiteralPath $resolvedPath -Force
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

function Remove-StaleExtensionSiblings {
  Write-Step "Cleaning stale AE Agent extension folders."

  foreach ($root in $knownInstallRoots | Select-Object -Unique) {
    if (!(Test-Path -LiteralPath $root)) {
      continue
    }

    Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
      $_.Name -eq "$extensionId.panel" -or
      $_.Name -like "$extensionId.backup-*"
    } | ForEach-Object {
      Remove-PathSafe -Path $_.FullName -AllowedRoots @($root) | Out-Null
    }
  }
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

function New-DeleteScript {
  param(
    [string] $TargetPath,
    [string] $CompletionFile
  )

  $deleteScript = Join-Path $env:TEMP ("ae-agent-uninstall-" + [guid]::NewGuid().ToString("N") + ".ps1")
  $escapedTarget = $TargetPath.Replace("'", "''")
  $escapedCompletion = $CompletionFile.Replace("'", "''")

  @"
`$ErrorActionPreference = 'Stop'
try {
  `$target = '$escapedTarget'
  `$lastError = `$null
  for (`$attempt = 0; `$attempt -lt 60; `$attempt += 1) {
    Start-Sleep -Milliseconds 500
    try {
      if (Test-Path -LiteralPath `$target) {
        `$item = Get-Item -LiteralPath `$target -Force
        `$isReparsePoint = ((`$item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
        if (`$isReparsePoint) {
          Remove-Item -LiteralPath `$target -Force
        } else {
          Remove-Item -LiteralPath `$target -Recurse -Force
        }
      }
      'OK' | Set-Content -LiteralPath '$escapedCompletion' -Encoding ASCII
      exit 0
    } catch {
      `$lastError = `$_.Exception.Message
    }
  }
  ('ERROR: ' + `$lastError) | Set-Content -LiteralPath '$escapedCompletion' -Encoding UTF8
  exit 1
} catch {
  ('ERROR: ' + `$_.Exception.Message) | Set-Content -LiteralPath '$escapedCompletion' -Encoding UTF8
  exit 1
}
"@ | Set-Content -LiteralPath $deleteScript -Encoding ASCII

  return $deleteScript
}

function Invoke-DeferredDelete {
  param([string] $TargetPath)

  $completionFile = Join-Path $env:TEMP ("ae-agent-uninstall-result-" + [guid]::NewGuid().ToString("N") + ".txt")
  $deleteScript = New-DeleteScript -TargetPath $TargetPath -CompletionFile $completionFile
  Write-Step "Scheduling removal: $TargetPath"

  $process = Start-Process -FilePath "powershell.exe" -ArgumentList @(
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    $deleteScript
  ) -WindowStyle Hidden -PassThru

  if ($Wait) {
    $process.WaitForExit()
    $result = if (Test-Path -LiteralPath $completionFile) {
      Get-Content -LiteralPath $completionFile -Raw
    } else {
      ""
    }
    Remove-Item -LiteralPath $completionFile,$deleteScript -Force -ErrorAction SilentlyContinue
    if ($process.ExitCode -ne 0 -or ($result -and $result -notmatch "^OK")) {
      throw "Deferred uninstall failed. $result"
    }
  } else {
    Write-Step "Removal will finish in the background."
  }
}

try {
  Stop-AeAgentProcesses
  Clear-CepCacheAndLogs
  Remove-StaleExtensionSiblings

  if (!(Test-Path -LiteralPath $installPath)) {
    Write-Step "Extension is not installed at $installPath"
    exit 0
  }

  $removedNow = $false
  $scheduled = $false

  if ($isRunningFromInstall) {
    Write-Step "Uninstaller is running from the installed extension folder."
    $Wait = $false
    Invoke-DeferredDelete -TargetPath $installPath
    $scheduled = $true
  } else {
    try {
      $item = Get-Item -LiteralPath $installPath -Force
      $isReparsePoint = (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
      if ($isReparsePoint) {
        Remove-PathSafe -Path $installPath -AllowedRoots @($installRoot) -Required | Out-Null
      } else {
        Remove-PathSafe -Path $installPath -AllowedRoots @($installRoot) -Required | Out-Null
      }
      $removedNow = $true
    } catch {
      Write-Step "Immediate removal failed: $($_.Exception.Message)"
      $Wait = $false
      Invoke-DeferredDelete -TargetPath $installPath
      $scheduled = $true
    }
  }

  if ($removedNow) {
    Write-Step "Removed $installPath"
  } elseif ($scheduled) {
    Write-Step "Removal has been scheduled. It will finish after any process using the folder exits."
  }
  Write-Step "Restart After Effects if it is currently open."
  exit 0
} catch {
  Write-Error $_.Exception.Message
  exit 1
}
