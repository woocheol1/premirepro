const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("Given the offline release workflow, When build entrypoints are inspected, Then one self-contained setup contract exists", () => {
  // Given
  const expectedFiles = [
    "build-self-contained-installer.ps1",
    "build-offline-runtime-pack.ps1",
    "install-bundled-runtime.ps1",
    "installer/self-contained-bootstrap.cs",
  ];

  // When
  const missing = expectedFiles.filter((entry) => !fs.existsSync(path.join(root, entry)));

  // Then
  assert.deepEqual(missing, []);
});

test("Given four feature workers, When their managed Python path is resolved, Then every worker uses one shared runtime", () => {
  // Given
  const common = read("runtime-common.ps1");
  const panel = read("client/index.js");
  const cloudManifest = JSON.parse(read("client/tts-provider-worker/runtime-manifest.json"));

  // When
  const commonUsesSharedRuntime = /function Get-TFAgentSharedPythonRoot[\s\S]*runtime\\shared-python[\s\S]*Join-Path \(Get-TFAgentSharedPythonRoot\) "python\.exe"/i.test(common);
  const panelUsesSharedRuntime = /node\.path\.join\(root, "runtime", "shared-python", "python\.exe"\)/.test(panel);

  // Then
  assert.equal(commonUsesSharedRuntime, true);
  assert.equal(panelUsesSharedRuntime, true);
  assert.equal(cloudManifest.managed_runtime.windows, "runtime/shared-python/python.exe");
});

test("Given a bundled runtime pack, When Inno runs post-install setup, Then it installs locally and forbids downloads", () => {
  // Given
  const inno = read("installer/TF-agent.iss");
  const setup = read("setup-tf-agent.ps1");

  // When
  const passesPack = /RUNTIMEPACK/.test(inno) && /install-bundled-runtime\.ps1/.test(inno);
  const offlineOnly = /-OfflineOnly/.test(inno) && /\[switch\]\s*\$OfflineOnly/.test(setup);

  // Then
  assert.equal(passesPack, true);
  assert.equal(offlineOnly, true);
});

test("Given a public self-contained release, When its builder is inspected, Then only the versioned setup exe is published", () => {
  // Given
  const builder = read("build-self-contained-installer.ps1");

  // When
  const publishesReleaseExe = /TF-agent-\$version-setup\.exe/.test(builder);
  const usesZip64Bootstrap = /self-contained-bootstrap\.cs/.test(builder) && /ZipArchive/.test(builder);

  // Then
  assert.equal(publishesReleaseExe, true);
  assert.equal(usesZip64Bootstrap, true);
});

test("Given future installer work, When project instructions are read, Then the offline release harness is mandatory", () => {
  // Given
  const agents = read("AGENTS.md");
  const catalog = read("harnesses/README.md");

  // When
  const instructionsReferenceHarness = /offline-installer-release/.test(agents);
  const catalogRegistersHarness = /offline-installer-release/.test(catalog);

  // Then
  assert.equal(instructionsReferenceHarness, true);
  assert.equal(catalogRegistersHarness, true);
});

test("Given the offline installer harness, When its portable contract is inspected, Then workflow memory and QA gates are present", () => {
  // Given
  const required = [
    "harnesses/offline-installer-release/README.md",
    "harnesses/offline-installer-release/manifest.md",
    "harnesses/offline-installer-release/intake.md",
    "harnesses/offline-installer-release/workflow.md",
    "harnesses/offline-installer-release/rules/core.md",
    "harnesses/offline-installer-release/qa/rubric.md",
    "harnesses/offline-installer-release/qa/sample-tasks.md",
    "harnesses/offline-installer-release/templates/run-artifact.md",
    "harnesses/offline-installer-release/runs/latest-status.md",
    "harnesses/offline-installer-release/adapters/codex.md",
  ];

  // When
  const missing = required.filter((entry) => !fs.existsSync(path.join(root, entry)));

  // Then
  assert.deepEqual(missing, []);
  assert.match(read("harnesses/offline-installer-release/manifest.md"), /Harness Contract Version: 0\.3\.0/);
});
