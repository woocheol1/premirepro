[CmdletBinding()]
param(
  [string] $OutputRoot = "dist\internal\self-contained-runtime-pack",
  [string] $Wheelhouse = "dist\internal\offline-size-audit\wheelhouse",
  [string] $InstalledRoot = "",
  [string] $Version = "",
  [switch] $ManifestOnly
)

$ErrorActionPreference = "Stop"

$sourceRoot = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$distRoot = Join-Path $sourceRoot "dist"
$outputPath = [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $OutputRoot))
$wheelhousePath = [System.IO.Path]::GetFullPath((Join-Path $sourceRoot $Wheelhouse))
$localData = [Environment]::GetFolderPath("LocalApplicationData")
$installedPath = if ($InstalledRoot) { [System.IO.Path]::GetFullPath($InstalledRoot) } else { Join-Path $localData "TFAgent" }
$lock = Get-Content -LiteralPath (Join-Path $sourceRoot "runtime-lock.json") -Raw | ConvertFrom-Json

function Write-Step {
  param([string] $Message)
  Write-Host "[TF agent offline pack] $Message"
}

function Test-InsideDist {
  param([string] $Path)
  $resolved = [System.IO.Path]::GetFullPath($Path).TrimEnd("\", "/")
  $root = [System.IO.Path]::GetFullPath($distRoot).TrimEnd("\", "/")
  return $resolved.StartsWith($root + "\", [System.StringComparison]::OrdinalIgnoreCase)
}

function Copy-Tree {
  param([string] $Source, [string] $Destination)
  if (!(Test-Path -LiteralPath $Source -PathType Container)) {
    throw "Required runtime source directory is missing: $Source"
  }
  New-Item -ItemType Directory -Force -Path $Destination | Out-Null
  Copy-Item -Path (Join-Path $Source "*") -Destination $Destination -Recurse -Force
}

function Find-ManagedPython {
  $pythonRoot = Join-Path $installedPath "runtime\python"
  $candidate = Get-ChildItem -LiteralPath $pythonRoot -Recurse -File -Filter "python.exe" -ErrorAction SilentlyContinue |
    Where-Object { $_.Directory.Name -like "cpython-3.11*-windows-x86_64-none" } |
    Sort-Object FullName -Descending |
    Select-Object -First 1
  if (!$candidate) { throw "Managed Python 3.11 source was not found under $pythonRoot" }
  return $candidate.FullName
}

function Find-Uv {
  $command = Get-Command "uv.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) { return $command.Source }
  $candidate = Get-ChildItem -LiteralPath (Join-Path $installedPath "bootstrap\uv") -Recurse -File -Filter "uv.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if (!$candidate) { throw "uv.exe was not found in PATH or the TF agent bootstrap directory." }
  return $candidate.FullName
}

function Find-CodexExecutable {
  $npmRoot = Join-Path ([Environment]::GetFolderPath("ApplicationData")) "npm\node_modules\@openai\codex"
  $candidate = Get-ChildItem -LiteralPath $npmRoot -Recurse -File -Filter "codex.exe" -ErrorAction SilentlyContinue |
    Sort-Object Length -Descending |
    Select-Object -First 1
  if ($candidate) { return $candidate.FullName }
  $command = Get-Command "codex.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) { return $command.Source }
  throw "The standalone Codex executable was not found."
}

function Remove-DevelopmentRuntimeFiles {
  param([string] $PythonRoot)
  $sitePackages = Join-Path $PythonRoot "Lib\site-packages"
  $blockedDirectories = @("__pycache__", "test", "tests", "include", "headers")
  Get-ChildItem -LiteralPath $sitePackages -Recurse -Directory -Force -ErrorAction Stop |
    Where-Object { $_.Name.ToLowerInvariant() -in $blockedDirectories } |
    Sort-Object { $_.FullName.Length } -Descending |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }
  Get-ChildItem -LiteralPath $sitePackages -Recurse -File -Force -ErrorAction Stop |
    Where-Object { $_.Extension.ToLowerInvariant() -in @(".lib", ".h", ".hh", ".hpp", ".hxx", ".cuh", ".pyc", ".pyo") } |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force }
}

function Copy-WhisperModels {
  param([string] $TargetRoot)
  $source = Join-Path $installedPath "models\whisperx"
  $asrName = "models--mobiuslabsgmbh--faster-whisper-large-v3-turbo"
  $alignName = "models--kresnik--wav2vec2-large-xlsr-korean"
  Copy-Tree -Source (Join-Path $source $asrName) -Destination (Join-Path $TargetRoot $asrName)
  Copy-Tree -Source (Join-Path $source ("huggingface\hub\" + $alignName)) -Destination (Join-Path $TargetRoot ("huggingface\hub\" + $alignName))
}

function Write-Manifest {
  param([string] $PackRoot, [string] $PackageVersion)
  Write-Step "Hashing bundled runtime files."
  $files = @(Get-ChildItem -LiteralPath $PackRoot -Recurse -File | Where-Object { $_.Name -ne "manifest.json" } | ForEach-Object {
    [ordered]@{
      path = $_.FullName.Substring($PackRoot.Length + 1).Replace("\", "/")
      bytes = [int64] $_.Length
      sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    }
  })
  $fingerprintSource = ($files | ForEach-Object { "$($_.path):$($_.bytes):$($_.sha256)" }) -join "`n"
  $fingerprintBytes = [System.Text.Encoding]::UTF8.GetBytes($fingerprintSource)
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try { $packId = ([System.BitConverter]::ToString($sha.ComputeHash($fingerprintBytes))).Replace("-", "").ToLowerInvariant() } finally { $sha.Dispose() }
  $installedBytes = [int64]0
  foreach ($entry in $files) { $installedBytes += [int64]$entry.bytes }
  $manifest = [ordered]@{
    schemaVersion = 1
    version = $PackageVersion
    packId = $packId
    createdUtc = [DateTime]::UtcNow.ToString("o")
    installedBytes = $installedBytes
    files = $files
  }
  $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $PackRoot "manifest.json") -Encoding UTF8
}

if (!(Test-InsideDist -Path $outputPath)) { throw "OutputRoot must stay inside dist: $outputPath" }
if (!(Test-Path -LiteralPath $wheelhousePath -PathType Container)) { throw "Offline wheelhouse is missing: $wheelhousePath" }
$packageVersion = if ($Version) { $Version } else { ([regex]::Match((Get-Content -LiteralPath (Join-Path $sourceRoot "CSXS\manifest.xml") -Raw), 'ExtensionBundleVersion="([^"]+)"')).Groups[1].Value }
if ($ManifestOnly) {
  if (!(Test-Path -LiteralPath (Join-Path $outputPath "runtime-root") -PathType Container)) { throw "Runtime pack content is missing for ManifestOnly: $outputPath" }
  Write-Manifest -PackRoot $outputPath -PackageVersion $packageVersion
  Write-Step "Offline runtime pack manifest refreshed: $outputPath"
  exit 0
}
if (Test-Path -LiteralPath $outputPath) { Remove-Item -LiteralPath $outputPath -Recurse -Force }
New-Item -ItemType Directory -Force -Path $outputPath | Out-Null

$runtimeTree = Join-Path $outputPath "runtime-root\TFAgent"
$sharedPython = Join-Path $runtimeTree "runtime\shared-python"
$managedPython = Find-ManagedPython
Write-Step "Copying portable Python from $managedPython"
Copy-Tree -Source (Split-Path -Parent $managedPython) -Destination $sharedPython

$sharedPythonExe = Join-Path $sharedPython "python.exe"
$uv = Find-Uv
$packages = @(
  "whisperx==$($lock.python_packages.whisperx)",
  "torch==$($lock.python_packages.torch)",
  "torchvision==$($lock.python_packages.torchvision)",
  "torchaudio==$($lock.python_packages.torchaudio)",
  "supertonic==$($lock.python_packages.supertonic)",
  "onnxruntime-gpu==$($lock.python_packages.onnxruntime_gpu)",
  "protobuf<7",
  "rembg==$($lock.python_packages.rembg)",
  "pillow==$($lock.python_packages.pillow)",
  "typer==$($lock.python_packages.typer)",
  "httpx2[http2,brotli,zstd]==$($lock.python_packages.httpx2)",
  "pydantic==$($lock.python_packages.pydantic)",
  "typing-extensions==$($lock.python_packages.typing_extensions)",
  "pip==26.2.1",
  "wheel==0.48.0",
  "setuptools==84.0.0"
)
Write-Step "Installing the complete shared Python dependency graph from local wheels."
& $uv pip install --python $sharedPythonExe --system --break-system-packages --no-index --find-links $wheelhousePath @packages
if ($LASTEXITCODE -ne 0) { throw "Offline shared Python installation failed with exit code $LASTEXITCODE" }
& $uv pip install --python $sharedPythonExe --system --break-system-packages --no-index --find-links $wheelhousePath --force-reinstall "onnxruntime-gpu==$($lock.python_packages.onnxruntime_gpu)" "protobuf<7"
if ($LASTEXITCODE -ne 0) { throw "GPU ONNX Runtime ownership repair failed with exit code $LASTEXITCODE" }
Remove-DevelopmentRuntimeFiles -PythonRoot $sharedPython

Write-Step "Copying full offline model set without duplicate Whisper ASR snapshots."
Copy-WhisperModels -TargetRoot (Join-Path $runtimeTree "models\whisperx")
Copy-Tree -Source (Join-Path $installedPath "models\rembg") -Destination (Join-Path $runtimeTree "models\rembg")
Copy-Tree -Source (Join-Path ([Environment]::GetFolderPath("UserProfile")) ".cache\supertonic3") -Destination (Join-Path $runtimeTree "models\supertonic\supertonic3")
Copy-Tree -Source (Join-Path $installedPath "tts\samples") -Destination (Join-Path $runtimeTree "tts\samples")

Write-Step "Copying FFmpeg and ffprobe."
$ffmpegSource = Join-Path $installedPath "tools\ffmpeg\$($lock.ffmpeg.version)"
$ffmpegTarget = Join-Path $runtimeTree "tools\ffmpeg\$($lock.ffmpeg.version)"
New-Item -ItemType Directory -Force -Path $ffmpegTarget | Out-Null
foreach ($name in @("ffmpeg.exe", "ffprobe.exe", "LICENSE", "README.txt")) {
  $match = Get-ChildItem -LiteralPath $ffmpegSource -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -ieq $name } | Select-Object -First 1
  if ($match) { Copy-Item -LiteralPath $match.FullName -Destination (Join-Path $ffmpegTarget $match.Name) -Force }
}
foreach ($required in @("ffmpeg.exe", "ffprobe.exe")) {
  if (!(Test-Path -LiteralPath (Join-Path $ffmpegTarget $required) -PathType Leaf)) { throw "Required FFmpeg binary is missing: $required" }
}

Write-Step "Copying standalone Codex CLI without login state."
$codexTarget = Join-Path $outputPath "runtime-root\Programs\OpenAI\Codex\bin"
New-Item -ItemType Directory -Force -Path $codexTarget | Out-Null
$codexSource = Find-CodexExecutable
$codexVersion = @(& $codexSource --version 2>$null | Select-Object -First 1) -join ""
if ($codexVersion -notmatch [regex]::Escape([string]$lock.codex.version)) { throw "Codex version mismatch. Expected $($lock.codex.version), received $codexVersion" }
Copy-Item -LiteralPath $codexSource -Destination (Join-Path $codexTarget "codex.exe") -Force
Copy-Item -LiteralPath (Join-Path $sourceRoot "installer\THIRD-PARTY-NOTICES.md") -Destination (Join-Path $outputPath "THIRD-PARTY-NOTICES.md") -Force

Write-Manifest -PackRoot $outputPath -PackageVersion $packageVersion
Write-Step "Offline runtime pack: $outputPath"
