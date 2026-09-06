"use strict";

const LicenseState = Object.freeze({
  BOOTING: "BOOTING",
  BACKEND_UNCONFIGURED: "BACKEND_UNCONFIGURED",
  UNLINKED: "UNLINKED",
  PAIRING: "PAIRING",
  ACTIVE_ONLINE: "ACTIVE_ONLINE",
  ACTIVE_OFFLINE: "ACTIVE_OFFLINE",
  ENTITLEMENT_REQUIRED: "ENTITLEMENT_REQUIRED",
  NOT_STARTED: "NOT_STARTED",
  EXPIRED: "EXPIRED",
  SUSPENDED: "SUSPENDED",
  REVOKED: "REVOKED",
  DEVICE_LIMIT: "DEVICE_LIMIT",
  REPLACEMENT_LIMIT: "REPLACEMENT_LIMIT",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  OFFLINE_EXPIRED: "OFFLINE_EXPIRED",
  CLOCK_INVALID: "CLOCK_INVALID",
  SECURE_STORAGE_UNAVAILABLE: "SECURE_STORAGE_UNAVAILABLE",
  SERVICE_ERROR: "SERVICE_ERROR"
});

const SERVER_CODE_TO_STATE = Object.freeze({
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
});

const STATE_MESSAGES = Object.freeze({
  BOOTING: "저장된 라이선스 상태를 확인하고 있습니다.",
  BACKEND_UNCONFIGURED: "라이선스 서버 연결을 준비 중입니다.",
  UNLINKED: "Trend Finder 사이트에서 만든 연결 코드로 이 PC를 연결하세요.",
  PAIRING: "현재 PC를 계정에 연결하고 있습니다.",
  ACTIVE_ONLINE: "온라인 라이선스 확인이 완료되었습니다.",
  ACTIVE_OFFLINE: "네트워크 연결 없이 임시 사용 중입니다. 표시된 종료 시각 전에 온라인 확인이 필요합니다.",
  ENTITLEMENT_REQUIRED: "Premiere 플러그인 이용 권한이 필요합니다.",
  NOT_STARTED: "제품 이용 시작일 전입니다.",
  EXPIRED: "제품 이용 기간이 만료되었습니다.",
  SUSPENDED: "제품 이용이 일시 중지되었습니다. 관리자에게 문의하세요.",
  REVOKED: "현재 PC의 제품 이용 권한이 해제되었습니다.",
  DEVICE_LIMIT: "활성 PC 한도에 도달했습니다. 웹에서 기존 PC를 해제하세요.",
  REPLACEMENT_LIMIT: "최근 30일 PC 교체 한도에 도달했습니다.",
  SESSION_EXPIRED: "연결 세션이 만료되었습니다. 새 연결 코드를 발급하세요.",
  OFFLINE_EXPIRED: "오프라인 사용 가능 시간이 끝났습니다. 인터넷에 연결해 다시 확인하세요.",
  CLOCK_INVALID: "시스템 시간이 이전 확인 시각보다 뒤로 이동했습니다. 온라인 확인이 필요합니다.",
  SECURE_STORAGE_UNAVAILABLE: "이 운영체제에서 안전한 라이선스 저장소를 사용할 수 없습니다.",
  SERVICE_ERROR: "라이선스 상태를 확인하지 못했습니다. 잠시 후 다시 시도하세요."
});

function mapServerCode(code) {
  return SERVER_CODE_TO_STATE[String(code || "")] || LicenseState.SERVICE_ERROR;
}

function stateMessage(state) {
  return STATE_MESSAGES[state] || STATE_MESSAGES.SERVICE_ERROR;
}

module.exports = {
  LicenseState,
  mapServerCode,
  stateMessage
};
