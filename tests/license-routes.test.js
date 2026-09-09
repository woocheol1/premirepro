"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createLicenseRouteHandler } = require("../bridge/license/license-routes");
const { LicenseValidationError, LicenseError } = require("../bridge/license/license-errors");

function createHarness(overrides) {
  const responses = [];
  const readLimits = [];
  const manager = {
    async status() { return { state: "BACKEND_UNCONFIGURED", backendConfigured: false }; },
    async pair(code, name) { return { state: "ACTIVE_ONLINE", deviceName: name, codeLength: code.length }; },
    async verify() { return { state: "ACTIVE_ONLINE" }; },
    async disconnect() { return { state: "UNLINKED" }; },
    ...((overrides && overrides.manager) || {})
  };
  const handler = createLicenseRouteHandler({
    manager,
    async readJsonBody(_req, limit) {
      readLimits.push(limit);
      return (overrides && overrides.body) || {};
    },
    writeJson(_res, status, payload) { responses.push({ status, payload }); }
  });
  return { handler, responses, readLimits };
}

function request(method) {
  return { method };
}

function url(pathname) {
  return new URL(`http://127.0.0.1${pathname}`);
}

test("Given the public status route, When requested, Then only public status is returned", async () => {
  const harness = createHarness();

  const handled = await harness.handler(request("GET"), {}, url("/api/license/status"));

  assert.equal(handled, true);
  assert.deepEqual(harness.responses, [{
    status: 200,
    payload: { ok: true, status: { state: "BACKEND_UNCONFIGURED", backendConfigured: false } }
  }]);
});

test("Given a pairing request, When handled, Then the body is bounded to 16 KiB and no submitted code is echoed", async () => {
  const pairingCode = "PAIR-CODE-SENTINEL";
  const harness = createHarness({ body: { pairingCode, deviceName: "편집실 PC" } });

  await harness.handler(request("POST"), {}, url("/api/license/pair"));

  assert.deepEqual(harness.readLimits, [16 * 1024]);
  assert.equal(harness.responses[0].status, 200);
  assert.equal(JSON.stringify(harness.responses[0]).includes(pairingCode), false);
  assert.equal(harness.responses[0].payload.status.deviceName, "편집실 PC");
});

test("Given verify and disconnect routes, When requested, Then their manager commands are used", async () => {
  const harness = createHarness();

  await harness.handler(request("POST"), {}, url("/api/license/verify"));
  await harness.handler(request("POST"), {}, url("/api/license/disconnect"));

  assert.deepEqual(harness.responses.map(item => item.payload.status.state), ["ACTIVE_ONLINE", "UNLINKED"]);
});

test("Given a known license path with the wrong method, When requested, Then it returns method not allowed", async () => {
  const harness = createHarness();

  const handled = await harness.handler(request("GET"), {}, url("/api/license/pair"));

  assert.equal(handled, true);
  assert.deepEqual(harness.responses[0], {
    status: 405,
    payload: { ok: false, error: "METHOD_NOT_ALLOWED", message: "지원하지 않는 요청 방식입니다." }
  });
});

test("Given a non-license path, When inspected, Then another bridge route may handle it", async () => {
  const harness = createHarness();

  assert.equal(await harness.handler(request("GET"), {}, url("/api/health")), false);
  assert.deepEqual(harness.responses, []);
});

test("Given a typed validation failure, When pairing, Then a bounded public error is returned", async () => {
  const harness = createHarness({
    body: { pairingCode: "bad", deviceName: "PC" },
    manager: {
      async pair() { throw new LicenseValidationError("INVALID_PAIRING_CODE", "연결 코드를 확인하세요."); }
    }
  });

  await harness.handler(request("POST"), {}, url("/api/license/pair"));

  assert.deepEqual(harness.responses[0], {
    status: 400,
    payload: { ok: false, error: "INVALID_PAIRING_CODE", message: "연결 코드를 확인하세요." }
  });
});

test("authorization rejects unlinked work with public recovery status", async () => {
  const status = { state: "UNLINKED", enforcementEnabled: true };
  const harness = createHarness({ manager: { async assertAllowed() {
    const error = new LicenseError("LicenseRequiredError", 403, "LICENSE_REQUIRED", "연결 코드로 인증하세요.");
    error.license = status;
    throw error;
  } } });
  assert.equal(await harness.handler(request("POST"), {}, url("/api/license/authorize")), true);
  assert.equal(harness.responses[0].status, 403);
  assert.equal(harness.responses[0].payload.error, "LICENSE_REQUIRED");
  assert.deepEqual(harness.responses[0].payload.status, status);
});

test("authorization returns manager permission and rejects GET", async () => {
  const status = { state: "ACTIVE_ONLINE", enforcementEnabled: true };
  const harness = createHarness({ manager: { async assertAllowed() { return status; } } });
  await harness.handler(request("POST"), {}, url("/api/license/authorize"));
  assert.deepEqual(harness.responses[0], { status: 200, payload: { ok: true, status } });
  await harness.handler(request("GET"), {}, url("/api/license/authorize"));
  assert.equal(harness.responses[1].status, 405);
});
