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

test("installer removes existing extension folders instead of backing them up", () => {
  const text = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");
  const removeExistingMatch = text.match(/function Remove-ExistingInstall \{([\s\S]*?)\n\}/);

  assert.ok(removeExistingMatch, "Remove-ExistingInstall is missing");
  assert.match(removeExistingMatch[1], /Remove-PathSafe -Path \$Path -AllowedRoots @\(\$installRoot\) -Required/);
  assert.doesNotMatch(removeExistingMatch[1], /Move-Item/);
  assert.doesNotMatch(removeExistingMatch[1], /backup-/);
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
  assert.match(text, /Package contents/);
  assert.match(text, /Windows 10\/11 install flow/);
  assert.match(text, /WhisperX/);
  assert.match(text, /TTS/);
  assert.match(text, /Troubleshooting logs/);
  assert.match(text, /Do not require administrator rights/);
  assert.match(text, /Do not force system PATH changes/);
  assert.match(text, /Do not delete CEP browser storage/);
});

test("README points first-time users to the setup center", () => {
  const text = fs.readFileSync(path.join(repoRoot, "README.md"), "utf8");

  assert.match(text, /## Install/);
  assert.match(text, /setup-tf-agent\.ps1/);
  assert.match(text, /setup-tf-agent\.cmd/);
  assert.match(text, /single first-run entry point/);
  assert.match(text, /Press `Enter` or choose `1`/);
  assert.match(text, /automatically checks and installs missing required items/);
  assert.match(text, /full automatic setup/);
  assert.match(text, /SetupAll/);
  assert.match(text, /Codex CLI/);
  assert.match(text, /Python 3\.11/);
  assert.match(text, /Node\.js LTS/);
  assert.match(text, /WhisperX/);
  assert.match(text, /TTS/);
  assert.match(text, /build-windows-installer\.ps1/);
});

test("distribution package script includes required files and excludes development-only folders", () => {
  const text = fs.readFileSync(path.join(repoRoot, "package-premiere-agent.ps1"), "utf8");

  for (const required of [
    "CSXS\\manifest.xml",
    "after-effects",
    "client",
    "client\\codex-adapter.js",
    "host\\index.jsx",
    "install-premiere-agent.cmd",
    "install-premiere-agent.ps1",
    "setup-tf-agent.cmd",
    "setup-tf-agent.ps1",
    "install-whisperx.ps1",
    "install-supertone3-tts.ps1",
    "README.md",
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
  assert.match(text, /setup-tf-agent\.cmd/);
  assert.doesNotMatch(text, /C:\\Users\\/i);
});

test("distribution package verifier checks required files, manifest, storage safety, syntax, and uninstall absence", () => {
  const text = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");

  assert.match(text, /CSXS\\manifest\.xml/);
  assert.match(text, /client\\codex-adapter\.js/);
  assert.match(text, /setup-tf-agent\.cmd/);
  assert.match(text, /setup-tf-agent\.ps1/);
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
  assert.doesNotMatch(text, /C:\\Users\\/i);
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

test("setup center provides one sequential dependency entry point for first-time users", () => {
  const text = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");

  assert.match(text, /TF agent setup center/);
  assert.match(text, /function Get-SetupStatus/);
  assert.match(text, /function Show-StatusTable/);
  assert.match(text, /function Show-SetupMenu/);
  assert.match(text, /function Install-Panel/);
  assert.match(text, /function Install-CodexCli/);
  assert.match(text, /function Install-PythonRuntime/);
  assert.match(text, /function Install-NodeRuntime/);
  assert.match(text, /function Install-WhisperXEngine/);
  assert.match(text, /function Install-TtsEngine/);
  assert.match(text, /function Open-SetupLinks/);
  assert.match(text, /function Get-WhisperXStatus/);
  assert.match(text, /function Get-TtsStatus/);
  assert.match(text, /function Get-CodexCommonCandidate/);
  assert.match(text, /function Get-CodexConfiguredCandidate/);
  assert.match(text, /function Invoke-AutomaticSetup/);
  assert.match(text, /function Invoke-RequiredSetupStep/);
  assert.match(text, /function Invoke-FullSetup/);
  assert.match(text, /Automatic required setup/);
  assert.match(text, /Full automatic setup/);
  assert.match(text, /SKIP/);
  assert.match(text, /INSTALL/);
  assert.match(text, /FAILED/);
  assert.match(text, /FIRST TIME\? Press Enter or 1/);
  assert.match(text, /\[Enter\] Recommended setup/);
  assert.match(text, /1\. Recommended setup/);
  assert.match(text, /2\. Full automatic setup/);
  assert.match(text, /3\. Install\/repair the Premiere panel only/);
  assert.match(text, /9\. Open official download\/help links/);
  assert.match(text, /chatgpt\.com\/codex\/install\.ps1/);
  assert.match(text, /developers\.openai\.com\/codex\/cli/);
  assert.match(text, /OpenAI\\Codex\\bin/);
  assert.match(text, /winget/);
  assert.match(text, /Python\.Python\.3\.11/);
  assert.match(text, /OpenJS\.NodeJS\.LTS/);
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
  assert.ok(codexStatusText.indexOf("$env:CODEX_BIN") < codexStatusText.indexOf("Get-CommandSource"), "CODEX_BIN should be checked before PATH");
  assert.ok(codexStatusText.indexOf("Get-CommandSource") < codexStatusText.indexOf("Get-CodexCommonCandidate"), "PATH should be checked before common install locations");
  assert.ok(codexStatusText.indexOf("Get-CodexCommonCandidate") < codexStatusText.indexOf("Get-CodexConfiguredCandidate"), "common install locations should be checked before settings files");

  const menu = text.match(/function Show-SetupMenu \{([\s\S]*?)\n\}/);
  assert.ok(menu, "Show-SetupMenu is missing");
  assert.match(menu[1], /"" \{ Invoke-RequiredSetup \}/);
  assert.match(menu[1], /"1" \{ Invoke-RequiredSetup \}/);
  assert.match(menu[1], /"2" \{ Invoke-FullSetup \}/);
  assert.match(menu[1], /"3" \{ Install-Panel \}/);

  const requiredSetup = text.match(/function Invoke-RequiredSetup \{([\s\S]*?)\n\}/);
  assert.ok(requiredSetup, "Invoke-RequiredSetup is missing");
  assert.match(requiredSetup[1], /Invoke-AutomaticSetup/);
  assert.doesNotMatch(requiredSetup[1], /Confirm-Step/);

  const automaticSetup = text.match(/function Invoke-AutomaticSetup \{([\s\S]*?)\n\}/);
  assert.ok(automaticSetup, "Invoke-AutomaticSetup is missing");
  assert.match(automaticSetup[1], /Install-Panel -AssumeYes/);
  assert.match(automaticSetup[1], /Install-CodexCli -AssumeYes/);
  assert.match(automaticSetup[1], /Install-PythonRuntime -AssumeYes/);
  assert.match(automaticSetup[1], /Install-NodeRuntime -AssumeYes/);
  assert.match(automaticSetup[1], /Install-WhisperXEngine -AssumeYes/);
  assert.match(automaticSetup[1], /Install-TtsEngine -AssumeYes/);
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
  assert.match(buildScript, /\/DSourceDir=/);
  assert.match(buildScript, /\/DOutputDir=/);
  assert.match(buildScript, /\/DAppVersion=/);
  assert.match(buildScript, /TF-agent-.+-setup/);
  assert.doesNotMatch(buildScript, /C:\\Users\\/i);

  assert.match(innoScript, /#define SourceDir/);
  assert.match(innoScript, /PrivilegesRequired=lowest/);
  assert.match(innoScript, /DefaultDirName=\{localappdata\}\\TFAgent\\installer/);
  assert.match(innoScript, /AppData\\Roaming\\Adobe\\CEP\\extensions\\com\.dnal\.premiereagent/);
  assert.match(innoScript, /install-premiere-agent\.ps1/);
  assert.match(innoScript, /setup-tf-agent\.ps1/);
  assert.match(innoScript, /runSetupCenter/);
  assert.match(innoScript, /-Mode Copy/);
  assert.match(innoScript, /-SkipTtsSetup/);
  assert.match(innoScript, /UninstallDelete/);
  assert.doesNotMatch(innoScript, /C:\\Users\\/i);
});

test("distribution guide documents the executable installer flow and install smoke checks", () => {
  const text = fs.readFileSync(path.join(repoRoot, "docs", "DISTRIBUTION_GUIDE.md"), "utf8");

  assert.match(text, /Windows executable installer/);
  assert.match(text, /build-windows-installer\.ps1/);
  assert.match(text, /Inno Setup/);
  assert.match(text, /INNO_SETUP_ISCC/);
  assert.match(text, /TF-agent-.+-setup\.exe/);
  assert.match(text, /Codex CLI discovery order/);
  assert.match(text, /CODEX_BIN/);
  assert.match(text, /PATH/);
  assert.match(text, /%APPDATA%\\npm\\codex\.cmd/);
  assert.match(text, /settings\.json/);
  assert.match(text, /Post-install smoke checklist/);
  assert.match(text, /setup-tf-agent\.ps1/);
  assert.match(text, /TF agent setup center/);
  assert.match(text, /Press `Enter` or choose `1`/);
  assert.match(text, /automatically checks current status/);
  assert.match(text, /full automatic setup/);
  assert.match(text, /SetupAll/);
  assert.match(text, /path with spaces/);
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
