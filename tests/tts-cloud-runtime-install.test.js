const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("cloud TTS setup is uv-managed, state-driven, and secret-free", () => {
  const script = read("install-cloud-tts.ps1");
  assert.match(script, /ValidateSet\("Status", "Install"\)/);
  assert.match(script, /Test-CloudTtsReady/);
  assert.match(script, /\$statusRequest\s*=\s*'\{"version":1,"command":"status"\}'/);
  assert.match(script, /\$statusRequest\s*\|\s*&\s*\$python\s+\$entrypoint/);
  assert.match(script, /\$statusOutput\.Count\s*-ne\s*1/);
  assert.match(script, /ConvertFrom-Json/);
  assert.match(script, /\$status\.version\s*-ne\s*1/);
  assert.match(script, /\$status\.ok\s*-ne\s*\$true/);
  assert.match(script, /typecast_key_present\s*-isnot\s*\[bool\]/);
  assert.match(script, /elevenlabs_key_present\s*-isnot\s*\[bool\]/);
  assert.match(script, /uv\.Source venv/);
  assert.match(script, /uv\.Source pip install --python \$python --requirements \$requirements/);
  assert.match(script, /READY: cloud TTS worker dependencies are installed/);
  assert.match(script, /MISSING: run \.\\install-cloud-tts\.ps1 -Mode Install/);
  assert.doesNotMatch(script, /TYPECAST_API_KEY|ELEVENLABS_API_KEY|Read-Host/);
  assert.doesNotMatch(script, /python -m pip|pip\.exe/);
});

test("install and package source manifests carry the worker without bridge", () => {
  for (const name of ["install-premiere-agent.ps1", "package-premiere-agent.ps1", "verify-premiere-agent-package.ps1"]) {
    const source = read(name);
    assert.match(source, /install-cloud-tts\.ps1/);
    assert.match(source, /client\\tts-provider-worker/);
    assert.match(source, /"bridge"/);
  }
  const setup = read("setup-tf-agent.ps1");
  assert.match(setup, /Get-CloudTtsStatus/);
  assert.match(setup, /Install-CloudTtsRuntime/);
  assert.match(setup, /Show-StatusTable/);
});
