"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createClient } = require("../client/license-bridge-client");

test("Given a healthy authenticated bridge, When license status is requested, Then the bridge token stays in the header", async () => {
  const calls = [];
  const client = createClient({
    readToken: () => "local-bridge-token",
    requestJson: async (path, method, body, token) => {
      calls.push({ path, method, body, token });
      return path === "/api/health" ? { ok: true } : { ok: true, status: { state: "BACKEND_UNCONFIGURED" } };
    },
    startBridge: () => { throw new Error("must not start healthy bridge"); },
    delay: async () => {}
  });

  const response = await client.request("/api/license/status", { method: "GET" });

  assert.equal(response.status.state, "BACKEND_UNCONFIGURED");
  assert.deepEqual(calls, [
    { path: "/api/health", method: "GET", body: null, token: "local-bridge-token" },
    { path: "/api/license/status", method: "GET", body: null, token: "local-bridge-token" }
  ]);
});

test("Given the bridge is stopped, When first requested, Then the CEP Node bridge is started once and retried", async () => {
  let starts = 0;
  let healthChecks = 0;
  const client = createClient({
    readToken: () => "local-bridge-token",
    requestJson: async path => {
      if (path === "/api/health") {
        healthChecks += 1;
        if (healthChecks === 1) throw new Error("ECONNREFUSED");
        return { ok: true };
      }
      return { ok: true, status: { state: "UNLINKED" } };
    },
    startBridge: () => { starts += 1; },
    delay: async () => {}
  });

  const response = await client.request("/api/license/status", { method: "GET" });

  assert.equal(starts, 1);
  assert.equal(healthChecks, 2);
  assert.equal(response.status.state, "UNLINKED");
});

test("Given a pairing command, When sent, Then the code is in the bounded POST body and never in the URL", async () => {
  const calls = [];
  const client = createClient({
    readToken: () => "local-bridge-token",
    requestJson: async (path, method, body) => {
      calls.push({ path, method, body });
      return path === "/api/health" ? { ok: true } : { ok: true, status: { state: "ACTIVE_ONLINE" } };
    },
    startBridge: () => {},
    delay: async () => {}
  });

  await client.request("/api/license/pair", {
    method: "POST",
    body: { pairingCode: "PAIR-CODE", deviceName: "편집실 PC" }
  });

  assert.equal(calls[1].path, "/api/license/pair");
  assert.equal(calls[1].path.includes("PAIR-CODE"), false);
  assert.deepEqual(calls[1].body, { pairingCode: "PAIR-CODE", deviceName: "편집실 PC" });
});

test("missing installed Bridge returns actionable installation failure without exposing a local path", async () => {
  const client = createClient({
    readToken: () => null,
    requestJson: async () => { throw new Error("must not request without Bridge"); },
    startBridge: () => { const error = new Error("Cannot find module C:/private/bridge/server.js"); error.code = "MODULE_NOT_FOUND"; throw error; },
    delay: async () => {}
  });
  await assert.rejects(client.ready(), error => {
    assert.equal(error.code, "LICENSE_BRIDGE_MISSING");
    assert.match(error.message, /설치/);
    assert.doesNotMatch(error.message, /private|server\.js/);
    return true;
  });
});
