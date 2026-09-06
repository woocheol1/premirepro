# CEP 계정·라이선스 연결 구현 문서

작성일: 2026-08-29
대상: 현재 `TF agent` Premiere Pro CEP 플러그인

## 1. 구현 결과

현재 플러그인에 계정 연결과 제품 라이선스 인증을 받을 수 있는 전체 클라이언트·로컬 브리지 구조를 추가했다. Cloudflare Workers/D1은 아직 연결하지 않았으므로 기본 상태는 `BACKEND_UNCONFIGURED`이며, 이 상태에서는 기존 플러그인 기능을 잠그지 않는다.

`PREMIERE_UXP_PLUGIN_IMPLEMENTATION_GUIDE.md`의 보안 원칙과 상태 모델은 따르되, 이 저장소가 UXP가 아니라 `CSXS/manifest.xml` 기반 CEP 확장이므로 UXP 전용 `secureStorage`를 직접 사용하지 않았다. 대신 현재 플러그인의 인증된 localhost 브리지를 신뢰 경계로 사용하고 Windows DPAPI CurrentUser 저장소를 연결했다.

```text
Premiere CEP 설정 UI
  -> X-Premiere-Agent-Token을 붙인 127.0.0.1 요청
  -> bridge/server.js의 라이선스 라우터
  -> 라이선스 매니저
     |-- Windows DPAPI CurrentUser 보호 저장소
     `-- 향후 HTTPS 라이선스 API 어댑터
              `-- Cloudflare Workers + D1 (후속 연결)
```

중요한 결과는 다음과 같다.

- 설정에 `계정` 탭과 연결 코드/PC 이름 입력 화면을 추가했다.
- 연결, 온라인 재확인, 로컬 연결 해제, 계정 페이지, 웹 기기 관리 동작을 준비했다.
- 서버 미설정, 미연결, 온라인, 오프라인, 만료, 정지, 취소, 기기 한도, 시계 오류 등 상태를 명시적으로 분리했다.
- CEP 화면에는 세션 토큰, 기기 해시, 기기 ID를 반환하지 않는다.
- 연결 코드는 URL이 아니라 제한된 JSON POST 본문으로만 전달하고, 제출 뒤 입력창에서 지운다.
- Windows 세션 저장은 DPAPI CurrentUser로 암호화하며 평문 파일 대체 경로가 없다.
- Cloudflare가 없어도 모듈, API, 설정 UI, 테스트와 배포 복사 경로가 모두 준비되어 있다.

## 2. 현재 플러그인에 맞춘 구조 선택

가이드의 예시 구조는 UXP 플러그인을 전제로 한다. 현재 프로젝트는 CEP이므로 패널에서 직접 세션을 저장하거나 외부 인증 API를 호출하면 다음 문제가 생긴다.

- CEP `localStorage`와 일반 파일에 세션을 보관하면 보호 수준이 낮다.
- 패널 JavaScript까지 장기 세션이 전달되면 DOM, 콘솔, 오류 메시지, 플러그인 코드에서 노출될 범위가 넓어진다.
- 외부 API 요청과 오프라인 정책이 UI 코드에 섞이면 기존 대형 `client/index.js`의 결합도가 더 커진다.

그래서 현재 프로젝트에 이미 있는 localhost 브리지와 `X-Premiere-Agent-Token` 인증을 재사용했다. 라이선스 판단과 비밀값은 브리지 아래에만 존재하고, 패널에는 표시 가능한 공개 상태만 전달한다.

## 3. 파일별 구현 내용

### 3.1 브리지 도메인

| 파일 | 역할 |
| --- | --- |
| `bridge/license/license-state.js` | 공개 상태 상수, 서버 오류 코드 매핑, 기본 사용자 메시지 |
| `bridge/license/license-errors.js` | 설정·검증·API·네트워크·프로토콜·저장소 오류를 구분하고 메시지에서 비밀값 패턴 제거 |
| `bridge/license/license-config.js` | HTTPS 주소, 제한 시간, 응답 크기, 앱 버전, enforcement 플래그 검증 |
| `bridge/license/license-backend.js` | 미설정 백엔드와 향후 claim/verify HTTPS 클라이언트 |
| `bridge/license/license-store.js` | 메모리 테스트 저장소와 Windows DPAPI CurrentUser 보호 저장소 |
| `bridge/license/license-manager.js` | 연결, 검증, 오프라인 판정, 연결 해제, 공개 상태 투영 |
| `bridge/license/license-routes.js` | 라이선스 네 개 라우트와 16 KiB 요청 본문 제한 |
| `bridge/server.js` | 기존 localhost/origin/token 검증을 통과한 뒤 라이선스 라우터로 위임 |

### 3.2 CEP 패널

| 파일 | 역할 |
| --- | --- |
| `client/license-bridge-client.js` | 브리지 토큰 파일을 읽고 health check 후 요청하며, 브리지가 없으면 CEP Node `require`로 기존 브리지를 시작 |
| `client/license-settings.js` | 설정 화면 전용 상태 렌더링과 연결/재확인/해제 이벤트 처리 |
| `client/index.html` | `계정` 탭, 연결 코드/PC 이름, 상태 카드, 메타데이터, 웹 관리 버튼 |
| `client/index.js` | 설정이 열릴 때 `tf-agent:settings-opened` 이벤트 전달 |
| `client/styles.css` | 상태 색상, 좁은 패널 반응형 배치, 연결 상태별 필드 표시 계약 |
| `client/i18n.js` | 한국어·영어·일본어 계정/상태/작업 문구 |
| `DESIGN.md` | `.license-settings-*` 컴포넌트와 보안·상태 표현 규칙 |

`license-bridge-client.js`, `license-settings.js`, `index.js` 순서로 로드한다. 따라서 계정 컨트롤러가 시작될 때 브리지 클라이언트가 이미 존재한다.

## 4. 설정 화면 동작

설정 버튼을 누르면 기존 설정 서랍 안에 `설치 상태`, `기본 설정`, `계정`, `API 연결` 탭이 표시된다. `계정` 화면은 다음 흐름을 따른다.

1. 화면이 열리면 `GET /api/license/status`를 호출한다.
2. Cloudflare 미연결 상태에서는 `서버 준비 중`과 “기존 기능을 잠그지 않는다”는 안내를 보여준다.
3. 서버 연결 뒤 사용자가 사이트에서 발급한 일회성 코드를 입력하고 `현재 PC 연결`을 누른다.
4. 연결 중에는 충돌할 수 있는 버튼을 비활성화한다.
5. 응답 뒤 연결 코드 입력값을 성공/실패와 관계없이 지운다.
6. 연결되면 코드/PC 이름/연결 버튼은 숨기고, `지금 다시 확인`, `연결 해제`, 이용 만료, 마지막 확인, 오프라인 종료 시각을 보여준다.
7. 계정/기기 관리 URL이 설정되어 있을 때만 외부 관리 버튼을 보여준다.
8. 연결 해제는 로컬 세션만 제거한다. 서버 기기 취소는 웹 기기 관리에서 수행한다.

375px 실제 Chrome 렌더링에서도 입력과 버튼을 한 열로 쌓고 문구를 한국어 단위로 줄바꿈한다. 색상만으로 상태를 구분하지 않고 배지와 제목을 함께 표시한다.

## 5. localhost API 계약

모든 라우트는 기존 브리지와 동일하게 다음 조건을 먼저 통과해야 한다.

- 호스트가 `127.0.0.1` 또는 localhost 범위여야 한다.
- 허용된 origin 정책을 통과해야 한다.
- `X-Premiere-Agent-Token` 헤더가 일치해야 한다.

### `GET /api/license/status`

저장 상태를 공개 투영으로 반환한다.

```json
{
  "ok": true,
  "status": {
    "state": "BACKEND_UNCONFIGURED",
    "backendConfigured": false,
    "enforcementEnabled": false,
    "deviceName": "Windows Premiere PC",
    "expiresAt": null,
    "lastVerifiedAt": null,
    "offlineGraceEndsAt": null,
    "accountUrl": "",
    "deviceManagementUrl": "",
    "errorCode": "",
    "message": "라이선스 서버 연결을 준비 중입니다."
  }
}
```

### `POST /api/license/pair`

요청 본문은 최대 16 KiB이며 다음 형태다.

```json
{
  "pairingCode": "사이트에서 발급한 1회용 코드",
  "deviceName": "회사 편집실"
}
```

연결 코드는 6~256자, PC 이름은 공백 정규화 후 최대 80자로 검증한다. 서버 claim 성공 뒤 받은 세션은 DPAPI 저장소로 이동하며 응답에는 포함하지 않는다.

### `POST /api/license/verify`

브리지 저장소의 세션으로 서버 검증을 수행한다. 동시에 여러 번 호출되면 하나의 검증 Promise로 합쳐 중복 서버 호출을 막는다.

### `POST /api/license/disconnect`

세션을 idempotent하게 제거하되 설치 기기 해시는 유지한다. 같은 설치에서 다시 연결할 때 기기 정체성이 매번 새로 생기지 않도록 하기 위함이다.

## 6. 향후 서버 API 계약

HTTP 백엔드 어댑터는 다음 경로를 사용한다.

- `POST /api/products/premiere-plugin/pairing/claim`
- `POST /api/products/premiere-plugin/pairing/verify`

claim 요청에는 연결 코드, 설치별 기기 해시, 사용자가 정한 PC 이름, 플랫폼/OS 릴리스, 앱 버전이 들어간다. verify 요청에는 브리지 저장소의 세션 토큰만 들어간다.

서버 응답은 JSON이어야 하며 512 KiB를 넘을 수 없다. 기본 제한 시간은 8초다. HTTP 거부, 순수 네트워크 실패, 잘못된 JSON/계약은 서로 다른 오류로 처리한다. 오프라인 임시 허용은 오직 `LicenseNetworkError`일 때만 검토한다.

## 7. 설정 값

브리지는 다음 환경 변수를 읽는다.

| 환경 변수 | 설명 |
| --- | --- |
| `TF_LICENSE_API_BASE_URL` | 경로·쿼리·fragment가 없는 정확한 HTTPS origin |
| `TF_LICENSE_ACCOUNT_URL` | 선택적 HTTPS 계정 페이지 |
| `TF_LICENSE_DEVICES_URL` | 선택적 HTTPS 기기 관리 페이지 |
| `TF_LICENSE_REQUEST_TIMEOUT_MS` | 양수일 때 서버 제한 시간, 기본 8000ms |
| `TF_LICENSE_ENFORCEMENT` | 정확히 `1`이고 유효한 API origin도 있을 때만 활성화 |
| `TF_AGENT_VERSION` | 서버에 전달할 플러그인 버전, 기본 0.1.11 |
| `PREMIERE_AGENT_PORT` | 기존 localhost 브리지 포트, 기본 17456 |

관리자용 Cloudflare API 토큰은 어떤 환경 변수나 설정 UI에도 받지 않는다. 플러그인은 제품용 공개 HTTPS API만 사용한다.

## 8. DPAPI 저장 구조

Windows 저장 위치는 기존 브리지 데이터 루트 아래 `license-session.v1.json`이다. 일반적으로 `%APPDATA%\PremiereAgent` 아래에 생성된다.

디스크에 기록되는 외부 envelope는 다음 정보만 가진다.

```json
{
  "version": 1,
  "scope": "CurrentUser",
  "protectedValue": "DPAPI로 보호된 Base64 문자열"
}
```

보호 전 내부 레코드는 설치별 32바이트 랜덤 기기 해시를 43자 base64url로 인코딩한 값과 세션으로 구성된다. PowerShell의 `ProtectedData.Protect/Unprotect`를 `CurrentUser` 범위로 호출하며 평문 JSON은 stdin으로 전달한다. 명령행 인수, 로그, 오류 메시지에 넣지 않는다.

파일 쓰기는 같은 디렉터리의 임시 파일을 만든 뒤 rename하는 방식이다. 해독·스키마 검증 실패는 저장소 오류로 닫고 평문 저장으로 내려가지 않는다. 현재 macOS는 안전 저장소를 구현하지 않았으므로 실제 서버 rollout 전 Keychain 저장소를 추가해야 한다.

## 9. 상태와 오프라인 정책

| 상태 | 의미 |
| --- | --- |
| `BACKEND_UNCONFIGURED` | 서버 미연결 준비 상태, enforcement 해제 |
| `UNLINKED` | 서버는 준비됐지만 이 PC 세션 없음 |
| `ACTIVE_ONLINE` | 온라인 검증 완료 |
| `ACTIVE_OFFLINE` | 순수 네트워크 실패지만 grace/만료/시계 조건을 통과 |
| `ENTITLEMENT_REQUIRED`, `NOT_STARTED`, `EXPIRED`, `SUSPENDED` | 제품 권한 상태에 따른 차단 사유 |
| `REVOKED`, `DEVICE_LIMIT`, `REPLACEMENT_LIMIT`, `SESSION_EXPIRED` | 기기/세션 조치 필요 |
| `OFFLINE_EXPIRED`, `CLOCK_INVALID` | 온라인 재검증 필요 |
| `SECURE_STORAGE_UNAVAILABLE`, `SERVICE_ERROR` | 로컬 보안 저장소 또는 서비스 오류 |

오프라인 허용 조건은 모두 충족해야 한다.

- 저장된 세션이 있다.
- 이전 온라인 검증 시각과 오프라인 종료 시각이 있다.
- 현재 시각이 오프라인 종료와 entitlement 만료 중 더 이른 시각을 넘지 않는다.
- 마지막 관측 시각보다 5분을 초과해 시스템 시계가 뒤로 가지 않았다.
- 실패 원인이 서버의 JSON 거부나 프로토콜 오류가 아니라 순수 네트워크 오류다.

`AUTH_REQUIRED`, `DEVICE_REVOKED`, `SESSION_EXPIRED` 서버 응답은 로컬 세션도 제거한다.

## 10. 보안 경계와 금지 사항

- CEP에는 공개 상태만 반환한다.
- 세션 토큰, 기기 ID, 기기 해시를 DOM이나 i18n 문자열에 넣지 않는다.
- 연결 코드를 URL, query string, 로그에 넣지 않는다.
- 브리지 토큰은 `X-Premiere-Agent-Token` 헤더로만 전송한다.
- 서버 메시지는 500자로 제한하고 Bearer/장문 토큰 패턴을 제거한다.
- API origin은 정확한 HTTPS origin만 허용한다.
- 서버 주소가 잘못되거나 없으면 enforcement를 강제로 끈다.
- 현재 단계에서는 어떤 기존 기능도 라이선스 때문에 잠그지 않는다.

## 11. 테스트와 QA 증거

추가된 자동 테스트:

- `tests/license-state.test.js`
- `tests/license-backend.test.js`
- `tests/license-store.test.js`
- `tests/license-manager.test.js`
- `tests/license-routes.test.js`
- `tests/license-bridge-client.test.js`
- `tests/license-bridge-e2e.test.js`
- `tests/license-settings-ui.test.js`

라이선스 전용 Node 테스트는 40개가 통과했다. Windows DPAPI 실제 왕복 테스트는 디스크 파일에 sentinel과 `sessionToken` 문자열이 없음을 확인한다. 실제 브리지 E2E는 임시 포트와 임시 APPDATA에서 브리지를 시작해 인증 토큰 헤더로 `BACKEND_UNCONFIGURED` 공개 상태를 확인한다.

브라우저 QA는 실제 `client/index.html`, `client/styles.css`, `client/license-settings.js`를 Chrome에서 실행했다. 375x760과 760x900 화면에서 다음을 확인했다.

- 설정 서랍과 계정 탭 접근성 상태;
- 좁은 화면의 document/panel/card 가로 overflow 0;
- 서버 준비 상태의 연결 폼;
- 연결 코드 POST와 제출 후 입력값 제거;
- 연결 뒤 코드/PC명/연결 버튼만 숨고 재확인·해제 버튼은 유지;
- 온라인/오프라인 배지와 메타데이터;
- 계정/기기 관리 외부 URL 호출;
- 연결 해제 뒤 미연결 폼 복귀.

증거 파일은 `.omo/evidence/license-settings-20260829/`에 있다.

- `account-prepared-375.png`
- `account-online-760.png`
- `account-offline-760.png`
- `license-settings.visual.spec.js`
- `visual-qa-report.md`

## 12. 패키징 영향

`package-premiere-agent.ps1`은 `client`와 `bridge` 디렉터리를 재귀 복사한다. 따라서 새 `client/license-*.js`와 `bridge/license/` 파일은 기존 내부 패키지/오프라인 설치 입력에 자동으로 포함된다. 설치 형식, 번들 런타임, 모델, FFmpeg, Codex, release artifact 구조는 변경하지 않았다.

## 13. Cloudflare 연결 시 할 일

1. Trend Finder Worker에 claim/verify 엔드포인트와 D1 스키마/마이그레이션을 배포한다.
2. staging에서 위 요청/응답 계약과 서버 오류 코드를 contract test로 확인한다.
3. release 환경에 `TF_LICENSE_API_BASE_URL`, 계정 URL, 기기 관리 URL을 넣는다.
4. enforcement는 아직 `0`으로 두고 실제 계정 연결, 기기 제한, 취소, 만료, 오프라인, 시계 조작 시나리오를 E2E로 확인한다.
5. macOS를 배포할 경우 Keychain 저장소를 먼저 추가한다.
6. 모든 유료 기능 진입점에 공통 guard를 별도 변경으로 연결한다.
7. 마지막으로 검토된 release에서만 `TF_LICENSE_ENFORCEMENT=1`을 켠다.

Cloudflare 토큰이나 D1 관리자 자격 증명은 플러그인에 넣지 않는다. Worker/D1 배포 자격 증명은 배포 환경에만 존재해야 한다.

## 14. 현재 의도적으로 남긴 경계

- Cloudflare Worker와 D1은 아직 없다.
- 실제 제품 계정 로그인은 사이트에서 한다. 플러그인에는 이메일/비밀번호 로그인이 없다.
- macOS 보호 저장소는 아직 없다.
- 서버 측 기기 revoke는 웹 관리 작업이며 로컬 `disconnect`와 분리되어 있다.
- enforcement와 유료 기능 guard는 실제 서버 QA 뒤 별도 rollout한다.

이 경계들은 미완성 placeholder가 아니라, 서버 미연결 단계에서 기존 사용자를 잠그거나 비밀값을 플러그인에 넣지 않기 위한 의도적인 rollout 안전장치다.
