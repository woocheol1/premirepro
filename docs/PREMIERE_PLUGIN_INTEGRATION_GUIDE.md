# Premiere 플러그인 API 연동 개발 가이드

작성일: 2026-09-09. 대상: 별도 플러그인 프로젝트 구현 담당자.
웹 서버 소스 기준 계약이며, 실제 두 PC에서 플러그인 통합을 검증한 결과는 아니다.

## 구조와 역할

현재 설계 대상은 CEP 패널 + Node Bridge다. 실제 프로젝트의 CSXS/manifest.xml과 Bridge 진입점을 먼저 확인한다.
UXP 프로젝트라면 별도 저장 어댑터를 구현한다. CEP에서 UXP SecureStorage를 호출하지 않는다.

| 권장 모듈 | 책임 |
|---|---|
| http-backend | 고정 HTTPS claim/verify 요청, 응답 파싱 |
| device-identity | 설치 식별값 최초 생성 및 유지 |
| secure-store | Windows DPAPI CurrentUser / macOS Keychain 저장 |
| license-manager | 인증 상태·갱신·오프라인 기한·중복 요청 제어 |
| feature-guard | 실제 유료 작업 전 권한 검사 |
| 패널 controller | 코드 입력·상태 표시·웹 기기 관리 이동 |

모듈명은 권장안이며 외부 프로젝트에서 확인된 파일명이 아니다.
CEP → 인증된 localhost Bridge → HTTPS API → D1 순으로 연결한다.
Bridge는 loopback에만 바인딩하고 로컬 요청 인증을 적용한다.
패널에는 공개 상태만 전달한다. sessionToken·사이트 JWT·저장소 원문을 반환하지 않는다.

## 주소와 엔드포인트

API 기준: https://second.moducalc.com
웹 관리: https://second.moducalc.com/account?tab=devices
제품 코드: premiere-plugin. 판매 slug premiere-agent와 혼동하지 않는다.

| 메서드·경로 | 호출 주체 | 인증 |
|---|---|---|
| POST /api/products/premiere-plugin/pairing/start | 웹 | 사이트 Bearer JWT |
| POST /api/products/premiere-plugin/pairing/claim | Bridge | 본문 pairingCode |
| POST /api/products/premiere-plugin/pairing/verify | Bridge | 본문 sessionToken |
| GET /api/products/premiere-plugin/license | 웹 | 사이트 Bearer JWT |
| DELETE /api/products/premiere-plugin/devices/:deviceId | 웹 | 사이트 Bearer JWT |

플러그인에는 비밀번호·사이트 JWT·Cloudflare 토큰을 넣지 않는다.
현재 플러그인 sessionToken으로 PC를 원격 해제하는 API는 없다. “기기 관리”는 웹을 연다.
로컬 토큰 삭제는 서버의 PC 슬롯 해제가 아니다.

## 최초 연결

1. 웹 마이페이지에서 10분·1회용 코드를 생성한다.
2. Bridge가 OS 보안 저장소 쓰기 가능 여부를 먼저 확인한다.
3. 기존 설치 식별값을 읽는다. 없으면 암호학적 난수 32바이트를 생성해 안전하게 보관한다.
4. 코드·PC 이름을 패널에서 Bridge로 전달한다.
5. claim을 한 번 호출하고 성공 응답을 스키마로 검증한다.
6. 토큰·기기 ID·오프라인 기한 저장을 완료한 후 기능을 허용한다.

deviceHash는 32~256자이며 64자리 hex 난수를 권장한다.
업데이트·로그아웃·세션 만료 때 식별값을 삭제하지 않는다. 이메일·MAC 주소·사용자 폴더를 그대로 보내지 않는다.
OS 사용자별 설치 식별값은 물리 PC 전체 식별과 다르다. 재설치·OS 사용자 변경 시 식별 범위는 별도 결정해야 한다.

### claim 요청

```http
POST /api/products/premiere-plugin/pairing/claim
Content-Type: application/json

{
  "pairingCode": "<웹에서 발급한 코드>",
  "deviceHash": "<유지되는 64자리 식별값>",
  "deviceName": "편집실 PC",
  "platform": "Windows 11",
  "appVersion": "1.0.0"
}
```

deviceName 최대 120자, platform 최대 40자, appVersion 최대 40자 또는 null.
성공 HTTP 200의 형태:

```typescript
type ClaimSuccess = {
  success: true;
  data: {
    sessionToken: string;
    deviceId: string;
    offlineGraceEndsAt: string; // ISO UTC
    license: ProductLicenseSummary; // types/productLicensing.ts 원본 참조
  };
};
```

license에는 productCode, productName, status, startsAt, expiresAt, maxDevices, activeDevices,
replacementLimit, replacementsUsed, replacementWindowDays, offlineGraceHours, devices가 포함된다.
devices 각 항목은 id/name/platform/appVersion/activatedAt/lastSeenAt이다.
응답의 기한과 제한을 사용한다. “항상 72시간·2대”라고 클라이언트에서 새로 계산하지 않는다.

현재 claim은 활성화 전에 코드를 소비한다. 한도 초과 실패에도 새 코드가 필요하다.
타임아웃은 서버 성공 여부가 불명확하므로 claim을 자동 재시도하지 않는다.
웹 목록 확인 후 새 코드와 같은 deviceHash로 재연결한다.
이미 활성화된 deviceHash는 슬롯 추가 없이 세션을 교체하며 기존 토큰은 폐기한다.

## 실행 시 검증

```http
POST /api/products/premiere-plugin/pairing/verify
Content-Type: application/json

{ "sessionToken": "<보안 저장소 토큰>" }
```

```json
{
  "success": true,
  "data": {
    "valid": true,
    "deviceId": "<기기 ID>",
    "offlineGraceEndsAt": "2026-09-12T00:00:00.000Z",
    "expiresAt": null
  }
}
```

실행 시작·절전 복귀·온라인 복구 때 검증한다. 온라인 주기 갱신은 5~10분 간격을 초기 권장값으로 둔다.
이 주기는 현재 서버가 강제하는 값이 아니며 실제 부하에 맞춰 조정한다.
동시에 하나만 검증하고 세대 ID/취소 신호로 로그아웃 후 늦은 응답을 무시한다.
각 유료 작업은 Bridge에서 상태와 기한을 확인한다. UI 비활성화만으로 권한을 강제하지 않는다.

## Bridge HTTP 전송 예시

아래는 전송 경계 예시다. 실제 CEP 내장 Node가 fetch와 AbortSignal.timeout을 지원하는지 확인한다.
미지원 런타임은 node:https 또는 기존 클라이언트로 같은 계약을 구현한다.

```javascript
const BASE = 'https://second.moducalc.com';
async function postLicense(action, payload) {
  if (action !== 'claim' && action !== 'verify') {
    throw new TypeError('Unsupported license action');
  }
  const response = await fetch(BASE + '/api/products/premiere-plugin/pairing/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  const body = await response.json();
  return { status: response.status, body };
}
```

이 예시는 자동 재시도하지 않는다. 반환 body는 미검증 값이므로 성공/실패 스키마로 파싱한 후 상태 관리자에 전달한다.
운영 어댑터에는 스트림 누적 응답 크기 상한(예: 256KiB), TLS 검증, 취소, 고정 URL을 적용한다.
요청 코드·토큰·본문은 로그에 남기지 않는다. 상태 코드·소요 시간·오류 코드만 기록한다.
429, HTML 장애 응답, JSON 오류, 권한 거부를 구분한다. claim은 중복 실행과 자동 재시도를 막는다.

## 오류와 기능 잠금

기본 실패 형태: {"success":false,"code":"DEVICE_LIMIT_REACHED","message":"..."}.
웹 start의 일부 오류는 code가 없고 프록시 장애는 JSON이 아닐 수 있다.

| 결과 | 동작 |
|---|---|
| AUTH_REQUIRED (401) | 새 연결 코드 발급 |
| DEVICE_LIMIT_REACHED (403) | 웹 기존 PC 해제 → 새 코드 → 현재 PC 연결 |
| DEVICE_REPLACEMENT_LIMIT_REACHED (403) | 교체 한도·고객센터 안내 |
| DEVICE_REVOKED (403) | 토큰 삭제·기능 잠금·기기 관리 이동 |
| SESSION_EXPIRED (401) | 토큰 삭제·새 코드, 설치 식별값 유지 |
| ENTITLEMENT_REQUIRED / ENTITLEMENT_NOT_STARTED / ENTITLEMENT_EXPIRED / ENTITLEMENT_SUSPENDED / ENTITLEMENT_REVOKED (403) | 상태별 안내·기능 잠금 |
| INVALID_REQUEST (400) | 입력·버전 점검, 반복 요청 금지 |
| PRODUCT_UNAVAILABLE (503 + 명시적 code) | 기능 잠금 |
| 네트워크 불가 | 기존 정상 인증 기록과 기한이 유효할 때만 오프라인 허용 |
| 429·코드 없는 서버 장애 | 일시 장애로 표시. 재검증 간격 조절, 유예 허용 여부는 별도 장애 정책으로 정의 |
| 계약 불일치·저장 손상 | 최초 성공으로 간주하지 않으며 잠금 |

정상 상태는 ACTIVE_ONLINE, 네트워크 단절 중 기존 기한 내 상태는 ACTIVE_OFFLINE로 구분한다.
서버의 명시적 거부를 네트워크 오류로 처리해 유예를 허용하지 않는다.
검증 실패 시 offlineGraceEndsAt을 연장하지 않는다. expiresAt도 넘기지 않는다.
시계 역행은 온라인 재검증을 요구한다. 로컬 저장·시간만으로 강한 위변조 방지는 보장되지 않는다.
현재 서버에는 서명된 오프라인 라이선스 계약이 없다. 강한 오프라인 강제가 필요하면 서버 서명 설계가 추가되어야 한다.

## PC 교체 흐름

A/B 연결 상태에서 C 등록은 거부된다. 웹에서 A를 선택해 확인 후 해제한다.
서버는 A의 기기 및 모든 세션을 폐기한다. 새 코드를 발급해 C에 입력하면 B/C가 연결된다.
A는 다음 온라인 verify에서 DEVICE_REVOKED를 받는다.
오프라인 A가 즉시 종료되는 구조는 아니다. 기존 유예 내 사용 가능성이 있다.
로컬 “로그아웃”이 서버 슬롯을 비우지 않는다는 점을 사용자에게 명확히 안내한다.
현재 30일 5회 교체 정책을 유지한다. 최초 두 활성화는 교체로 계산하지 않는다.
동시 활성 PC 2대는 동시 실행 1대 제한과 다르다. 현재 별도의 실행 잠금은 제공하지 않는다.

## 통합 테스트와 출시 기준

- 테스트 계정·이용권을 준비한다. 운영 회원의 연결을 테스트로 해제하지 않는다.
- 실제 PC A/B 연결 후 이름·플랫폼·연결일·2/2 표시 확인.
- C 등록 거부 시 A/B 유지 확인.
- A 해제 → C 등록 → A 온라인 인증 거부 → B 정상 사용 확인.
- 같은 PC 재실행·업데이트·로그아웃 후 식별값 유지 확인.
- 코드 재사용·만료·한도 초과·교체 한도·권한 회수·시작 전·만료 검증.
- 네트워크 단절·기한 경계·절전 복귀·시계 역행 검증.
- 취소 후 늦은 응답·동시 등록·서버 성공 후 저장 실패 검증.
- 패널을 우회한 유료 Bridge 작업에도 기능 잠금이 적용되는지 확인.
- 작업 중 해제되면 안전하게 작업을 중단·보존하도록 정책 정의. 프로젝트 파일 손실 금지.
- 테스트 기록에 플러그인 버전, OS, 서버 배포 ID와 결과를 기록.
- 테스트 계정 통합 후 판매 빌드의 기능 강제를 켠다. 개발용 “서버 미설정이면 무조건 허용” fallback을 남기지 않는다.

## 구현 원본과 참고

- types/productLicensing.ts: 응답 타입과 전체 오류 코드
- functions/api/products/[productCode]/pairing/{start,claim,verify}.ts
- functions/services/productActivation.ts: 슬롯/교체/재연결
- functions/services/productLicenseVerification.ts: 세션 검증·기한
- functions/services/productLicensing.ts: 목록·소유권·기기 해제
- [기존 API 계약](PREMIERE_PLUGIN_LICENSE_API.md)
- [공식 서비스 정책 조사](2026-09-09-device-activation-research.md)

위 경로는 이 웹 저장소 기준이다. 외부 플러그인 구현은 별도이며 이 문서 작성만으로 통합 완료가 되지 않는다.
