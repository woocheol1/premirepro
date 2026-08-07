"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const worker = path.join(root, "client", "tts-provider-worker");
const manifest = JSON.parse(fs.readFileSync(path.join(worker, "runtime-manifest.json"), "utf8"));
const requirements = fs.readFileSync(path.join(worker, "requirements.txt"), "utf8");
const packageScript = fs.readFileSync(path.join(root, "package-premiere-agent.ps1"), "utf8");

assert.strictEqual(manifest.schema_version, 1);
assert.strictEqual(manifest.entrypoint, "main.py");
assert.strictEqual(manifest.requirements, "requirements.txt");
assert.strictEqual(manifest.managed_runtime.windows, "envs/cloud-tts/.venv/Scripts/python.exe");
assert.strictEqual(manifest.managed_runtime.macos, "envs/cloud-tts/.venv/bin/python");
assert.deepStrictEqual(manifest.environment, {
  typecast: "TYPECAST_API_KEY",
  elevenlabs: "ELEVENLABS_API_KEY"
});

assert.match(requirements, /^httpx2\[http2,brotli,zstd\]==2\.9\.1$/m);
assert.match(requirements, /^pydantic==2\.13\.4$/m);
assert.match(requirements, /^typing_extensions==4\.16\.0$/m);
assert.doesNotMatch(requirements, /pytest|ruff|pyright|api[_-]?key|token/i);
assert.ok(fs.existsSync(path.join(worker, manifest.entrypoint)));
assert.ok(fs.existsSync(path.join(worker, manifest.requirements)));

// The package script recursively copies client, so the worker, metadata and
// dependency declaration are included without a generated payload manifest.
assert.match(packageScript, /"client",/);
assert.match(packageScript, /Copy-Item[^\r\n]+-Recurse/);

console.log("tts provider runtime manifest tests passed");
