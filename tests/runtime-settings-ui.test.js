const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

test("settings opens with one runtime health center and a serialized automatic repair action", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");

  assert.match(html, /id="runtimeSetupStatus"[^>]*role="status"/);
  assert.match(html, /id="runtimeSetupComponentList"/);
  assert.match(html, /id="refreshRuntimeSetupButton"/);
  assert.match(html, /id="repairRuntimeSetupButton"/);
  for (const component of ["codex", "ffmpeg", "python", "cutout", "nvidia", "whisperx", "supertonic", "cloudTts"]) {
    assert.match(html, new RegExp(`data-runtime-component="${component}"`));
  }
  assert.doesNotMatch(html, /class="settings-section codex-connection-settings"/);
  assert.doesNotMatch(html, /id="codexConnectionStatus"|id="checkCodexConnectionButton"/);
  assert.match(js, /function refreshRuntimeSetupStatus\(\)/);
  assert.match(js, /function repairRuntimeSetup\(\)/);
  assert.match(js, /runSetupCenterMode\("RuntimeStatus"/);
  assert.match(js, /runSetupCenterMode\("RepairRuntimes"/);
  assert.match(js, /function openSettingsPanel\(\)[\s\S]*refreshRuntimeSetupStatus\(\)/);
  assert.doesNotMatch(html, /id="installCutoutRuntimeButton"|설정에서 엔진 확인/);
  assert.doesNotMatch(js, /function openCutoutRuntimeSettings\(\)|openRuntimeSettings:\s*openCutoutRuntimeSettings/);
  assert.match(js, /runtimeSetupBusy/);
  assert.match(js, /state\.subtitleInstallProcess\s*\|\|\s*state\.ttsInstallProcess/);
  assert.match(js, /function installWhisperxFromPanel\(\)[\s\S]*state\.runtimeSetupBusy/);
  assert.match(js, /function installTtsEngineFromPanel\(\)[\s\S]*state\.runtimeSetupBusy/);
  assert.match(js, /renderRuntimeSetupComponents\(null,\s*"error"\)/);
  assert.match(css, /\.runtime-setup-component\[data-state="ready"\]/);
  assert.match(css, /\.runtime-setup-component\[data-state="missing"\]/);
  assert.match(css, /\.runtime-setup-component\[data-state="error"\]/);
});

test("Given a short settings panel, When settings are opened, Then general settings starts with runtime status and three accessible tabs", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");

  assert.match(html, /id="settingsTabList"[^>]*role="tablist"/);
  for (const tab of ["general", "account", "api"]) {
    assert.match(html, new RegExp(`data-settings-tab="${tab}"`));
    assert.match(html, new RegExp(`data-settings-panel="${tab}"`));
  }
  assert.doesNotMatch(html, /data-settings-panel="general"[^>]*hidden/);
  assert.doesNotMatch(html, /id="settingsSetupTab"|id="settingsSetupPanel"/);
  assert.match(html, /id="settingsGeneralPanel"[^>]*>\s*<div class="settings-section runtime-setup-settings">/);
  assert.match(html, /data-settings-panel="api"[^>]*hidden/);
  assert.match(js, /function setSettingsTab\(tabName, shouldFocus\)/);
  assert.match(js, /function handleSettingsTabKeydown\(event\)/);
  assert.match(js, /function openSettingsPanel\(\)[\s\S]*setSettingsTab\("general"/);
  assert.match(css, /\.settings-panel\s*\{[\s\S]*overflow:\s*hidden/);
  assert.match(css, /\.settings-tab-content\s*\{[\s\S]*overflow-y:\s*auto/);
  assert.match(css, /\.settings-tab-panel\[hidden\]\s*\{[\s\S]*display:\s*none/);
  assert.match(css, /\.settings-tab-button\[aria-selected="true"\]/);
});

test("setup center includes Codex in machine-readable status and the same runtime repair flow", () => {
  const setup = read("setup-tf-agent.ps1");
  const repair = setup.match(/function Invoke-RuntimeRepair \{([\s\S]*?)\n\}/);

  assert.match(setup, /"RuntimeStatus"/);
  assert.match(setup, /"RepairRuntimes"/);
  assert.match(setup, /function Write-RuntimeStatusJson/);
  assert.match(setup, /ConvertTo-Json -Depth/);
  assert.ok(repair, "Invoke-RuntimeRepair is missing");
  assert.match(setup, /codex\s*=\s*New-RuntimeStatusItem -Status \$codex/);
  assert.match(repair[1], /Codex CLI/);
  assert.match(repair[1], /Install-CodexCli -AssumeYes/);
  assert.match(repair[1], /Shared FFmpeg/);
  assert.match(repair[1], /WhisperX subtitles/);
  assert.match(repair[1], /TTS voice engine/);
  assert.match(repair[1], /Typecast\/ElevenLabs runtime/);
  assert.doesNotMatch(repair[1], /Install-Panel/);
  assert.ok(repair[1].indexOf("Codex CLI") < repair[1].indexOf("Shared FFmpeg"));
  assert.ok(repair[1].indexOf("Shared FFmpeg") < repair[1].indexOf("WhisperX subtitles"));
  assert.ok(repair[1].indexOf("WhisperX subtitles") < repair[1].indexOf("TTS voice engine"));
  assert.match(repair[1], /Show-RuntimeStatusTable/);
});

test("runtime setup progress preserves the exact active or failing component", () => {
  const js = read("client/index.js");
  const functionMatch = js.match(/function runtimeSetupProgressFromOutput\(chunk\) \{[\s\S]*?\n  \}/);
  const sandbox = {};

  assert.ok(functionMatch, "runtimeSetupProgressFromOutput is missing");
  vm.runInNewContext(`${functionMatch[0]}; result = runtimeSetupProgressFromOutput;`, sandbox);

  assert.deepEqual(
    JSON.parse(JSON.stringify(sandbox.result("[TF agent setup] INSTALL Shared FFmpeg: missing"))),
    { state: "installing", component: "Shared FFmpeg", detail: "missing" }
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(sandbox.result("[TF agent setup] WhisperX subtitles FAILED: CUDA unavailable"))),
    { state: "error", component: "WhisperX subtitles", detail: "CUDA unavailable" }
  );
});

test("silence removal exposes dependency errors visually and refuses an unverified FFmpeg command", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const statusMatch = html.match(/<p id="silenceStatus"[^>]*>/);
  const scanMatch = js.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  \}/);

  assert.ok(statusMatch, "silence status surface is missing");
  assert.doesNotMatch(statusMatch[0], /sr-only/);
  assert.match(statusMatch[0], /role="status"/);
  assert.match(statusMatch[0], /aria-live="assertive"/);
  assert.match(js, /function detectFfmpegRuntimeStatus\(\)/);
  assert.match(js, /FFmpeg가 설치되지 않았거나 실행되지 않습니다/);
  assert.ok(scanMatch, "scanSilenceRemoval is missing");
  assert.match(scanMatch[1], /assertFfmpegReadyForFeature\("무음 제거"\)/);
  assert.match(scanMatch[1], /무음 구간 스캔에 실패했습니다:/);
});
