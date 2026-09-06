"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { loadLicenseConfig } = require("../bridge/license/license-config");
const { createMemoryLicenseStore } = require("../bridge/license/license-store");
const {
  createLicenseManager,
  offlineDecision
} = require("../bridge/license/license-manager");
const { LicenseState } = require("../bridge/license/license-state");
const {
  LicenseApiError,
  LicenseConfigurationError,
  LicenseNetworkError
} = require("../bridge/license/license-errors");

const NOW = Date.parse("2026-08-29T00:00:00.000Z");

function configuredConfig() {
  return loadLicenseConfig({ TF_LICENSE_API_BASE_URL: "https://license.example.com" });
}

function sessionRecord(overrides) {
  return {
    deviceHash: "h".repeat(43),
    session: {
      sessionToken: "opaque-device-session-value",
      deviceId: "device-1",
      deviceName: "편집실 PC",
      offlineGraceEndsAt: "2026-09-01T00:00:00.000Z",
      expiresAt: "2026-12-31T23:59:59.999Z",
      lastVerifiedAt: "2026-08-28T12:00:00.000Z",
      lastObservedAt: "2026-08-28T12:00:00.000Z",
      ...(overrides || {})
    }
  };
}

function managerOptions(overrides) {
  return {
    config: configuredConfig(),
    backend: {
      configured: true,
      async claim() {
        return {
          sessionToken: "new-opaque-session-value",
          deviceId: "device-2",
          offlineGraceEndsAt: "2026-09-01T00:00:00.000Z",
          license: { expiresAt: "2026-12-31T23:59:59.999Z" }
        };
      },
      async verify() {
        return {
          valid: true,
          deviceId: "device-1",
          offlineGraceEndsAt: "2026-09-01T00:00:00.000Z",
          expiresAt: "2026-12-31T23:59:59.999Z"
        };
      }
    },
    store: createMemoryLicenseStore(),
    clock: () => NOW,
    randomBytes: () => Buffer.alloc(32, 7),
    platform: "win32",
    release: "10.0.26100",
    ...(overrides || {})
  };
}

test("Given no server configuration, When status is requested, Then it is explicitly non-enforcing", async () => {
  const manager = createLicenseManager(managerOptions({
    config: loadLicenseConfig({ TF_LICENSE_ENFORCEMENT: "1" }),
    backend: { configured: false }
  }));

  const status = await manager.status();

  assert.equal(status.state, LicenseState.BACKEND_UNCONFIGURED);
  assert.equal(status.backendConfigured, false);
  assert.equal(status.enforcementEnabled, false);
});

test("Given an unconfigured backend, When pairing is requested, Then a typed configuration error is raised", async () => {
  const manager = createLicenseManager(managerOptions({
    config: loadLicenseConfig({}),
    backend: { configured: false }
  }));

  await assert.rejects(
    manager.pair("PAIR-CODE", "편집실 PC"),
    error => error instanceof LicenseConfigurationError
  );
});

test("Given a valid pairing code, When paired, Then identity and session are stored but the public status has no secrets", async () => {
  const calls = [];
  const store = createMemoryLicenseStore();
  const options = managerOptions({ store });
  options.backend = {
    configured: true,
    async claim(body) {
      calls.push(body);
      return managerOptions().backend.claim();
    },
    verify: managerOptions().backend.verify
  };
  const manager = createLicenseManager(options);

  const status = await manager.pair("  PAIR-CODE  ", "  회사 편집실  ");
  const record = await store.read();

  assert.equal(status.state, LicenseState.ACTIVE_ONLINE);
  assert.equal(calls[0].pairingCode, "PAIR-CODE");
  assert.equal(calls[0].deviceName, "회사 편집실");
  assert.equal(calls[0].deviceHash.length, 43);
  assert.equal(record.session.sessionToken, "new-opaque-session-value");
  assert.equal(JSON.stringify(status).includes("new-opaque-session-value"), false);
  assert.equal(Object.hasOwn(status, "deviceHash"), false);
  assert.equal(Object.hasOwn(status, "deviceId"), false);
});

test("Given a server revocation, When verified, Then the session is cleared and offline grace is not used", async () => {
  const store = createMemoryLicenseStore(sessionRecord());
  const manager = createLicenseManager(managerOptions({
    store,
    backend: {
      configured: true,
      claim: managerOptions().backend.claim,
      async verify() { throw new LicenseApiError(403, "DEVICE_REVOKED", "기기 해제됨"); }
    }
  }));

  const status = await manager.verify();

  assert.equal(status.state, LicenseState.REVOKED);
  assert.equal((await store.read()).session, null);
});

test("Given a pure network failure inside grace, When verified, Then temporary offline use is allowed", async () => {
  const store = createMemoryLicenseStore(sessionRecord());
  const manager = createLicenseManager(managerOptions({
    store,
    backend: {
      configured: true,
      claim: managerOptions().backend.claim,
      async verify() { throw new LicenseNetworkError(); }
    }
  }));

  const status = await manager.verify();

  assert.equal(status.state, LicenseState.ACTIVE_OFFLINE);
  assert.equal(status.offlineGraceEndsAt, "2026-09-01T00:00:00.000Z");
});

test("Given concurrent verification requests, When the server is slow, Then only one backend request is made", async () => {
  let calls = 0;
  let resolveVerify;
  const pending = new Promise(resolve => { resolveVerify = resolve; });
  const manager = createLicenseManager(managerOptions({
    store: createMemoryLicenseStore(sessionRecord()),
    backend: {
      configured: true,
      claim: managerOptions().backend.claim,
      async verify() { calls += 1; return pending; }
    }
  }));

  const first = manager.verify();
  const second = manager.verify();
  resolveVerify(await managerOptions().backend.verify());
  const [firstStatus, secondStatus] = await Promise.all([first, second]);

  assert.equal(calls, 1);
  assert.equal(firstStatus.state, LicenseState.ACTIVE_ONLINE);
  assert.deepEqual(secondStatus, firstStatus);
});

test("Given offline deadlines and observed time, When decided, Then expiry and clock rollback fail closed", () => {
  assert.equal(offlineDecision(sessionRecord().session, NOW, 5 * 60 * 1000).state, LicenseState.ACTIVE_OFFLINE);
  assert.equal(offlineDecision(sessionRecord({
    offlineGraceEndsAt: "2026-08-28T00:00:00.000Z"
  }).session, NOW, 5 * 60 * 1000).state, LicenseState.OFFLINE_EXPIRED);
  assert.equal(offlineDecision(sessionRecord({
    expiresAt: "2026-08-28T23:59:59.000Z"
  }).session, NOW, 5 * 60 * 1000).state, LicenseState.OFFLINE_EXPIRED);
  assert.equal(offlineDecision(sessionRecord({
    lastObservedAt: "2026-08-29T00:06:00.000Z"
  }).session, NOW, 5 * 60 * 1000).state, LicenseState.CLOCK_INVALID);
});

test("Given a connected device, When disconnected, Then local session removal is idempotent", async () => {
  const store = createMemoryLicenseStore(sessionRecord());
  const manager = createLicenseManager(managerOptions({ store }));

  const first = await manager.disconnect();
  const second = await manager.disconnect();

  assert.equal(first.state, LicenseState.UNLINKED);
  assert.equal(second.state, LicenseState.UNLINKED);
  assert.equal((await store.read()).session, null);
});
