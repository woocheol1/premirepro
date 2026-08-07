const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const installScript = path.join(repoRoot, "install-whisperx.ps1");

test("subtitle installer script is saved without a UTF-8 BOM", () => {
  const bytes = fs.readFileSync(installScript);
  const hasBom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

  assert.equal(hasBom, false, "install-whisperx.ps1 starts with a UTF-8 BOM");
});

test("subtitle installer provisions WhisperX in a managed environment", () => {
  const text = fs.readFileSync(installScript, "utf8");

  assert.match(text, /WhisperX/);
  assert.match(text, /whisperx/);
  assert.match(text, /runtime-common\.ps1/);
  assert.match(text, /Get-TFAgentComponentVenv -Name "whisperx"/);
  assert.match(text, /Ensure-TFAgentComponentVenv -Name "whisperx"/);
  assert.match(text, /PYTHONUTF8/);
  assert.match(text, /PYTHONIOENCODING/);
  assert.match(text, /HF_HUB_DISABLE_SYMLINKS_WARNING/);
  assert.match(text, /Join-ChildPath \$toolsRoot @\("subtitle"\)/);
  assert.match(text, /\$toolsRoot = Join-Path \$appRoot "tools"/);
  assert.match(text, /\$pythonToolRoot = Get-TFAgentComponentRoot -Name "whisperx"/);
  assert.match(text, /Test-WhisperXInstalled/);
  assert.match(text, /Write-Runner/);
  assert.match(text, /\$whisperxPackage = "whisperx==\$\(\$runtimeLock\.python_packages\.whisperx\)"/);
  assert.match(text, /Prefetch-WhisperxModels/);
  assert.match(text, /large-v3-turbo/);
  assert.doesNotMatch(text, /faster-whisper/);
  assert.doesNotMatch(text, /faster_whisper/);
});

test("subtitle installer handles FFmpeg without forcing the system PATH", () => {
  const text = fs.readFileSync(installScript, "utf8");

  assert.match(text, /Test-FfmpegAvailable/);
  assert.match(text, /install-ffmpeg\.ps1/);
  assert.match(text, /Find-TFAgentFfmpeg/);
  assert.match(text, /brew install ffmpeg/);
  assert.match(text, /ffmpeg -version/);
  assert.doesNotMatch(text, /\[Environment\]::SetEnvironmentVariable\("Path"/);
});

test("subtitle installer requires CUDA PyTorch and does not fall back to CPU", () => {
  const text = fs.readFileSync(installScript, "utf8");

  assert.match(text, /Test-NvidiaGpu/);
  assert.match(text, /torch torchvision torchaudio/);
  assert.match(text, /https:\/\/download\.pytorch\.org\/whl\/cu126/);
  assert.match(text, /GPU is required/);
  assert.doesNotMatch(text, /CPU fallback/);
  assert.doesNotMatch(text, /Installing CPU PyTorch wheels/);
});

test("subtitle installer repairs CUDA Torch after WhisperX dependency resolution", () => {
  const text = fs.readFileSync(installScript, "utf8");
  const whisperInstallIndex = text.indexOf('Write-Step "Installing WhisperX"');
  const verifyIndex = text.indexOf('Write-Step "Installation verification"', whisperInstallIndex);
  const repairIndex = text.indexOf('Ensure-CudaPyTorchForWhisperX', whisperInstallIndex);

  assert.ok(whisperInstallIndex >= 0, "WhisperX install step is missing");
  assert.ok(repairIndex > whisperInstallIndex, "CUDA Torch repair must run after WhisperX install");
  assert.ok(verifyIndex > repairIndex, "CUDA Torch repair must run before final verification");
  assert.match(text, /runtimeLock\.python_packages\.torch/);
  assert.match(text, /runtimeLock\.python_packages\.torchaudio/);
  assert.match(text, /runtimeLock\.python_packages\.torchvision/);
});
