const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("Windows PowerShell resolves the shared Python executable when the inherited OS variable is missing", { skip: process.platform !== "win32" }, () => {
  const environment = { ...process.env };
  for (const name of Object.keys(environment)) {
    if (name.toLowerCase() === "os") delete environment[name];
  }
  const commonPath = path.join(repoRoot, "runtime-common.ps1").replaceAll("'", "''");
  const result = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-Command", `. '${commonPath}'; Get-TFAgentComponentPython -Name whisperx`],
    { encoding: "utf8", env: environment },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout.trim(), /runtime\\shared-python\\python\.exe$/i);
});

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
  assert.match(common, /& \$uv pip install --python \$python --system --break-system-packages "pip" "wheel" "setuptools<82"/);
  assert.match(common, /pip is unavailable after repair/);
});

test("direct pip installers opt in to modifying the uv-managed shared Python", () => {
  for (const scriptName of ["install-whisperx.ps1", "install-supertone3-tts.ps1"]) {
    const script = fs.readFileSync(path.join(repoRoot, scriptName), "utf8");
    const installCommands = script
      .split(/\r?\n/)
      .filter((line) => /Invoke-(?:Logged|Checked).*"pip", "install"/.test(line));

    assert.ok(installCommands.length > 0, `${scriptName} has no pip install commands`);
    for (const command of installCommands) {
      assert.match(command, /"--break-system-packages"/, `${scriptName} can be blocked by PEP 668: ${command}`);
    }
  }
});

test("Windows-specific setup paths do not depend on an inherited OS variable", () => {
  const setup = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");
  const tts = fs.readFileSync(path.join(repoRoot, "install-supertone3-tts.ps1"), "utf8");

  assert.doesNotMatch(setup, /\$env:OS/);
  assert.doesNotMatch(tts, /\$env:OS|\$IsWindows/);
  assert.match(setup, /Test-TFAgentWindowsPlatform/);
  assert.match(tts, /Test-TFAgentWindowsPlatform/);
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
