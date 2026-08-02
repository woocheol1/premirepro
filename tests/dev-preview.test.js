const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const launcherPath = path.join(root, "start-dev-preview.ps1");
const mockPath = path.join(root, "tests", "fixtures", "dev-preview-cep-mock.js");

test("development preview validates a safe browser-only CEP launch surface", () => {
  assert.ok(fs.existsSync(launcherPath), "start-dev-preview.ps1 is missing");
  assert.ok(fs.existsSync(mockPath), "the development CEP mock is missing");

  const shell = process.platform === "win32" ? "powershell.exe" : "pwsh";
  const result = spawnSync(shell, [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    launcherPath,
    "-ValidateOnly",
    "-NoBrowser"
  ], { cwd: root, encoding: "utf8" });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /Validation: PASS/);
  assert.match(result.stdout, /Premiere status: NOT VERIFIED/);
});

test("development preview injects the read-only mock before CSInterface without changing production HTML", () => {
  const launcher = fs.readFileSync(launcherPath, "utf8");
  const mock = fs.readFileSync(mockPath, "utf8");
  const productionHtml = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
  const installer = fs.readFileSync(path.join(root, "install-premiere-agent.ps1"), "utf8");

  assert.match(launcher, /dev-preview-cep-mock\.js/);
  assert.match(launcher, /<script src="\/__tf_agent_dev_preview_mock\.js"><\/script>/);
  assert.match(launcher, /X-TF-Agent-Dev-Preview/);
  assert.match(launcher, /Stop-Process -Id/);
  assert.doesNotMatch(productionHtml, /dev-preview-cep-mock\.js/);
  assert.ok(!fs.existsSync(path.join(root, "client", "dev-preview-cep-mock.js")), "the dev-only mock must not ship in client");
  assert.match(installer, /"start-dev-preview\.ps1"/, "copy-mode CEP installs must exclude the dev-only launcher");

  assert.match(mock, /__TF_AGENT_DEV_PREVIEW__/);
  assert.match(mock, /premiereHost:\s*false/);
  assert.match(mock, /DEV PREVIEW/);
  assert.doesNotMatch(mock, /writeFile|unlink|removeItem|applyAutoEdit|executeAutoEdit/i);
});
