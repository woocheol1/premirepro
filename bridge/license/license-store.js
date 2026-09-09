"use strict";

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { LicenseStorageError } = require("./license-errors");

const PROTECT_SCRIPT = [
  "$ErrorActionPreference='Stop'",
  "Add-Type -AssemblyName System.Security",
  "$plain=[Console]::In.ReadToEnd()",
  "$bytes=[Text.Encoding]::UTF8.GetBytes($plain)",
  "$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser",
  "$protected=[Security.Cryptography.ProtectedData]::Protect($bytes,$null,$scope)",
  "[Console]::Out.Write([Convert]::ToBase64String($protected))"
].join(";");

const UNPROTECT_SCRIPT = [
  "$ErrorActionPreference='Stop'",
  "Add-Type -AssemblyName System.Security",
  "$cipher=[Console]::In.ReadToEnd()",
  "$bytes=[Convert]::FromBase64String($cipher)",
  "$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser",
  "$plain=[Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,$scope)",
  "[Console]::Out.Write([Text.Encoding]::UTF8.GetString($plain))"
].join(";");

function isText(value) {
  return typeof value === "string" && value.trim() !== "";
}

function normalizeSession(value) {
  if (!value || typeof value !== "object") return null;
  const required = [
    "sessionToken",
    "deviceId",
    "deviceName",
    "offlineGraceEndsAt",
    "lastVerifiedAt",
    "lastObservedAt"
  ];
  if (required.some(key => !isText(value[key]))) return null;
  if (!Number.isFinite(Date.parse(value.offlineGraceEndsAt)) ||
      !Number.isFinite(Date.parse(value.lastVerifiedAt)) ||
      !Number.isFinite(Date.parse(value.lastObservedAt))) return null;
  if (value.expiresAt !== null && value.expiresAt !== undefined &&
      (!isText(value.expiresAt) || !Number.isFinite(Date.parse(value.expiresAt)))) return null;
  return {
    sessionToken: String(value.sessionToken),
    deviceId: String(value.deviceId),
    deviceName: String(value.deviceName),
    offlineGraceEndsAt: String(value.offlineGraceEndsAt),
    expiresAt: value.expiresAt ? String(value.expiresAt) : null,
    lastVerifiedAt: String(value.lastVerifiedAt),
    lastObservedAt: String(value.lastObservedAt)
  };
}

function normalizeRecord(value) {
  if (!value || typeof value !== "object" || !isText(value.deviceHash) || value.deviceHash.length < 32) return null;
  const denial = value.denial === undefined ? {} : { denial: String(value.denial || "PROTOCOL_ERROR").slice(0, 100) };
  if (value.session === null || value.session === undefined) {
    return { deviceHash: String(value.deviceHash), session: null, ...denial };
  }
  const session = normalizeSession(value.session);
  return session ? { deviceHash: String(value.deviceHash), session, ...denial } : null;
}

function clone(value) {
  return value === null ? null : JSON.parse(JSON.stringify(value));
}

function createMemoryLicenseStore(initialValue) {
  let record = initialValue ? normalizeRecord(initialValue) : null;
  return Object.freeze({
    read: async function () { return clone(record); },
    write: async function (value) {
      const normalized = normalizeRecord(value);
      if (!normalized) throw new LicenseStorageError("LICENSE_STORAGE_INVALID", "라이선스 저장 데이터 형식이 올바르지 않습니다.");
      record = clone(normalized);
    },
    clearSession: async function () {
      if (record) record = { deviceHash: record.deviceHash, session: null };
    }
  });
}

function runPowerShell(script, input, spawnRef) {
  return new Promise((resolve, reject) => {
    const child = (spawnRef || spawn)("powershell.exe", [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      script
    ], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    const stdout = [];
    let stdoutSize = 0;
    let settled = false;
    let deadline;
    function finish(error) {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      const output = error ? "" : Buffer.concat(stdout).toString("utf8").trim();
      stdout.length = 0;
      if (error) {
        reject(new LicenseStorageError());
        try { child.kill(); } catch (_) {}
      } else resolve(output);
    }
    child.stdout.on("data", chunk => {
      if (settled) return;
      stdoutSize += chunk.length;
      if (stdoutSize > 2 * 1024 * 1024) { finish(true); return; }
      stdout.push(Buffer.from(chunk));
    });
    child.stderr.on("data", () => {});
    child.stdin.on("error", () => finish(true));
    child.stdout.on("error", () => finish(true));
    child.stderr.on("error", () => finish(true));
    child.on("error", () => finish(true));
    child.on("close", code => finish(code !== 0));
    deadline = setTimeout(() => finish(true), 10000);
    try { child.stdin.end(String(input || ""), "utf8"); } catch (_) { finish(true); }
  });
}

function atomicWrite(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${process.pid}-${Date.now()}`;
  try {
    fs.writeFileSync(temporary, text, { encoding: "utf8", mode: 0o600 });
    fs.renameSync(temporary, file);
  } finally {
    try { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); } catch (_) {}
  }
}

function createProtectedLicenseStore(options) {
  const settings = options || {};
  const file = path.resolve(String(settings.file || "license-session.v1.json"));
  const platform = settings.platform || process.platform;
  const spawnRef = settings.spawn;

  function assertSupported() {
    if (platform !== "win32") {
      throw new LicenseStorageError(
        "SECURE_STORAGE_UNAVAILABLE",
        "이 운영체제에서 안전한 라이선스 저장소를 사용할 수 없습니다."
      );
    }
  }

  async function read() {
    assertSupported();
    if (!fs.existsSync(file)) return null;
    try {
      const envelope = JSON.parse(fs.readFileSync(file, "utf8"));
      if (!envelope || envelope.version !== 1 || envelope.scope !== "CurrentUser" || !isText(envelope.protectedValue)) {
        throw new Error("invalid envelope");
      }
      const plain = await runPowerShell(UNPROTECT_SCRIPT, envelope.protectedValue, spawnRef);
      const record = normalizeRecord(JSON.parse(plain));
      if (!record) throw new Error("invalid record");
      return record;
    } catch (error) {
      if (error instanceof LicenseStorageError) throw error;
      throw new LicenseStorageError("LICENSE_STORAGE_INVALID", "저장된 라이선스 정보를 복원하지 못했습니다.");
    }
  }

  async function write(value) {
    assertSupported();
    const record = normalizeRecord(value);
    if (!record) throw new LicenseStorageError("LICENSE_STORAGE_INVALID", "라이선스 저장 데이터 형식이 올바르지 않습니다.");
    try {
      const protectedValue = await runPowerShell(PROTECT_SCRIPT, JSON.stringify(record), spawnRef);
      atomicWrite(file, `${JSON.stringify({ version: 1, scope: "CurrentUser", protectedValue }, null, 2)}\n`);
    } catch (error) {
      if (error instanceof LicenseStorageError) throw error;
      throw new LicenseStorageError();
    }
  }

  return Object.freeze({
    read,
    write,
    clearSession: async function () {
      const record = await read();
      if (record) await write({ deviceHash: record.deviceHash, session: null });
    }
  });
}

module.exports = {
  createMemoryLicenseStore,
  createProtectedLicenseStore,
  normalizeRecord
};
