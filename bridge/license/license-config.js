"use strict";

function parseHttpsUrl(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
    return parsed;
  } catch (_) {
    return null;
  }
}

function normalizeHttpsOrigin(value) {
  const parsed = parseHttpsUrl(value);
  if (!parsed || (parsed.pathname && parsed.pathname !== "/") || parsed.search || parsed.hash) return "";
  return parsed.origin;
}

function normalizeOptionalHttpsUrl(value) {
  const parsed = parseHttpsUrl(value);
  return parsed ? parsed.toString() : "";
}

function positiveNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function loadLicenseConfig(environment) {
  const env = environment || {};
  const apiBaseUrl = normalizeHttpsOrigin(env.TF_LICENSE_API_BASE_URL);
  return Object.freeze({
    productCode: "premiere-plugin",
    apiBaseUrl,
    accountUrl: normalizeOptionalHttpsUrl(env.TF_LICENSE_ACCOUNT_URL),
    deviceManagementUrl: normalizeOptionalHttpsUrl(env.TF_LICENSE_DEVICES_URL),
    requestTimeoutMs: positiveNumber(env.TF_LICENSE_REQUEST_TIMEOUT_MS, 8000),
    responseLimitBytes: 512 * 1024,
    clockRollbackToleranceMs: 5 * 60 * 1000,
    enforcementEnabled: apiBaseUrl !== "" && env.TF_LICENSE_ENFORCEMENT === "1",
    appVersion: String(env.TF_AGENT_VERSION || "0.1.11").trim() || "0.1.11"
  });
}

module.exports = {
  loadLicenseConfig,
  normalizeHttpsOrigin,
  normalizeOptionalHttpsUrl
};
