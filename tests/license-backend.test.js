"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");

const {
  loadLicenseConfig,
  normalizeHttpsOrigin
} = require("../bridge/license/license-config");
const {
  createUnconfiguredBackend,
  createHttpLicenseBackend
} = require("../bridge/license/license-backend");
const {
  LicenseApiError,
  LicenseConfigurationError,
  LicenseProtocolError
} = require("../bridge/license/license-errors");

function createRequestHarness(responseOptions) {
  const calls = [];
  const request = function (url, options, callback) {
    const req = new EventEmitter();
    const chunks = [];
    req.setTimeout = function (_timeout, handler) { req.timeoutHandler = handler; };
    req.write = function (chunk) { chunks.push(Buffer.from(chunk)); };
    req.destroy = function () {};
    req.end = function () {
      calls.push({ url: String(url), options, body: Buffer.concat(chunks).toString("utf8") });
      if (responseOptions.requestError) {
        process.nextTick(() => req.emit("error", new Error("sentinel network detail")));
        return;
      }
      const res = new EventEmitter();
      res.statusCode = responseOptions.statusCode || 200;
      process.nextTick(() => {
        callback(res);
        const body = responseOptions.body === undefined
          ? JSON.stringify({ success: true, data: { valid: true } })
          : responseOptions.body;
        if (body) { res.emit("data", Buffer.from(body)); }
        res.emit("end");
      });
    };
    return req;
  };
  return { request, calls };
}

test("Given release environment values, When loaded, Then only exact HTTPS origins enable the backend", () => {
  assert.equal(normalizeHttpsOrigin("https://license.example.com/"), "https://license.example.com");
  assert.equal(normalizeHttpsOrigin("http://license.example.com"), "");
  assert.equal(normalizeHttpsOrigin("https://license.example.com/path"), "");

  const config = loadLicenseConfig({
    TF_LICENSE_API_BASE_URL: "https://license.example.com",
    TF_LICENSE_ACCOUNT_URL: "https://trend.example.com/settings",
    TF_LICENSE_DEVICES_URL: "https://trend.example.com/settings/devices",
    TF_LICENSE_ENFORCEMENT: "1"
  });

  assert.equal(config.apiBaseUrl, "https://license.example.com");
  assert.equal(config.enforcementEnabled, true);
  assert.equal(config.productCode, "premiere-plugin");
});

test("Given enforcement without a valid server origin, When loaded, Then enforcement remains disabled", () => {
  const config = loadLicenseConfig({
    TF_LICENSE_API_BASE_URL: "http://insecure.example.com",
    TF_LICENSE_ENFORCEMENT: "1"
  });

  assert.equal(config.apiBaseUrl, "");
  assert.equal(config.enforcementEnabled, false);
});

test("Given no backend configuration, When pairing is requested, Then a typed configuration error is returned", async () => {
  const backend = createUnconfiguredBackend();

  await assert.rejects(
    backend.claim({ pairingCode: "PAIR-CODE" }),
    error => error instanceof LicenseConfigurationError
  );
});

test("Given a configured backend, When claim and verify run, Then exact product routes and JSON fields are used", async () => {
  const harness = createRequestHarness({
    body: JSON.stringify({
      success: true,
      data: {
        sessionToken: "opaque-session-value",
        deviceId: "device-1",
        offlineGraceEndsAt: "2026-09-01T00:00:00.000Z",
        license: { expiresAt: "2026-12-31T23:59:59.999Z" }
      }
    })
  });
  const backend = createHttpLicenseBackend(loadLicenseConfig({
    TF_LICENSE_API_BASE_URL: "https://license.example.com"
  }), { request: harness.request });

  const result = await backend.claim({
    pairingCode: "PAIR-CODE",
    deviceHash: "device-hash",
    deviceName: "편집실 PC",
    platform: "win32 10.0",
    appVersion: "0.1.11"
  });

  assert.equal(result.deviceId, "device-1");
  assert.equal(harness.calls[0].url, "https://license.example.com/api/products/premiere-plugin/pairing/claim");
  assert.equal(harness.calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(harness.calls[0].body), {
    pairingCode: "PAIR-CODE",
    deviceHash: "device-hash",
    deviceName: "편집실 PC",
    platform: "win32 10.0",
    appVersion: "0.1.11"
  });
});

test("Given a server rejection, When requested, Then its public code remains distinct from network failure", async () => {
  const harness = createRequestHarness({
    statusCode: 403,
    body: JSON.stringify({ success: false, code: "DEVICE_LIMIT_REACHED", message: "활성 PC 한도" })
  });
  const backend = createHttpLicenseBackend(loadLicenseConfig({
    TF_LICENSE_API_BASE_URL: "https://license.example.com"
  }), { request: harness.request });

  await assert.rejects(
    backend.verify("opaque-session-value"),
    error => error instanceof LicenseApiError && error.code === "DEVICE_LIMIT_REACHED"
  );
});

test("Given invalid JSON, When requested, Then it fails closed as a protocol error", async () => {
  const harness = createRequestHarness({ body: "not-json" });
  const backend = createHttpLicenseBackend(loadLicenseConfig({
    TF_LICENSE_API_BASE_URL: "https://license.example.com"
  }), { request: harness.request });

  await assert.rejects(
    backend.verify("opaque-session-value"),
    error => error instanceof LicenseProtocolError
  );
});
