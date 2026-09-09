"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const i18n = require('../client/i18n.js');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../client/index.js'), 'utf8');

for (const [message, code] of [
  ['GPU fallback: CUDA requested, CPUExecutionProvider active', 'gpuFallback'],
  ['NVIDIA GPU was not detected. Check nvidia-smi and the NVIDIA driver.', 'gpuMissing'],
  ['WhisperX requires CUDA-enabled PyTorch. Run engine install/repair and check the NVIDIA driver.', 'gpuRuntime'],
  ['LoadLibrary failed with error 126: cublasLt64_12.dll', 'gpuLibrary'],
  ['CUDA out of memory. Tried to allocate 256 MiB', 'gpuMemory'],
  ['TTS model did not bind every session to CUDAExecutionProvider', 'gpuRuntime'],
  ["No module named 'whisperx'", 'packageMissing'],
  ['Unable to open model.bin', 'modelMissing']
]) {
  test(`runtime notice identifies ${code}: ${message}`, () => {
    assert.equal(i18n.runtimeIssue(message), code);
    for (const locale of ['ko', 'en', 'ja']) {
      const text = i18n.formatRuntimeError(message, locale);
      assert.ok(text.includes(message), 'original diagnostic must remain visible');
      assert.notEqual(text, message);
      assert.ok(!text.includes('runtime.issue.'), 'all locale keys must resolve');
    }
  });
}
test('ordinary errors and successful CUDA status are not diagnosed as GPU failures', () => {
  for (const text of ['CUDA / float16 ready', 'SRT generated', 'Permission denied', 'DLL load failed while importing unrelated_library']) {
    assert.equal(i18n.runtimeIssue(text), '');
    assert.equal(i18n.formatRuntimeError(text, 'en'), text);
  }
});
test('subtitle error formatter preserves actionable GPU diagnostic', () => {
  const body = source.match(/function subtitleGenerationErrorMessage\(error\) \{[\s\S]*?\n  \}/)[0];
  const format = vm.runInNewContext('(' + body + ')', {window:{TFAgentI18n:i18n}, errorMessage:e=>e.message, tailText:s=>s});
  const diagnostic = 'CUDA out of memory. Tried to allocate 256 MiB';
  assert.equal(format({message:diagnostic}), diagnostic);
});
test('missing GPU stops TTS generation before running any installer', async () => {
  const body = source.match(/async function ensureTtsEngineReadyForGeneration\(\) \{[\s\S]*?\n  \}/)[0];
  let installs = 0;
  const ensure = vm.runInNewContext('(' + body + ')', {
    state:{}, detectTtsEngineAsync:async()=>({ready:false,gpu:false,error:'NVIDIA GPU was not detected'}),
    ttsInstallScriptPath:()=> 'installer.ps1', runTtsInstaller:async()=>{installs++;}, setTtsStatus:()=>{}
  });
  await assert.rejects(ensure(), /NVIDIA GPU/);
  assert.equal(installs, 0);
});

test('subtitle GPU probe failure is not replaced by automatic installation', async () => {
  const body = source.match(/async function ensureSubtitleEngineReadyForGeneration\(\) \{[\s\S]*?\n  \}/)[0];
  let installs = 0;
  const state = {};
  const ensure = vm.runInNewContext('(' + body + ')', {
    state, refreshSubtitleEngineStatus:async()=>{state.subtitleEngine={whisperxRunner:null,error:'WhisperX requires CUDA-enabled PyTorch'};},
    subtitleInstallScriptPath:()=> 'installer.ps1', runWhisperxInstaller:async()=>{installs++;}, setSubtitleStatus:()=>{}
  });
  await assert.rejects(ensure(), /CUDA-enabled/);
  assert.equal(installs, 0);
});
