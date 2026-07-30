"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function loadApi() {
  delete require.cache[require.resolve("../client/tts-provider-api.js")];
  return require("../client/tts-provider-api.js");
}

function fakeChild(pid) {
  const child = new EventEmitter();
  child.pid = pid;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { value: "", end(value) { this.value += String(value || ""); } };
  child.killCalls = 0;
  child.kill = function () { this.killCalls += 1; };
  return child;
}

function harness(options) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tts-provider-api-"));
  const workerPath = path.join(root, "main.py");
  fs.writeFileSync(workerPath, "# fixture\n");
  const children = [];
  const spawnCalls = [];
  const treeKills = [];
  const fsCalls = { mkdir: [], write: [], chmod: [] };
  const fsRef = Object.assign({}, fs, {
    mkdirSync(target, settings) { fsCalls.mkdir.push({ target, settings }); return fs.mkdirSync(target, settings); },
    writeFileSync(target, value, settings) { fsCalls.write.push({ target, settings }); return fs.writeFileSync(target, value, settings); },
    chmodSync(target, mode) { fsCalls.chmod.push({ target, mode }); return fs.chmodSync(target, mode); }
  });
  const childProcess = {
    spawn(command, args, spawnOptions) {
      const child = fakeChild(children.length + 10);
      children.push(child);
      spawnCalls.push({ command, args, options: spawnOptions, child });
      return child;
    },
    spawnSync(command, args) { treeKills.push({ command, args }); return { status: 0 }; }
  };
  const api = loadApi();
  const client = api.createClient(Object.assign({
    fs: fsRef, path, os, childProcess,
    process: { platform: "win32", env: { TYPECAST_API_KEY: "SECRET_SENTINEL" } },
    runtime: { command: "managed-python.exe", args: [], workerPath },
    tempDir: path.join(root, "requests"), timeoutMs: 1000
  }, options || {}));
  return { api, client, root, children, spawnCalls, treeKills, fsCalls };
}

function success(child, result) {
  child.stdout.emit("data", JSON.stringify({ version: 1, ok: true, result }) + "\n");
  child.emit("close", 0);
}

test("Given a provider command, When invoked, Then exact v1 JSON reaches one managed process without secrets", async () => {
  const h = harness();
  const pending = h.client.catalog("typecast");
  assert.equal(h.spawnCalls.length, 1);
  assert.deepEqual(h.spawnCalls[0].args, [h.spawnCalls[0].args[0]]);
  assert.equal(h.spawnCalls[0].args[0], path.join(h.root, "main.py"));
  const sent = JSON.parse(h.children[0].stdin.value);
  assert.deepEqual(sent, { version: 1, command: "catalog", provider: "typecast" });
  assert.equal(JSON.stringify(sent).includes("SECRET_SENTINEL"), false);
  assert.equal(JSON.stringify(h.spawnCalls[0].args).includes("SECRET_SENTINEL"), false);
  assert.equal(h.spawnCalls[0].options.env.TYPECAST_API_KEY, "SECRET_SENTINEL");
  const requestDir = path.join(h.root, "requests");
  const requestFile = path.join(requestDir, fs.readdirSync(requestDir)[0]);
  assert.equal(h.fsCalls.mkdir.at(-1).settings.mode, 0o700);
  assert.equal(h.fsCalls.write.at(-1).settings.mode, 0o600);
  assert.deepEqual(h.fsCalls.chmod.slice(-2).map(call => call.mode), [0o700, 0o600]);
  if (process.platform !== "win32") {
    assert.equal(fs.statSync(requestDir).mode & 0o077, 0, "managed request directory must be private");
    assert.equal(fs.statSync(requestFile).mode & 0o077, 0, "request text/options file must be private");
  }
  success(h.children[0], { provider: "typecast", voices: [] });
  assert.deepEqual(await pending, { version: 1, ok: true, result: { provider: "typecast", voices: [] } });
  assert.deepEqual(fs.readdirSync(path.join(h.root, "requests")), []);
});

test("Given every public operation, When called, Then commands are provider-scoped and payload extras are rejected", async () => {
  const h = harness();
  const calls = [
    [() => h.client.status(), { version: 1, command: "status" }],
    [() => h.client.preview("elevenlabs", { voice_id: "v" }), { version: 1, command: "preview", provider: "elevenlabs", voice_id: "v" }],
    [() => h.client.generate("typecast", { voice_id: "v", text: "hello" }), { version: 1, command: "generate", provider: "typecast", voice_id: "v", text: "hello" }],
    [() => h.client.saveShared("elevenlabs", { voice_id: "v", public_owner_id: "o", new_name: "N" }), { version: 1, command: "save_shared", provider: "elevenlabs", voice_id: "v", public_owner_id: "o", new_name: "N" }]
  ];
  for (const [start, expected] of calls) {
    const pending = start();
    const child = h.children.at(-1);
    assert.deepEqual(JSON.parse(child.stdin.value), expected);
    success(child, {});
    await pending;
  }
  assert.throws(() => h.client.generate("bogus", {}), /provider/i);
  assert.throws(() => h.client.catalog("typecast", { apiKey: "bad" }), /field/i);
});

test("Given malformed or multiple stdout envelopes, When the child closes, Then strict typed errors reject them", async () => {
  for (const output of ["not-json\n", '{"version":1,"ok":true,"result":{}}\n{}\n', '{"version":2,"ok":true,"result":{}}\n']) {
    const h = harness();
    const pending = h.client.status();
    h.children[0].stdout.emit("data", output);
    h.children[0].emit("close", 0);
    await assert.rejects(pending, error => error.code === "INVALID_WORKER_RESPONSE");
  }
});

test("Given a worker error envelope, When parsed, Then its sanitized provider error remains typed", async () => {
  const h = harness();
  const pending = h.client.catalog("elevenlabs");
  h.children[0].stdout.emit("data", '{"version":1,"ok":false,"error":{"code":"RATE_LIMITED","message":"Wait.","provider":"elevenlabs","retryable":true}}\n');
  h.children[0].emit("close", 0);
  await assert.rejects(pending, error => error.code === "RATE_LIMITED" && error.provider === "elevenlabs" && error.retryable === true);
});

test("Given unsafe success data or a mismatched provider, When parsed, Then the unknown worker result is rejected", () => {
  const api = loadApi();
  assert.throws(() => api.parseEnvelope('{"version":1,"ok":true,"result":{"provider":"elevenlabs","voices":[]}}', "typecast"), error => error.code === "INVALID_WORKER_RESPONSE");
  assert.throws(() => api.parseEnvelope('{"version":1,"ok":true,"result":{"api_key":"SECRET_SENTINEL"}}', "typecast"), error => error.code === "INVALID_WORKER_RESPONSE");
  assert.throws(() => api.parseEnvelope('{"version":1,"ok":true,"result":{"nested":{"constructor":"bad"}}}', "typecast"), error => error.code === "INVALID_WORKER_RESPONSE");
});

test("Given arbitrary worker error text, When parsed, Then response bodies and secret sentinels are not surfaced", () => {
  const api = loadApi();
  assert.throws(
    () => api.parseEnvelope('{"version":1,"ok":false,"error":{"code":"GENERATION_FAILED","message":"SECRET_SENTINEL raw provider response","provider":"typecast"}}', "typecast"),
    error => error.code === "GENERATION_FAILED" && !error.message.includes("SECRET_SENTINEL") && !error.message.includes("provider response")
  );
});

test("Given a running request, When superseded or provider-switched, Then tree/audio cleanup occurs and stale completion is ignored", async () => {
  let audioCleanup = 0;
  const h = harness({ onAudioCleanup() { audioCleanup += 1; } });
  const old = h.client.preview("typecast", { voice_id: "old" });
  const oldChild = h.children[0];
  const current = h.client.preview("elevenlabs", { voice_id: "new" });
  assert.deepEqual(await old, { version: 1, ok: false, cancelled: true, error: { code: "REQUEST_CANCELLED", message: "Request cancelled." } });
  assert.equal(oldChild.killCalls, 1);
  assert.deepEqual(h.treeKills[0], { command: "taskkill.exe", args: ["/pid", "10", "/t", "/f"] });
  assert.equal(audioCleanup, 1);
  success(oldChild, { stale: true });
  success(h.children[1], { current: true });
  assert.deepEqual((await current).result, { current: true });
  h.client.providerChanged();
  assert.equal(audioCleanup, 2);
});

test("Given a hung worker, When timeout fires, Then it is killed and maps without leaking stderr secrets", async () => {
  const h = harness({ timeoutMs: 15 });
  const pending = h.client.status();
  h.children[0].stderr.emit("data", "SECRET_SENTINEL provider response body");
  await assert.rejects(pending, error => error.code === "REQUEST_TIMEOUT" && !error.message.includes("SECRET_SENTINEL"));
  assert.equal(h.children[0].killCalls, 1);
});

test("Given missing runtime or worker, When invoked, Then a typed setup error is reported before spawn", async () => {
  const h = harness();
  const noRuntime = h.api.createClient({ fs, path, os, childProcess: h.spawnCalls, process: { platform: "win32", env: {} }, tempDir: h.root });
  await assert.rejects(noRuntime.status(), error => ["RUNTIME_MISSING", "WORKER_MISSING"].includes(error.code));
});

test("Given nonzero or oversized worker output, When completed, Then bounded generic errors isolate providers", async () => {
  const h = harness();
  const failed = h.client.catalog("typecast");
  h.children[0].stderr.emit("data", "SECRET_SENTINEL");
  h.children[0].emit("close", 7);
  await assert.rejects(failed, error => error.code === "WORKER_PROCESS_FAILED" && error.provider === "typecast" && !error.message.includes("SECRET_SENTINEL"));
  const huge = h.client.catalog("elevenlabs");
  h.children[1].stdout.emit("data", "x".repeat(1024 * 1024 + 1));
  await assert.rejects(huge, error => error.code === "INVALID_WORKER_RESPONSE" && error.provider === "elevenlabs");
});

test("Given lifecycle changes, When queried, Then status exposes no payload, path, environment or secret", async () => {
  const h = harness();
  assert.deepEqual(h.client.getLifecycleStatus(), { active: false, generation: 0, command: null, provider: null });
  const pending = h.client.catalog("typecast");
  assert.deepEqual(h.client.getLifecycleStatus(), { active: true, generation: 1, command: "catalog", provider: "typecast" });
  assert.equal(JSON.stringify(h.client.getLifecycleStatus()).includes("SECRET_SENTINEL"), false);
  success(h.children[0], {});
  await pending;
  assert.deepEqual(h.client.getLifecycleStatus(), { active: false, generation: 1, command: null, provider: null });
  h.client.providerChanged();
  assert.deepEqual(h.client.getLifecycleStatus(), { active: false, generation: 2, command: null, provider: null });
});
