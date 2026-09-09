"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { isBuiltin } = require("node:module");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
function entries(file, name) {
  const source = read(file).split('$' + name + ' = @(')[1];
  assert.ok(source, name);
  const body = source.slice(0, source.indexOf(')'));
  return Array.from(body.matchAll(/"([^"]+)"/g), item => item[1].split(String.fromCharCode(92)).join('/'));
}
test("release packaging includes the complete bridge dependency closure without recursively copying bridge state", () => {
  const packaged = entries("package-premiere-agent.ps1", "requiredEntries");
  const verified = entries("verify-premiere-agent-package.ps1", "requiredFiles");
  const required = entries("install-premiere-agent.ps1", "requiredFiles").filter(file => file.startsWith("bridge/") || file.startsWith("client/license-"));
  assert.equal(packaged.includes("bridge"), false);
  for (const file of required) {
    assert.ok(packaged.includes(file) || file.startsWith("client/") && packaged.includes("client"), `not packaged: ${file}`);
    assert.ok(verified.includes(file), `not verified: ${file}`);
    if (!file.startsWith("bridge/") || !file.endsWith(".js")) continue;
    for (const match of read(file).matchAll(/require\(["']([^"']+)["']\)/g)) {
      const dependency = match[1];
      if (isBuiltin(dependency)) continue;
      assert.ok(dependency.startsWith("."), `unexpected npm dependency: ${dependency}`);
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), dependency)) + ".js";
      assert.ok(packaged.includes(resolved), `missing dependency: ${resolved}`);
    }
  }
  for (const [file, name] of [["package-premiere-agent.ps1", "excludedEntries"], ["verify-premiere-agent-package.ps1", "forbiddenPackageEntries"]]) {
    const excluded = entries(file, name);
    assert.equal(excluded.includes("bridge"), false);
    assert.ok(excluded.includes("node_modules"));
  }
  assert.match(read("verify-premiere-agent-package.ps1"), /Assert-NoSensitivePayload -Root \$packageRoot/);
});
