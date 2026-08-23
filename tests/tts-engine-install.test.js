const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const scriptPath = path.join(repoRoot, "install-supertone3-tts.ps1");

test("TTS installer script is saved without a UTF-8 BOM", () => {
  const bytes = fs.readFileSync(scriptPath);
  const hasBom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

  assert.equal(hasBom, false, "install-supertone3-tts.ps1 starts with a UTF-8 BOM");
});

test("TTS installer uses a managed venv and installs GPU TTS dependencies", () => {
  const text = fs.readFileSync(scriptPath, "utf8");

  assert.match(text, /PythonVersion = "3\.11"/);
  assert.match(text, /runtime-common\.ps1/);
  assert.match(text, /Get-TFAgentComponentVenv -Name "supertonic"/);
  assert.match(text, /Ensure-TFAgentComponentVenv -Name "supertonic"/);
  assert.match(text, /Get-TFAgentComponentPython -Name "supertonic"/);
  assert.match(text, /supertonic/);
  assert.match(text, /onnxruntime-gpu/);
  assert.match(text, /torch/);
  assert.match(text, /https:\/\/download\.pytorch\.org\/whl\/cu126/);
  assert.match(text, /PYTHONUTF8/);
  assert.match(text, /PYTHONIOENCODING/);
  assert.match(text, /ORT_LOG_SEVERITY_LEVEL/);
  assert.match(text, /HF_HUB_DISABLE_SYMLINKS_WARNING/);
  assert.match(text, /\$supertonicPackage, "numpy", "soundfile", "hf-xet", \$onnxRuntimeCpuPackage/);
  assert.doesNotMatch(text, /pip uninstall -y onnxruntime/);
  assert.match(text, /--force-reinstall", \$onnxRuntimeGpuPackage/);
  assert.match(text, /verify-tts-engine\.py/);
  assert.match(text, /TTS\(model="supertonic-3"\)/);
  assert.match(text, /set_default_logger_severity\(3\)/);
  assert.match(text, /CUDAExecutionProvider/);
  assert.match(text, /nvidia-smi/);
  assert.doesNotMatch(text, /TFAgent[\\\/]tts-engine/);
  assert.doesNotMatch(text, /--user/);
  assert.doesNotMatch(text, /site-packages/i);
});

test("TTS installer pins its isolated CUDA runtime from the shared lock", () => {
  const text = fs.readFileSync(scriptPath, "utf8");

  assert.match(text, /runtimeLock\.python_packages\.torch/);
  assert.match(text, /runtimeLock\.python_packages\.torchaudio/);
  assert.match(text, /runtimeLock\.python_packages\.torchvision/);
  assert.match(text, /runtimeLock\.python_packages\.onnxruntime_gpu/);
  assert.match(text, /onnxruntime\.__version__ != "\$onnxRuntimeGpuVersion"/);
  assert.match(text, /"protobuf<7"/);
  assert.match(text, /https:\/\/download\.pytorch\.org\/whl\/cu126/);
  assert.doesNotMatch(text, /"pip",\s*"install",\s*"--upgrade",\s*"torch",\s*"--index-url"/);
});

test("one-click panel install skips optional Python engines and links first-install guidance", () => {
  const cmd = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.cmd"), "utf8");
  const guide = fs.readFileSync(path.join(repoRoot, "docs", "INSTALL-MANUAL-KO.md"), "utf8");
  const text = fs.readFileSync(scriptPath, "utf8");

  assert.match(cmd, /-Mode Copy -SkipTtsSetup/);
  assert.match(cmd, /docs\\INSTALL-MANUAL-KO\.md/);
  assert.match(guide, /기본 패널 설치에는 Python이 필요하지 않습니다/);
  assert.match(text, /Resolve-TFAgentManagedPython/);
  assert.match(text, /TTS setup could not finish/);
  assert.match(text, /The base Premiere panel is still installed and usable/);
});

test("TTS installer skips repeated automatic setup when engine and samples are ready", () => {
  const text = fs.readFileSync(scriptPath, "utf8");
  const statusStart = text.lastIndexOf('if ($Mode -eq "Status")');
  const statusEnd = text.indexOf('$runtimeMutex = Enter-TFAgentRuntimeMutation', statusStart);
  const statusText = text.slice(statusStart, statusEnd);

  assert.match(text, /function Test-TtsEngineReady/);
  assert.match(text, /function Test-TtsSamplesReady/);
  assert.match(text, /function Invoke-PythonCodeResult/);
  assert.match(text, /& \$PythonPath "-c"/);
  assert.doesNotMatch(statusText, /test-tts-engine-ready\.py/);
  assert.doesNotMatch(statusText, /Set-Content|Remove-Item|Set-TFAgentComponentState/);
  assert.match(text, /TTS engine already ready\. Skipping automatic setup\./);
  assert.match(text, /if \(\$engineReady -and \$samplesReady\)/);
  assert.match(text, /Fixed Korean TTS voice samples already exist\. Reusing them\./);
});

test("TTS installer prepares fixed Korean voice samples at natural phrase length", () => {
  const text = fs.readFileSync(scriptPath, "utf8");

  assert.match(text, /prepare-tts-samples\.py/);
  assert.match(text, /7JWI64WV7ZWY7IS47JqULiDsg5jtlIwg7J2M7ISx7J6F64uI64ukLg==/);
  assert.match(text, /sample_text = "\\uc548\\ub155\\ud558\\uc138\\uc694\. \\uc0d8\\ud50c \\uc74c\\uc131\\uc785\\ub2c8\\ub2e4\."/);
  assert.match(text, /samples-manifest\.json/);
  assert.match(text, /sampleMode/);
  assert.match(text, /natural/);
  assert.match(text, /sample-\{voice_id\}\.wav/);
  assert.match(text, /voice_ids = \["F1", "F2", "F3", "F4", "F5", "M1", "M2", "M3", "M4", "M5"\]/);
  assert.match(text, /for voice_id in voice_ids:/);
  assert.match(text, /tts\.synthesize/);
  assert.match(text, /speed=1\.0/);
  assert.match(text, /total_steps=8/);
  assert.doesNotMatch(text, /TARGET_SAMPLE_SECONDS/);
  assert.doesNotMatch(text, /np\.pad/);
  assert.doesNotMatch(text, /targetSeconds/);
  assert.match(text, /tts\.save_audio/);
});

test("Premiere installer runs TTS automatic setup without making extension install fail", () => {
  const text = fs.readFileSync(path.join(repoRoot, "install-premiere-agent.ps1"), "utf8");

  assert.match(text, /SkipTtsSetup/);
  assert.match(text, /function Install-TtsEngineIfAvailable/);
  assert.match(text, /install-supertone3-tts\.ps1/);
  assert.match(text, /TTS automatic setup did not complete/);
  assert.match(text, /Install-TtsEngineIfAvailable/);
});

test("panel TTS install verifies the engine while the install busy state is active", () => {
  const client = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const installFlow = client.match(/async function installTtsEngineFromPanel\(\) \{([\s\S]*?)\n  \}/);

  assert.ok(installFlow, "installTtsEngineFromPanel is missing");
  assert.match(installFlow[1], /engine = await detectTtsEngineAsync\(\)/);
  assert.match(installFlow[1], /if \(!engine \|\| !engine\.ready\)/);
  assert.doesNotMatch(installFlow[1], /await refreshTtsEngineStatus\(\)/);
});
