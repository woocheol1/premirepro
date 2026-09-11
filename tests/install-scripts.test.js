const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("runtime lock pins SHA-256 for every cutout model", () => {
  const runtimeLock = JSON.parse(fs.readFileSync(path.join(repoRoot, "runtime-lock.json"), "utf8"));
  assert.deepEqual(Object.keys(runtimeLock.cutout_models).sort(), ["birefnetGeneralLite", "samDecoder", "samEncoder", "u2net"]);
  Object.values(runtimeLock.cutout_models).forEach((digest) => assert.match(digest, /^[a-f0-9]{64}$/));
});

test("installer scripts are saved without a UTF-8 BOM", () => {
  for (const script of [
    "build-windows-installer.ps1",
    "install-premiere-agent.ps1",
    "install-ffmpeg.ps1",
    "install-whisperx.ps1",
    "install-supertone3-tts.ps1",
    "install-cloud-tts.ps1",
    "install-background-removal.ps1",
    "remove-tf-agent-runtime.ps1",
    "runtime-common.ps1",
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

  const launcher = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.cmd"), "utf8");
  assert.match(launcher, /chcp 65001/);
  assert.ok(launcher.includes('-File "%~dp0install-premiere-agent.ps1" -Mode Copy -SkipTtsSetup'));
  assert.ok(launcher.includes("exit /b %installExitCode%"));
  assert.match(launcher, /설치에 실패했습니다/);

  assert.equal(fs.existsSync(path.join(repoRoot, "uninstall-premiere-agent.cmd")), false);
  assert.equal(fs.existsSync(path.join(repoRoot, "uninstall-premiere-agent.ps1")), false);
  assert.match(psText, /Existing TF agent install detected\. Removing it before fresh install\./);
  assert.match(psText, /No existing TF agent install found\. Installing directly\./);
  assert.match(psText, /function Test-AnyExistingInstall/);
  assert.match(psText, /Remove-StaleExtensionInstalls/);
  assert.match(psText, /Install-WithCopy/);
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

test("README documents one offline ZIP for automatic setup and state-driven upgrades", () => {
  const text = fs.readFileSync(path.join(repoRoot, "README.md"), "utf8");

  assert.match(text, /## Install/);
  assert.match(text, /INSTALL-MANUAL-KO\.md/);
  assert.match(text, /INSTALL-MANUAL-MAC-KO\.md/);
  assert.match(text, /installs the base Premiere CEP panel/);
  assert.match(text, /TF agent Setup Center/);
  assert.match(text, /never installs a global Python or Node\.js runtime/);
  assert.match(text, /automatically checks every applicable component/);
  assert.doesNotMatch(text, /TF-agent-[0-9.]+-update\.exe/);
  assert.match(text, /skips every healthy compatible runtime/);
  assert.match(text, /End-user PCs do not need the Premiere SDK or Visual Studio/);
  assert.match(text, /\/Library\/Application Support\/Adobe\/CEP\/extensions\/com\.dnal\.premiereagent/);
  assert.match(text, /install-premiere-agent\.ps1 -Mode Copy -SkipTtsSetup/);
  assert.match(text, /codex --version/);
  assert.match(text, /codex login status/);
  assert.match(text, /Codex CLI/);
  assert.match(text, /skips installation and updates when a working authenticated CLI already exists/);
  assert.match(text, /build-offline-split-installer\.ps1/);
  assert.match(text, /TF-agent-<version>-offline-setup\.zip/);
  assert.match(text, /extracts the entire ZIP and runs only the setup EXE/);
  assert.match(text, /all adjacent BIN slices/);
  assert.match(text, /dist\\release/);
  assert.match(text, /Do not ship standalone BIN files, extracted payload folders, or raw payload zip packages/);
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
    "install-premiere-agent.ps1",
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
  assert.doesNotMatch(text, /setup-tf-agent.cmd/);
  assert.doesNotMatch(text, /install-premiere-agent.cmd/);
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
  const requiredFilesBlock = text.slice(0, text.indexOf("$forbiddenPackageEntries"));

  assert.match(text, /CSXS\\manifest\.xml/);
  assert.match(text, /client\\codex-adapter\.js/);
  assert.match(text, /client\\cutout-runtime\.js/);
  assert.match(text, /client\\cutout-mask-editor\.js/);
  assert.match(text, /client\\cutout-edge-refiner\.js/);
  assert.match(text, /client\\timeline-inventory-model\.js/);
  assert.match(text, /docs\\INSTALL-MANUAL-KO\.md/);
  assert.match(text, /docs\\INSTALL-MANUAL-MAC-KO\.md/);
  assert.match(text, /native\\TFZoomEffect\.prm/);
  assert.doesNotMatch(requiredFilesBlock, /setup-tf-agent.cmd/);
  assert.doesNotMatch(requiredFilesBlock, /install-premiere-agent.cmd/);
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

test("Given safe mask identifiers, When package secret scanning runs, Then only standalone OpenAI key shapes match", () => {
  const verifier = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const boundaryPattern = /(?<![A-Za-z0-9_])sk-[A-Za-z0-9_-]{20,}/g;

  assert.ok(verifier.includes("$openAiKeyPattern = '(?<![A-Za-z0-9_])' + 'sk-'"));
  assert.ok(verifier.includes("$openAiProjectKeyPattern = '(?<![A-Za-z0-9_])' + 'sk-' + 'proj-'"));
  assert.equal([...html.matchAll(boundaryPattern)].length, 0);
  assert.equal(boundaryPattern.test("sk-" + "A".repeat(20)), true);
});

test("setup center exposes only the state-driven PowerShell entrypoint", () => {
  const text = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");

  assert.equal(fs.existsSync(path.join(repoRoot, "setup-tf-agent.cmd")), false);
  assert.match(text, /\[string\] \$Mode = "SetupAll"/);
});

test("setup center defaults to one automatic full dependency flow", () => {
  const text = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");

  assert.match(text, /TF agent setup center/);
  assert.match(text, /\[string\] \$Mode = "SetupAll"/);
  assert.match(text, /function Get-SetupStatus/);
  assert.match(text, /function Get-LegacyManagedPythonPath/);
  assert.match(text, /tools\\python\\\.venv/);
  assert.match(text, /function Get-WhisperXStatus/);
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

test("Given an existing TTS venv, When SetupAll checks readiness, Then it verifies the GPU engine before skipping", () => {
  const setup = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");
  const ttsInstaller = fs.readFileSync(path.join(repoRoot, "install-supertone3-tts.ps1"), "utf8");
  const statusMatch = setup.match(/function Get-TtsStatus \{([\s\S]*?)\n\}/);
  const engineReadyMatch = ttsInstaller.match(/function Test-TtsEngineReady \{([\s\S]*?)\n\}\n\nfunction Test-TtsSamplesReady/);
  const pythonCodeResultMatch = ttsInstaller.match(/function Invoke-PythonCodeResult \{([\s\S]*?)\n\}\n\nfunction Find-Python/);
  const ttsStatusStart = ttsInstaller.lastIndexOf('if ($Mode -eq "Status")');
  const ttsInstallStart = ttsInstaller.indexOf('$runtimeMutex = Enter-TFAgentRuntimeMutation', ttsStatusStart);
  const ttsStatusBlock = ttsInstaller.slice(ttsStatusStart, ttsInstallStart);

  assert.ok(statusMatch, "Get-TtsStatus is missing");
  assert.ok(engineReadyMatch, "Test-TtsEngineReady is missing");
  assert.ok(pythonCodeResultMatch, "Invoke-PythonCodeResult is missing");
  assert.ok(ttsStatusStart >= 0 && ttsInstallStart > ttsStatusStart, "TTS status branch is missing");
  assert.match(statusMatch[1], /install-supertone3-tts\.ps1/);
  assert.match(statusMatch[1], /Invoke-CaptureResult/);
  assert.match(statusMatch[1], /powershell\.exe/);
  assert.match(statusMatch[1], /"-File",\s*\$script/);
  assert.match(statusMatch[1], /\$result\.ExitCode/);
  assert.doesNotMatch(statusMatch[1], /& \$script -Mode Status/);
  assert.match(ttsInstaller, /ValidateSet\("Status", "Install"\)/);
  assert.match(ttsInstaller, /if \(\$Mode -eq "Status"\)/);
  assert.match(ttsInstaller, /Test-TtsEngineReady/);
  assert.match(ttsInstaller, /Test-TtsSamplesReady/);
  assert.match(engineReadyMatch[1], /from supertonic import TTS/);
  assert.match(engineReadyMatch[1], /TTS\(model="supertonic-3"\)/);
  assert.match(engineReadyMatch[1], /session_providers/);
  assert.match(engineReadyMatch[1], /tts\.model\.dp_ort\.get_providers\(\)/);
  assert.match(engineReadyMatch[1], /tts\.model\.text_enc_ort\.get_providers\(\)/);
  assert.match(engineReadyMatch[1], /tts\.model\.vector_est_ort\.get_providers\(\)/);
  assert.match(engineReadyMatch[1], /tts\.model\.vocoder_ort\.get_providers\(\)/);
  assert.match(engineReadyMatch[1], /all\("CUDAExecutionProvider" in item for item in session_providers\)/);
  assert.match(pythonCodeResultMatch[1], /ToBase64String/);
  assert.match(pythonCodeResultMatch[1], /&\s*\$PythonPath\s+"-c"/);
  assert.doesNotMatch(engineReadyMatch[1], /Invoke-PythonScript/);
  assert.doesNotMatch(engineReadyMatch[1], /synthesize|soundfile|\.wav|write\(/i);
  assert.doesNotMatch(ttsStatusBlock, /Set-Content|Remove-Item|Set-TFAgentComponentState|Invoke-PythonScript|pip\s+install|synthesize|save_audio/i);
});

test("Given WhisperX is partially installed, When SetupAll checks readiness, Then it uses isolated full-runtime status without mutation", () => {
  const setup = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");
  const whisperInstaller = fs.readFileSync(path.join(repoRoot, "install-whisperx.ps1"), "utf8");
  const statusMatch = setup.match(/function Get-WhisperXStatus \{([\s\S]*?)\n\}\n\nfunction Get-TtsStatus/);
  const statusBranchStart = whisperInstaller.lastIndexOf('if ($Mode -eq "Status")');
  const installMutationStart = whisperInstaller.indexOf('New-Item -ItemType Directory -Force -Path $toolRoot');
  const runtimeStatusMatch = whisperInstaller.match(/function Test-WhisperXRuntimeReady \{([\s\S]*?)\n\}\n\n/);
  const offlinePrepareMatch = whisperInstaller.match(/function Test-WhisperXOfflinePrepare \{([\s\S]*?)\n\}\n\nfunction Test-WhisperXRuntimeReady/);
  const whisperStatusBlock = whisperInstaller.slice(statusBranchStart, installMutationStart);

  assert.ok(statusMatch, "Get-WhisperXStatus is missing");
  assert.ok(runtimeStatusMatch, "Test-WhisperXRuntimeReady is missing");
  assert.ok(offlinePrepareMatch, "Test-WhisperXOfflinePrepare is missing");
  assert.match(statusMatch[1], /install-whisperx\.ps1/);
  assert.match(statusMatch[1], /Invoke-CaptureResult/);
  assert.match(statusMatch[1], /powershell\.exe/);
  assert.match(statusMatch[1], /"-File",\s*\$script/);
  assert.match(statusMatch[1], /\$result\.ExitCode/);
  assert.doesNotMatch(statusMatch[1], /& \$script -Mode Status/);
  assert.match(whisperInstaller, /ValidateSet\("Status", "Install"\)/);
  assert.match(whisperInstaller, /if \(\$Mode -eq "Status"\)/);
  assert.ok(statusBranchStart >= 0 && statusBranchStart < installMutationStart, "WhisperX status must run before install mutations");
  assert.match(whisperInstaller, /Test-WhisperXModelsPrefetched/);
  assert.match(runtimeStatusMatch[1], /Test-Path -LiteralPath \$venvPython/);
  assert.match(runtimeStatusMatch[1], /Test-WhisperXInstalled/);
  assert.match(runtimeStatusMatch[1], /Test-NvidiaGpu/);
  assert.match(runtimeStatusMatch[1], /Test-CudaPyTorch/);
  assert.match(runtimeStatusMatch[1], /Get-ManagedFfmpegPath/);
  assert.match(runtimeStatusMatch[1], /Test-FfmpegAvailable/);
  assert.match(runtimeStatusMatch[1], /whisperx-worker\.py/);
  assert.match(whisperInstaller, /Join-Path \$toolRoot "whisperx\.cmd"/);
  assert.match(runtimeStatusMatch[1], /\$runnerCmd/);
  assert.match(runtimeStatusMatch[1], /Test-WhisperXModelsPrefetched/);
  assert.match(runtimeStatusMatch[1], /Test-WhisperXOfflinePrepare/);
  assert.match(offlinePrepareMatch[1], /whisperx-worker\.py/);
  assert.match(offlinePrepareMatch[1], /action":"prepare"/);
  assert.match(offlinePrepareMatch[1], /HF_HUB_OFFLINE/);
  assert.match(offlinePrepareMatch[1], /TRANSFORMERS_OFFLINE/);
  assert.match(offlinePrepareMatch[1], /HF_DATASETS_OFFLINE/);
  assert.match(offlinePrepareMatch[1], /TF_AGENT_WHISPERX_MODEL_ROOT/);
  assert.match(offlinePrepareMatch[1], /LASTEXITCODE/);
  assert.match(offlinePrepareMatch[1], /type.*result/);
  assert.doesNotMatch(whisperStatusBlock, /Set-TFAgentComponentState|New-Item|Set-Content|Remove-Item|pip\s+install|Install-Ffmpeg/);
});

test("Given WhisperX find_spec succeeds but runtime imports fail, When Install runs, Then it force-reinstalls the package before verification", () => {
  const whisperInstaller = fs.readFileSync(path.join(repoRoot, "install-whisperx.ps1"), "utf8");
  const repairPredicate = whisperInstaller.match(/function Test-WhisperXPackageCompatible \{([\s\S]*?)\n\}\n\n/);
  const existingInstallBlock = whisperInstaller.match(/\$whisperxInstalled = Test-WhisperXInstalled([\s\S]*?)\nif \(!\$whisperxInstalled\)/);

  assert.ok(repairPredicate, "Test-WhisperXPackageCompatible is missing");
  assert.ok(existingInstallBlock, "existing WhisperX install branch is missing");
  assert.match(repairPredicate[1], /Test-WhisperXImports/);
  assert.match(repairPredicate[1], /Test-CudaPyTorch/);
  assert.match(existingInstallBlock[1], /Test-WhisperXPackageCompatible/);
  assert.match(existingInstallBlock[1], /--force-reinstall/);
  assert.match(existingInstallBlock[1], /whisperxPackage/);
  const forceReinstallIndex = existingInstallBlock[1].indexOf("--force-reinstall");
  const postResolutionCudaRepairIndex = existingInstallBlock[1].indexOf("Ensure-CudaPyTorchForWhisperX");
  assert.ok(forceReinstallIndex >= 0, "partial repair must force-reinstall WhisperX");
  assert.ok(postResolutionCudaRepairIndex > forceReinstallIndex, "CUDA repair must run after WhisperX dependency resolution");
  assert.doesNotMatch(existingInstallBlock[1].slice(0, forceReinstallIndex), /Install-PyTorch|Ensure-CudaPyTorchForWhisperX/);
  assert.doesNotMatch(existingInstallBlock[1], /WhisperX is already installed in the managed environment\.[\s\S]*?exit 0/);
});

test("Given a packaged cloud TTS worker, When package verification runs, Then requirements.txt is a required payload file", () => {
  const verifier = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");
  const requiredFilesMatch = verifier.match(/\$requiredFiles = @\(([\s\S]*?)\n\)/);

  assert.ok(requiredFilesMatch, "required package file list is missing");
  assert.match(requiredFilesMatch[1], /client\\tts-provider-worker\\requirements\.txt/);
  assert.match(verifier, /function Assert-RequiredFiles/);
  assert.match(verifier, /Assert-RequiredFiles -Root \$packageRoot/);
});

test("Given a packaged WhisperX worker, When package verification runs, Then removing the worker would fail the required-file check", () => {
  const verifier = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");
  const requiredFilesMatch = verifier.match(/\$requiredFiles = @\(([\s\S]*?)\n\)/);

  assert.ok(requiredFilesMatch, "required package file list is missing");
  assert.match(requiredFilesMatch[1], /client\\whisperx-worker\.py/);
  assert.match(verifier, /function Assert-RequiredFiles/);
  assert.match(verifier, /foreach \(\$relativePath in \$requiredFiles\)/);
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
  assert.equal(
    (innoScript.match(/ExecAsOriginalUser\(PowerShellPath/g) || []).length,
    3,
    "per-user panel, bundled runtime, and final status setup must run with the original user's credentials",
  );
  assert.doesNotMatch(innoScript, /Exec\(PowerShellPath/);
  assert.match(innoScript, /ResultCode <> 0/);
  assert.match(innoScript, /RaiseException/);
  assert.match(innoScript, /UninstallDelete/);
  assert.match(innoScript, /native\\TFZoomEffect\.prm/);
  assert.match(innoScript, /\{commonpf64\}\\Adobe\\Common\\Plug-ins\\7\.0\\MediaCore\\TF Agent/);
  assert.doesNotMatch(innoScript, /C:\\Users\\/i);
});

test("Given long runtime checks, When the installer reaches setup, Then users see live staged progress", () => {
  const innoScript = fs.readFileSync(path.join(repoRoot, "installer", "TF-agent.iss"), "utf8");
  const setupScript = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");
  const automaticSetupStart = setupScript.indexOf("function Invoke-AutomaticSetup");
  const firstComponentCheck = setupScript.indexOf('Invoke-RequiredSetupStep -Name "TF agent panel"', automaticSetupStart);
  const firstStatusTable = setupScript.indexOf("Show-StatusTable", automaticSetupStart);

  assert.match(innoScript, /WizardForm\.StatusLabel\.Caption := 'Preparing TF agent runtimes/);
  assert.match(
    innoScript,
    /WizardForm\.Hide;[\s\S]*ExecAsOriginalUser\(PowerShellPath[\s\S]*SW_SHOWNORMAL[\s\S]*WizardForm\.Show;[\s\S]*WizardForm\.BringToFront;/,
  );
  assert.match(setupScript, /Write-Setup "CHECK \[1\/7\] TF agent panel"/);
  assert.match(setupScript, /Write-Setup "CHECK \[7\/7\] Typecast\/ElevenLabs runtime"/);
  assert.match(setupScript, /Write-Setup "FINAL CHECK:/);
  assert.ok(automaticSetupStart >= 0, "automatic setup function is missing");
  assert.ok(firstComponentCheck > automaticSetupStart, "component checks are missing");
  assert.ok(firstStatusTable > firstComponentCheck, "a silent full status sweep must not run before component progress starts");
});

test("distribution guide documents automatic base installation and state-driven setup", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "DISTRIBUTION_GUIDE.md"), "utf8");

  assert.match(text, /Windows executable installer/);
  assert.match(text, /build-offline-split-installer\.ps1/);
  assert.match(text, /Inno DiskSpanning/);
  assert.match(text, /INNO_SETUP_ISCC/);
  assert.match(text, /TF-agent-<version>-offline-setup\.zip/);
  assert.match(text, /Keep the setup EXE and every numbered BIN slice together/);
  assert.doesNotMatch(text, /TF-agent-.+-update\.exe/);
  assert.match(text, /public Windows distribution/);
  assert.match(text, /Do not distribute standalone BIN files, raw payload zip packages, or extracted payload folders/);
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

test("Given a clean Windows PC, When reading engine setup requirements, Then docs require only managed runtime bootstrap", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "DISTRIBUTION_GUIDE.md"), "utf8");

  assert.match(text, /private Python 3\.11.*installed automatically by pinned `uv`/);
  assert.match(text, /No preinstalled Python or manual per-venv installation is required/i);
  assert.doesNotMatch(text, /Automatic setup expects:\s+- Python installed and discoverable from the user environment/);
  assert.doesNotMatch(text, /Automatic setup expects:\s+- Python installed and discoverable from the user environment[\s\S]*?local virtual environment under the TF agent tools folder/);
});

test("Korean manual install guide lists files links order and checks", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "INSTALL-MANUAL-KO.md"), "utf8");
  const manifest = fs.readFileSync(path.join(repoRoot, "CSXS", "manifest.xml"), "utf8");
  const version = manifest.match(/ExtensionBundleVersion="([^"]+)"/)[1];

  assert.match(text, /# TF agent 수동 설치 방법/);
  assert.ok(text.includes("TF-agent-" + version + "-setup.exe"));
  assert.ok(!text.includes("TF-agent-" + version + "-update.exe"));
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
