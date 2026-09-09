"use strict";

const crypto = require("crypto");
const os = require("os");
const { LicenseState, mapServerCode, stateMessage } = require("./license-state");
const { LicenseError, LicenseApiError, LicenseConfigurationError, LicenseNetworkError,
  LicenseProtocolError, LicenseStorageError, LicenseValidationError } = require("./license-errors");

function offlineDecision(session, now, toleranceMs) {
  if (!session) return { allowed: false, state: LicenseState.UNLINKED };
  const lastObserved = Date.parse(session.lastObservedAt || session.lastVerifiedAt);
  if (!Number.isFinite(lastObserved) || now + toleranceMs < lastObserved) {
    return { allowed: false, state: LicenseState.CLOCK_INVALID };
  }
  const graceEnd = Date.parse(session.offlineGraceEndsAt);
  const entitlementEnd = session.expiresAt === null ? Infinity : Date.parse(session.expiresAt);
  const usableUntil = Math.min(graceEnd, entitlementEnd);
  if (!Number.isFinite(graceEnd) || Number.isNaN(usableUntil) || now >= usableUntil) {
    return { allowed: false, state: LicenseState.OFFLINE_EXPIRED };
  }
  return { allowed: true, state: LicenseState.ACTIVE_OFFLINE, usableUntil };
}

function validDate(value, nullable) {
  return (nullable && value === null) || (typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value) && Number.isFinite(Date.parse(value)));
}

function createLicenseManager(options) {
  const { config, backend, store } = options;
  const clock = options.clock || Date.now;
  const platform = options.platform || process.platform;
  const defaultName = platform === "darwin" ? "Mac Premiere PC" : "Windows Premiere PC";
  let generation = 0;
  let pairing = false;
  let verificationPromise = null;
  let storageQueue = Promise.resolve();
  let cached = null;
  let cachedRecord = null;

  function serialize(operation) {
    const promise = storageQueue.then(operation);
    storageQueue = promise.catch(() => {});
    return promise;
  }
  function publicStatus(state, session, details) {
    const extra = details || {};
    return { state, allowed: [LicenseState.ACTIVE_ONLINE, LicenseState.ACTIVE_OFFLINE].includes(state), backendConfigured: !!(config && config.apiBaseUrl && backend && backend.configured),
      enforcementEnabled: true, deviceName: session ? session.deviceName : defaultName,
      expiresAt: session ? session.expiresAt : null, lastVerifiedAt: session ? session.lastVerifiedAt : null,
      offlineGraceEndsAt: session ? session.offlineGraceEndsAt : null,
      accountUrl: config ? config.accountUrl : "", deviceManagementUrl: config ? config.deviceManagementUrl : "",
      errorCode: extra.errorCode || extra.code || "", message: extra.message || stateMessage(state) };
  }
  function configured() { return !!(config && config.apiBaseUrl && backend && backend.configured === true); }
  function remember(value) { cached = value; return value; }
  async function ensureRecord() {
    return serialize(async () => {
      if (cachedRecord) return cachedRecord;
      const existing = await store.read();
      if (existing) { cachedRecord = existing; return existing; }
      const record = { deviceHash: (options.randomBytes || crypto.randomBytes)(32).toString("hex"), session: null };
      await store.write(record);
      cachedRecord = record;
      return record;
    });
  }
  async function save(record, epoch, expected) {
    return serialize(async () => {
      if (epoch !== generation || (expected && cachedRecord !== expected)) return false;
      await store.write(record);
      cachedRecord = record;
      return epoch === generation;
    });
  }
  function errorStatus(error, session) {
    if (error instanceof LicenseStorageError) return publicStatus(LicenseState.SECURE_STORAGE_UNAVAILABLE, null, error.toPublic());
    return publicStatus(LicenseState.SERVICE_ERROR, session, error instanceof LicenseError ? error.toPublic() : undefined);
  }
  function denialState(code) {
    return code === "OFFLINE_EXPIRED" ? LicenseState.OFFLINE_EXPIRED : mapServerCode(code);
  }
  async function observe(record, epoch) {
    const now = clock();
    const decision = offlineDecision(record.session, now, config.clockRollbackToleranceMs);
    if (record.session && decision.state !== LicenseState.CLOCK_INVALID) {
      const observedAt = Math.max(now, Date.parse(record.session.lastObservedAt));
      const next = { ...record, session: { ...record.session, lastObservedAt: new Date(observedAt).toISOString() } };
      if (decision.state === LicenseState.OFFLINE_EXPIRED) next.denial = "OFFLINE_EXPIRED";
      if (next.denial !== record.denial || next.session.lastObservedAt !== record.session.lastObservedAt) {
        if (!await save(next, epoch, record)) return null;
      }
    }
    return decision;
  }
  async function status() {
    if (!configured()) return publicStatus(LicenseState.BACKEND_UNCONFIGURED, null);
    try {
      const epoch = generation;
      const record = await ensureRecord();
      if (record.denial) return publicStatus(denialState(record.denial), record.session, { errorCode: record.denial });
      if (!record.session) return publicStatus(LicenseState.UNLINKED, null);
      const decision = await observe(record, epoch);
      if (!decision) return status();
      if (!decision.allowed) return publicStatus(decision.state, record.session);
      return cached || publicStatus(LicenseState.ACTIVE_OFFLINE, record.session);
    } catch (error) { return errorStatus(error, null); }
  }
  function parseSession(result, previous, deviceName) {
    const expiry = previous ? result && result.expiresAt : result && result.license && result.license.expiresAt;
    function invalid(field) {
      throw new LicenseProtocolError("인증 서버 응답의 " + field + " 항목을 확인하지 못했습니다. 연결 코드가 이미 사용되었을 수 있으니 웹에서 기기 연결 상태를 확인하세요.");
    }
    if (!result || typeof result.deviceId !== "string" || !result.deviceId.trim()) invalid("deviceId");
    if (!validDate(result.offlineGraceEndsAt, false)) invalid("offlineGraceEndsAt");
    if (!validDate(expiry, true)) invalid(previous ? "expiresAt" : "license.expiresAt");
    if (previous) {
      if (result.valid !== true || result.deviceId !== previous.deviceId) invalid("valid/deviceId");
    } else {
      if (typeof result.sessionToken !== "string" || !result.sessionToken.trim()) invalid("sessionToken");
      if (result.license.productCode !== config.productCode) invalid("license.productCode");
      if (!validDate(result.license.startsAt, true) || (result.license.startsAt && Date.parse(result.license.startsAt) > clock())) invalid("license.startsAt");
    }
    const now = new Date(clock()).toISOString();
    const session = { sessionToken: previous ? previous.sessionToken : result.sessionToken,
      deviceId: result.deviceId, deviceName, offlineGraceEndsAt: result.offlineGraceEndsAt,
      expiresAt: expiry, lastVerifiedAt: now, lastObservedAt: now };
    if (!offlineDecision(session, clock(), config.clockRollbackToleranceMs).allowed) throw new LicenseProtocolError();
    return session;
  }
  async function pair(pairingCode, requestedDeviceName) {
    if (!configured()) throw new LicenseConfigurationError();
    if (pairing) throw new LicenseValidationError("PAIRING_IN_PROGRESS", "이미 PC 연결을 진행 중입니다.");
    const code = String(pairingCode || "").trim();
    const deviceName = String(requestedDeviceName || defaultName).trim().replace(/\s+/g, " ") || defaultName;
    if (code.length < 6 || code.length > 256) throw new LicenseValidationError("INVALID_PAIRING_CODE", "유효한 연결 코드를 입력하세요.");
    if (deviceName.length > 120) throw new LicenseValidationError("INVALID_DEVICE_NAME", "PC 이름은 120자 이하로 입력하세요.");
    pairing = true;
    const epoch = ++generation;
    cached = publicStatus(LicenseState.PAIRING, null);
    try {
      const record = await ensureRecord();
      // Prove secure storage is writable before consuming a single-use code.
      if (!await save(record, epoch)) return status();
      const result = await backend.claim({ pairingCode: code, deviceHash: record.deviceHash, deviceName,
        platform: `${platform} ${options.release || os.release()}`.slice(0, 40), appVersion: config.appVersion });
      if (epoch !== generation) return status();
      const session = parseSession(result, null, deviceName);
      if (!await save({ deviceHash: record.deviceHash, session }, epoch)) return status();
      return remember(publicStatus(LicenseState.ACTIVE_ONLINE, session));
    } catch (error) {
      if (epoch !== generation) return status();
      return remember(error instanceof LicenseApiError ? publicStatus(mapServerCode(error.code), null, error.toPublic()) : errorStatus(error, null));
    } finally { pairing = false; }
  }
  async function performVerify(epoch) {
    if (!configured()) return remember(publicStatus(LicenseState.BACKEND_UNCONFIGURED, null));
    let record;
    try {
      record = await ensureRecord();
      if (epoch !== generation) return status();
      if (!record.session) return remember(record.denial ? publicStatus(denialState(record.denial), null, { errorCode: record.denial }) : publicStatus(LicenseState.UNLINKED, null));
      const result = await backend.verify(record.session.sessionToken);
      if (epoch !== generation) return status();
      const session = parseSession(result, record.session, record.session.deviceName);
      if (!await save({ deviceHash: record.deviceHash, session }, epoch)) return status();
      return remember(publicStatus(LicenseState.ACTIVE_ONLINE, session));
    } catch (error) {
      if (epoch !== generation) return status();
      const session = record && record.session;
      if (error instanceof LicenseNetworkError && record && !record.denial) {
        let decision;
        try { decision = await observe(record, epoch); } catch (failure) { return remember(errorStatus(failure, null)); }
        if (!decision) return status();
        return remember(publicStatus(decision.state, session));
      }
      if (record) {
        const code = error instanceof LicenseApiError ? error.code : (record.denial || "PROTOCOL_ERROR");
        const next = { ...record, denial: code,
          session: ["AUTH_REQUIRED", "DEVICE_REVOKED", "SESSION_EXPIRED"].includes(code) ? null : session };
        try { if (!await save(next, epoch)) return status(); } catch (failure) { return remember(errorStatus(failure, null)); }
        return remember(publicStatus(denialState(code), session, { errorCode: code }));
      }
      return remember(errorStatus(error, session));
    }
  }
  function verify() {
    if (pairing) return status();
    if (!verificationPromise) {
      const pending = performVerify(generation).finally(() => { if (verificationPromise === pending) verificationPromise = null; });
      verificationPromise = pending;
    }
    return verificationPromise;
  }
  async function assertAllowed() {
    const value = !cached ? await verify() : await status();
    if (![LicenseState.ACTIVE_ONLINE, LicenseState.ACTIVE_OFFLINE].includes(value.state)) {
      const error = new LicenseError("LicenseRequiredError", 403, "LICENSE_REQUIRED", value.message);
      error.license = value;
      throw error;
    }
    return value;
  }
  async function disconnect() {
    generation += 1;
    verificationPromise = null;
    remember(publicStatus(LicenseState.UNLINKED, null));
    try { await serialize(async () => { await store.clearSession(); cachedRecord = null; }); } catch (error) { return remember(errorStatus(error, null)); }
    return cached;
  }
  return Object.freeze({ status, pair, verify, disconnect, assertAllowed });
}
module.exports = { createLicenseManager, offlineDecision };
