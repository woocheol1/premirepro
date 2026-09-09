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
          license: { productCode: "premiere-plugin", startsAt: null, expiresAt: "2026-12-31T23:59:59.999Z" }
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

test("Given no server configuration, When status is requested, Then it remains enforcing", async () => {
  const manager = createLicenseManager(managerOptions({
    config: loadLicenseConfig({ TF_LICENSE_ENFORCEMENT: "1" }),
    backend: { configured: false }
  }));

  const status = await manager.status();

  assert.equal(status.state, LicenseState.BACKEND_UNCONFIGURED);
  assert.equal(status.backendConfigured, false);
  assert.equal(status.enforcementEnabled, true);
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
  assert.equal(calls[0].deviceHash.length, 64);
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

test("Given a suspended entitlement, When restarted offline, Then persisted denial cannot revive", async () => {
  const store = createMemoryLicenseStore(sessionRecord());
  const options = managerOptions({ store });
  options.backend.verify = async () => { throw new LicenseApiError(403, "ENTITLEMENT_SUSPENDED"); };
  const manager = createLicenseManager(options);
  assert.equal((await manager.verify()).state, LicenseState.SUSPENDED);
  options.backend.verify = async () => { throw new LicenseNetworkError(); };
  const restarted = createLicenseManager(options);
  assert.equal((await restarted.status()).state, LicenseState.SUSPENDED);
  await assert.rejects(restarted.assertAllowed(), error => error.code === "LICENSE_REQUIRED");
  assert.equal((await restarted.status()).state, LicenseState.SUSPENDED);
});

test("Given verify in flight, When disconnected, Then late success cannot restore the session", async () => {
  let finish;
  let started;
  const entered = new Promise(resolve => { started = resolve; });
  const store = createMemoryLicenseStore(sessionRecord());
  const options = managerOptions({ store });
  options.backend.verify = () => { started(); return new Promise(resolve => { finish = resolve; }); };
  const manager = createLicenseManager(options);
  const pending = manager.verify();
  await entered;
  await manager.disconnect();
  finish(await managerOptions().backend.verify());
  assert.equal((await pending).state, LicenseState.UNLINKED);
  assert.equal((await store.read()).session, null);
  await assert.rejects(manager.assertAllowed(), error => error.code === "LICENSE_REQUIRED");
});

test("Given pairing in flight, When duplicate and disconnect occur, Then only one claim runs and late response is ignored", async () => {
  let finish;
  let started;
  let calls = 0;
  const entered = new Promise(resolve => { started = resolve; });
  const options = managerOptions();
  options.backend.claim = () => { calls++; started(); return new Promise(resolve => { finish = resolve; }); };
  const manager = createLicenseManager(options);
  const pending = manager.pair("PAIR-CODE");
  await entered;
  await assert.rejects(manager.pair("PAIR-CODE"), error => error.code === "PAIRING_IN_PROGRESS");
  await manager.disconnect();
  finish(await managerOptions().backend.claim());
  assert.equal((await pending).state, LicenseState.UNLINKED);
  assert.equal(calls, 1);
  assert.equal((await options.store.read()).session, null);
});

test("Given an exact grace deadline, When authorizing paid work, Then boundary is closed", async () => {
  const options = managerOptions({ store: createMemoryLicenseStore(sessionRecord({ offlineGraceEndsAt: new Date(NOW).toISOString() })) });
  options.backend.verify = async () => { throw new LicenseNetworkError(); };
  await assert.rejects(createLicenseManager(options).assertAllowed(), error => error.license.state === LicenseState.OFFLINE_EXPIRED);
});

test("Given mismatched device identity, When verified, Then protocol lock persists", async () => {
  const options = managerOptions({ store: createMemoryLicenseStore(sessionRecord()) });
  options.backend.verify = async () => ({ ...await managerOptions().backend.verify(), deviceId: "another-device" });
  const manager = createLicenseManager(options);
  assert.equal((await manager.verify()).state, LicenseState.SERVICE_ERROR);
  assert.equal((await createLicenseManager(options).status()).allowed, false);
});

test("Given successful startup verification, When tasks repeat after 24 hours, Then cached authorization avoids network calls", async () => {
  let now = NOW;
  let calls = 0;
  const options = managerOptions({ store: createMemoryLicenseStore(sessionRecord()), clock: () => now });
  options.backend.verify = async () => { calls++; return managerOptions().backend.verify(); };
  const manager = createLicenseManager(options);
  assert.equal((await manager.assertAllowed()).allowed, true);
  await manager.assertAllowed();
  assert.equal(calls, 1);
  now += 24 * 60 * 60 * 1000;
  await manager.assertAllowed();
  assert.equal(calls, 1);
});

test("Given session save in progress, When disconnect races with storage, Then clearing runs after write", async () => {
  const memory = createMemoryLicenseStore(sessionRecord());
  let releaseWrite;
  let started;
  const entered = new Promise(resolve => { started = resolve; });
  const store = {
    read: memory.read, clearSession: memory.clearSession,
    async write(record) { started(); await new Promise(resolve => { releaseWrite = resolve; }); await memory.write(record); }
  };
  const manager = createLicenseManager(managerOptions({ store }));
  const verification = manager.verify();
  await entered;
  const disconnected = manager.disconnect();
  releaseWrite();
  await Promise.all([verification, disconnected]);
  assert.equal((await memory.read()).session, null);
  assert.equal((await manager.status()).allowed, false);
});

test("Given unwritable secure storage, When pairing, Then single-use code is not consumed", async () => {
  let calls = 0;
  const options = managerOptions({ store: {
    read: async () => sessionRecord(), write: async () => { throw new Error("write denied"); }
  } });
  options.backend.claim = async () => { calls++; return managerOptions().backend.claim(); };
  assert.equal((await createLicenseManager(options).pair("PAIR-CODE")).allowed, false);
  assert.equal(calls, 0);
});

test("Given expired claim success, When paired, Then no expired session is activated", async () => {
  const options = managerOptions();
  options.backend.claim = async () => ({ ...await managerOptions().backend.claim(), offlineGraceEndsAt: new Date(NOW).toISOString() });
  assert.equal((await createLicenseManager(options).pair("PAIR-CODE")).allowed, false);
  assert.equal((await options.store.read()).session, null);
});

test("Given offline access, When clock rolls back repeatedly inside tolerance, Then checkpoint never ratchets backward", async () => {
  let now = NOW;
  const store = createMemoryLicenseStore(sessionRecord());
  const options = managerOptions({ store, clock: () => now });
  options.backend.verify = async () => { throw new LicenseNetworkError(); };
  const manager = createLicenseManager(options);
  assert.equal((await manager.verify()).allowed, true);
  now -= 4 * 60 * 1000;
  assert.equal((await manager.verify()).allowed, true);
  assert.equal((await store.read()).session.lastObservedAt, new Date(NOW).toISOString());
  now -= 4 * 60 * 1000;
  assert.equal((await manager.verify()).state, LicenseState.CLOCK_INVALID);
  const restarted = createLicenseManager(options);
  assert.equal((await restarted.verify()).state, LicenseState.CLOCK_INVALID);
});

test("Given observed offline expiry, When clock returns inside grace and restarts, Then expiry stays locked until online recovery", async () => {
  const grace = NOW + 60 * 1000;
  let now = NOW;
  const store = createMemoryLicenseStore(sessionRecord({ offlineGraceEndsAt: new Date(grace).toISOString() }));
  const options = managerOptions({ store, clock: () => now });
  options.backend.verify = async () => { throw new LicenseNetworkError(); };
  const manager = createLicenseManager(options);
  await manager.verify();
  now = grace;
  assert.equal((await manager.verify()).state, LicenseState.OFFLINE_EXPIRED);
  now = NOW;
  const restarted = createLicenseManager(options);
  assert.equal((await restarted.status()).state, LicenseState.OFFLINE_EXPIRED);
  assert.equal((await restarted.verify()).allowed, false);
  options.backend.verify = managerOptions().backend.verify;
  assert.equal((await restarted.verify()).state, LicenseState.ACTIVE_ONLINE);
  assert.equal((await store.read()).denial, undefined);
});

test("Given cached active access, When a guard observes expiry without network, Then restart cannot revive via small rollback", async () => {
  const grace = NOW + 60 * 1000;
  let now = NOW;
  const store = createMemoryLicenseStore(sessionRecord({ offlineGraceEndsAt: new Date(grace).toISOString() }));
  const options = managerOptions({ store, clock: () => now });
  options.backend.verify = async () => { throw new LicenseNetworkError(); };
  const manager = createLicenseManager(options);
  await manager.assertAllowed();
  now = grace;
  await assert.rejects(manager.assertAllowed(), error => error.license.state === LicenseState.OFFLINE_EXPIRED);
  now = NOW;
  const restarted = createLicenseManager(options);
  await assert.rejects(restarted.assertAllowed(), error => error.license.state === LicenseState.OFFLINE_EXPIRED);
  assert.equal((await store.read()).session.lastObservedAt, new Date(grace).toISOString());
});

test("pairing preserves safe network diagnostics and stays locked", async () => {
  const options = managerOptions();
  options.backend.claim = async () => { throw new LicenseNetworkError(); };
  const status = await createLicenseManager(options).pair("TEST-CODE", "QA PC");
  assert.equal(status.state, LicenseState.SERVICE_ERROR);
  assert.equal(status.allowed, false);
  assert.equal(status.errorCode, "LICENSE_NETWORK_ERROR");
  assert.match(status.message, /서버에 연결하지 못했습니다/);
});

test("malformed claim identifies the failing contract field without exposing response secrets", async () => {
  const options = managerOptions();
  const claim = options.backend.claim;
  options.backend.claim = async () => ({ ...await claim(), license: { productCode: "premiere-plugin", expiresAt: null, startsAt: "private-invalid-value" } });
  const status = await createLicenseManager(options).pair("TEST-CODE", "QA PC");
  assert.equal(status.allowed, false);
  assert.equal(status.errorCode, "PROTOCOL_ERROR");
  assert.match(status.message, /license\.startsAt/);
  assert.doesNotMatch(JSON.stringify(status), /private-invalid-value|new-opaque-session-value|TEST-CODE/);
});
