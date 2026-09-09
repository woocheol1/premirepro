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

function loadLicenseConfig(environment) {
  const env = environment || {};
  const apiBaseUrl = "https://second.moducalc.com";
  return Object.freeze({
    productCode: "premiere-plugin",
    apiBaseUrl,
    accountUrl: `${apiBaseUrl}/account?tab=devices`,
    deviceManagementUrl: `${apiBaseUrl}/account?tab=devices`,
    requestTimeoutMs: 8000,
    responseLimitBytes: 512 * 1024,
    clockRollbackToleranceMs: 5 * 60 * 1000,
    enforcementEnabled: true,
    appVersion: (String(env.TF_AGENT_VERSION || "0.1.11").trim() || "0.1.11").slice(0, 40)
  });
}

module.exports = {
  loadLicenseConfig,
  normalizeHttpsOrigin,
  normalizeOptionalHttpsUrl
};
