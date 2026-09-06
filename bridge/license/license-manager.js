"use strict";

const crypto = require("crypto");
const os = require("os");
const { LicenseState, mapServerCode, stateMessage } = require("./license-state");
const {
  LicenseApiError,
  LicenseConfigurationError,
  LicenseNetworkError,
  LicenseProtocolError,
  LicenseStorageError,
  LicenseValidationError
} = require("./license-errors");

function defaultDeviceName(platform) {
  return platform === "darwin" ? "Mac Premiere PC" : "Windows Premiere PC";
}

function encodeBase64Url(bytes) {
  return Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function offlineDecision(session, now, toleranceMs) {
  if (!session) return { allowed: false, state: LicenseState.UNLINKED };
  const lastObserved = Date.parse(session.lastObservedAt || session.lastVerifiedAt);
  if (Number.isFinite(lastObserved) && now + toleranceMs < lastObserved) {
    return { allowed: false, state: LicenseState.CLOCK_INVALID };
  }
  const graceEnd = Date.parse(session.offlineGraceEndsAt);
  const entitlementEnd = session.expiresAt ? Date.parse(session.expiresAt) : Number.POSITIVE_INFINITY;
  const usableUntil = Math.min(graceEnd, entitlementEnd);
  if (!Number.isFinite(graceEnd) || now > usableUntil) {
    return { allowed: false, state: LicenseState.OFFLINE_EXPIRED };
  }
  return { allowed: true, state: LicenseState.ACTIVE_OFFLINE, usableUntil };
}

function normalizeDeviceName(value, fallback) {
  const name = String(value || "").trim().replace(/\s+/g, " ");
  if (name.length > 80) throw new LicenseValidationError("INVALID_DEVICE_NAME", "PC 이름은 80자 이하로 입력하세요.");
  return name || fallback;
}

function validDate(value, nullable) {
  return (nullable && (value === null || value === undefined || value === "")) ||
    (typeof value === "string" && Number.isFinite(Date.parse(value)));
}

function createLicenseManager(options) {
  const settings = options || {};
  const config = settings.config;
  const backend = settings.backend;
  const store = settings.store;
  const clock = settings.clock || Date.now;
  const randomBytes = settings.randomBytes || crypto.randomBytes;
  const platform = settings.platform || process.platform;
  const release = settings.release || os.release();
  let verificationPromise = null;

  function publicStatus(state, session, details) {
    const extra = details || {};
    return {
      state,
      backendConfigured: !!(config && config.apiBaseUrl && backend && backend.configured),
      enforcementEnabled: !!(config && config.enforcementEnabled),
      deviceName: session && session.deviceName ? session.deviceName : defaultDeviceName(platform),
      expiresAt: session ? session.expiresAt : null,
      lastVerifiedAt: session ? session.lastVerifiedAt : null,
      offlineGraceEndsAt: session ? session.offlineGraceEndsAt : null,
      accountUrl: config ? config.accountUrl : "",
      deviceManagementUrl: config ? config.deviceManagementUrl : "",
      errorCode: extra.errorCode || "",
      message: extra.message || stateMessage(state)
    };
  }

  function assertConfigured() {
    if (!config || !config.apiBaseUrl || !backend || backend.configured !== true) {
      throw new LicenseConfigurationError();
    }
  }

  async function readRecord() {
    try {
      return await store.read();
    } catch (error) {
      if (error instanceof LicenseStorageError) throw error;
      throw new LicenseStorageError();
    }
  }

  async function ensureRecord() {
    const existing = await readRecord();
    if (existing) return existing;
    const created = { deviceHash: encodeBase64Url(randomBytes(32)), session: null };
    await store.write(created);
    return created;
  }

  function claimSession(result, deviceName) {
    if (!result || typeof result.sessionToken !== "string" || !result.sessionToken ||
        typeof result.deviceId !== "string" || !result.deviceId ||
        !validDate(result.offlineGraceEndsAt, false) || !result.license ||
        !validDate(result.license.expiresAt, true)) {
      throw new LicenseProtocolError();
    }
    const now = new Date(clock()).toISOString();
    return {
      sessionToken: result.sessionToken,
      deviceId: result.deviceId,
      deviceName,
      offlineGraceEndsAt: result.offlineGraceEndsAt,
      expiresAt: result.license.expiresAt || null,
      lastVerifiedAt: now,
      lastObservedAt: now
    };
  }

  async function status() {
    if (!config || !config.apiBaseUrl || !backend || backend.configured !== true) {
      return publicStatus(LicenseState.BACKEND_UNCONFIGURED, null);
    }
    try {
      const record = await ensureRecord();
      return record.session
        ? publicStatus(offlineDecision(record.session, clock(), config.clockRollbackToleranceMs).state, record.session)
        : publicStatus(LicenseState.UNLINKED, null);
    } catch (error) {
      if (error instanceof LicenseStorageError) {
        return publicStatus(LicenseState.SECURE_STORAGE_UNAVAILABLE, null, error.toPublic());
      }
      return publicStatus(LicenseState.SERVICE_ERROR, null);
    }
  }

  async function pair(pairingCode, requestedDeviceName) {
    assertConfigured();
    let code = String(pairingCode || "").trim();
    if (code.length < 6 || code.length > 256) {
      throw new LicenseValidationError("INVALID_PAIRING_CODE", "유효한 연결 코드를 입력하세요.");
    }
    const deviceName = normalizeDeviceName(requestedDeviceName, defaultDeviceName(platform));
    try {
      const record = await ensureRecord();
      const result = await backend.claim({
        pairingCode: code,
        deviceHash: record.deviceHash,
        deviceName,
        platform: `${platform} ${release}`,
        appVersion: config.appVersion
      });
      const session = claimSession(result, deviceName);
      await store.write({ deviceHash: record.deviceHash, session });
      return publicStatus(LicenseState.ACTIVE_ONLINE, session);
    } catch (error) {
      if (error instanceof LicenseApiError) {
        return publicStatus(mapServerCode(error.code), null, { errorCode: error.code, message: error.message });
      }
      if (error instanceof LicenseStorageError) {
        return publicStatus(LicenseState.SECURE_STORAGE_UNAVAILABLE, null, error.toPublic());
      }
      if (error instanceof LicenseProtocolError) {
        return publicStatus(LicenseState.SERVICE_ERROR, null, error.toPublic());
      }
      throw error;
    } finally {
      code = "";
    }
  }

  async function performVerify() {
    assertConfigured();
    const record = await ensureRecord();
    if (!record.session) return publicStatus(LicenseState.UNLINKED, null);
    try {
      const result = await backend.verify(record.session.sessionToken);
      if (!result || result.valid !== true || typeof result.deviceId !== "string" ||
          !validDate(result.offlineGraceEndsAt, false) || !validDate(result.expiresAt, true)) {
        throw new LicenseProtocolError();
      }
      const now = new Date(clock()).toISOString();
      const session = {
        ...record.session,
        deviceId: result.deviceId,
        offlineGraceEndsAt: result.offlineGraceEndsAt,
        expiresAt: result.expiresAt || null,
        lastVerifiedAt: now,
        lastObservedAt: now
      };
      await store.write({ deviceHash: record.deviceHash, session });
      return publicStatus(LicenseState.ACTIVE_ONLINE, session);
    } catch (error) {
      if (error instanceof LicenseApiError) {
        if (["AUTH_REQUIRED", "DEVICE_REVOKED", "SESSION_EXPIRED"].includes(error.code)) {
          await store.clearSession();
        }
        return publicStatus(mapServerCode(error.code), record.session, { errorCode: error.code, message: error.message });
      }
      if (error instanceof LicenseNetworkError) {
        const decision = offlineDecision(record.session, clock(), config.clockRollbackToleranceMs);
        if (decision.allowed) {
          record.session.lastObservedAt = new Date(clock()).toISOString();
          await store.write(record);
        }
        return publicStatus(decision.state, record.session);
      }
      if (error instanceof LicenseStorageError) return publicStatus(LicenseState.SECURE_STORAGE_UNAVAILABLE, null, error.toPublic());
      return publicStatus(LicenseState.SERVICE_ERROR, record.session);
    }
  }

  function verify() {
    if (!verificationPromise) {
      verificationPromise = performVerify().finally(() => { verificationPromise = null; });
    }
    return verificationPromise;
  }

  async function disconnect() {
    try { await store.clearSession(); } catch (error) {
      if (error instanceof LicenseStorageError) return publicStatus(LicenseState.SECURE_STORAGE_UNAVAILABLE, null, error.toPublic());
      throw error;
    }
    return publicStatus(LicenseState.UNLINKED, null);
  }

  return Object.freeze({ status, pair, verify, disconnect });
}

module.exports = {
  createLicenseManager,
  offlineDecision
};
