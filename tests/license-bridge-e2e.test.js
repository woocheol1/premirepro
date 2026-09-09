"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

function reservePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function waitForReady(child) {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`bridge timeout: ${output}`)), 8000);
    child.stdout.on("data", chunk => {
      output += chunk.toString("utf8");
      if (output.includes("TF agent bridge listening")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once("exit", code => {
      clearTimeout(timer);
      reject(new Error(`bridge exited ${code}: ${output}`));
    });
  });
}

function requestStatus(port, token, pathname = "/api/license/status", method = "GET", body) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: "127.0.0.1",
      port,
      path: pathname,
      method,
      headers: { "X-Premiere-Agent-Token": token }
    }, response => {
      const chunks = [];
      response.on("data", chunk => chunks.push(Buffer.from(chunk)));
      response.on("end", () => resolve({
        statusCode: response.statusCode,
        payload: JSON.parse(Buffer.concat(chunks).toString("utf8"))
      }));
    });
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}

test("real bridge denies unlinked paid work while account recovery remains available", async () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "tf-license-bridge-e2e-"));
  const port = await reservePort();
  const child = spawn(process.execPath, [path.join(__dirname, "..", "bridge", "server.js")], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, APPDATA: appData, PREMIERE_AGENT_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true
  });

  try {
    await waitForReady(child);
    const tokenFile = path.join(appData, "PremiereAgent", "bridge-token.json");
    const token = JSON.parse(fs.readFileSync(tokenFile, "utf8")).token;

    const response = await requestStatus(port, token);

    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.ok, true);
    assert.equal(response.payload.status.state, process.platform === "win32" ? "UNLINKED" : "SECURE_STORAGE_UNAVAILABLE");
    assert.equal(response.payload.status.enforcementEnabled, true);
    assert.equal(JSON.stringify(response.payload).includes("sessionToken"), false);
    const rejected = await requestStatus(port, token, "/api/runs", "POST", { provider: "codex", prompt: "must not start" });
    assert.equal(rejected.statusCode, 403);
    assert.equal(rejected.payload.error, "LICENSE_REQUIRED");
    assert.deepEqual(fs.readdirSync(path.join(appData, "PremiereAgent", "runs")), []);
    const authorize = await requestStatus(port, token, "/api/license/authorize", "POST");
    assert.equal(authorize.statusCode, 403);
    assert.equal(authorize.payload.status.enforcementEnabled, true);
    const noToken = await requestStatus(port, "invalid", "/api/license/authorize", "POST");
    assert.equal(noToken.statusCode, 401);
    const health = await requestStatus(port, token, "/api/health");
    assert.equal(health.payload.licenseProtocolVersion, 1);
    const settings = await requestStatus(port, token, "/api/settings");
    assert.equal(settings.statusCode, 200);
    const disconnect = await requestStatus(port, token, "/api/license/disconnect", "POST");
    assert.equal(disconnect.statusCode, 200);
    const cancel = await requestStatus(port, token, "/api/runs/missing/cancel", "POST");
    assert.equal(cancel.statusCode, 404);
    assert.equal(cancel.payload.error, "RUN_NOT_FOUND");
  } finally {
    child.kill("SIGTERM");
  }
});

test("real bridge and DPAPI persist an upstream refusal across restart and network failure", { skip: process.platform !== "win32", timeout: 60000 }, async () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "tf-license-enforcement-"));
  const scenarioFile = path.join(appData, "scenario.json");
  const grace = new Date(Date.now() + 3600000).toISOString();
  const setScenario = mode => fs.writeFileSync(scenarioFile, JSON.stringify({ mode, grace }));
  const port = await reservePort();
  let child;
  async function start() {
    child = spawn(process.execPath, ["--require", path.join(__dirname, "fixtures", "license-backend-preload.cjs"), path.join(__dirname, "..", "bridge", "server.js")], {
      cwd: path.join(__dirname, ".."),
      env: { ...process.env, APPDATA: appData, PREMIERE_AGENT_PORT: String(port), TF_TEST_LICENSE_SCENARIO: scenarioFile },
      stdio: ["ignore", "pipe", "pipe"], windowsHide: true
    });
    await waitForReady(child);
  }
  async function stop() {
    const ended = new Promise(resolve => child.once("exit", resolve));
    child.kill("SIGTERM");
    await ended;
  }
  try {
    setScenario("online");
    await start();
    const token = JSON.parse(fs.readFileSync(path.join(appData, "PremiereAgent", "bridge-token.json"), "utf8")).token;
    const call = (pathname, body) => requestStatus(port, token, pathname, "POST", body);
    const pair = await call("/api/license/pair", { pairingCode: "TEST-ONE-USE-CODE", deviceName: "QA PC" });
    assert.equal(pair.payload.status.state, "ACTIVE_ONLINE");
    const authorized = await call("/api/license/authorize");
    assert.equal(authorized.statusCode, 200);
    assert.equal(authorized.payload.status.allowed, true);
    const file = path.join(appData, "PremiereAgent", "license-session.v1.json");
    assert.equal(fs.readFileSync(file, "utf8").includes("test-session-do-not-log"), false);
    setScenario("offline");
    const offline = await call("/api/license/verify");
    assert.equal(offline.payload.status.state, "ACTIVE_OFFLINE");
    setScenario("revoked");
    const rejected = await call("/api/license/verify");
    assert.equal(rejected.payload.status.state, "SUSPENDED");
    assert.equal((await call("/api/license/authorize")).statusCode, 403);
    await stop();
    setScenario("offline");
    await start();
    const persisted = await call("/api/license/verify");
    assert.equal(persisted.payload.status.allowed, false);
    assert.equal((await call("/api/license/authorize")).statusCode, 403);
    const status = await requestStatus(port, token);
    assert.notEqual(status.payload.status.state, "ACTIVE_OFFLINE");
    assert.equal(JSON.stringify(status.payload).includes("test-session-do-not-log"), false);
    await call("/api/license/disconnect");
    setScenario("online");
    const reconnected = await call("/api/license/pair", { pairingCode: "TEST-NEW-CODE", deviceName: "QA PC" });
    assert.equal(reconnected.payload.status.state, "ACTIVE_ONLINE");
  } finally {
    if (child && child.exitCode === null) await stop();
  }
});

test("real DPAPI checkpoint prevents expired offline access reviving after clock rollback and restart", { skip: process.platform !== "win32", timeout: 60000 }, async () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "tf-license-clock-"));
  const scenarioFile = path.join(appData, "scenario.json");
  const initial = Date.parse("2026-09-09T12:00:00.000Z");
  const end = initial + 3600000;
  const setScenario = (mode, now) => fs.writeFileSync(scenarioFile, JSON.stringify({ mode, now, grace: new Date(end).toISOString() }));
  const port = await reservePort();
  let child;
  async function start() {
    child = spawn(process.execPath, ["--require", path.join(__dirname, "fixtures", "license-backend-preload.cjs"), path.join(__dirname, "..", "bridge", "server.js")], {
      cwd: path.join(__dirname, ".."), env: { ...process.env, APPDATA: appData, PREMIERE_AGENT_PORT: String(port), TF_TEST_LICENSE_SCENARIO: scenarioFile },
      stdio: ["ignore", "pipe", "pipe"], windowsHide: true
    });
    await waitForReady(child);
  }
  async function stop() {
    const ended = new Promise(resolve => child.once("exit", resolve));
    child.kill("SIGTERM");
    await ended;
  }
  try {
    setScenario("online", initial);
    await start();
    const token = JSON.parse(fs.readFileSync(path.join(appData, "PremiereAgent", "bridge-token.json"), "utf8")).token;
    const call = pathname => requestStatus(port, token, pathname, "POST");
    const paired = await requestStatus(port, token, "/api/license/pair", "POST", { pairingCode: "TEST-CLOCK-CODE", deviceName: "QA clock" });
    assert.equal(paired.payload.status.allowed, true);
    setScenario("offline", end + 1);
    const expired = await call("/api/license/verify");
    assert.equal(expired.payload.status.state, "OFFLINE_EXPIRED");
    await stop();
    setScenario("offline", end - 60000);
    await start();
    const rolledBack = await call("/api/license/verify");
    assert.equal(rolledBack.payload.status.allowed, false);
    assert.equal((await call("/api/license/authorize")).statusCode, 403);
    setScenario("online", end - 60000);
    assert.equal((await call("/api/license/verify")).payload.status.allowed, true);
  } finally {
    if (child && child.exitCode === null) await stop();
  }
});
