$ErrorActionPreference = "Stop"

$script:TFAgentSourceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$script:TFAgentRuntimeLockPath = Join-Path $script:TFAgentSourceRoot "runtime-lock.json"

function Get-TFAgentRoot {
  $localRoot = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { [Environment]::GetFolderPath("LocalApplicationData") }
  if (!$localRoot) {
    throw "LOCALAPPDATA is not available. TF agent cannot create its per-user runtime."
  }
  return Join-Path $localRoot "TFAgent"
}

function Get-TFAgentRuntimeLock {
  if (!(Test-Path -LiteralPath $script:TFAgentRuntimeLockPath -PathType Leaf)) {
    throw "TF agent runtime lock is missing: $script:TFAgentRuntimeLockPath"
  }
  return Get-Content -LiteralPath $script:TFAgentRuntimeLockPath -Raw | ConvertFrom-Json
}

function Get-TFAgentComponentRoot {
  param([Parameter(Mandatory = $true)][ValidateSet("whisperx", "supertonic", "cloud-tts", "cutout")][string] $Name)
  return Join-Path (Get-TFAgentRoot) ("components\" + $Name)
}

function Get-TFAgentSharedPythonRoot {
  return Join-Path (Get-TFAgentRoot) "runtime\shared-python"
}

function Test-TFAgentWindowsPlatform {
  return [Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT
}

function Get-TFAgentComponentVenv {
  param([Parameter(Mandatory = $true)][ValidateSet("whisperx", "supertonic", "cloud-tts", "cutout")][string] $Name)
  return Get-TFAgentSharedPythonRoot
}

function Get-TFAgentComponentPython {
  param([Parameter(Mandatory = $true)][ValidateSet("whisperx", "supertonic", "cloud-tts", "cutout")][string] $Name)
  if (Test-TFAgentWindowsPlatform) {
    return Join-Path (Get-TFAgentSharedPythonRoot) "python.exe"
  }
  return Join-Path (Get-TFAgentSharedPythonRoot) "bin\python3"
}

function Get-TFAgentModelRoot {
  param([string] $Name = "")
  $root = Join-Path (Get-TFAgentRoot) "models"
  if ($Name) { return Join-Path $root $Name }
  return $root
}

function Get-TFAgentCacheRoot {
  param([string] $Name = "")
  $root = Join-Path (Get-TFAgentRoot) "cache"
  if ($Name) { return Join-Path $root $Name }
  return $root
}

function Get-TFAgentFfmpegRoot {
  return Join-Path (Get-TFAgentRoot) "tools\ffmpeg"
}

function Find-TFAgentFfmpeg {
  $root = Get-TFAgentFfmpegRoot
  if (!(Test-Path -LiteralPath $root -PathType Container)) {
    return ""
  }
  $match = Get-ChildItem -LiteralPath $root -Recurse -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -ieq "ffmpeg.exe" -or $_.Name -eq "ffmpeg" } |
    Select-Object -First 1
  if ($match) { return $match.FullName }
  return ""
}

function Enter-TFAgentRuntimeMutation {
  param([int] $TimeoutSeconds = 10, [string] $Name = "global")
  $mutex = New-Object System.Threading.Mutex($false, "Local\TFAgentRuntimeMutation-shared-python")
  if (!$mutex.WaitOne([TimeSpan]::FromSeconds($TimeoutSeconds))) {
    $mutex.Dispose()
    throw "Another TF agent install or repair is already running. Wait for it to finish, then retry."
  }
  return $mutex
}

function Exit-TFAgentRuntimeMutation {
  param([System.Threading.Mutex] $Mutex)
  if (!$Mutex) { return }
  try { $Mutex.ReleaseMutex() } catch {}
  $Mutex.Dispose()
}

function Test-TFAgentSha256 {
  param(
    [Parameter(Mandatory = $true)][string] $Path,
    [Parameter(Mandatory = $true)][string] $Expected
  )
  $actual = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($actual -ne $Expected.ToLowerInvariant()) {
    throw "SHA-256 verification failed for $Path. Expected $Expected but received $actual."
  }
}

function Get-TFAgentRuntimePackRoot {
  $candidates = @(
    (Join-Path $script:TFAgentSourceRoot "optional-runtime-pack"),
    (Join-Path (Split-Path -Parent $script:TFAgentSourceRoot) "optional-runtime-pack")
  )
  foreach ($candidate in $candidates) {
    if ((Test-Path -LiteralPath $candidate -PathType Container) -and (Test-Path -LiteralPath (Join-Path $candidate "manifest.json") -PathType Leaf)) {
      return $candidate
    }
  }
  return ""
}

function Invoke-TFAgentDownload {
  param(
    [Parameter(Mandatory = $true)][string] $Url,
    [Parameter(Mandatory = $true)][string] $Destination
  )
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $parent = Split-Path -Parent $Destination
  New-Item -ItemType Directory -Force -Path $parent | Out-Null
  $partial = $Destination + ".partial"
  if (Test-Path -LiteralPath $partial) { Remove-Item -LiteralPath $partial -Force }
  try {
    Invoke-WebRequest -Uri $Url -OutFile $partial -UseBasicParsing
    Move-Item -LiteralPath $partial -Destination $Destination -Force
  } finally {
    if (Test-Path -LiteralPath $partial) { Remove-Item -LiteralPath $partial -Force -ErrorAction SilentlyContinue }
  }
}

function Resolve-TFAgentUv {
  param([switch] $NoDownload)
  $runtimeLock = Get-TFAgentRuntimeLock
  $bootstrapRoot = Join-Path (Get-TFAgentRoot) "bootstrap\uv"
  $uvPath = Join-Path $bootstrapRoot "uv.exe"
  if (Test-Path -LiteralPath $uvPath -PathType Leaf) {
    & $uvPath --version *> $null
    if ($LASTEXITCODE -eq 0) { return $uvPath }
  }

  $archiveName = "uv-x86_64-pc-windows-msvc-$($runtimeLock.uv.version).zip"
  $archivePath = Join-Path $bootstrapRoot $archiveName
  $packRoot = Get-TFAgentRuntimePackRoot
  $packArchive = if ($packRoot) { Join-Path $packRoot ("uv\" + $archiveName) } else { "" }
  New-Item -ItemType Directory -Force -Path $bootstrapRoot | Out-Null
  if ($packArchive -and (Test-Path -LiteralPath $packArchive -PathType Leaf)) {
    Copy-Item -LiteralPath $packArchive -Destination $archivePath -Force
  } elseif (!$NoDownload) {
    Invoke-TFAgentDownload -Url ([string] $runtimeLock.uv.url) -Destination $archivePath
  } else {
    throw "TF agent managed uv is missing and downloads are disabled."
  }
  Test-TFAgentSha256 -Path $archivePath -Expected ([string] $runtimeLock.uv.sha256)
  $extractRoot = Join-Path $bootstrapRoot "extract"
  if (Test-Path -LiteralPath $extractRoot) { Remove-Item -LiteralPath $extractRoot -Recurse -Force }
  Expand-Archive -LiteralPath $archivePath -DestinationPath $extractRoot -Force
  $found = Get-ChildItem -LiteralPath $extractRoot -Recurse -File | Where-Object { $_.Name -ieq "uv.exe" } | Select-Object -First 1
  if (!$found) { throw "uv archive was verified but uv.exe was not found after extraction." }
  Copy-Item -LiteralPath $found.FullName -Destination $uvPath -Force
  Remove-Item -LiteralPath $extractRoot -Recurse -Force
  & $uvPath --version *> $null
  if ($LASTEXITCODE -ne 0) { throw "Managed uv failed its version check: $uvPath" }
  return $uvPath
}

function Resolve-TFAgentManagedPython {
  param([switch] $NoDownload)
  $runtimeLock = Get-TFAgentRuntimeLock
  $uv = Resolve-TFAgentUv -NoDownload:$NoDownload
  $pythonRoot = Join-Path (Get-TFAgentRoot) "runtime\python"
  New-Item -ItemType Directory -Force -Path $pythonRoot | Out-Null
  $previousInstallDir = $env:UV_PYTHON_INSTALL_DIR
  try {
    $env:UV_PYTHON_INSTALL_DIR = $pythonRoot
    $previousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
      $found = @(& $uv python find ([string] $runtimeLock.python) --managed-python 2>$null)
      $findExitCode = $LASTEXITCODE
    } finally {
      $ErrorActionPreference = $previousErrorActionPreference
    }
    $python = [string] ($found | Select-Object -First 1)
    if ($findExitCode -ne 0 -or !$python -or !(Test-Path -LiteralPath $python.Trim() -PathType Leaf)) {
      if ($NoDownload) { throw "Managed Python $($runtimeLock.python) is missing and downloads are disabled." }
      & $uv python install ([string] $runtimeLock.python) --install-dir $pythonRoot --no-bin --no-registry
      if ($LASTEXITCODE -ne 0) { throw "uv failed to install managed Python $($runtimeLock.python)." }
      $found = @(& $uv python find ([string] $runtimeLock.python) --managed-python 2>$null)
      $python = [string] ($found | Select-Object -First 1)
    }
    $python = $python.Trim()
    if (!(Test-Path -LiteralPath $python -PathType Leaf)) { throw "Managed Python executable was not resolved after installation." }
    & $python -c "import sys; raise SystemExit(0 if sys.version_info[:2] == (3, 11) else 1)"
    if ($LASTEXITCODE -ne 0) { throw "Managed Python is not Python 3.11: $python" }
    return $python
  } finally {
    $env:UV_PYTHON_INSTALL_DIR = $previousInstallDir
  }
}

function Test-TFAgentVenvPip {
  param([Parameter(Mandatory = $true)][string] $PythonPath)
  $previousErrorActionPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = "Continue"
    & $PythonPath -m pip --version *> $null
    $exitCode = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
  return ($exitCode -eq 0)
}

function Ensure-TFAgentComponentVenv {
  param([Parameter(Mandatory = $true)][ValidateSet("whisperx", "supertonic", "cloud-tts", "cutout")][string] $Name)
  $uv = Resolve-TFAgentUv
  $managedPython = Resolve-TFAgentManagedPython
  $venv = Get-TFAgentComponentVenv -Name $Name
  $python = Get-TFAgentComponentPython -Name $Name
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $venv) | Out-Null
  if (!(Test-Path -LiteralPath $python -PathType Leaf)) {
    $managedRoot = Split-Path -Parent $managedPython
    New-Item -ItemType Directory -Force -Path $venv | Out-Null
    Copy-Item -Path (Join-Path $managedRoot "*") -Destination $venv -Recurse -Force
  }
  if (!(Test-Path -LiteralPath $python -PathType Leaf)) { throw "Shared TF agent Python was not created: $python" }
  if (!(Test-TFAgentVenvPip -PythonPath $python)) {
    & $uv pip install --python $python --system --break-system-packages "pip" "wheel" "setuptools<82"
    if ($LASTEXITCODE -ne 0) { throw "uv failed to repair pip in the $Name environment at $venv." }
    if (!(Test-TFAgentVenvPip -PythonPath $python)) { throw "$Name environment pip is unavailable after repair: $python" }
  }
  return @{ Uv = $uv; Python = $python; Venv = $venv }
}

function Set-TFAgentComponentState {
  param(
    [Parameter(Mandatory = $true)][string] $Name,
    [Parameter(Mandatory = $true)][bool] $Ready,
    [string] $Version = "",
    [string] $Command = "",
    [string] $Detail = ""
  )
  $root = Get-TFAgentRoot
  $stateRoot = Join-Path $root "state"
  $manifestPath = Join-Path $stateRoot "runtime-manifest.json"
  New-Item -ItemType Directory -Force -Path $stateRoot | Out-Null
  $manifest = if (Test-Path -LiteralPath $manifestPath -PathType Leaf) {
    try { Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json } catch { $null }
  } else { $null }
  if (!$manifest) {
    $manifest = [PSCustomObject]@{ schema_version = 1; updated_at = ""; components = [PSCustomObject]@{} }
  }
  if (!$manifest.components) { $manifest | Add-Member -NotePropertyName components -NotePropertyValue ([PSCustomObject]@{}) -Force }
  $relativeCommand = $Command
  if ($Command) {
    $resolvedRoot = [System.IO.Path]::GetFullPath($root).TrimEnd("\", "/")
    $resolvedCommand = [System.IO.Path]::GetFullPath($Command)
    if ($resolvedCommand.StartsWith($resolvedRoot + "\", [System.StringComparison]::OrdinalIgnoreCase)) {
      $relativeCommand = $resolvedCommand.Substring($resolvedRoot.Length + 1)
    }
  }
  $component = [PSCustomObject]@{
    ready = $Ready
    version = $Version
    command = $relativeCommand
    detail = $Detail
    checked_at = [DateTime]::UtcNow.ToString("o")
  }
  $manifest.components | Add-Member -NotePropertyName $Name -NotePropertyValue $component -Force
  $manifest.updated_at = [DateTime]::UtcNow.ToString("o")
  $temporary = $manifestPath + ".tmp"
  $manifest | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $temporary -Encoding UTF8
  Move-Item -LiteralPath $temporary -Destination $manifestPath -Force
  return $manifestPath
}
