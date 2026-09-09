"use strict";

// Test-process-only upstream adapter. Production has no environment bypass.
const fs = require("node:fs");
const backend = require("../../bridge/license/license-backend");
const { LicenseApiError, LicenseNetworkError } = require("../../bridge/license/license-errors");
const scenarioFile = process.env.TF_TEST_LICENSE_SCENARIO;
function scenario() { return JSON.parse(fs.readFileSync(scenarioFile, "utf8")); }
backend.createHttpLicenseBackend = function () {
  return {
    configured: true,
    async claim() {
      const current = scenario();
      return {
        sessionToken: "test-session-do-not-log", deviceId: "test-device",
        offlineGraceEndsAt: current.grace,
        license: {
          productCode: "premiere-plugin", productName: "Premiere Plugin", status: "active",
          startsAt: "2026-01-01T00:00:00.000Z", expiresAt: null,
          maxDevices: 2, activeDevices: 1, replacementLimit: 5, replacementsUsed: 0,
          replacementWindowDays: 30, offlineGraceHours: 72, devices: []
        }
      };
    },
    async verify() {
      const current = scenario();
      if (current.mode === "offline") throw new LicenseNetworkError();
      if (current.mode === "revoked") throw new LicenseApiError(403, "ENTITLEMENT_SUSPENDED", "Product suspended");
      return { valid: true, deviceId: "test-device", offlineGraceEndsAt: current.grace, expiresAt: null };
    }
  };
};
const manager = require("../../bridge/license/license-manager");
const createManager = manager.createLicenseManager;
manager.createLicenseManager = options => createManager({ ...options, clock: () => {
  const current = scenario();
  return current.now === undefined ? Date.now() : current.now;
} });
