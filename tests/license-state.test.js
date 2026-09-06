"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  LicenseState,
  mapServerCode,
  stateMessage
} = require("../bridge/license/license-state");
const {
  LicenseApiError,
  LicenseConfigurationError
} = require("../bridge/license/license-errors");

test("Given documented server codes, When mapped, Then each code has the required license state", () => {
  const expected = {
    AUTH_REQUIRED: LicenseState.SESSION_EXPIRED,
    ENTITLEMENT_REQUIRED: LicenseState.ENTITLEMENT_REQUIRED,
    ENTITLEMENT_NOT_STARTED: LicenseState.NOT_STARTED,
    ENTITLEMENT_EXPIRED: LicenseState.EXPIRED,
    ENTITLEMENT_SUSPENDED: LicenseState.SUSPENDED,
    ENTITLEMENT_REVOKED: LicenseState.REVOKED,
    DEVICE_LIMIT_REACHED: LicenseState.DEVICE_LIMIT,
    DEVICE_REPLACEMENT_LIMIT_REACHED: LicenseState.REPLACEMENT_LIMIT,
    DEVICE_REVOKED: LicenseState.REVOKED,
    SESSION_EXPIRED: LicenseState.SESSION_EXPIRED,
    PRODUCT_UNAVAILABLE: LicenseState.SERVICE_ERROR,
    INVALID_REQUEST: LicenseState.SERVICE_ERROR,
    PROTOCOL_ERROR: LicenseState.SERVICE_ERROR
  };

  Object.entries(expected).forEach(([code, state]) => {
    assert.equal(mapServerCode(code), state);
  });
});

test("Given an unknown server code, When mapped, Then it fails closed as service error", () => {
  assert.equal(mapServerCode("NEW_SERVER_CODE"), LicenseState.SERVICE_ERROR);
});

test("Given the server is not configured, When rendered, Then existing features remain explicitly non-enforcing", () => {
  assert.equal(LicenseState.BACKEND_UNCONFIGURED, "BACKEND_UNCONFIGURED");
  assert.match(stateMessage(LicenseState.BACKEND_UNCONFIGURED), /서버/);
});

test("Given a typed API error, When exposed publicly, Then secret-shaped fields are absent", () => {
  const error = new LicenseApiError(403, "DEVICE_LIMIT_REACHED", "활성 PC 한도를 확인하세요.");

  assert.deepEqual(error.toPublic(), {
    code: "DEVICE_LIMIT_REACHED",
    message: "활성 PC 한도를 확인하세요."
  });
  assert.equal(Object.hasOwn(error.toPublic(), "pairingCode"), false);
  assert.equal(Object.hasOwn(error.toPublic(), "sessionToken"), false);
});

test("Given a configuration error, When exposed publicly, Then it has one stable public code", () => {
  const error = new LicenseConfigurationError();

  assert.deepEqual(error.toPublic(), {
    code: "LICENSE_BACKEND_UNCONFIGURED",
    message: "라이선스 서버 연결을 준비 중입니다."
  });
});
