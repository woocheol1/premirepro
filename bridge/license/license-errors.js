"use strict";

function redactMessage(value) {
  return String(value || "")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/[A-Za-z0-9._-]{80,}/g, "[REDACTED]")
    .slice(0, 500);
}

class LicenseError extends Error {
  constructor(name, status, code, message) {
    super(redactMessage(message));
    this.name = name;
    this.status = Number(status || 500);
    this.code = String(code || "LICENSE_SERVICE_ERROR");
  }

  toPublic() {
    return { code: this.code, message: this.message };
  }
}

class LicenseConfigurationError extends LicenseError {
  constructor() {
    super(
      "LicenseConfigurationError",
      503,
      "LICENSE_BACKEND_UNCONFIGURED",
      "라이선스 서버 연결을 준비 중입니다."
    );
  }
}

class LicenseValidationError extends LicenseError {
  constructor(code, message) {
    super("LicenseValidationError", 400, code || "INVALID_REQUEST", message || "입력값을 확인하세요.");
  }
}

class LicenseApiError extends LicenseError {
  constructor(status, code, message) {
    super("LicenseApiError", status || 400, code || "PROTOCOL_ERROR", message || "라이선스 요청이 거부되었습니다.");
  }
}

class LicenseNetworkError extends LicenseError {
  constructor(message) {
    super("LicenseNetworkError", 503, "LICENSE_NETWORK_ERROR", message || "라이선스 서버에 연결하지 못했습니다.");
  }
}

class LicenseProtocolError extends LicenseError {
  constructor(message) {
    super("LicenseProtocolError", 502, "PROTOCOL_ERROR", message || "라이선스 서버 응답을 확인하지 못했습니다.");
  }
}

class LicenseStorageError extends LicenseError {
  constructor(code, message) {
    super("LicenseStorageError", 503, code || "LICENSE_STORAGE_ERROR", message || "안전한 라이선스 저장소를 사용할 수 없습니다.");
  }
}

module.exports = {
  LicenseError,
  LicenseConfigurationError,
  LicenseValidationError,
  LicenseApiError,
  LicenseNetworkError,
  LicenseProtocolError,
  LicenseStorageError,
  redactMessage
};
