"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("utility organization verifies the manifest-loaded host without reentrant evalFile", () => {
  const client = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const hostJsonCall = client.match(/function hostJsonCall\(name, payload, timeoutMs\) \{([\s\S]*?)\n  \}/);
  const detectHost = client.match(/function detectHost\(\) \{([\s\S]*?)\n  \}/);

  assert.match(host, /utilityOrganizationRootPolicy:\s*"canonical-reuse-v2"/);
  assert.match(client, /function ensureCurrentHostScript\(\)/);
  assert.doesNotMatch(client, /\$\.evalFile\(/);
  assert.match(client, /evalHost\("PremiereAgent\.ping\(\)",\s*3000\)/);
  assert.match(client, /UTILITY_HOST_ROOT_POLICY\s*=\s*"canonical-reuse-v2"/);
  assert.ok(hostJsonCall, "hostJsonCall is missing");
  assert.match(hostJsonCall[1], /utilityHostReloadRequired\(name\)[\s\S]*ensureCurrentHostScript\(\)\.then\(invoke\)/);
  assert.match(hostJsonCall[1], /function invoke\(\)[\s\S]*evalHost/);
  assert.ok(detectHost, "detectHost is missing");
  assert.match(detectHost[1], /ensureCurrentHostScript\(\)/);
});
