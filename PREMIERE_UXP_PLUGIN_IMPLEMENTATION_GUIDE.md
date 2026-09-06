# Premiere UXP 플러그인 라이선스 구현 가이드

이 문서는 별도 Premiere Pro UXP 플러그인 프로젝트에서 Trend Finder의 제품 라이선스 API를 연결하기 위한 단일 구현 기준서다. 플러그인 개발자는 이 파일만으로 프로젝트 구조, API 계약, 기기 식별, 안전한 저장, 온라인·오프라인 판정, UI 상태, 테스트와 배포 순서를 구현할 수 있어야 한다.

작성 기준일: 2026-08-29  
서버 제품 코드: `premiere-plugin`  
서버 저장소: `youtube_search2`  
대상 호스트: Adobe Premiere Pro UXP

---

## 1. 확정된 제품 정책

| 항목 | 확정값 |
|---|---:|
| 계정 | 기존 Trend Finder 사이트 계정 공유 |
| 제품 권한 | 계정별·제품별 독립 권한 |
| 동시 활성 PC | 최대 2대 |
| 최초 활성화 | 첫 2대까지 교체 횟수 미차감 |
| 기기 교체 | 최근 30일 최대 5회 |
| 기존 활성 PC 재연결 | 교체 횟수 미차감 |
| 기기 해제 | 웹 사용자 화면과 관리자 화면에서 지원 |
| 오프라인 사용 | 마지막 정상 검증 후 최대 72시간 |
| 이용 기간 | 시작 전과 만료 후 기능 잠금 |
| 플러그인 인증 | 10분짜리 단일 사용 연결 코드 |
| 비밀번호 처리 | 플러그인에서 입력·전송·저장하지 않음 |

하나의 사이트 계정이 여러 프로그램을 동시에 사용할 수 있지만 권한, 기기, 세션은 `productCode`별로 분리된다. Premiere 플러그인은 기존 웹 구독 컬럼이나 트파스튜디오 권한을 직접 확인하지 않고 `premiere-plugin` 제품 권한만 확인한다.

---

## 2. 전체 구조

```text
Trend Finder 사이트
  └─ 기존 계정 로그인
      └─ 설정 > Premiere 연결 코드 만들기
          └─ POST /api/products/premiere-plugin/pairing/start
              └─ 10분·1회용 pairingCode 표시

Premiere UXP 플러그인
  └─ pairingCode 입력 또는 클립보드 붙여넣기
      └─ 설치 ID 생성/복원
      └─ POST /api/products/premiere-plugin/pairing/claim
          ├─ 제품 권한/기간 확인
          ├─ 활성 PC 2대 제한 확인
          ├─ 최근 30일 교체 5회 제한 확인
          └─ device session 발급
              └─ sessionToken을 UXP SecureStorage에 저장

플러그인 실행 및 사용 중
  └─ POST /api/products/premiere-plugin/pairing/verify
      ├─ 정상: 오프라인 종료 시각 갱신
      ├─ 서버 명시 거부: 즉시 기능 잠금
      └─ 순수 네트워크 실패: 저장된 72시간 범위 안에서만 허용
```

중요한 원칙은 설치 자체를 막는 것이 아니라 유료 기능 실행을 서버 권한으로 통제하는 것이다. `.ccx` 파일이 복사되어 여러 PC에 설치되더라도 서버가 승인한 2대만 유료 기능을 사용할 수 있어야 한다.

---

## 3. 구현 전 서버 준비

플러그인 연결 시험 전에 다음 조건이 충족되어야 한다.

1. 서버 커밋 `bbf1a03` 이상의 라이선스 코드가 배포되어 있어야 한다.
2. D1 마이그레이션 `026`, `027`, `028`이 원격 프로덕션 DB에 적용되어 있어야 한다.
3. `products`에 `premiere-plugin` 제품이 활성 상태로 존재해야 한다.
4. 테스트 계정에 관리자 UI로 제품 권한과 만료일을 부여해야 한다.
5. 플러그인이 사용할 정확한 HTTPS 프로덕션 도메인을 확정해야 한다.
6. 연결 코드 발급과 사용에 필요한 `RATE_LIMITER_KV` 바인딩이 배포 환경에 있어야 한다.

프로덕션 기본 URL은 이 저장소만으로 확정할 수 없으므로 플러그인 코드의 아래 값을 실제 도메인으로 교체한다.

```js
const API_BASE_URL = "https://<PRODUCTION_DOMAIN>";
```

`pages.dev` 임시 주소와 사용자용 커스텀 도메인을 혼용하지 않는다. 배포 채널별로 도메인이 다르면 빌드 시점 환경 설정으로 분리한다.

> 배포 전 보안 선행 작업: 현재 사이트의 기존 비밀번호 재설정 경로는 별도 보안 보강이 필요하다. 이메일 소유 확인 없이 비밀번호를 변경할 수 있는 기존 경로가 남아 있다면 유료 플러그인 계정도 탈취될 수 있으므로 이메일 OTP 또는 단일 사용 링크 방식으로 교체해야 한다.

---

## 4. Adobe UXP 기준과 최소 환경

Adobe의 현재 Premiere UXP 문서는 네트워크·파일·클립보드 레시피 기준으로 Premiere Pro 25.6 이상, UXP Developer Tool 2.2 이상, Manifest v5를 안내한다. 플러그인도 우선 이 조합을 최소 지원 환경으로 잡는다.

- Manifest는 v5를 사용한다.
- 호스트는 `premierepro`, 최소 버전은 `25.6.0`으로 시작한다.
- 네트워크 요청은 `requiredPermissions.network.domains`에 실제 API 도메인을 명시해야 한다.
- API 통신은 HTTPS만 사용한다.
- 연결 코드 자동 붙여넣기를 제공할 때만 `clipboard: "read"` 권한을 추가한다.
- 전체 파일 시스템 권한은 라이선스 구현에 필요하지 않다.
- `fetch`는 UXP 전역 API이므로 별도 패키지로 대체하지 않는다.
- 민감한 세션은 `require("uxp").storage.secureStorage`에 저장한다.

공식 참고:

- [Premiere UXP 네트워크](https://developer.adobe.com/premiere-pro/uxp/resources/recipes/network/)
- [Premiere UXP Manifest](https://developer.adobe.com/premiere-pro/uxp/plugins/concepts/manifest/)
- [Premiere UXP SecureStorage](https://developer.adobe.com/premiere-pro/uxp/uxp-api/reference-js/modules/uxp/key-value-storage/)
- [Premiere UXP 호스트 정보](https://developer.adobe.com/premiere-pro/uxp/resources/recipes/host-info/)
- [Premiere UXP 클립보드](https://developer.adobe.com/premiere-pro/uxp/resources/recipes/clipboard/)
- [Premiere UXP 패키징](https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/package/)
- [Premiere UXP 설치](https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/install/)

---

## 5. 권장 플러그인 프로젝트 구조

프레임워크를 사용하더라도 라이선스 도메인은 UI 코드와 분리한다.

```text
premiere-plugin/
├─ manifest.json
├─ index.html
├─ src/
│  ├─ index.js
│  ├─ config.js
│  ├─ license/
│  │  ├─ apiClient.js
│  │  ├─ deviceIdentity.js
│  │  ├─ secureStore.js
│  │  ├─ licenseService.js
│  │  ├─ licenseManager.js
│  │  ├─ licenseErrors.js
│  │  └─ licenseState.js
│  ├─ ui/
│  │  ├─ licensePanel.js
│  │  └─ renderLicenseState.js
│  └─ features/
│     ├─ featureGuard.js
│     └─ <실제 Premiere 기능 모듈>
├─ styles/
│  └─ index.css
└─ tests/
   ├─ licenseManager.test.js
   ├─ deviceIdentity.test.js
   └─ apiContract.test.js
```

React나 TypeScript를 사용하는 경우에도 최종 번들은 UXP가 읽을 수 있는 JavaScript로 생성한다. 라이선스 모듈은 Premiere DOM에 의존하지 않게 만들어 일반 테스트 런타임에서 단위 테스트할 수 있도록 한다.

---

## 6. `manifest.json` 예시

```json
{
  "manifestVersion": 5,
  "id": "com.trendfinder.premiere",
  "name": "Trend Finder Premiere Plugin",
  "version": "1.0.0",
  "main": "index.html",
  "host": {
    "app": "premierepro",
    "minVersion": "25.6.0"
  },
  "entrypoints": [
    {
      "type": "panel",
      "id": "trendfinderPremierePanel",
      "label": {
        "default": "Trend Finder"
      },
      "minimumSize": {
        "width": 280,
        "height": 360
      },
      "preferredDockedSize": {
        "width": 360,
        "height": 640
      },
      "preferredFloatingSize": {
        "width": 420,
        "height": 720
      }
    }
  ],
  "requiredPermissions": {
    "network": {
      "domains": [
        "https://<PRODUCTION_DOMAIN>"
      ]
    },
    "clipboard": "read"
  }
}
```

연결 코드를 사용자가 직접 입력창에 붙여넣게만 할 경우 `clipboard` 권한은 제거한다. `navigator.clipboard.getContent()`로 자동 붙여넣기 버튼을 제공할 때만 `read`를 유지한다. `domains: "all"`은 사용하지 않는다.

마켓플레이스와 독립 `.ccx` 배포를 함께 할 경우 Adobe는 채널별 플러그인 ID 분리를 권장한다. 플러그인 ID가 달라지면 SecureStorage 영역도 달라질 수 있으므로 사용자는 배포 채널 전환 시 다시 연결해야 하고 새 설치 ID가 PC 교체로 계산될 수 있다. 채널 전환 정책을 출시 전에 확정해야 한다.

---

## 7. 환경 설정

`src/config.js`:

```js
module.exports = Object.freeze({
  API_BASE_URL: "https://<PRODUCTION_DOMAIN>",
  PRODUCT_CODE: "premiere-plugin",
  REQUEST_TIMEOUT_MS: 8000,
  HEARTBEAT_INTERVAL_MS: 30 * 60 * 1000,
  CLOCK_ROLLBACK_TOLERANCE_MS: 5 * 60 * 1000,
  STORAGE_SCHEMA_VERSION: 1
});
```

개발·스테이징·프로덕션 빌드는 `API_BASE_URL`만 달라져야 한다. 제품 코드는 임의로 바꾸지 않는다. 프로덕션 빌드에 로컬 주소나 스테이징 주소가 포함되지 않도록 패키징 전에 검사한다.

---

## 8. API 데이터 계약

### 8.1 공통 성공·실패 형식

```js
// 성공
{
  success: true,
  data: { /* endpoint별 데이터 */ }
}

// 실패
{
  success: false,
  code: "DEVICE_LIMIT_REACHED",
  message: "활성 PC 2대를 모두 사용 중입니다."
}
```

HTTP 상태만으로 사용자 문구를 결정하지 말고 JSON의 `code`를 기준으로 상태를 전환한다. JSON 파싱 실패나 계약과 다른 응답은 `PROTOCOL_ERROR`라는 플러그인 내부 오류로 처리한다.

### 8.2 연결 성공 데이터

```js
{
  success: true,
  data: {
    sessionToken: "opaque-device-session",
    deviceId: "device-uuid",
    offlineGraceEndsAt: "2026-09-01T00:00:00.000Z",
    license: {
      productCode: "premiere-plugin",
      productName: "Premiere Pro 플러그인",
      status: "active",
      startsAt: "2026-08-29T00:00:00.000Z",
      expiresAt: "2026-12-31T23:59:59.999Z",
      maxDevices: 2,
      activeDevices: 1,
      replacementLimit: 5,
      replacementsUsed: 0,
      replacementWindowDays: 30,
      offlineGraceHours: 72,
      devices: []
    }
  }
}
```

### 8.3 검증 성공 데이터

```js
{
  success: true,
  data: {
    valid: true,
    deviceId: "device-uuid",
    offlineGraceEndsAt: "2026-09-01T00:00:00.000Z",
    expiresAt: "2026-12-31T23:59:59.999Z"
  }
}
```

검증 응답에는 전체 기기 목록이나 교체 횟수가 없다. 전체 기기 관리는 사이트에서 처리하고, 플러그인은 현재 기기의 사용 가능 여부에 집중한다.

---

## 9. 기기 식별 구현

### 9.1 권장 방식

순수 UXP JavaScript에서는 신뢰할 수 있는 메인보드·디스크 일련번호 같은 하드웨어 식별자를 공식 API로 안정적으로 얻기 어렵다. 억지로 하드웨어 정보를 수집하면 권한, 개인정보, OS 호환성 문제가 커진다.

따라서 1차 구현은 다음 방식으로 한다.

1. 플러그인 최초 실행 시 256비트 임의 설치 ID를 생성한다.
2. 제품 전용 SecureStorage 키에 저장한다.
3. 이후 재실행과 세션 재발급에는 같은 ID를 사용한다.
4. 서버에는 원본 하드웨어 정보가 아니라 이 불투명 ID만 `deviceHash`로 보낸다.
5. SecureStorage가 삭제되면 새 설치로 판단한다.

이 방식은 일반 사용자의 무제한 공유를 막는 데 충분하지만, 플러그인 코드를 변조하는 전문 공격자를 완전히 차단하지는 못한다. 더 강한 장치 고정이 필요하면 별도 C++ Hybrid 플러그인에서 OS별 장치 신호를 수집하고 개인정보 검토·서명·공증·3개 아키텍처 빌드까지 수행해야 한다.

### 9.2 설치 ID 코드

`src/license/deviceIdentity.js`:

```js
const os = require("os");
const { secureStorage } = require("uxp").storage;

const DEVICE_KEY = "trendfinder.premiere.device.v1";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function encodeBase64Url(bytes) {
  let output = "";
  let buffer = 0;
  let bitCount = 0;

  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bitCount += 8;
    while (bitCount >= 6) {
      bitCount -= 6;
      output += ALPHABET[(buffer >> bitCount) & 63];
    }
  }

  if (bitCount > 0) {
    output += ALPHABET[(buffer << (6 - bitCount)) & 63];
  }
  return output;
}

function decodeAscii(bytes) {
  if (!bytes) return null;
  return Array.from(bytes, byte => String.fromCharCode(byte)).join("");
}

async function readDeviceId() {
  try {
    return decodeAscii(await secureStorage.getItem(DEVICE_KEY));
  } catch (_) {
    return null;
  }
}

async function getOrCreateDeviceHash() {
  const existing = await readDeviceId();
  if (existing && existing.length >= 32) return existing;

  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const deviceHash = encodeBase64Url(bytes);
  await secureStorage.setItem(DEVICE_KEY, deviceHash);
  return deviceHash;
}

function getDefaultDeviceName() {
  return os.platform() === "darwin"
    ? "Mac Premiere PC"
    : "Windows Premiere PC";
}

function getPlatformLabel() {
  return `${os.platform()} ${os.release()}`;
}

module.exports = {
  getOrCreateDeviceHash,
  getDefaultDeviceName,
  getPlatformLabel
};
```

사용자에게 기기명 수정 입력을 제공하면 `Windows Premiere PC` 대신 `회사 편집실`, `집 PC`처럼 식별하기 쉬운 이름을 보낼 수 있다. 이메일, 사용자 폴더명, 프로젝트명은 기기명에 자동 포함하지 않는다.

### 9.3 삭제·재설치의 의미

- 플러그인 업데이트: 동일 플러그인 ID와 저장소가 유지되면 같은 PC로 인식된다.
- 플러그인 삭제 또는 SecureStorage 손실: 새 설치 ID가 생성될 수 있다.
- 같은 PC에서 설치 ID가 바뀐 경우: 서버에서는 새 PC로 보며 슬롯이나 교체 횟수를 사용할 수 있다.
- 해결 방법: 사이트 설정에서 이전 기기를 해제한 뒤 새 연결 코드를 발급한다.

Adobe도 SecureStorage를 영구 원장보다는 재생성 가능한 캐시로 취급하라고 안내한다. 기기 권한의 원장은 항상 서버 D1이다.

---

## 10. SecureStorage 구현

저장해야 하는 값은 다음뿐이다.

| 키 | 내용 |
|---|---|
| `trendfinder.premiere.device.v1` | 256비트 설치 ID |
| `trendfinder.premiere.session.v1` | 세션 토큰과 마지막 검증 메타데이터 |

이메일, 비밀번호, 사이트 JWT, 관리자 토큰은 저장하지 않는다.

`src/license/secureStore.js`:

```js
const { secureStorage } = require("uxp").storage;

const SESSION_KEY = "trendfinder.premiere.session.v1";

function decodeAscii(bytes) {
  if (!bytes) return null;
  return Array.from(bytes, byte => String.fromCharCode(byte)).join("");
}

async function readSession() {
  try {
    const raw = decodeAscii(await secureStorage.getItem(SESSION_KEY));
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (
      !value ||
      typeof value.sessionToken !== "string" ||
      typeof value.deviceId !== "string" ||
      typeof value.offlineGraceEndsAt !== "string" ||
      typeof value.lastVerifiedAt !== "string"
    ) {
      return null;
    }
    return value;
  } catch (_) {
    return null;
  }
}

async function writeSession(value) {
  const safeValue = {
    sessionToken: value.sessionToken,
    deviceId: value.deviceId,
    offlineGraceEndsAt: value.offlineGraceEndsAt,
    expiresAt: value.expiresAt || null,
    lastVerifiedAt: value.lastVerifiedAt,
    lastObservedAt: value.lastObservedAt
  };
  await secureStorage.setItem(SESSION_KEY, JSON.stringify(safeValue));
}

async function clearSession() {
  try {
    await secureStorage.removeItem(SESSION_KEY);
  } catch (_) {
    // 이미 없으면 완료된 것으로 처리한다.
  }
}

module.exports = { readSession, writeSession, clearSession };
```

로그에 `sessionToken`, `pairingCode`, SecureStorage 원문을 출력하지 않는다. 디버그 로그가 필요하면 토큰의 존재 여부와 길이만 남긴다.

---

## 11. HTTP 클라이언트

`src/license/apiClient.js`:

```js
const { API_BASE_URL, REQUEST_TIMEOUT_MS } = require("../config");

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code || "PROTOCOL_ERROR";
  }
}

class NetworkError extends Error {
  constructor(message) {
    super(message);
    this.name = "NetworkError";
  }
}

async function requestJson(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: options.method || "GET",
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        credentials: "omit",
        signal: controller.signal
      });
    } catch (error) {
      throw new NetworkError(error && error.message
        ? error.message
        : "Network request failed");
    }

    let payload;
    try {
      payload = await response.json();
    } catch (_) {
      throw new ApiError(response.status, "PROTOCOL_ERROR", "Invalid JSON response");
    }

    if (!response.ok || !payload || payload.success !== true) {
      throw new ApiError(
        response.status,
        payload && payload.code,
        payload && payload.message ? payload.message : "License request failed"
      );
    }

    return payload.data;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { requestJson, ApiError, NetworkError };
```

플러그인 API에는 사이트 `Authorization` 헤더를 보내지 않는다. 연결 코드와 기기 세션만 사용한다. 서버의 플러그인 전용 CORS 정책도 `Content-Type` 기반 POST만 허용한다.

---

## 12. 라이선스 API 서비스

`src/license/licenseService.js`:

```js
const { PRODUCT_CODE } = require("../config");
const { requestJson } = require("./apiClient");
const {
  getOrCreateDeviceHash,
  getDefaultDeviceName,
  getPlatformLabel
} = require("./deviceIdentity");
const { versions } = require("uxp");

async function claimPairingCode(pairingCode, customDeviceName) {
  const code = pairingCode.trim();
  if (!code) throw new Error("연결 코드를 입력해주세요.");

  return requestJson(`/api/products/${PRODUCT_CODE}/pairing/claim`, {
    method: "POST",
    body: {
      pairingCode: code,
      deviceHash: await getOrCreateDeviceHash(),
      deviceName: customDeviceName.trim() || getDefaultDeviceName(),
      platform: getPlatformLabel(),
      appVersion: versions.plugin || "1.0.0"
    }
  });
}

async function verifySession(sessionToken) {
  return requestJson(`/api/products/${PRODUCT_CODE}/pairing/verify`, {
    method: "POST",
    body: { sessionToken }
  });
}

module.exports = { claimPairingCode, verifySession };
```

`pairingCode`는 사용 직후 메모리와 입력창에서 지운다. 서버에서는 한 번 사용된 코드가 다시 사용되지 않는다. 연결 과정이 PC 제한이나 기간 문제로 실패해도 새 시도에는 사이트에서 새 코드를 발급받는 흐름을 기본으로 안내한다.

---

## 13. 상태 모델

플러그인 UI는 불리언 `isLicensed` 하나로 구현하지 않는다. 최소한 다음 상태를 구분한다.

```js
const LicenseState = Object.freeze({
  BOOTING: "BOOTING",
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
  SERVICE_ERROR: "SERVICE_ERROR"
});

module.exports = { LicenseState };
```

| 상태 | 유료 기능 | 기본 UI |
|---|---|---|
| `BOOTING` | 잠금 | 저장 세션 확인 중 |
| `UNLINKED` | 잠금 | 연결 코드 입력 |
| `PAIRING` | 잠금 | 연결 중, 중복 제출 방지 |
| `ACTIVE_ONLINE` | 허용 | 만료일·온라인 상태 표시 |
| `ACTIVE_OFFLINE` | 허용 | 오프라인 남은 시간 경고 |
| `ENTITLEMENT_REQUIRED` | 잠금 | 구매/권한 부여 안내 |
| `NOT_STARTED` | 잠금 | 이용 시작일 안내 |
| `EXPIRED` | 잠금 | 기간 연장 안내 |
| `SUSPENDED` | 잠금 | 관리자 문의 안내 |
| `REVOKED` | 잠금 | 이용권 회수 안내 |
| `DEVICE_LIMIT` | 잠금 | 웹에서 기존 PC 해제 안내 |
| `REPLACEMENT_LIMIT` | 잠금 | 30일 5회 제한·문의 안내 |
| `SESSION_EXPIRED` | 잠금 | 새 연결 코드 안내 |
| `OFFLINE_EXPIRED` | 잠금 | 인터넷 연결 요구 |
| `CLOCK_INVALID` | 잠금 | 시스템 시간 확인 및 온라인 검증 요구 |
| `SERVICE_ERROR` | 잠금 | 재시도와 상태 페이지 안내 |

---

## 14. 라이선스 매니저

### 14.1 서버 거부와 네트워크 실패를 분리한다

가장 중요한 규칙이다.

- 서버가 JSON 오류 코드를 응답한 경우: 오프라인 유예로 우회하지 않고 즉시 잠근다.
- DNS, 타임아웃, 인터넷 단절처럼 서버 응답 자체가 없는 경우: 저장된 오프라인 종료 시각 안에서만 허용한다.
- 응답 형식이 잘못된 경우: 네트워크 실패로 간주하지 않고 `SERVICE_ERROR`로 잠근다.

### 14.2 구현 골격

`src/license/licenseManager.js`:

```js
const {
  HEARTBEAT_INTERVAL_MS,
  CLOCK_ROLLBACK_TOLERANCE_MS
} = require("../config");
const { ApiError, NetworkError } = require("./apiClient");
const { claimPairingCode, verifySession } = require("./licenseService");
const { readSession, writeSession, clearSession } = require("./secureStore");
const { LicenseState } = require("./licenseState");

function mapServerCode(code) {
  const mapping = {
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
  return mapping[code] || LicenseState.SERVICE_ERROR;
}

function offlineDecision(session, now) {
  if (!session) return { allowed: false, state: LicenseState.UNLINKED };

  const lastObserved = Date.parse(session.lastObservedAt || session.lastVerifiedAt);
  if (Number.isFinite(lastObserved) && now + CLOCK_ROLLBACK_TOLERANCE_MS < lastObserved) {
    return { allowed: false, state: LicenseState.CLOCK_INVALID };
  }

  const graceEnd = Date.parse(session.offlineGraceEndsAt);
  const entitlementEnd = session.expiresAt
    ? Date.parse(session.expiresAt)
    : Number.POSITIVE_INFINITY;
  const usableUntil = Math.min(graceEnd, entitlementEnd);

  if (!Number.isFinite(graceEnd) || now > usableUntil) {
    return { allowed: false, state: LicenseState.OFFLINE_EXPIRED };
  }

  return {
    allowed: true,
    state: LicenseState.ACTIVE_OFFLINE,
    usableUntil
  };
}

class LicenseManager {
  constructor(onStateChange) {
    this.state = LicenseState.BOOTING;
    this.session = null;
    this.heartbeat = null;
    this.onStateChange = onStateChange;
  }

  setState(state, details = {}) {
    this.state = state;
    this.onStateChange({ state, ...details });
  }

  async start() {
    this.session = await readSession();
    if (!this.session) {
      this.setState(LicenseState.UNLINKED);
      return;
    }
    await this.refresh();
    if (this.session) this.startHeartbeat();
  }

  async pair(pairingCode, deviceName) {
    this.setState(LicenseState.PAIRING);
    try {
      const result = await claimPairingCode(pairingCode, deviceName);
      const now = new Date().toISOString();
      this.session = {
        sessionToken: result.sessionToken,
        deviceId: result.deviceId,
        offlineGraceEndsAt: result.offlineGraceEndsAt,
        expiresAt: result.license.expiresAt,
        lastVerifiedAt: now,
        lastObservedAt: now
      };
      await writeSession(this.session);
      this.setState(LicenseState.ACTIVE_ONLINE, {
        expiresAt: this.session.expiresAt,
        license: result.license
      });
      this.startHeartbeat();
      return true;
    } catch (error) {
      if (error instanceof ApiError) {
        this.setState(mapServerCode(error.code), { message: error.message });
      } else {
        this.setState(LicenseState.SERVICE_ERROR, { message: error.message });
      }
      return false;
    }
  }

  async refresh() {
    if (!this.session) {
      this.setState(LicenseState.UNLINKED);
      return false;
    }

    try {
      const result = await verifySession(this.session.sessionToken);
      const now = new Date().toISOString();
      this.session = {
        ...this.session,
        deviceId: result.deviceId,
        offlineGraceEndsAt: result.offlineGraceEndsAt,
        expiresAt: result.expiresAt,
        lastVerifiedAt: now,
        lastObservedAt: now
      };
      await writeSession(this.session);
      this.setState(LicenseState.ACTIVE_ONLINE, {
        expiresAt: result.expiresAt
      });
      return true;
    } catch (error) {
      if (error instanceof ApiError) {
        const nextState = mapServerCode(error.code);
        if (
          error.code === "DEVICE_REVOKED" ||
          error.code === "SESSION_EXPIRED" ||
          error.code === "AUTH_REQUIRED"
        ) {
          await clearSession();
          this.session = null;
        }
        this.setState(nextState, { message: error.message });
        return false;
      }

      if (error instanceof NetworkError) {
        const decision = offlineDecision(this.session, Date.now());
        if (decision.allowed) {
          this.session.lastObservedAt = new Date().toISOString();
          await writeSession(this.session);
          this.setState(decision.state, { usableUntil: decision.usableUntil });
          return true;
        }
        this.setState(decision.state);
        return false;
      }

      this.setState(LicenseState.SERVICE_ERROR, { message: error.message });
      return false;
    }
  }

  async requireUsableLicense() {
    if (
      this.state === LicenseState.ACTIVE_ONLINE ||
      this.state === LicenseState.ACTIVE_OFFLINE
    ) {
      return true;
    }
    return this.refresh();
  }

  startHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = setInterval(() => {
      void this.refresh();
    }, HEARTBEAT_INTERVAL_MS);
  }

  stopHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }
}

module.exports = { LicenseManager, offlineDecision, mapServerCode };
```

위 코드는 구현 골격이다. 실제 프로젝트에서는 상태 변경 구독, 동시 `refresh()` 중복 방지, UI 언마운트 처리와 테스트 가능한 시계 주입을 추가한다. 중복 검증 요청은 하나의 Promise로 합치는 것이 좋다.

---

## 15. 유료 기능 가드

패널이 `ACTIVE`로 보이는지만 믿지 않는다. 유료 기능의 실제 진입점마다 라이선스 가드를 둔다.

`src/features/featureGuard.js`:

```js
async function runLicensedFeature(licenseManager, operation, showLockedState) {
  const allowed = await licenseManager.requireUsableLicense();
  if (!allowed) {
    showLockedState(licenseManager.state);
    return null;
  }
  return operation();
}

module.exports = { runLicensedFeature };
```

사용 예:

```js
generateButton.addEventListener("click", async () => {
  await runLicensedFeature(
    licenseManager,
    () => generatePremiereAssets(),
    state => renderLicenseState({ state })
  );
});
```

다음 위치 모두에서 가드가 필요하다.

- 주요 실행 버튼
- Premiere 프로젝트를 변경하는 명령
- 내보내기·생성·분석 요청
- 키보드나 메뉴에서 직접 호출되는 진입점
- 재시도나 백그라운드 작업 재개 지점

UI 요소를 숨기는 것만으로는 라이선스 통제가 되지 않는다.

---

## 16. 패널 UI 구현

### 16.1 연결 전

필수 요소:

1. 설명: “Trend Finder 사이트에서 연결 코드를 만든 뒤 입력하세요.”
2. 연결 코드 입력창
3. `클립보드에서 붙여넣기` 버튼 또는 일반 붙여넣기
4. 사용자가 수정 가능한 기기 이름
5. `현재 PC 연결` 버튼
6. 사이트 열기 링크
7. 코드가 10분·1회용이라는 안내

클립보드 자동 입력:

```js
async function pastePairingCode(input) {
  const values = await navigator.clipboard.getContent();
  const text = values["text/plain"];
  if (typeof text === "string") input.value = text.trim();
}
```

사이트 열기 링크를 `require("uxp").shell.openExternal()`로 구현하면 Manifest에 `launchProcess.schemes: ["https"]`가 추가로 필요하고 사용자 동의 흐름을 처리해야 한다. 초기 버전에서는 URL을 텍스트로 보여주거나 `<sp-link>` 동작을 실제 환경에서 확인한 뒤 권한을 추가한다.

### 16.2 연결 후

표시 권장 항목:

- 연결 상태: 온라인 또는 오프라인
- 제품 이용 만료일
- 현재 PC 이름
- 마지막 정상 온라인 검증 시각
- 오프라인 사용 가능 종료 시각
- `지금 다시 확인` 버튼
- `웹에서 기기 관리` 안내

활성 PC 수와 교체 횟수는 최초 연결 응답에는 있지만 이후 검증 응답에는 없다. 오래된 숫자를 계속 확정값처럼 표시하지 않는다. 최신 기기 목록과 `n/2`, `n/5`는 사이트 계정 화면에서 확인하도록 연결한다.

### 16.3 오프라인

- 남은 시간을 눈에 띄게 표시한다.
- “서버가 거부한 상태가 아니라 인터넷 연결 실패로 임시 허용 중”임을 알린다.
- 6시간 이하로 남으면 경고 색상을 강화한다.
- 시간이 끝나면 실행 중이 아닌 다음 기능 진입부터 잠그고 온라인 확인을 요구한다.

### 16.4 접근성

- 상태를 색상만으로 구분하지 않는다.
- 로딩 버튼은 비활성화하고 중복 연결 요청을 막는다.
- 오류 코드를 그대로 노출하지 말고 사용자 행동을 함께 안내한다.
- 좁은 도킹 폭 280px에서도 가로 스크롤이 생기지 않게 한다.
- 긴 연결 코드는 `word-break` 처리한다.

---

## 17. 오류 코드 처리표

| 서버 코드 | HTTP 예시 | 세션 삭제 | 기능 | 사용자 행동 |
|---|---:|---:|---:|---|
| `AUTH_REQUIRED` | 401 | 예 | 잠금 | 사이트에서 새 코드 발급 |
| `ENTITLEMENT_REQUIRED` | 404 | 아니오 | 잠금 | 제품 구매 또는 관리자 문의 |
| `ENTITLEMENT_NOT_STARTED` | 403 | 아니오 | 잠금 | 이용 시작일까지 대기 |
| `ENTITLEMENT_EXPIRED` | 403 | 아니오 | 잠금 | 기간 연장 |
| `ENTITLEMENT_SUSPENDED` | 403 | 아니오 | 잠금 | 관리자 문의 |
| `ENTITLEMENT_REVOKED` | 403 | 아니오 | 잠금 | 관리자 문의 |
| `DEVICE_LIMIT_REACHED` | 403 | 해당 없음 | 잠금 | 사이트에서 기존 PC 해제 후 새 코드 |
| `DEVICE_REPLACEMENT_LIMIT_REACHED` | 403 | 해당 없음 | 잠금 | 30일 제한 갱신 대기 또는 관리자 문의 |
| `DEVICE_REVOKED` | 403 | 예 | 잠금 | 새 연결 코드 발급 |
| `SESSION_EXPIRED` | 401 | 예 | 잠금 | 새 연결 코드 발급 |
| `INVALID_REQUEST` | 400 | 아니오 | 잠금 | 플러그인 버전·입력 검사 |
| `PRODUCT_UNAVAILABLE` | 503 | 아니오 | 잠금 | 서비스 점검 안내 |
| HTTP `429` | 429 | 아니오 | 잠금 | 잠시 기다린 뒤 재시도 |
| JSON 계약 오류 | 가변 | 아니오 | 잠금 | 업데이트 또는 고객지원 안내 |
| 순수 네트워크 실패 | 없음 | 아니오 | 조건부 | 72시간 범위만 오프라인 허용 |

만료·중지 상태에서는 세션을 즉시 삭제하지 않는 편이 낫다. 관리자가 기간을 연장하거나 중지를 해제하면 기존 세션이 아직 유효한 동안 온라인 검증만으로 복구될 수 있기 때문이다.

---

## 18. API 호출 순서

### 18.1 최초 연결

```http
POST /api/products/premiere-plugin/pairing/claim
Content-Type: application/json

{
  "pairingCode": "SITE-GENERATED-ONE-TIME-CODE",
  "deviceHash": "43-character-random-installation-id",
  "deviceName": "회사 편집실",
  "platform": "win32 10.0.26100",
  "appVersion": "1.0.0"
}
```

성공 시:

1. `sessionToken` 저장
2. `deviceId` 저장
3. `offlineGraceEndsAt` 저장
4. `license.expiresAt` 저장
5. 연결 코드 입력창 즉시 비우기
6. `ACTIVE_ONLINE` 전환
7. 하트비트 시작

### 18.2 실행 시 검증

```http
POST /api/products/premiere-plugin/pairing/verify
Content-Type: application/json

{
  "sessionToken": "opaque-device-session"
}
```

호출 시점:

- 플러그인 패널 시작
- 패널이 다시 활성화될 때
- 30분 주기 하트비트
- 마지막 검증 후 30분이 지난 상태에서 유료 기능을 실행하기 직전
- 시스템 절전 복귀를 감지할 수 있는 런타임에서는 복귀 직후

서버 세션은 30일 롤링 만료이며 정상 검증 때 연장된다. 그러나 오프라인 기능 허용은 별도로 72시간만 인정한다.

### 18.3 웹 기기 해제

플러그인은 사이트 JWT를 가지지 않으므로 웹 기기 해제 API를 직접 호출하지 않는다. 사용자는 사이트 설정에서 기기를 해제한다. 해제된 플러그인은 다음 `verify`에서 `DEVICE_REVOKED`를 받고 세션을 삭제한 뒤 `REVOKED` 또는 `UNLINKED` 화면으로 이동한다.

---

## 19. 오프라인 판정 세부 규칙

오프라인 허용 조건은 모두 충족해야 한다.

1. 과거에 정상 온라인 검증이 최소 한 번 성공했다.
2. 저장된 세션 형식이 유효하다.
3. 현재 시간이 `offlineGraceEndsAt` 이전이다.
4. 제품 만료일이 있다면 현재 시간이 만료일 이전이다.
5. 저장된 마지막 관측 시각보다 시스템 시계가 비정상적으로 뒤로 가지 않았다.
6. 직전 실패가 서버의 명시적인 거부 응답이 아니라 순수 네트워크 실패다.

오프라인 상태에서 시스템 시간을 완벽하게 방어하는 것은 순수 UXP만으로 불가능하다. 마지막 관측 시각을 저장해 단순한 시계 되돌리기를 감지하고, 이상이 있으면 온라인 검증을 요구한다.

인터넷이 끊긴 순간 이미 이용 기간이 만료되어 있었다면 오프라인을 허용하지 않는다. 서버가 내려준 `offlineGraceEndsAt`은 이용 만료일과 72시간 중 빠른 시각으로 계산되어 있지만 클라이언트도 `expiresAt`을 한 번 더 비교한다.

---

## 20. 보안 요구사항

반드시 지켜야 할 항목:

- 플러그인에 서버 API 비밀키를 넣지 않는다.
- 사이트 이메일·비밀번호 로그인 UI를 만들지 않는다.
- 사이트 JWT를 플러그인으로 전달하지 않는다.
- 연결 코드와 세션 토큰을 로그에 남기지 않는다.
- 세션 토큰은 SecureStorage 외부에 저장하지 않는다.
- LocalStorage나 일반 JSON 파일에 토큰을 저장하지 않는다.
- 실제 API 도메인만 Manifest 네트워크 권한에 추가한다.
- 서버 JSON 오류를 네트워크 장애로 오인해 오프라인 허용하지 않는다.
- 모든 유료 기능 진입점에서 라이선스 가드를 실행한다.
- 난독화는 보조 수단일 뿐 권한 검증으로 간주하지 않는다.
- 클라이언트의 `deviceHash`, 기기명, 버전은 신뢰하지 않고 서버 경계 검증을 유지한다.

현실적인 한계:

- 사용자가 플러그인 JavaScript를 직접 변조하면 클라이언트 가드를 우회할 수 있다.
- 세션이 실행 중인 메모리에서 완전히 숨겨질 수는 없다.
- 순수 UXP 설치 ID는 물리 하드웨어를 암호학적으로 증명하지 않는다.

따라서 핵심 서버 기능이나 가치가 큰 연산이 있다면 서버 API에서도 매 요청마다 제품 세션을 검증하는 구조가 가장 강하다. Premiere 내부에서 완전히 로컬로 수행되는 기능은 코드 서명, 난독화, 무결성 검사와 Hybrid 플러그인을 추가 검토할 수 있지만 유지보수 비용이 크게 증가한다.

---

## 21. 테스트 계획

### 21.1 단위 테스트

`deviceIdentity`:

- 기존 설치 ID가 있으면 재사용한다.
- 없으면 32바이트 난수 기반 43자 ID를 만든다.
- 두 번 생성한 ID가 같지 않다.
- 32자 미만의 손상 값은 재생성한다.

`secureStore`:

- 세션 저장·복원이 가능하다.
- 누락되거나 손상된 JSON은 `null` 처리한다.
- 토큰 삭제가 멱등적으로 동작한다.

`offlineDecision`:

- 72시간 안의 네트워크 실패를 허용한다.
- 72시간 이후 거부한다.
- 제품 만료일이 먼저면 만료일 이후 거부한다.
- 시스템 시간이 마지막 관측보다 5분 이상 뒤로 가면 거부한다.

`mapServerCode`:

- 모든 서버 오류 코드가 명시적인 UI 상태로 매핑된다.
- 알 수 없는 코드는 `SERVICE_ERROR`가 된다.

### 21.2 API 계약 테스트

- `claim` 요청 필드 이름과 형식
- `verify` 요청 필드 이름과 형식
- 성공 JSON 필수 필드
- 실패 JSON `code`, `message`
- 8초 타임아웃
- HTTP 오류와 네트워크 오류 분리
- 세션 토큰이 로그 문자열에 포함되지 않음

### 21.3 통합 시나리오

1. 권한이 없는 계정은 연결 실패
2. 시작일 전 계정은 연결 실패
3. 만료 계정은 연결 실패
4. 첫 번째 PC 연결 성공, 교체 0회
5. 두 번째 PC 연결 성공, 교체 0회
6. 세 번째 PC는 `DEVICE_LIMIT_REACHED`
7. 사이트에서 첫 PC 해제 후 세 번째 PC 연결, 교체 1회
8. 활성 PC에서 세션만 잃고 같은 설치 ID로 재연결, 교체 미차감
9. 최근 30일 다섯 번째 교체 성공
10. 여섯 번째 교체 실패
11. 관리자 교체 한도 초기화 후 다시 성공
12. 웹에서 현재 PC 해제 후 다음 검증에서 즉시 잠금
13. 인터넷 단절 후 72시간 이내 사용 가능
14. 72시간 경과 후 잠금
15. 오프라인 중 제품 만료일 도달 시 잠금
16. 서버가 `ENTITLEMENT_SUSPENDED`를 응답하면 오프라인 캐시가 남아 있어도 잠금
17. 시스템 시계 역행 감지 시 잠금
18. 플러그인 삭제·재설치 후 이전 PC를 웹에서 해제하는 흐름

### 21.4 실제 UXP QA

- Windows와 macOS 각각 시험
- Premiere 25.6 최소 버전과 최신 지원 버전 시험
- 도킹 폭 280px, 360px, 플로팅 패널 시험
- 네트워크 권한 승인·거부 시험
- 클립보드 권한 승인·거부 시험
- Premiere 재시작 후 세션 복원
- PC 절전·복귀 후 재검증
- 프록시, DNS 실패, 느린 네트워크, 서버 500 시험
- `.ccx` 업데이트 후 설치 ID와 세션 유지 확인

---

## 22. 개발·패키징·설치 순서

### 개발

1. Premiere Pro에서 Developer Mode 활성화
2. UXP Developer Tool 2.2 이상 설치
3. Premiere Quick Starter 또는 기존 플러그인 프로젝트 준비
4. Manifest v5와 `premierepro` 25.6 설정
5. 실제 개발 API 도메인을 네트워크 권한에 추가
6. 라이선스 모듈부터 구현하고 실제 기능 버튼에 가드 연결
7. UDT에서 Load·Reload하며 Console과 Network 오류 확인

### 패키징

1. 프로덕션 API 도메인 확인
2. 개발 로그에서 토큰 출력 제거
3. 플러그인 ID와 버전 확인
4. 불필요한 Manifest 권한 제거
5. UXP Developer Tool의 Package 기능으로 `.ccx` 생성
6. 깨끗한 PC 또는 사용자 프로필에서 설치 시험

### 설치

- 독립 배포: `.ccx` 더블클릭 후 Creative Cloud Desktop에서 설치
- Marketplace: Developer Distribution 포털의 플러그인 ID와 Manifest ID 일치 필요
- 설치 후 Premiere의 `Window > UXP Plugins`에서 패널 확인

---

## 23. 서버와 플러그인 배포 순서

다음 순서를 지킨다.

1. 사이트 계정 보안 보강
2. D1 마이그레이션 원격 적용
3. 서버 API와 사용자·관리자 UI 배포
4. 테스트 계정 권한 부여
5. API 계약 통합 테스트
6. 플러그인 개발 빌드 연결
7. Windows·macOS 실제 QA
8. 플러그인 버전과 최소 지원 Premiere 버전 확정
9. `.ccx` 패키징
10. 제한된 사용자 베타
11. 교체·해제 문의 대응 절차 확인
12. 정식 배포

플러그인을 먼저 배포하면 연결 API나 D1 테이블이 없어 모든 사용자가 잠기므로 서버를 항상 먼저 배포한다.

---

## 24. 운영과 고객지원

고객지원이 확인할 정보:

- 사이트 계정 이메일
- 제품 권한 상태와 만료일
- 활성 PC `n/2`
- 최근 30일 교체 `n/5`
- 기기명과 마지막 검증 시각
- 플러그인 버전, Premiere 버전, OS
- 오류 코드

받으면 안 되는 정보:

- 비밀번호
- 연결 코드 원문
- 세션 토큰 원문
- SecureStorage 파일
- 불필요한 하드웨어 일련번호

표준 처리:

- PC 고장: 관리자 화면에서 해당 기기 강제 해제
- 정상적인 잦은 교체: 사유 기록 후 교체 제한 초기화
- 플러그인 재설치: 웹에서 이전 설치 기기 해제 후 재연결
- 이용 기간 문제: 제품 권한 시작일·만료일·상태 수정
- `SESSION_EXPIRED`: 새 연결 코드 발급
- `DEVICE_REVOKED`: 사용자가 직접 해제했는지 관리자 감사 기록 확인

---

## 25. 서버 코드 위치

플러그인 구현 중 계약을 확인할 때 다음 서버 파일을 기준으로 한다.

```text
database/migrations/026_create_product_licensing.sql
database/migrations/027_add_product_entitlement_events.sql
database/migrations/028_add_product_pairing_codes.sql

functions/api/products/[productCode]/pairing/start.ts
functions/api/products/[productCode]/pairing/claim.ts
functions/api/products/[productCode]/pairing/verify.ts
functions/api/products/[productCode]/license.ts
functions/api/products/[productCode]/devices/[deviceId].ts

functions/services/productActivation.ts
functions/services/productLicenseVerification.ts
functions/services/productLicensing.ts
functions/services/productLicensingPolicy.ts

types/productLicensing.ts
```

`pairing/start`는 사이트 인증 전용이므로 플러그인이 호출하지 않는다. 플러그인이 직접 호출하는 엔드포인트는 `pairing/claim`과 `pairing/verify` 두 개다.

---

## 26. 완료 조건

아래 항목이 모두 충족되어야 플러그인 라이선스 구현 완료로 본다.

- [ ] 플러그인에 이메일·비밀번호 입력이 없다.
- [ ] 사이트에서 발급한 10분·1회용 코드로 연결된다.
- [ ] 설치 ID가 SecureStorage에 유지된다.
- [ ] 세션 토큰이 SecureStorage에만 저장된다.
- [ ] 첫 2대가 교체 횟수 없이 연결된다.
- [ ] 3번째 동시 PC가 차단된다.
- [ ] 기존 활성 PC 재연결은 교체 횟수를 쓰지 않는다.
- [ ] 새 PC 교체가 최근 30일 5회로 제한된다.
- [ ] 웹 기기 해제가 다음 검증에 반영된다.
- [ ] 시작일 전과 만료 후 기능이 잠긴다.
- [ ] 서버 명시 거부를 오프라인 모드로 우회하지 않는다.
- [ ] 순수 네트워크 실패만 72시간 오프라인 허용된다.
- [ ] 모든 유료 기능 진입점에 가드가 있다.
- [ ] 토큰과 연결 코드가 로그에 노출되지 않는다.
- [ ] Windows와 macOS에서 실제 QA했다.
- [ ] 프로덕션 Manifest가 정확한 HTTPS 도메인만 허용한다.
- [ ] `.ccx` 업데이트와 삭제·재설치 시나리오를 시험했다.

---

## 27. 구현 시 바로 결정해야 하는 값

플러그인 프로젝트를 시작할 때 아래 네 값만 확정하면 이 문서의 나머지 구조는 그대로 사용할 수 있다.

1. 실제 프로덕션 API 도메인
2. 최종 Adobe 플러그인 ID
3. 독립 `.ccx`만 배포할지 Marketplace도 사용할지
4. 기기 이름을 사용자가 수정할 수 있게 할지

권장 기본값은 단일 프로덕션 도메인, 고정된 플러그인 ID, 초기 독립 `.ccx` 배포, 사용자 편집 가능한 기기명이다.
