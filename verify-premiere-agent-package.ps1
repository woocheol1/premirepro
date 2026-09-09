[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string] $PackagePath
)

$ErrorActionPreference = "Stop"

$requiredFiles = @(
  "bridge\server.js",
  "bridge\codex-premiere-actions.schema.json",
  "bridge\license\license-backend.js",
  "bridge\license\license-config.js",
  "bridge\license\license-errors.js",
  "bridge\license\license-manager.js",
  "bridge\license\license-routes.js",
  "bridge\license\license-state.js",
  "bridge\license\license-store.js",
  "client\license-bridge-client.js",
  "client\license-feature-guard.js",
  "client\license-settings.js",
  "client\license-access-screen.js",
  "CSXS\manifest.xml",
  "after-effects\README.md",
  "after-effects\typomotion-mogrt-generator.jsx",
  "client\index.html",
  "client\index.js",
  "client\styles.css",
  "client\effect-palette.html",
  "client\effect-palette.css",
  "client\effect-palette.js",
  "client\effect-palette-overlay.ps1",
  "client\lib\CSInterface.js",
  "client\codex-adapter.js",
  "client\cutout-model.js",
  "client\cutout-runtime.js",
  "client\cutout-mask-editor.js",
  "client\cutout-edge-refiner.js",
  "client\cutout-controller.js",
  "client\cutout-worker.py",
  "client\cutout_engine.py",
  "client\cutout_pipeline.py",
  "client\cutout_selection.py",
  "client\cutout.css",
  "client\timeline-inventory-model.js",
  "client\audio-tool-model.js",
  "client\media-search-model.js",
  "client\multicam-model.js",
  "client\multicam-audio-model.js",
  "client\silence-ui-model.js",
  "client\subtitle-codex-model.js",
  "client\subtitle-ng-model.js",
  "client\tts-text-model.js",
  "host\index.jsx",
  "native\TFZoomEffect.prm",
  "install-premiere-agent.ps1",
  "setup-tf-agent.ps1",
  "install-bundled-runtime.ps1",
  "runtime-common.ps1",
  "runtime-lock.json",
  "install-ffmpeg.ps1",
  "install-whisperx.ps1",
  "install-supertone3-tts.ps1",
  "install-cloud-tts.ps1",
  "install-background-removal.ps1",
  "remove-tf-agent-runtime.ps1",
  "client\whisperx-worker.py",
  "client\tts-provider-worker\main.py",
  "client\tts-provider-worker\requirements.txt",
  "client\tts-provider-worker\runtime-manifest.json",
  "verify-premiere-agent-package.ps1",
  "README.md",
  "docs\INSTALL-MANUAL-KO.md",
  "docs\INSTALL-MANUAL-MAC-KO.md",
  "docs\DISTRIBUTION_GUIDE.md"
)

$forbiddenPackageEntries = @(
  ".git",
  "node_modules",
  "after-effects-backup",
  "tests",
  "harnesses",
  "dist",
  "install-premiere-agent.cmd",
  "setup-tf-agent.cmd",
  "uninstall-premiere-agent.cmd",
  "uninstall-premiere-agent.ps1"
)

$powershellFiles = @(
  "install-premiere-agent.ps1",
  "setup-tf-agent.ps1",
  "install-bundled-runtime.ps1",
  "runtime-common.ps1",
  "install-ffmpeg.ps1",
  "install-whisperx.ps1",
  "install-supertone3-tts.ps1",
  "install-cloud-tts.ps1",
  "install-background-removal.ps1",
  "remove-tf-agent-runtime.ps1",
  "client\effect-palette-overlay.ps1",
  "verify-premiere-agent-package.ps1"
)

$javascriptCheckFiles = @(
  "bridge\server.js",
  "bridge\license\license-backend.js",
  "bridge\license\license-config.js",
  "bridge\license\license-errors.js",
  "bridge\license\license-manager.js",
  "bridge\license\license-routes.js",
  "bridge\license\license-state.js",
  "bridge\license\license-store.js",
  "client\license-bridge-client.js",
  "client\license-feature-guard.js",
  "client\license-settings.js",
  "client\license-access-screen.js",
  "client\index.js",
  "client\codex-adapter.js",
  "client\cutout-model.js",
  "client\cutout-runtime.js",
  "client\cutout-mask-editor.js",
  "client\cutout-edge-refiner.js",
  "client\cutout-controller.js",
  "client\timeline-inventory-model.js",
  "client\effect-palette.js",
  "client\audio-tool-model.js",
  "client\media-search-model.js",
  "client\multicam-model.js",
  "client\multicam-audio-model.js",
  "client\silence-ui-model.js",
  "client\subtitle-codex-model.js",
  "client\subtitle-ng-model.js",
  "client\tts-text-model.js"
)

$tempRoot = ""

function Write-Check {
  param([string] $Message)
  Write-Host "[TF agent verify] $Message"
}

function Fail {
  param([string] $Message)
  throw $Message
}

function Resolve-PackageRoot {
  param([string] $Path)

  $resolved = [System.IO.Path]::GetFullPath($Path)
  if (Test-Path -LiteralPath $resolved -PathType Container) {
    return $resolved
  }
  if (!(Test-Path -LiteralPath $resolved -PathType Leaf)) {
    Fail "Package path does not exist: $resolved"
  }
  if ([System.IO.Path]::GetExtension($resolved).ToLowerInvariant() -ne ".zip") {
    Fail "Package path must be a folder or .zip file: $resolved"
  }

  $script:tempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("tf-agent-package-verify-" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Force -Path $script:tempRoot | Out-Null
  Expand-Archive -LiteralPath $resolved -DestinationPath $script:tempRoot -Force

  if (Test-Path -LiteralPath (Join-Path $script:tempRoot "CSXS\manifest.xml")) {
    return $script:tempRoot
  }

  $children = Get-ChildItem -LiteralPath $script:tempRoot -Directory -Force -ErrorAction SilentlyContinue
  if ($children.Count -eq 1 -and (Test-Path -LiteralPath (Join-Path $children[0].FullName "CSXS\manifest.xml"))) {
    return $children[0].FullName
  }

  Fail "Zip does not contain a TF agent package root with CSXS\manifest.xml."
}

function Assert-NoBom {
  param([string] $Path)

  $bytes = [System.IO.File]::ReadAllBytes($Path)
  if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xef -and $bytes[1] -eq 0xbb -and $bytes[2] -eq 0xbf) {
    Fail "UTF-8 BOM found: $Path"
  }
}

function Assert-TextContains {
  param(
    [string] $Text,
    [string] $Needle,
    [string] $Label
  )

  if ($Text.IndexOf($Needle, [System.StringComparison]::Ordinal) -lt 0) {
    Fail "$Label is missing: $Needle"
  }
}

function Assert-RequiredFiles {
  param([string] $Root)

  foreach ($relativePath in $requiredFiles) {
    $fullPath = Join-Path $Root $relativePath
    if (!(Test-Path -LiteralPath $fullPath -PathType Leaf)) {
      Fail "Required file is missing: $relativePath"
    }
  }
}

function Assert-ForbiddenEntriesAbsent {
  param([string] $Root)

  foreach ($entry in $forbiddenPackageEntries) {
    if (Test-Path -LiteralPath (Join-Path $Root $entry)) {
      Fail "Forbidden package entry exists: $entry"
    }
  }
}

function Assert-NoDevelopmentArtifacts {
  param([string] $Root)

  $blockedDirectoryNames = @("node_modules", "__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache")
  $blockedFileNames = @(".DS_Store", "Thumbs.db")
  $blockedExtensions = @(".pyc", ".pyo", ".log", ".tmp", ".bak", ".onnx")

  foreach ($item in Get-ChildItem -LiteralPath $Root -Recurse -Force -ErrorAction Stop) {
    if ($item.PSIsContainer -and $item.Name -in $blockedDirectoryNames) {
      Fail "Development cache directory exists: $($item.FullName)"
    }
    if (!$item.PSIsContainer -and ($item.Name -in $blockedFileNames -or $item.Extension.ToLowerInvariant() -in $blockedExtensions)) {
      Fail "Development artifact exists: $($item.FullName)"
    }
  }
}

function Assert-NoSensitivePayload {
  param([string] $Root)

  $blockedFileNames = @(".env", "credentials.json", "auth.json", "token.json")
  $blockedExtensions = @(".key", ".pem", ".pfx", ".p12", ".lic")
  $textExtensions = @(".ps1", ".cmd", ".js", ".jsx", ".html", ".css", ".xml", ".md", ".json", ".py", ".txt")
  $rootPrefix = $Root.TrimEnd("\", "/") + "\"
  $openAiProjectKeyPattern = '(?<![A-Za-z0-9_])' + 'sk-' + 'proj-' + '[A-Za-z0-9_-]{20,}'
  $openAiKeyPattern = '(?<![A-Za-z0-9_])' + 'sk-' + '[A-Za-z0-9_-]{20,}'
  $windowsUserPathPattern = '(?<![A-Za-z0-9])C:' + '\\Users\\(?!<)'
  $macUserPathPattern = '(?<![A-Za-z0-9.])/' + 'Users/(?!<)'
  $linuxUserPathPattern = '(?<![A-Za-z0-9.])/' + 'home/(?!<)'

  foreach ($item in Get-ChildItem -LiteralPath $Root -Recurse -Force -ErrorAction Stop) {
    if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
      Fail "Reparse points are not allowed in the package: $($item.FullName)"
    }
    if ($item.PSIsContainer) {
      continue
    }
    if ($item.Name -in $blockedFileNames -or $item.Extension.ToLowerInvariant() -in $blockedExtensions) {
      Fail "Credential or license file is not allowed in the package: $($item.FullName)"
    }
    if ($item.Extension.ToLowerInvariant() -notin $textExtensions) {
      continue
    }

    $relativePath = $item.FullName.Substring($rootPrefix.Length)
    $text = Get-Content -LiteralPath $item.FullName -Raw
    if ($text -match $openAiProjectKeyPattern -or $text -match $openAiKeyPattern) {
      Fail "OpenAI API key-like content exists: $relativePath"
    }
    if ($text -match '(?im)^\s*OPENAI_API_KEY\s*=\s*(?!\s*(?:<|YOUR_|REPLACE_|$))\S+') {
      Fail "Assigned OPENAI_API_KEY content exists: $relativePath"
    }
    if ($text -match $windowsUserPathPattern -or
      $text -match $macUserPathPattern -or
      $text -match $linuxUserPathPattern) {
      Fail "Machine-specific user path exists: $relativePath"
    }
  }
}

function Assert-Manifest {
  param([string] $Root)

  $manifestPath = Join-Path $Root "CSXS\manifest.xml"
  $manifest = Get-Content -LiteralPath $manifestPath -Raw
  Assert-TextContains -Text $manifest -Needle 'ExtensionBundleId="com.dnal.premiereagent"' -Label "Manifest extension bundle id"
  Assert-TextContains -Text $manifest -Needle 'Host Name="PPRO"' -Label "Manifest Premiere host"
  Assert-TextContains -Text $manifest -Needle '<Menu>TF agent</Menu>' -Label "Manifest menu"
}

function Assert-InstallerPolicy {
  param([string] $Root)

  $installerPath = Join-Path $Root "install-premiere-agent.ps1"
  $installer = Get-Content -LiteralPath $installerPath -Raw
  Assert-TextContains -Text $installer -Needle 'sourceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path' -Label "Installer source root policy"
  Assert-TextContains -Text $installer -Needle 'Existing TF agent install detected. Removing it before fresh install.' -Label "Installer reinstall policy"
  Assert-TextContains -Text $installer -Needle 'No existing TF agent install found. Installing directly.' -Label "Installer fresh install policy"
  Assert-TextContains -Text $installer -Needle 'Remove-StaleExtensionInstalls' -Label "Installer cleanup function"
  Assert-TextContains -Text $installer -Needle 'Saved panel settings are preserved' -Label "Installer storage preservation message"

  if ($installer -match '["'']cep_cache["'']') {
    Fail "Installer must not delete CEP browser storage token cep_cache."
  }
  $windowsUserPathPattern = 'C:' + '\\Users\\'
  if ($installer -match $windowsUserPathPattern) {
    Fail "Installer contains a user-specific absolute path."
  }
}

function Assert-ManualInstallGuide {
  param([string] $Root)

  $guidePath = Join-Path $Root "docs\INSTALL-MANUAL-KO.md"
  $guide = Get-Content -LiteralPath $guidePath -Raw
  $manifestPath = Join-Path $Root "CSXS\manifest.xml"
  $manifest = Get-Content -LiteralPath $manifestPath -Raw
  $versionMatch = [regex]::Match($manifest, 'ExtensionBundleVersion="([^"]+)"')
  if (!$versionMatch.Success) {
    Fail "Manifest extension bundle version is missing."
  }
  Assert-TextContains -Text $guide -Needle ("TF-agent-{0}-setup.exe" -f $versionMatch.Groups[1].Value) -Label "Manual install guide release filename"
  Assert-TextContains -Text $guide -Needle 'install-premiere-agent.ps1' -Label "Manual install guide panel install step"
  Assert-TextContains -Text $guide -Needle 'https://developers.openai.com/codex/cli' -Label "Manual install guide Codex CLI link"
  Assert-TextContains -Text $guide -Needle 'codex --version' -Label "Manual install guide Codex verification"
  Assert-TextContains -Text $guide -Needle 'Window > Extensions (Legacy) > TF agent' -Label "Manual install guide Premiere open step"
}

function Assert-MacManualInstallGuide {
  param([string] $Root)

  $guidePath = Join-Path $Root "docs\INSTALL-MANUAL-MAC-KO.md"
  $guide = Get-Content -LiteralPath $guidePath -Raw
  Assert-TextContains -Text $guide -Needle '/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent' -Label "macOS manual install guide CEP root path"
  Assert-TextContains -Text $guide -Needle '~/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent' -Label "macOS manual install guide user CEP path"
  Assert-TextContains -Text $guide -Needle 'install-premiere-agent.ps1' -Label "macOS manual install guide Windows script note"
  Assert-TextContains -Text $guide -Needle 'https://developers.openai.com/codex/cli' -Label "macOS manual install guide Codex CLI link"
  Assert-TextContains -Text $guide -Needle 'https://chatgpt.com/codex/install.sh' -Label "macOS manual install guide Codex installer link"
  Assert-TextContains -Text $guide -Needle '~/.local/bin/codex' -Label "macOS manual install guide standalone Codex path"
  Assert-TextContains -Text $guide -Needle '/opt/homebrew/bin/codex' -Label "macOS manual install guide Homebrew Apple Silicon path"
  Assert-TextContains -Text $guide -Needle '/usr/local/bin/codex' -Label "macOS manual install guide Homebrew Intel path"
  Assert-TextContains -Text $guide -Needle 'codex exec --skip-git-repo-check' -Label "macOS manual install guide Codex exec flag"
  Assert-TextContains -Text $guide -Needle 'Window > Extensions (Legacy) > TF agent' -Label "macOS manual install guide Premiere open step"
}

function Assert-PowerShellParses {
  param([string] $Root)

  foreach ($relativePath in $powershellFiles) {
    $fullPath = Join-Path $Root $relativePath
    $tokens = $null
    $errors = $null
    $null = [System.Management.Automation.Language.Parser]::ParseFile($fullPath, [ref]$tokens, [ref]$errors)
    if ($errors -and $errors.Count) {
      Fail "PowerShell parse failed for $relativePath : $($errors[0].Message)"
    }
  }
}

function Assert-JavaScriptParsesIfNodeExists {
  param([string] $Root)

  $nodeCommand = Get-Command "node" -ErrorAction SilentlyContinue
  if (!$nodeCommand) {
    Write-Check "node was not found. Skipping node --check validation."
    return
  }

  foreach ($relativePath in $javascriptCheckFiles) {
    $fullPath = Join-Path $Root $relativePath
    & node --check $fullPath
    if ($LASTEXITCODE -ne 0) {
      Fail "node --check failed for $relativePath"
    }
  }
}

function Assert-NoBomInTextFiles {
  param([string] $Root)

  Get-ChildItem -LiteralPath $Root -Recurse -File -Force | Where-Object {
    $_.Extension -in @(".ps1", ".cmd", ".js", ".jsx", ".html", ".css", ".xml", ".md")
  } | ForEach-Object {
    Assert-NoBom -Path $_.FullName
  }
}

try {
  $packageRoot = Resolve-PackageRoot -Path $PackagePath
  Write-Check "Package root: $packageRoot"
  Assert-RequiredFiles -Root $packageRoot
  Assert-ForbiddenEntriesAbsent -Root $packageRoot
  Assert-NoDevelopmentArtifacts -Root $packageRoot
  Assert-NoSensitivePayload -Root $packageRoot
  Assert-NoBomInTextFiles -Root $packageRoot
  Assert-Manifest -Root $packageRoot
  Assert-InstallerPolicy -Root $packageRoot
  Assert-ManualInstallGuide -Root $packageRoot
  Assert-MacManualInstallGuide -Root $packageRoot
  Assert-PowerShellParses -Root $packageRoot
  Assert-JavaScriptParsesIfNodeExists -Root $packageRoot
  Write-Check "Package verification passed."
  exit 0
} catch {
  Write-Error $_.Exception.Message
  exit 1
} finally {
  if ($tempRoot -and (Test-Path -LiteralPath $tempRoot)) {
    Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}
