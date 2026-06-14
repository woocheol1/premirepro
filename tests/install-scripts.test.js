const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("installer scripts are saved without a UTF-8 BOM", () => {
  for (const script of [
    "install-premiere-agent.cmd",
    "install-premiere-agent.ps1",
    "package-premiere-agent.ps1",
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

test("distribution package script includes required files and excludes development-only folders", () => {
  const text = fs.readFileSync(path.join(repoRoot, "package-premiere-agent.ps1"), "utf8");

  for (const required of [
    "CSXS\\manifest.xml",
    "after-effects",
    "client",
    "host\\index.jsx",
    "install-premiere-agent.cmd",
    "install-premiere-agent.ps1",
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
  assert.doesNotMatch(text, /C:\\Users\\/i);
});

test("distribution package verifier checks required files, manifest, storage safety, syntax, and uninstall absence", () => {
  const text = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");

  assert.match(text, /CSXS\\manifest\.xml/);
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
