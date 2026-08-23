const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("runtime lock pins downloadable archives and Python packages", () => {
  const lock = JSON.parse(fs.readFileSync(path.join(repoRoot, "runtime-lock.json"), "utf8"));

  assert.strictEqual(lock.python, "3.11");
  for (const component of [lock.uv, lock.ffmpeg]) {
    assert.match(component.url, /^https:\/\//);
    assert.match(component.sha256, /^[a-f0-9]{64}$/);
  }
  for (const name of ["whisperx", "torch", "torchvision", "torchaudio", "supertonic", "onnxruntime_gpu", "httpx2", "pydantic", "typing_extensions"]) {
    assert.match(lock.python_packages[name], /^\d/);
  }
  assert.doesNotMatch(JSON.stringify(lock), /api[_-]?key|token|license|C:\\Users\\/i);
});

test("runtime helpers share one Python runtime while keeping feature workers separate", () => {
  const common = fs.readFileSync(path.join(repoRoot, "runtime-common.ps1"), "utf8");
  const client = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

  assert.match(common, /runtime\\shared-python/);
  assert.match(common, /runtime\\python/);
  assert.match(common, /tools\\ffmpeg/);
  assert.match(common, /Test-TFAgentSha256/);
  assert.match(common, /--no-bin --no-registry/);
  assert.match(common, /\.partial/);
  assert.match(common, /runtime-manifest\.json/);
  assert.match(client, /managedComponentPythonPath\("whisperx"\)/);
  assert.match(client, /managedComponentPythonPath\("supertonic"\)/);
  assert.match(client, /managedComponentPythonPath\("cloud-tts"\)/);
  assert.match(client, /TF_AGENT_PARENT_PID/);
});

test("shared Python creation copies the portable interpreter and repairs pip tooling", () => {
  const common = fs.readFileSync(path.join(repoRoot, "runtime-common.ps1"), "utf8");

  assert.match(common, /function Test-TFAgentVenvPip/);
  assert.match(common, /\$previousErrorActionPreference = \$ErrorActionPreference/);
  assert.match(common, /\$ErrorActionPreference = "Continue"/);
  assert.match(common, /Copy-Item -Path \(Join-Path \$managedRoot "\*"\) -Destination \$venv -Recurse -Force/);
  assert.match(common, /Test-TFAgentVenvPip -PythonPath \$python/);
  assert.match(common, /& \$uv pip install --python \$python "pip" "wheel" "setuptools<82"/);
  assert.match(common, /pip is unavailable after repair/);
});

test("runtime removal is explicit and installer output is release-first", () => {
  const removal = fs.readFileSync(path.join(repoRoot, "remove-tf-agent-runtime.ps1"), "utf8");
  const builder = fs.readFileSync(path.join(repoRoot, "build-windows-installer.ps1"), "utf8");
  const inno = fs.readFileSync(path.join(repoRoot, "installer", "TF-agent.iss"), "utf8");

  assert.match(removal, /switch\] \$Purge/);
  assert.match(removal, /Remove-Item -LiteralPath/);
  assert.match(removal, /GetFullPath/);
  assert.match(builder, /dist\\release/);
  assert.doesNotMatch(inno, /postinstall|nowait|skipifsilent/);
  assert.match(inno, /SetupScript :=[\s\S]*-Mode SetupAll[\s\S]*ewWaitUntilTerminated/);
  assert.doesNotMatch(inno, /runatstartup|service/i);
});
