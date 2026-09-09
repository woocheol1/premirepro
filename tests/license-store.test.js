"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  createMemoryLicenseStore,
  createProtectedLicenseStore,
  normalizeRecord
} = require("../bridge/license/license-store");
const { LicenseStorageError } = require("../bridge/license/license-errors");

function sampleRecord(secret) {
  return {
    deviceHash: "d".repeat(43),
    session: {
      sessionToken: secret,
      deviceId: "device-1",
      deviceName: "편집실 PC",
      offlineGraceEndsAt: "2026-09-01T00:00:00.000Z",
      expiresAt: "2026-12-31T23:59:59.999Z",
      lastVerifiedAt: "2026-08-29T00:00:00.000Z",
      lastObservedAt: "2026-08-29T00:00:00.000Z"
    }
  };
}

test("Given a valid record, When stored in memory, Then reads are isolated copies", async () => {
  const store = createMemoryLicenseStore();
  const input = sampleRecord("sentinel-memory-session");

  await store.write(input);
  input.session.deviceName = "mutated";
  const restored = await store.read();

  assert.equal(restored.session.deviceName, "편집실 PC");
  assert.equal(restored.deviceHash, "d".repeat(43));
});

test("Given a stored identity and session, When session is cleared, Then the installation identity remains", async () => {
  const store = createMemoryLicenseStore(sampleRecord("sentinel-clear-session"));

  await store.clearSession();

  assert.deepEqual(await store.read(), { deviceHash: "d".repeat(43), session: null });
});

test("Given malformed storage data, When normalized, Then it fails closed", () => {
  assert.equal(normalizeRecord({ deviceHash: "short", session: null }), null);
  assert.equal(normalizeRecord({
    deviceHash: "d".repeat(43),
    session: { sessionToken: "missing-required-fields" }
  }), null);
});

test("Given an unsupported platform, When secure storage is requested, Then no plaintext fallback is created", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-license-store-unsupported-"));
  const file = path.join(directory, "license.json");
  const store = createProtectedLicenseStore({ file, platform: "linux" });

  await assert.rejects(
    store.write(sampleRecord("sentinel-no-fallback")),
    error => error instanceof LicenseStorageError && error.code === "SECURE_STORAGE_UNAVAILABLE"
  );
  assert.equal(fs.existsSync(file), false);
});

test("Given Windows DPAPI CurrentUser, When a session is stored, Then it round-trips without plaintext on disk", {
  skip: process.platform !== "win32"
}, async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-license-store-dpapi-"));
  const file = path.join(directory, "license.json");
  const sentinel = `sentinel-session-${Date.now()}-never-on-disk`;
  const store = createProtectedLicenseStore({ file, platform: "win32" });

  await store.write(sampleRecord(sentinel));
  const onDisk = fs.readFileSync(file, "utf8");
  const restored = await store.read();

  assert.equal(restored.session.sessionToken, sentinel);
  assert.equal(onDisk.includes(sentinel), false);
  assert.equal(onDisk.includes("sessionToken"), false);
  assert.equal(JSON.parse(onDisk).scope, "CurrentUser");
});

function fakeProtectionProcess() {
  const { EventEmitter } = require("node:events");
  const child = new EventEmitter();
  child.stdin = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin.end = () => {};
  child.kills = 0;
  child.kill = () => { child.kills++; child.emit("close", 1); };
  return child;
}

test("Given a hung DPAPI process, When its deadline passes, Then storage rejects and terminates the child", async context => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const child = fakeProtectionProcess();
  const file = path.join(os.tmpdir(), `tf-license-hung-${process.pid}.json`);
  const store = createProtectedLicenseStore({ file, platform: "win32", spawn: () => child });
  const rejected = assert.rejects(store.write(sampleRecord("private-sentinel")), LicenseStorageError);
  context.mock.timers.tick(10000);
  await rejected;
  assert.equal(child.kills, 1);
  assert.equal(fs.existsSync(file), false);
});

test("Given a closed DPAPI stdin, When EPIPE arrives, Then storage fails without unhandled errors or plaintext", async () => {
  const child = fakeProtectionProcess();
  const file = path.join(os.tmpdir(), `tf-license-epipe-${process.pid}.json`);
  const store = createProtectedLicenseStore({ file, platform: "win32", spawn: () => child });
  const rejected = assert.rejects(store.write(sampleRecord("private-sentinel")), error =>
    error instanceof LicenseStorageError && !error.message.includes("private-sentinel"));
  child.stdin.emit("error", Object.assign(new Error("private-sentinel"), { code: "EPIPE" }));
  await rejected;
  child.emit("error", new Error("late error"));
  assert.equal(child.kills, 1);
  assert.equal(fs.existsSync(file), false);
});
