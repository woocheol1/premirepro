const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("installer scripts are saved without a UTF-8 BOM", () => {
  for (const script of [
    "build-windows-installer.ps1",
    "install-premiere-agent.cmd",
    "install-premiere-agent.ps1",
    "install-ffmpeg.ps1",
    "install-whisperx.ps1",
    "install-supertone3-tts.ps1",
    "install-cloud-tts.ps1",
    "install-background-removal.ps1",
    "remove-tf-agent-runtime.ps1",
    "runtime-common.ps1",
    "setup-tf-agent.cmd",
    "package-premiere-agent.ps1",
    "setup-tf-agent.ps1",
    "verify-premiere-agent-package.ps1"
  ]) {
    const bytes = fs.readFileSync(path.join(repoRoot, script));
    const hasBom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

    assert.equal(hasBom, false, `${script} starts with a UTF-8 BOM`);
  }
});

test("standalone uninstall scripts are consolidated into the installer", () => {
  const psText = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");
  const cmdText = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.cmd"), "utf8");

  assert.equal(fs.existsSync(path.join(repoRoot, "uninstall-premiere-agent.cmd")), false);
  assert.equal(fs.existsSync(path.join(repoRoot, "uninstall-premiere-agent.ps1")), false);
  assert.match(psText, /Existing TF agent install detected\. Removing it before fresh install\./);
  assert.match(psText, /No existing TF agent install found\. Installing directly\./);
  assert.match(psText, /function Test-AnyExistingInstall/);
  assert.match(psText, /Remove-StaleExtensionInstalls/);
  assert.match(psText, /Install-WithCopy/);
  assert.doesNotMatch(cmdText, /uninstall-premiere-agent/);
  assert.doesNotMatch(cmdText, /-Reinstall/);
});

test("copy installer skips inaccessible development cache directories", () => {
  const text = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");
  const copyMatch = text.match(/function Install-WithCopy \{([\s\S]*?)\n\}/);

  assert.ok(copyMatch, "Install-WithCopy is missing");
  assert.match(
    copyMatch[1],
    /\$_\.Name -notlike "\.\*"/,
    "copy mode must skip dot-prefixed development caches before recursive copying"
  );
});

test("installer removes existing extension folders instead of backing them up", () => {
  const text = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");
  const removeExistingMatch = text.match(/function Remove-ExistingInstall \{([\s\S]*?)\n\}/);

  assert.ok(removeExistingMatch, "Remove-ExistingInstall is missing");
  assert.match(removeExistingMatch[1], /Remove-PathSafe -Path \$Path -AllowedRoots @\(\$installRoot\) -Required/);
  assert.doesNotMatch(removeExistingMatch[1], /Move-Item/);
  assert.doesNotMatch(removeExistingMatch[1], /backup-/);
});

test("installer process cleanup never terminates its own launcher process tree", () => {
  const text = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");
  const stopMatch = text.match(/function Stop-PremiereAgentProcesses \{([\s\S]*?)\n\}/);

  assert.ok(stopMatch, "Stop-PremiereAgentProcesses is missing");
  assert.match(text, /function Get-InstallerProcessTreeIds/);
  assert.match(stopMatch[1], /\$installerProcessTreeIds = Get-InstallerProcessTreeIds/);
  assert.match(stopMatch[1], /!\$installerProcessTreeIds\.ContainsKey\(\[int\] \$_\.ProcessId\)/);
});

test("single installer preserves CEP browser storage for saved panel settings", () => {
  const text = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");

  assert.doesNotMatch(text, /["']cep_cache["']/i, "installer must not delete CEP localStorage cache");
  assert.match(text, /CEPHtmlEngine\\d\+-PPRO-.+-com\\\.dnal\\\.premiereagent\\\.panel/, "installer should still clean TF agent logs");
  assert.match(text, /Saved panel settings are preserved/);
});

test("installer avoids fixed machine paths for Premiere detection", () => {
  const text = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");

  assert.match(text, /GetFolderPath\("ProgramFiles"\)/);
  assert.doesNotMatch(text, /C:\\Program Files\\Adobe/);
  assert.doesNotMatch(text, /C:\\Users\\/i);
});

test("distribution guide documents package contents, install, verification, and prohibitions", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "DISTRIBUTION_GUIDE.md"), "utf8");

  assert.match(text, /# TF agent Distribution Guide/);
  assert.match(text, /Internal package contents/);
  assert.match(text, /Windows 10\/11 install flow/);
  assert.match(text, /WhisperX/);
  assert.match(text, /TTS/);
  assert.match(text, /Troubleshooting logs/);
  assert.match(text, /administrator rights.*native/i);
  assert.match(text, /Do not force system PATH changes/);
  assert.match(text, /Do not delete CEP browser storage/);
});

test("README documents one installer for automatic setup and state-driven upgrades", () => {
  const text = fs.readFileSync(path.join(repoRoot, "README.md"), "utf8");

  assert.match(text, /## Install/);
  assert.match(text, /INSTALL-MANUAL-KO\.md/);
  assert.match(text, /INSTALL-MANUAL-MAC-KO\.md/);
  assert.match(text, /installs the base Premiere CEP panel/);
  assert.match(text, /TF agent Setup Center/);
  assert.match(text, /never installs a global Python or Node\.js runtime/);
  assert.match(text, /automatically checks every applicable component/);
  assert.doesNotMatch(text, /TF-agent-0\.1\.10-update\.exe/);
  assert.match(text, /skips every healthy compatible runtime/);
  assert.match(text, /End-user PCs do not need the Premiere SDK or Visual Studio/);
  assert.match(text, /\/Library\/Application Support\/Adobe\/CEP\/extensions\/com\.dnal\.premiereagent/);
  assert.match(text, /install-premiere-agent\.ps1 -Mode Copy -SkipTtsSetup/);
  assert.match(text, /codex --version/);
  assert.match(text, /codex login status/);
  assert.match(text, /Codex CLI/);
  assert.match(text, /skips installation and updates when a working authenticated CLI already exists/);
  assert.match(text, /build-windows-installer\.ps1/);
  assert.match(text, /dist\\release/);
  assert.match(text, /Do not ship extracted payload folders or raw zip packages/);
  assert.doesNotMatch(text, /Press `Enter` or choose `1`/);
  assert.doesNotMatch(text, /automatically checks and installs missing required items/);
});

test("distribution package script includes required files and excludes development-only folders", () => {
  const text = fs.readFileSync(path.join(repoRoot, "package-premiere-agent.ps1"), "utf8");

  for (const required of [
    "CSXS\\manifest.xml",
    "after-effects",
    "client",
    "client\\codex-adapter.js",
    "client\\timeline-inventory-model.js",
    "host\\index.jsx",
    "native\\TFZoomEffect.prm",
    "install-premiere-agent.cmd",
    "install-premiere-agent.ps1",
    "setup-tf-agent.cmd",
    "setup-tf-agent.ps1",
    "install-whisperx.ps1",
    "install-supertone3-tts.ps1",
    "install-cloud-tts.ps1",
    "install-ffmpeg.ps1",
    "runtime-common.ps1",
    "runtime-lock.json",
    "remove-tf-agent-runtime.ps1",
    "README.md",
    "docs\\INSTALL-MANUAL-KO.md",
    "docs\\INSTALL-MANUAL-MAC-KO.md",
    "docs\\DISTRIBUTION_GUIDE.md"
  ]) {
    assert.match(text, new RegExp(required.replace(/[\\.^$*+?()[\]{}|]/g, "\\$&")));
  }

  for (const excluded of [".git", "node_modules", "after-effects-backup", "bridge", "tests", "harnesses", "dist"]) {
    assert.match(text, new RegExp(excluded.replace(/[\\.^$*+?()[\]{}|]/g, "\\$&")));
  }

  assert.match(text, /Compress-Archive/);
  assert.match(text, /TF-agent-/);
  assert.match(text, /verify-premiere-agent-package\.ps1/);
  assert.match(text, /setup-tf-agent\.ps1/);
  assert.match(text, /runtime-common\.ps1/);
  assert.match(text, /runtime-lock\.json/);
  assert.match(text, /install-ffmpeg\.ps1/);
  assert.match(text, /remove-tf-agent-runtime\.ps1/);
  assert.match(text, /setup-tf-agent\.cmd/);
  assert.match(text, /docs\\INSTALL-MANUAL-KO\.md/);
  assert.match(text, /dist\\internal\\native\\TFZoomEffect\.prm/);
  assert.doesNotMatch(text, /C:\\Users\\/i);
});

test("distribution package does not nest a required directory already copied by its parent", () => {
  const text = fs.readFileSync(path.join(repoRoot, "package-premiere-agent.ps1"), "utf8");

  assert.match(text, /\$sourceItem = Get-Item -LiteralPath \$sourcePath/);
  assert.match(text, /if \(\$sourceItem\.PSIsContainer -and \(Test-Path -LiteralPath \$destinationPath -PathType Container\)\) \{/);
  assert.match(text, /return/);
});

test("distribution package verifier checks required files, manifest, storage safety, syntax, and uninstall absence", () => {
  const text = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");

  assert.match(text, /CSXS\\manifest\.xml/);
  assert.match(text, /client\\codex-adapter\.js/);
  assert.match(text, /client\\cutout-runtime\.js/);
  assert.match(text, /client\\cutout-mask-editor\.js/);
  assert.match(text, /client\\cutout-edge-refiner\.js/);
  assert.match(text, /client\\timeline-inventory-model\.js/);
  assert.match(text, /docs\\INSTALL-MANUAL-KO\.md/);
  assert.match(text, /docs\\INSTALL-MANUAL-MAC-KO\.md/);
  assert.match(text, /native\\TFZoomEffect\.prm/);
  assert.match(text, /setup-tf-agent\.cmd/);
  assert.match(text, /setup-tf-agent\.ps1/);
  assert.match(text, /runtime-common\.ps1/);
  assert.match(text, /runtime-lock\.json/);
  assert.match(text, /install-ffmpeg\.ps1/);
  assert.match(text, /remove-tf-agent-runtime\.ps1/);
  assert.match(text, /after-effects\\typomotion-mogrt-generator\.jsx/);
  assert.match(text, /ExtensionBundleId="com\.dnal\.premiereagent"/);
  assert.match(text, /Host Name="PPRO"/);
  assert.match(text, /sourceRoot = Split-Path -Parent \$MyInvocation\.MyCommand\.Path/);
  assert.match(text, /Existing TF agent install detected\. Removing it before fresh install\./);
  assert.match(text, /cep_cache/);
  assert.match(text, /uninstall-premiere-agent/);
  assert.match(text, /ParseFile/);
  assert.match(text, /node --check/);
  assert.match(text, /BOM/);
  assert.match(text, /Assert-ManualInstallGuide/);
  assert.match(text, /Assert-MacManualInstallGuide/);
  assert.doesNotMatch(text, /C:\\Users\\/i);
});

test("distribution package strips development caches and rejects credentials or machine-specific paths", () => {
  const packageScript = fs.readFileSync(path.join(repoRoot, "package-premiere-agent.ps1"), "utf8");
  const verifier = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");

  assert.match(packageScript, /function Remove-DevelopmentArtifacts/);
  assert.match(packageScript, /__pycache__/);
  assert.match(packageScript, /\.pyc/);
  assert.match(packageScript, /Test-IsPathInside/);
  assert.match(packageScript, /Remove-Item -LiteralPath/);

  assert.match(verifier, /function Assert-NoDevelopmentArtifacts/);
  assert.match(verifier, /function Assert-NoSensitivePayload/);
  assert.match(verifier, /__pycache__/);
  assert.match(verifier, /\$openAiProjectKeyPattern/);
  assert.match(verifier, /\$windowsUserPathPattern/);
  assert.doesNotMatch(verifier, /relativePath -eq "verify-premiere-agent-package\.ps1"/);
});

test("setup center cmd launcher bypasses execution policy and preserves arguments", () => {
  const text = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.cmd"), "utf8");

  assert.match(text, /powershell\.exe/);
  assert.match(text, /-ExecutionPolicy Bypass/);
  assert.match(text, /setup-tf-agent\.ps1/);
  assert.match(text, /%~dp0/);
  assert.match(text, /%ERRORLEVEL%/);
  assert.match(text, /%/);
  assert.doesNotMatch(text, /C:\\Users\\/i);
});

test("setup center defaults to one automatic full dependency flow", () => {
  const text = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");

  assert.match(text, /TF agent setup center/);
  assert.match(text, /\[string\] \$Mode = "SetupAll"/);
  assert.match(text, /function Get-SetupStatus/);
  assert.match(text, /function Get-LegacyManagedPythonPath/);
  assert.match(text, /tools\\python\\\.venv/);
  assert.match(text, /Test-PythonModulesInstalled -Modules @\("whisperx"\) -Component "whisperx" -PythonPath \$pythonPath/);
  assert.match(text, /function Show-StatusTable/);
  assert.match(text, /function Show-SetupMenu/);
  assert.match(text, /function Install-Panel/);
  assert.match(text, /function Install-CodexCli/);
  assert.match(text, /function Install-PythonRuntime/);
  assert.match(text, /function Install-FfmpegRuntime/);
  assert.match(text, /function Install-WhisperXEngine/);
  assert.match(text, /function Install-TtsEngine/);
  assert.match(text, /function Open-SetupLinks/);
  assert.match(text, /function Get-WhisperXStatus/);
  assert.match(text, /function Get-TtsStatus/);
  assert.match(text, /function Get-CodexCommonCandidate/);
  assert.match(text, /function Get-CodexConfiguredCandidate/);
  assert.match(text, /function Test-CodexVersionText/);
  assert.match(text, /\$previousErrorActionPreference = \$ErrorActionPreference/);
  assert.match(text, /\$ErrorActionPreference = "Continue"/);
  assert.match(text, /function Invoke-AutomaticSetup/);
  assert.match(text, /function Invoke-RequiredSetupStep/);
  assert.match(text, /function Invoke-FullSetup/);
  assert.match(text, /Automatic required setup/);
  assert.match(text, /Full automatic setup/);
  assert.match(text, /SKIP/);
  assert.match(text, /INSTALL/);
  assert.match(text, /FAILED/);
  assert.match(text, /chatgpt\.com\/codex\/install\.ps1/);
  assert.match(text, /developers\.openai\.com\/codex\/cli/);
  assert.match(text, /OpenAI\\Codex\\bin/);
  assert.match(text, /CODEX_INSTALL_DIR/);
  assert.match(text, /TFAGENT_CODEX_CONFIG/);
  assert.match(text, /XDG_CONFIG_HOME/);
  assert.match(text, /npm_config_prefix/);
  assert.match(text, /NPM_CONFIG_PREFIX/);
  assert.match(text, /\.npm-global/);
  assert.match(text, /\.local/);
  assert.match(text, /\/opt\/homebrew\/bin\/codex/);
  assert.match(text, /\/usr\/local\/bin\/codex/);
  assert.match(text, /codex\.bat/);
  assert.match(text, /codex\.ps1/);
  assert.match(text, /Resolve-TFAgentManagedPython/);
  assert.match(text, /install-ffmpeg\.ps1/);
  assert.doesNotMatch(text, /OpenJS\.NodeJS\.LTS/);
  assert.doesNotMatch(text, /Python\.Python\.3\.11/);
  assert.match(text, /install-premiere-agent\.ps1/);
  assert.match(text, /install-whisperx\.ps1/);
  assert.match(text, /install-supertone3-tts\.ps1/);
  assert.match(text, /SetupAll/);
  assert.match(text, /CODEX_BIN/);
  assert.match(text, /nvidia-smi/);
  assert.match(text, /NoInstall/);
  assert.doesNotMatch(text, /8\. Run required setup sequence/);
  assert.doesNotMatch(text, /Use menu item 1/);
  assert.doesNotMatch(text, /Use menu item 2/);
  assert.doesNotMatch(text, /Use menu item 3/);
  assert.doesNotMatch(text, /C:\\Users\\/i);

  const codexStatus = text.match(/function Get-CodexStatus \{([\s\S]*?)\n\}/);
  assert.ok(codexStatus, "Get-CodexStatus is missing");
  const codexStatusText = codexStatus[1];
  assert.ok(codexStatusText.indexOf("$env:CODEX_BIN") < codexStatusText.indexOf("Get-CodexConfiguredCandidate"), "CODEX_BIN should be checked before settings files");
  assert.ok(codexStatusText.indexOf("Get-CodexConfiguredCandidate") < codexStatusText.indexOf("Get-CommandSource"), "settings files should be checked before PATH");
  assert.ok(codexStatusText.indexOf("Get-CommandSource") < codexStatusText.indexOf("Get-CodexCommonCandidates"), "PATH should be checked before common install locations");
  assert.match(codexStatusText, /foreach \(\$candidate in \$uniqueCandidates\)/);
  assert.match(codexStatusText, /Invoke-CaptureResult -FilePath \$candidate -Arguments @\("--version"\)/);
  assert.match(codexStatusText, /Test-CodexVersionText -Version \$firstLine/);
  assert.match(codexStatusText, /Invoke-CaptureResult -FilePath \$source -Arguments @\("login", "status"\)/);
  assert.match(codexStatusText, /AuthRequired = \$true/);
  assert.match(codexStatusText, /AuthUnknown = \$true/);
  assert.match(text, /function Get-WindowsRegisteredCodexCandidates/);
  assert.match(text, /CurrentControlSet\\Control\\Session Manager\\Environment/);
  assert.match(text, /ConvertTo-RedactedCodexDiagnostic/);
  assert.match(codexStatusText, /login ready/);

  const installCodex = text.match(/function Install-CodexCli \{([\s\S]*?)\n\}/);
  assert.ok(installCodex, "Install-CodexCli is missing");
  assert.match(installCodex[1], /\$status = Get-CodexStatus/);
  assert.match(installCodex[1], /\$status\.AuthRequired/);
  assert.match(installCodex[1], /No install or update will run/);
  assert.match(installCodex[1], /Skipping install\/update to preserve the working CLI and session/);
  assert.ok(
    installCodex[1].indexOf("$status.AuthRequired") < installCodex[1].indexOf("chatgpt.com/codex/install.ps1"),
    "login-required status should not be treated as a missing CLI install"
  );

  const requiredSetup = text.match(/function Invoke-RequiredSetup \{([\s\S]*?)\n\}/);
  assert.ok(requiredSetup, "Invoke-RequiredSetup is missing");
  assert.match(requiredSetup[1], /Invoke-AutomaticSetup/);
  assert.doesNotMatch(requiredSetup[1], /Confirm-Step/);

  const automaticSetup = text.match(/function Invoke-AutomaticSetup \{([\s\S]*?)\n\}/);
  assert.ok(automaticSetup, "Invoke-AutomaticSetup is missing");
  assert.match(automaticSetup[1], /Install-Panel -AssumeYes/);
  assert.match(automaticSetup[1], /Install-CodexCli -AssumeYes/);
  assert.match(automaticSetup[1], /Install-FfmpegRuntime -AssumeYes/);
  assert.match(automaticSetup[1], /if \(\$IncludeOptional\)/);
  assert.doesNotMatch(automaticSetup[1], /Install-PythonRuntime -AssumeYes/);
  assert.doesNotMatch(automaticSetup[1], /Install-NodeRuntime -AssumeYes/);
});

test("Windows installer builder uses Inno Setup over the verified package payload", () => {
  const buildScript = fs.readFileSync(path.join(repoRoot, "build-windows-installer.ps1"), "utf8");
  const innoScript = fs.readFileSync(path.join(repoRoot, "installer", "TF-agent.iss"), "utf8");

  assert.match(buildScript, /package-premiere-agent\.ps1/);
  assert.match(buildScript, /verify-premiere-agent-package\.ps1/);
  assert.match(buildScript, /INNO_SETUP_ISCC/);
  assert.match(buildScript, /Get-Command "iscc\.exe"/);
  assert.match(buildScript, /Inno Setup 6\\ISCC\.exe/);
  assert.match(buildScript, /Inno Setup 7\\ISCC\.exe/);
  assert.match(buildScript, /Programs\\Inno Setup 6\\ISCC\.exe/);
  assert.match(buildScript, /\/DSourceDir=/);
  assert.match(buildScript, /\/DOutputDir=/);
  assert.match(buildScript, /\/DAppVersion=/);
  assert.match(buildScript, /\$manifestVersion = Read-ManifestVersion/);
  assert.match(buildScript, /does not match manifest version/);
  assert.match(buildScript, /\$outputBaseFilename = "TF-agent-\$packageVersion-setup"/);
  assert.doesNotMatch(buildScript, /artifactKind|update\.exe/);
  assert.match(buildScript, /dist\\internal\\native\\TFZoomEffect\.prm/);
  assert.doesNotMatch(buildScript, /C:\\Users\\/i);

  assert.match(innoScript, /#define SourceDir/);
  assert.match(innoScript, /PrivilegesRequired=admin/);
  assert.match(innoScript, /ArchitecturesAllowed=x64compatible/);
  assert.match(innoScript, /ArchitecturesInstallIn64BitMode=x64compatible/);
  assert.match(innoScript, /DefaultDirName=\{localappdata\}\\TFAgent\\installer/);
  assert.match(innoScript, /InfoAfterFile=\{#SourceDir\}\\docs\\INSTALL-MANUAL-KO\.md/);
  assert.match(innoScript, /AppData\\Roaming\\Adobe\\CEP\\extensions\\com\.dnal\.premiereagent/);
  assert.doesNotMatch(innoScript, /\[Tasks\]/);
  assert.doesNotMatch(innoScript, /\[Run\]/);
  assert.doesNotMatch(innoScript, /postinstall|nowait|skipifsilent/);
  assert.match(innoScript, /\[Icons\]/);
  assert.match(innoScript, /TF agent Setup Center/);
  assert.match(innoScript, /\[Code\]/);
  assert.match(innoScript, /CurStepChanged/);
  assert.match(innoScript, /ssPostInstall/);
  assert.match(innoScript, /\{sys\}\\WindowsPowerShell\\v1\.0\\powershell\.exe/);
  assert.match(innoScript, /install-premiere-agent\.ps1/);
  assert.match(innoScript, /-Mode Copy -SkipTtsSetup/);
  assert.match(innoScript, /SetupScript := ExpandConstant\('\{app\}\\payload\\setup-tf-agent\.ps1'\)/);
  assert.match(innoScript, /-Mode SetupAll/);
  assert.match(innoScript, /ewWaitUntilTerminated/);
  assert.match(innoScript, /ResultCode <> 0/);
  assert.match(innoScript, /RaiseException/);
  assert.match(innoScript, /UninstallDelete/);
  assert.match(innoScript, /native\\TFZoomEffect\.prm/);
  assert.match(innoScript, /\{commonpf64\}\\Adobe\\Common\\Plug-ins\\7\.0\\MediaCore\\TF Agent/);
  assert.doesNotMatch(innoScript, /C:\\Users\\/i);
});

test("distribution guide documents automatic base installation and state-driven setup", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "DISTRIBUTION_GUIDE.md"), "utf8");

  assert.match(text, /Windows executable installer/);
  assert.match(text, /build-windows-installer\.ps1/);
  assert.match(text, /Inno Setup/);
  assert.match(text, /INNO_SETUP_ISCC/);
  assert.match(text, /TF-agent-.+-setup\.exe/);
  assert.doesNotMatch(text, /TF-agent-.+-update\.exe/);
  assert.match(text, /public Windows distribution/);
  assert.match(text, /Do not distribute raw zip packages or extracted payload folders/);
  assert.match(text, /installs the base CEP panel automatically/);
  assert.match(text, /TF agent Automatic Setup and Repair/);
  assert.match(text, /docs\\INSTALL-MANUAL-KO\.md/);
  assert.match(text, /docs\/INSTALL-MANUAL-MAC-KO\.md/);
  assert.match(text, /install-premiere-agent\.ps1 -Mode Copy -SkipTtsSetup/);
  assert.match(text, /Codex CLI discovery order/);
  assert.match(text, /CODEX_BIN/);
  assert.match(text, /PATH/);
  assert.match(text, /%APPDATA%\\npm\\codex\.cmd/);
  assert.match(text, /%LOCALAPPDATA%\\Programs\\OpenAI\\Codex\\bin/);
  assert.match(text, /~\/\.local\/bin\/codex/);
  assert.match(text, /\/opt\/homebrew\/bin\/codex/);
  assert.match(text, /\/usr\/local\/bin\/codex/);
  assert.match(text, /macOS manual install flow/);
  assert.match(text, /\/Library\/Application Support\/Adobe\/CEP\/extensions\/com\.dnal\.premiereagent/);
  assert.match(text, /settings\.json/);
  assert.match(text, /Post-install smoke checklist/);
  assert.match(text, /Confirm the installer installs the TF agent panel automatically/);
  assert.match(text, /Confirm `TF agent Automatic Setup and Repair` is available/);
  assert.match(text, /Confirm healthy runtimes are skipped/);
  assert.match(text, /path with spaces/);
});

test("Korean manual install guide lists files links order and checks", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "INSTALL-MANUAL-KO.md"), "utf8");

  assert.match(text, /# TF agent 수동 설치 방법/);
  assert.match(text, /TF-agent-0\.1\.10-setup\.exe/);
  assert.doesNotMatch(text, /TF-agent-0\.1\.10-update\.exe/);
  assert.match(text, /install-premiere-agent\.ps1 -Mode Copy -SkipTtsSetup/);
  assert.match(text, /https:\/\/developers\.openai\.com\/codex\/cli/);
  assert.match(text, /https:\/\/chatgpt\.com\/codex\/install\.ps1/);
  assert.match(text, /envs\\whisperx/);
  assert.match(text, /envs\\supertonic/);
  assert.match(text, /envs\\cloud-tts/);
  assert.match(text, /remove-tf-agent-runtime\.ps1 -Purge/);
  assert.match(text, /https:\/\/www\.nvidia\.com\/Download\/index\.aspx/);
  assert.match(text, /codex --version/);
  assert.match(text, /codex login status/);
  assert.match(text, /정상 설치·로그인된 CLI가 하나라도 있으면 설치나 업데이트를 다시 실행하지 않습니다/);
  assert.match(text, /Window > Extensions \(Legacy\) > TF agent/);
  assert.match(text, /Test-Path/);
  assert.match(text, /문제 체크리스트/);
  assert.doesNotMatch(text, /OPENAI_API_KEY=.*[^`]/);
});

test("Korean macOS manual install guide documents support status, paths, links, and checks", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "INSTALL-MANUAL-MAC-KO.md"), "utf8");

  assert.match(text, /# TF agent macOS/);
  assert.match(text, /macOS 공개 설치본: 아직 없음/);
  assert.match(text, /\/Library\/Application Support\/Adobe\/CEP\/extensions\/com\.dnal\.premiereagent/);
  assert.match(text, /~\/Library\/Application Support\/Adobe\/CEP\/extensions\/com\.dnal\.premiereagent/);
  assert.match(text, /install-premiere-agent\.ps1/);
  assert.match(text, /setup-tf-agent\.ps1/);
  assert.match(text, /installer\/TF-agent\.iss/);
  assert.match(text, /https:\/\/developers\.openai\.com\/codex\/cli/);
  assert.match(text, /https:\/\/chatgpt\.com\/codex\/install\.sh/);
  assert.match(text, /https:\/\/nodejs\.org\/en\/download/);
  assert.match(text, /https:\/\/www\.python\.org\/downloads\/macos\//);
  assert.match(text, /~\/\.local\/bin\/codex/);
  assert.match(text, /\/opt\/homebrew\/bin\/codex/);
  assert.match(text, /\/usr\/local\/bin\/codex/);
  assert.match(text, /codex --version/);
  assert.match(text, /codex login status/);
  assert.match(text, /codex exec --skip-git-repo-check/);
  assert.match(text, /Window > Extensions \(Legacy\) > TF agent/);
  assert.match(text, /\/Library\/Logs\/CSXS\/csxs11-PPRO\.log/);
  assert.doesNotMatch(text, /OPENAI_API_KEY=.*[^`]/);
});

test("installer and package verifier require modeless effect palette files", () => {
  const installer = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");
  const verifier = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");

  for (const required of [
    "client\\effect-palette.html",
    "client\\effect-palette.css",
    "client\\effect-palette.js",
    "client\\effect-palette-overlay.ps1"
  ]) {
    const escaped = new RegExp(required.replace(/[\\.^$*+?()[\]{}|]/g, "\\$&"));
    assert.match(installer, escaped, `${required} must be required by installer`);
    assert.match(verifier, escaped, `${required} must be required by package verifier`);
  }
  assert.match(verifier, /client\\effect-palette\.js/, "effect palette JavaScript should be syntax checked");
});

test("installer stops stale effect hotkey and native overlay PowerShell processes", () => {
  const installer = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");
  const stopMatch = installer.match(/function Stop-PremiereAgentProcesses \{([\s\S]*?)\n\}/);

  assert.ok(stopMatch, "Stop-PremiereAgentProcesses is missing");
  assert.match(stopMatch[1], /powershell\.exe/);
  assert.match(stopMatch[1], /pwsh\.exe/);
  assert.match(stopMatch[1], /TFAgentEffectQuickHotkey/);
  assert.match(stopMatch[1], /effect-palette-hotkey\.ps1/);
  assert.match(stopMatch[1], /effect-palette-overlay\.ps1/);
  assert.match(stopMatch[1], /effect-palette-native-state\.json/);
});
