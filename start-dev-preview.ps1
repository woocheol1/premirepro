[CmdletBinding()]
param(
  [switch] $Serve,
  [switch] $ValidateOnly,
  [switch] $NoBrowser,
  [ValidateRange(0, 65535)]
  [int] $Port = 0,
  [string] $RepositoryRoot = ""
)

$ErrorActionPreference = "Stop"

function Write-Preview {
  param([string] $Message)
  Write-Host "[TF agent dev preview] $Message"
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

function Get-RepositoryRoot {
  if ($RepositoryRoot) {
    return Resolve-FullPath $RepositoryRoot
  }
  return Resolve-FullPath (Split-Path -Parent $MyInvocation.ScriptName)
}

function Get-PreviewBrowser {
  $candidates = New-Object System.Collections.Generic.List[string]
  $chrome = Get-Command "chrome.exe" -ErrorAction SilentlyContinue
  if ($chrome) { $candidates.Add($chrome.Source) }
  $edge = Get-Command "msedge.exe" -ErrorAction SilentlyContinue
  if ($edge) { $candidates.Add($edge.Source) }

  $programFiles = [Environment]::GetFolderPath("ProgramFiles")
  $programFilesX86 = [Environment]::GetEnvironmentVariable("ProgramFiles(x86)")
  $localAppData = [Environment]::GetFolderPath("LocalApplicationData")
  foreach ($root in @($programFiles, $programFilesX86, $localAppData)) {
    if (!$root) { continue }
    $candidates.Add((Join-Path $root "Google\Chrome\Application\chrome.exe"))
    $candidates.Add((Join-Path $root "Microsoft\Edge\Application\msedge.exe"))
  }

  foreach ($candidate in $candidates | Select-Object -Unique) {
    if ($candidate -and (Test-Path -LiteralPath $candidate -PathType Leaf)) {
      return Resolve-FullPath $candidate
    }
  }
  return ""
}

function Get-PowerShellRunner {
  $current = Join-Path $PSHOME "powershell.exe"
  if (Test-Path -LiteralPath $current -PathType Leaf) {
    return $current
  }
  $current = Join-Path $PSHOME "pwsh.exe"
  if (Test-Path -LiteralPath $current -PathType Leaf) {
    return $current
  }
  $command = Get-Command "powershell.exe", "pwsh.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($command) {
    return $command.Source
  }
  throw "PowerShell was not found."
}

function Assert-PreviewFiles {
  param([string] $Root)

  $clientRoot = Join-Path $Root "client"
  $htmlPath = Join-Path $clientRoot "index.html"
  $mockPath = Join-Path $Root "tests\fixtures\dev-preview-cep-mock.js"
  $ttsQaMockPath = Join-Path $Root "tests\fixtures\dev-preview-tts-qa-node-mock.js"
  foreach ($required in @($htmlPath, $mockPath, $ttsQaMockPath)) {
    if (!(Test-Path -LiteralPath $required -PathType Leaf)) {
      throw "Required preview file is missing: $required"
    }
  }

  $html = Get-Content -LiteralPath $htmlPath -Raw -Encoding UTF8
  $matches = [regex]::Matches($html, '(?i)\b(?:src|href)\s*=\s*["'']([^"'']+)["'']')
  foreach ($match in $matches) {
    $reference = $match.Groups[1].Value
    if (!$reference -or $reference -match '^(?:[a-z]+:|//|#|data:)') {
      continue
    }
    $relativePath = ($reference -split '[?#]', 2)[0]
    $relativePath = [System.Uri]::UnescapeDataString($relativePath)
    $fullPath = Resolve-FullPath (Join-Path $clientRoot $relativePath)
    if (!(Test-IsPathInside -Path $fullPath -Root $clientRoot)) {
      throw "Preview reference escapes the client directory: $reference"
    }
    if (!(Test-Path -LiteralPath $fullPath -PathType Leaf)) {
      throw "Referenced preview file is missing: $reference ($fullPath)"
    }
  }
}

function Get-AvailablePort {
  param([int] $RequestedPort)

  $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $RequestedPort)
  try {
    $probe.Start()
    return [int]$probe.LocalEndpoint.Port
  } catch {
    if ($RequestedPort -gt 0) {
      throw "Localhost port $RequestedPort is unavailable: $($_.Exception.Message)"
    }
    throw "Could not allocate an available localhost port: $($_.Exception.Message)"
  } finally {
    try { $probe.Stop() } catch {}
  }
}

function Get-ContentType {
  param([string] $Path)
  switch ([System.IO.Path]::GetExtension($Path).ToLowerInvariant()) {
    ".html" { return "text/html; charset=utf-8" }
    ".js" { return "application/javascript; charset=utf-8" }
    ".css" { return "text/css; charset=utf-8" }
    ".json" { return "application/json; charset=utf-8" }
    ".svg" { return "image/svg+xml" }
    ".png" { return "image/png" }
    ".jpg" { return "image/jpeg" }
    ".jpeg" { return "image/jpeg" }
    ".gif" { return "image/gif" }
    ".webp" { return "image/webp" }
    default { return "application/octet-stream" }
  }
}

function Write-HttpBytes {
  param(
    [System.Net.HttpListenerResponse] $Response,
    [byte[]] $Bytes,
    [int] $StatusCode,
    [string] $ContentType
  )

  $Response.StatusCode = $StatusCode
  $Response.ContentType = $ContentType
  $Response.ContentLength64 = $Bytes.Length
  $Response.Headers["Cache-Control"] = "no-store"
  $Response.Headers["X-TF-Agent-Dev-Preview"] = "1"
  $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
  $Response.Close()
}

function Write-HttpText {
  param(
    [System.Net.HttpListenerResponse] $Response,
    [string] $Text,
    [int] $StatusCode,
    [string] $ContentType
  )

  $encoding = New-Object System.Text.UTF8Encoding($false)
  Write-HttpBytes -Response $Response -Bytes $encoding.GetBytes($Text) -StatusCode $StatusCode -ContentType $ContentType
}

function Start-PreviewServer {
  param(
    [string] $Root,
    [int] $ListenPort
  )

  if ($ListenPort -le 0) {
    throw "The internal preview server requires an explicit port."
  }
  Assert-PreviewFiles -Root $Root
  $clientRoot = Resolve-FullPath (Join-Path $Root "client")
  $mockPath = Resolve-FullPath (Join-Path $Root "tests\fixtures\dev-preview-cep-mock.js")
  $ttsQaMockPath = Resolve-FullPath (Join-Path $Root "tests\fixtures\dev-preview-tts-qa-node-mock.js")
  $listener = New-Object System.Net.HttpListener
  $listener.Prefixes.Add("http://127.0.0.1:$ListenPort/")
  try {
    $listener.Start()
    Write-Preview "Server ready: http://127.0.0.1:$ListenPort/index.html"
    while ($listener.IsListening) {
      $context = $listener.GetContext()
      try {
        $requestPath = [System.Uri]::UnescapeDataString($context.Request.Url.AbsolutePath.TrimStart("/"))
        if ($requestPath -eq "__tf_agent_preview_health") {
          Write-HttpText -Response $context.Response -Text '{"ok":true,"surface":"tf-agent-dev-preview"}' -StatusCode 200 -ContentType "application/json; charset=utf-8"
          continue
        }
        if ($requestPath -eq "__tf_agent_dev_preview_mock.js") {
          Write-HttpBytes -Response $context.Response -Bytes ([System.IO.File]::ReadAllBytes($mockPath)) -StatusCode 200 -ContentType "application/javascript; charset=utf-8"
          continue
        }
        if ($requestPath -eq "__tf_agent_dev_preview_tts_qa_mock.js") {
          Write-HttpBytes -Response $context.Response -Bytes ([System.IO.File]::ReadAllBytes($ttsQaMockPath)) -StatusCode 200 -ContentType "application/javascript; charset=utf-8"
          continue
        }
        if (!$requestPath) { $requestPath = "index.html" }
        $relativePath = $requestPath.Replace("/", "\")
        $targetPath = Resolve-FullPath (Join-Path $clientRoot $relativePath)
        if (!(Test-IsPathInside -Path $targetPath -Root $clientRoot)) {
          Write-HttpText -Response $context.Response -Text "Forbidden" -StatusCode 403 -ContentType "text/plain; charset=utf-8"
          continue
        }
        if (!(Test-Path -LiteralPath $targetPath -PathType Leaf)) {
          Write-HttpText -Response $context.Response -Text "Not found" -StatusCode 404 -ContentType "text/plain; charset=utf-8"
          continue
        }
        if ($targetPath.Equals((Join-Path $clientRoot "index.html"), [System.StringComparison]::OrdinalIgnoreCase)) {
          $html = Get-Content -LiteralPath $targetPath -Raw -Encoding UTF8
          $mockTag = '<script src="/__tf_agent_dev_preview_mock.js"></script>'
          $ttsQaMockTag = '<script src="/__tf_agent_dev_preview_tts_qa_mock.js"></script>'
          $firstScript = '<script src="./lib/CSInterface.js"></script>'
          if ($html.IndexOf($firstScript, [System.StringComparison]::Ordinal) -lt 0) {
            throw "client/index.html no longer has the expected CSInterface bootstrap tag."
          }
          $html = $html.Replace($firstScript, $ttsQaMockTag + [Environment]::NewLine + "    " + $mockTag + [Environment]::NewLine + "    " + $firstScript)
          Write-HttpText -Response $context.Response -Text $html -StatusCode 200 -ContentType "text/html; charset=utf-8"
          continue
        }
        Write-HttpBytes -Response $context.Response -Bytes ([System.IO.File]::ReadAllBytes($targetPath)) -StatusCode 200 -ContentType (Get-ContentType -Path $targetPath)
      } catch {
        if ($context.Response.OutputStream.CanWrite) {
          Write-HttpText -Response $context.Response -Text ("Preview server error: " + $_.Exception.Message) -StatusCode 500 -ContentType "text/plain; charset=utf-8"
        }
      }
    }
  } finally {
    if ($listener.IsListening) { $listener.Stop() }
    $listener.Close()
  }
}

$root = Get-RepositoryRoot
Assert-PreviewFiles -Root $root

if ($Serve) {
  Start-PreviewServer -Root $root -ListenPort $Port
  exit 0
}

$browserPath = ""
if (!$NoBrowser) {
  $browserPath = Get-PreviewBrowser
  if (!$browserPath) {
    throw "Chrome or Microsoft Edge was not found. Install a supported browser or use -NoBrowser for automated checks."
  }
}

if ($ValidateOnly) {
  Write-Preview "Validation: PASS"
  Write-Preview "Client: $(Join-Path $root 'client')"
  if ($NoBrowser) {
    Write-Preview "Browser: skipped by -NoBrowser"
  } else {
    Write-Preview "Browser: $browserPath"
  }
  Write-Preview "Premiere status: NOT VERIFIED (this is a browser-only development preview)."
  exit 0
}

$selectedPort = Get-AvailablePort -RequestedPort $Port
$runner = Get-PowerShellRunner
$argumentList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Serve -Port $selectedPort -RepositoryRoot `"$root`""
$serverProcess = Start-Process -FilePath $runner -ArgumentList $argumentList -PassThru -WindowStyle Hidden
$url = "http://127.0.0.1:$selectedPort/index.html"
$ready = $false
try {
  for ($attempt = 0; $attempt -lt 80; $attempt += 1) {
    if ($serverProcess.HasExited) { break }
    try {
      $health = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$selectedPort/__tf_agent_preview_health" -TimeoutSec 1
      if ($health.StatusCode -eq 200) {
        $ready = $true
        break
      }
    } catch {}
    Start-Sleep -Milliseconds 100
  }
  if (!$ready) {
    throw "Preview server did not become ready on $url."
  }
  if (!$NoBrowser) {
    Start-Process -FilePath $browserPath -ArgumentList @("--new-window", $url) | Out-Null
  }
} catch {
  if (!$serverProcess.HasExited) {
    Stop-Process -Id $serverProcess.Id -Force -ErrorAction SilentlyContinue
  }
  throw
}

Write-Preview "URL: $url"
Write-Preview "Server PID: $($serverProcess.Id)"
Write-Preview "Stop: Stop-Process -Id $($serverProcess.Id)"
Write-Preview "Premiere status: NOT VERIFIED. This browser-only preview cannot validate CEP or Premiere host actions."
