const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const installer = fs.readFileSync(path.join(__dirname, "..", "install-premiere-agent.ps1"), "utf8");
const licenseFiles = [
  "client/license-bridge-client.js", "client/license-feature-guard.js", "client/license-settings.js", "client/license-access-screen.js",
  "bridge/server.js", "bridge/codex-premiere-actions.schema.json",
  ...["backend", "config", "errors", "manager", "routes", "state", "store"].map(name => `bridge/license/license-${name}.js`)
];
const array = name => installer.match(new RegExp(`\\$${name} = @\\([\\s\\S]*?\\n\\)`))[0];
const definition = name => installer.match(new RegExp(`function ${name} \\{[\\s\\S]*?\\n\\}`))[0];
const quote = value => `'${value.replace(/'/g, "''")}'`;

test("Given a copy install, When copying payload files, Then Bridge and authentication assets reach the destination", { skip: process.platform !== "win32" }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tf-license-installer-"));
  const source = path.join(root, "source");
  const target = path.join(root, "installed");
  for (const file of [...licenseFiles, "tests/internal-only.js"]) {
    fs.mkdirSync(path.dirname(path.join(source, file)), { recursive: true });
    fs.writeFileSync(path.join(source, file), file);
  }
  const script = [
    '$ErrorActionPreference = "Stop"',
    `$sourceRoot = ${quote(source)}`, `$installPath = ${quote(target)}`,
    array("copyExcludedEntries"), definition("Install-WithCopy"),
    "function Write-Step {}",
    "function Remove-ExistingInstall { if (Test-Path -LiteralPath $installPath) { throw 'Fixture destination must be fresh' } }",
    "Install-WithCopy"
  ].join("\n");
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  for (const file of licenseFiles) assert.equal(fs.existsSync(path.join(target, file)), true, `Missing installed ${file}`);
  assert.equal(fs.existsSync(path.join(target, "tests")), false);
});

test("Given an incomplete authentication payload, When preflight checks it, Then every required asset reports its exact missing path", { skip: process.platform !== "win32" }, () => {
  const required = Array.from(array("requiredFiles").matchAll(/"([^"]+)"/g), match => match[1].replace(/\\/g, "/"));
  for (const file of licenseFiles) assert.ok(required.includes(file), `${file} must be required`);
  const script = [
    "$ErrorActionPreference = \"Stop\"", "$sourceRoot = $env:TEMP",
    array("requiredFiles"), definition("Test-RequiredFiles"),
    "function Test-Path { param($LiteralPath, $PathType) return $LiteralPath -ne $script:missingPath }",
    "foreach ($file in $requiredFiles) {",
    "  $script:missingPath = Join-Path $sourceRoot $file",
    "  try { Test-RequiredFiles; throw 'Missing asset was accepted' } catch {",
    "    if ($_.Exception.Message -ne ('Required file is missing: ' + $script:missingPath)) { throw }",
    "  }",
    "}", "exit 0"
  ].join("\n");
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
});
