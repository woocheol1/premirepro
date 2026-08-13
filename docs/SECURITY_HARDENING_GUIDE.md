# TF agent 플러그인 보안 강화 설계 및 실행 가이드

문서 상태: 구현 전 기준 설계서  
대상 제품: TF agent for Adobe Premiere Pro  
현재 플랫폼: Windows 우선, Adobe CEP 기반  
기준 버전: `0.1.10`  
최종 갱신일: 2026-08-11

## 1. 문서 목적

이 문서는 TF agent를 설치한 사용자가 플러그인 파일을 열람·복사·변조하거나, 가짜 설치기와 업데이트를 배포하거나, 저장된 API 키와 유료 기능을 탈취하는 위험을 줄이기 위한 전체 보안 계획이다.

보안 목표는 “사용자 PC에 배포된 코드를 누구도 볼 수 없게 만드는 것”이 아니다. CEP, UXP, 네이티브 플러그인을 포함해 사용자 장치에서 실행되는 코드는 충분한 시간과 기술을 가진 공격자가 분석할 수 있다. 따라서 목표는 다음과 같이 정의한다.

1. 소스 분석과 단순 복제 비용을 높인다.
2. 변조된 설치기와 업데이트가 정상 제품으로 신뢰되지 않게 한다.
3. 변조된 플러그인이 핵심 서비스와 유료 기능을 사용하지 못하게 한다.
4. 제작사 비밀키는 사용자 PC에 절대 배포하지 않는다.
5. 사용자가 입력한 외부 서비스 API 키는 평문으로 저장하지 않는다.
6. CEP 화면이 침해되어도 운영체제와 Premiere에 미치는 영향을 제한한다.
7. 보안 문제가 발생했을 때 영향을 탐지하고 인증서·버전·세션을 폐기할 수 있게 한다.

이 문서는 구현팀, 배포 담당자, 서버 개발자, QA 담당자와 향후 보안 검토자가 함께 사용하는 기준 문서다.

## 2. 핵심 결론

현재 구조는 기능 개발에는 편리하지만 상용 보안 배포 구조로는 부족하다. 설치 후 핵심 HTML·JavaScript·ExtendScript가 사용자 프로필 아래에 원본 형태로 배치되고, CEP Node.js와 mixed-context가 활성화되며, 운영 설치 과정에서도 디버그 모드를 켠다. API 키 일부는 CEP `localStorage`에 평문 JSON으로 저장된다. 공개 설치기는 Authenticode 서명이 없다.

가장 중요한 개선은 난독화가 아니라 신뢰 경계를 바꾸는 것이다.

```text
현재

CEP HTML/JavaScript
  ├─ API 키 보관
  ├─ 파일 접근
  ├─ 프로세스 실행
  ├─ 핵심 로직
  └─ Premiere ExtendScript 호출

목표

CEP/UXP UI
  │ 제한된 화면·사용자 입력·Premiere 어댑터
  │ 인증된 요청
  ▼
서명된 TF agent 로컬 서비스
  ├─ DPAPI 자격증명 보관
  ├─ 허용 목록 기반 파일/프로세스 작업
  ├─ 설치 파일 무결성 검사
  ├─ 라이선스 세션 관리
  └─ 서버와 통신
  │
  ▼
TF agent 서버
  ├─ 계정·구매·구독·장치 권한
  ├─ 제작사 비밀키
  ├─ 핵심 독점 로직
  ├─ 짧은 수명 권한 토큰
  └─ 버전 차단·폐기·감사
```

난독화, 압축, 파일명 변경은 보조 수단이다. 실제 보호는 코드 서명, 서버 권한 검증, 비밀 분리, 로컬 서비스의 최소 권한, 무결성 검사와 안전한 업데이트에서 나온다.

## 3. 현재 상태에서 확인된 근거

### 3.1 설치와 코드 노출

- [`CSXS/manifest.xml`](../CSXS/manifest.xml)은 패널 진입점을 `client/index.html`, 호스트 스크립트를 `host/index.jsx`로 직접 지정한다.
- [`package-premiere-agent.ps1`](../package-premiere-agent.ps1)은 `client`, `host/index.jsx`, `CSXS/manifest.xml`을 패키지에 복사한다.
- [`installer/TF-agent.iss`](../installer/TF-agent.iss)은 전체 패키지를 `{localappdata}\TFAgent\installer\payload`에 재귀적으로 저장한다.
- [`install-premiere-agent.ps1`](../install-premiere-agent.ps1)은 패키지 파일을 `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent`로 복사한다.
- 핵심 [`client/index.js`](../client/index.js)는 번들 최소화나 식별자 축소가 적용되지 않은 대형 원본 JavaScript다.
- 핵심 [`host/index.jsx`](../host/index.jsx) 역시 Premiere 조작 함수와 공개 호출 표면을 원본 형태로 포함한다.

결과적으로 설치 권한을 가진 사용자, 같은 Windows 계정으로 실행되는 프로그램, 사용자 프로필을 읽을 수 있는 악성코드는 제품 로직을 읽고 복사할 수 있다.

### 3.2 디버그 모드와 권한

- [`CSXS/manifest.xml`](../CSXS/manifest.xml)은 두 패널에서 `--enable-nodejs`와 `--mixed-context`를 사용한다.
- [`install-premiere-agent.ps1`](../install-premiere-agent.ps1)은 `HKCU\Software\Adobe\CSXS.*`에 `PlayerDebugMode=1`을 쓴다.
- [`client/index.js`](../client/index.js), [`client/codex-adapter.js`](../client/codex-adapter.js), [`client/tts-provider-api.js`](../client/tts-provider-api.js)는 `child_process`로 실행 파일과 PowerShell, CMD, Python, FFmpeg 등을 실행한다.

Node 통합이 반드시 취약점이라는 의미는 아니다. 다만 렌더러에 스크립트 삽입이나 파일 변조가 발생하면 일반 웹 패널보다 피해 범위가 훨씬 커진다.

### 3.3 자격증명

- [`client/tts-credential-settings.js`](../client/tts-credential-settings.js)은 Typecast와 ElevenLabs 키를 `premiereAgent.ttsApiKeys`라는 `localStorage` 항목에 JSON으로 저장한다.
- [`client/index.js`](../client/index.js)은 Pexels, Unsplash, Pixabay 키를 `premiereAgent.mediaApiKeys`라는 `localStorage` 항목에 저장한다.
- TTS 키는 실행 중 `process.env`에도 반영된다.

CEP 화면이나 사용자 프로필에 접근할 수 있는 동일 사용자 공격자는 이 값을 읽을 수 있다. 입력 필드가 `type=password`인 것은 화면 표시만 가릴 뿐 저장 보안과 관계없다.

### 3.4 설치기와 업데이트 신뢰

2026-08-11 기준 `dist/release`의 다음 파일은 Windows Authenticode 검사 결과 `NotSigned`다.

- `TF-agent-0.1.10-setup.exe`
- `TF-agent-0.1.10-update.exe`

[`runtime-common.ps1`](../runtime-common.ps1)은 개별 다운로드 파일의 SHA-256 검증 기능을 제공하지만, 공개 설치기 자체의 제작자 신원과 전체 payload의 진위는 코드 서명으로 보장되지 않는다. 해시만 같은 다운로드 채널에서 제공하면 공격자가 파일과 해시를 함께 교체할 수 있으므로 독립적인 서명이 필요하다.

### 3.5 현재 구조의 긍정적인 요소

다음 요소는 유지·확장할 가치가 있다.

- 공개 배포물을 설치기 중심으로 제한하는 저장소 정책
- 런타임 다운로드의 SHA-256 확인 기능
- bridge 토큰 비교에 `crypto.timingSafeEqual` 사용
- 로그와 오류 메시지에서 API 키 형태를 제거하는 redaction 로직
- 자동 편집 호스트 작업의 식별자·해시·사전 검증 구조
- 패키지 생성 시 테스트, 캐시, 로그와 개발 폴더를 제외하려는 검증 스크립트

다만 이러한 요소는 설치기 서명, 안전한 키 저장과 실행 권한 격리를 대신하지 않는다.

## 4. 위협 모델

### 4.1 보호할 자산

| 자산 | 예 | 요구되는 보호 |
|---|---|---|
| 제작사 비밀 | 서버 API 키, 서명 개인키, 결제 webhook 비밀 | 사용자 장치에 배포 금지 |
| 사용자 비밀 | Typecast, ElevenLabs, 미디어 검색 API 키 | 평문 저장 금지, 최소 노출 |
| 독점 로직 | 자동 편집 규칙, 프롬프트, 품질 알고리즘 | 서버 또는 네이티브 경계로 이동 |
| 라이선스 권한 | 구독 상태, 영구 구매, 기능 등급 | 서버 서명·만료·폐기 가능 |
| 업데이트 채널 | 설치기, manifest, runtime URL | 서명·해시·rollback 방지 |
| Premiere 프로젝트 | 시퀀스, 미디어, 자막, 편집 상태 | 명시적 작업·검증·복구 가능 |
| 사용자 파일 시스템 | 라이브러리 폴더, 임시 파일, 출력물 | 경로 제한·최소 권한 |
| 브랜드 신뢰 | DNAL/TF agent 명의의 설치기 | 신뢰 가능한 코드 서명 |

### 4.2 고려할 공격자

1. 설치 파일을 입수한 일반 사용자: 압축 해제, 코드 복사, 기능 조건 제거를 시도한다.
2. JavaScript/CEP 개발자: 호출 흐름, 라이선스 조건, 호스트 API를 분석하고 수정한다.
3. 같은 Windows 사용자 권한의 악성코드: 설치 폴더, localStorage, 로그와 임시 파일을 읽거나 바꾼다.
4. 배포 채널 공격자: 다운로드 파일, 업데이트 manifest 또는 DNS/호스팅 계정을 바꾼다.
5. 라이선스 공유 사용자: 계정·토큰·오프라인 파일을 여러 장치에서 재사용한다.
6. 네트워크 공격자: TLS가 없거나 검증이 약한 요청을 가로채거나 재생한다.
7. 악성 프로젝트/미디어 제공자: 파일명, 메타데이터, SVG, 자막, JSON 등 입력을 이용해 경로 이탈이나 렌더러 삽입을 시도한다.
8. 내부자 또는 빌드 환경 침해자: 서명키, CI 비밀, 배포 계정을 오용한다.

### 4.3 보장하지 못하는 범위

- 관리자 또는 커널 권한을 획득한 공격자로부터 동일 장치의 모든 데이터를 보호하는 것
- 사용자 장치에서 실행되는 모든 코드를 영구적으로 역공학 불가능하게 만드는 것
- 화면 녹화, 결과물 복사, 정상 기능을 이용한 수동 재현을 방지하는 것
- 사용자가 직접 발급한 제3자 API 키를 해당 제공자 계정 자체의 침해로부터 보호하는 것
- 오프라인 영구 라이선스를 완전한 복제 방지 상태로 만드는 것

보안 설계와 사용자 약관은 이 한계를 숨기지 않아야 한다.

## 5. 보안 목표와 출시 차단 조건

### 5.1 필수 보안 목표

| ID | 목표 | 출시 차단 여부 |
|---|---|---|
| SEC-01 | 공개 설치기가 신뢰 가능한 Authenticode 인증서로 서명되고 타임스탬프됨 | 차단 |
| SEC-02 | 운영 설치가 `PlayerDebugMode`를 활성화하지 않음 | 차단 |
| SEC-03 | 제작사 비밀키가 설치기·플러그인·로그·저장소에 없음 | 차단 |
| SEC-04 | 사용자 API 키가 CEP localStorage에 평문 저장되지 않음 | 차단 |
| SEC-05 | 자동 업데이트를 제공한다면 metadata가 공개키 서명되고 payload 해시가 검증됨. 미구현 상태에서는 자동 업데이트 게시 자체를 금지 | 조건부 차단 |
| SEC-06 | 프로덕션 payload에 테스트·캐시·probe·source map·개발 문서가 없음 | 차단 |
| SEC-07 | 임의 명령/임의 경로를 실행하는 IPC API가 없음 | 차단 |
| SEC-08 | 서버 기반/라이선스 기능을 제공한다면 권한 토큰이 짧은 수명, 대상·버전·권한 범위를 포함함. Phase 3 전에는 해당 기능 비활성화 | 조건부 차단 |
| SEC-09 | 유료 원격 기능을 제공한다면 변조된 핵심 파일에서 권한 세션과 민감 작업이 거부됨. 미구현 상태에서는 해당 유료 기능 공개 금지 | 조건부 차단 |
| SEC-10 | 인증서·토큰·버전을 폐기할 운영 절차가 있음 | 차단 |

### 5.2 보조 목표

- 프로덕션 JavaScript 번들링, 최소화와 선택적 난독화
- UXP 또는 UXP Hybrid로 단계적 이전
- Windows 외 플랫폼의 Keychain/비밀 저장소 지원
- 인증된 보안 이벤트와 개인정보 최소화 telemetry
- 재현 가능한 빌드와 SBOM

## 6. 목표 아키텍처

### 6.1 구성 요소 책임

#### A. CEP/UXP UI

허용되는 책임:

- 화면 렌더링과 입력 검증
- Premiere에서 현재 선택·시퀀스 상태 조회
- 제한된 호스트 작업 요청
- 로컬 서비스에 구조화된 작업 요청
- 결과와 오류 표시

금지되는 책임:

- 제작사 비밀 보관
- 라이선스 최종 판정
- 결제 상태 판정
- 장기 API 키 평문 보관
- 업데이트 서명의 최종 신뢰 판정
- 임의 shell 문자열 실행
- 독점 알고리즘 전체 포함

#### B. TF agent 로컬 보안 서비스

권장 구현은 서명된 Windows x64 네이티브 실행 파일 또는 self-contained .NET 서비스다. Windows 서비스처럼 시스템 권한으로 상시 실행할 필요는 없다. 로그인한 사용자 권한으로 필요할 때 시작하고 권한을 최소화한다.

책임:

- 현재 사용자 DPAPI로 자격증명 암호화·복호화
- 제3자 API 요청 대행
- 설치 manifest와 핵심 파일 무결성 검사
- 서버 로그인과 권한 토큰 갱신
- 허용 목록 기반 FFmpeg/Python/파일 작업
- 업데이트 서명과 버전 정책 확인
- 로컬 감사 이벤트 생성

금지:

- 임의 명령 문자열 실행
- 임의 URL 다운로드
- 요청자가 지정한 모든 경로 읽기·쓰기
- 관리자 권한 자동 상승
- 서버 개인키 또는 제작사 공용 API 비밀 포함

#### C. TF agent 서버

책임:

- 계정과 Adobe/자체 구매 권한 확인
- 구독·환불·장치 등록 상태 관리
- 짧은 수명의 기능 권한 토큰 발급
- 제작사 비밀을 이용한 외부 API 호출
- 핵심 독점 처리 수행
- 최소 지원 버전, 차단 버전, 인증서 폐기 상태 배포
- 비정상 사용 속도 제한과 감사

### 6.2 IPC 선택

Windows에서는 localhost HTTP보다 사용자 ACL이 적용된 Named Pipe를 우선 권장한다. Named Pipe DACL은 사용자·그룹 같은 보안 principal을 허용하는 장치이지 특정 executable을 식별하는 장치가 아니다. 따라서 “필요한 프로세스만 ACL로 허용한다”는 표현을 사용하지 않는다.

권장 조건:

- 파이프 이름에 예측 불가능한 설치 식별자를 포함한다.
- DACL은 현재 로그인 사용자 SID, LocalSystem 등 실제로 필요한 최소 principal에만 허용한다.
- 원격 pipe client를 비활성화하고 로컬 세션만 허용한다.
- 최초 연결에서 아래에 정의한 nonce 기반 challenge-response를 수행한다.
- 설치별 비밀은 DPAPI CurrentUser로 보관한다.
- 모든 요청에 `requestId`, `protocolVersion`, `operation`, `sequence`, `timestamp`, `nonce`를 넣는다.
- 응답은 요청 ID에 묶고 크기와 처리 시간을 제한한다.
- 재사용 nonce와 만료된 요청을 거부한다.
- 클라이언트가 보내는 경로와 명령은 서버의 허용 목록과 스키마로 다시 검증한다.

프로토콜 v1 기준:

1. 서비스가 32byte `serviceNonce`와 session ID를 보낸다.
2. 클라이언트가 32byte `clientNonce`를 생성한다.
3. 양측은 DPAPI CurrentUser로 보호된 설치별 256bit 비밀을 읽는다.
4. 클라이언트는 `HMAC-SHA-256(secret, protocolVersion || sessionId || serviceNonce || clientNonce || "client")`를 보낸다.
5. 서비스는 MAC을 constant-time으로 검증한 뒤 `"service"` label의 MAC을 반환하여 서비스도 비밀 보유를 증명한다.
6. 세션 키는 `HKDF-SHA-256(secret, serviceNonce || clientNonce, "TF-agent IPC v1")`로 파생한다.
7. 이후 요청은 증가하는 64bit sequence, canonical payload bytes와 HMAC을 포함한다. sequence 재사용·역행, 60초보다 오래된 handshake와 크기 초과 요청은 거부한다.
8. 서비스 재시작 시 세션과 replay cache를 폐기한다. 설치 비밀 회전 시 기존 세션도 폐기한다.

JSON canonicalization과 byte encoding은 IPC 구현 규격에서 고정하며, 구현 초기에는 length-prefixed UTF-8 JSON과 RFC 8785 canonical JSON을 사용한다. Named Pipe 서버가 client PID를 얻을 수 있더라도 executable 경로/서명 확인은 별도의 보조 신호로만 사용한다. PID 재사용과 권한 문제를 고려하여 이것을 주 인증 수단으로 삼지 않는다.

주의: DPAPI CurrentUser 공유 비밀은 동일 사용자로 실행되는 악성코드나 패치된 CEP를 구분하지 못한다. IPC 인증은 우발적·교차 사용자 오용과 단순 재생을 막는 계층이다. 유료 권한의 최종 보호는 서버 서명, 장치 키 proof-of-possession과 서버 측 실행에 둔다.

### 6.3 권장 요청 형태

```json
{
  "protocolVersion": 1,
  "requestId": "uuid",
  "operation": "tts.generate",
  "issuedAt": "2026-08-11T12:00:00Z",
  "nonce": "base64url-random",
  "payload": {
    "provider": "elevenlabs",
    "voiceId": "allowed-identifier",
    "text": "bounded text",
    "outputHandle": "service-issued-handle"
  }
}
```

다음 형태는 금지한다.

```json
{
  "operation": "run",
  "command": "powershell.exe",
  "arguments": "사용자 제공 문자열"
}
```

작업 이름은 고정된 enum이어야 하며 각 작업별 JSON Schema와 크기 제한을 가져야 한다.

## 7. 코드와 지식재산 보호

### 7.1 프로덕션 전용 빌드

현재 소스 폴더를 그대로 복사하는 패키징 대신 다음 파이프라인을 만든다.

```text
source
  -> lint/test
  -> production bundle
  -> minify/mangle
  -> 선택적 난독화
  -> 금지 파일 검사
  -> 파일 hash manifest 생성
  -> payload 서명
  -> installer 생성
  -> Authenticode 서명·타임스탬프
  -> 깨끗한 VM 설치·실행 검증
  -> dist/release 게시
```

프로덕션 출력에는 다음을 포함하지 않는다.

- `tests`, `harnesses`, `tmp`, `.git`, `.codegraph`, `.gstack`, `.omo`
- `node_modules` 전체와 개발 의존성
- `*.map`, 원본 TypeScript, 테스트 fixture
- QA 캡처, 디버그 로그, 샘플 비밀
- 내부 계획 문서와 배포 자격증명
- `after-effects-backup`
- 개발용 probe와 CLI 설치 흔적

### 7.2 최소화와 난독화

권장 적용 순서:

1. 모듈 번들링으로 파일 관계를 단순화한다.
2. dead-code elimination을 적용한다.
3. 주석과 디버그 문자열을 제거한다.
4. 지역 변수와 내부 함수명을 mangle한다.
5. 선택된 독점 로직에만 문자열 테이블·control-flow 난독화를 적용한다.
6. CEP 대상 Chromium과 ES 문법 호환성을 고정한다.
7. source map은 CI 비공개 artifact로만 보관한다.

주의 사항:

- `host/index.jsx`는 ExtendScript 엔진 호환성 때문에 일반 최신 JavaScript 번들러 결과를 그대로 사용할 수 없다.
- CSInterface에서 문자열 이름으로 호출하는 호스트 함수는 이름 변경에서 제외한다.
- DOM ID, i18n 키, 저장소 migration 키, Premiere 속성 이름은 안정적으로 유지한다.
- 과도한 control-flow 난독화는 패널 시작 시간과 디버깅 가능성을 크게 악화시킬 수 있다.
- 난독화 결과에도 비밀키를 넣어서는 안 된다.

### 7.3 독점 로직 이동 기준

다음 중 하나에 해당하면 클라이언트 난독화가 아니라 서버/로컬 서비스 이동 대상으로 본다.

- 복제되면 제품 경쟁력이 직접 훼손되는 알고리즘
- 라이선스 없이 실행되면 금전 피해가 발생하는 기능
- 제작사 결제 API 또는 공용 유료 API를 호출하는 기능
- 프롬프트 자체가 핵심 자산인 기능
- 변조 시 프로젝트 데이터 손상 위험이 큰 기능

## 8. 설치기, 패키지와 코드 서명

### 8.1 Windows Authenticode

공개되는 모든 PE 실행 파일에 신뢰 가능한 코드 서명 인증서를 사용한다.

대상:

- `TF-agent-<version>-setup.exe`
- 로컬 보안 서비스 실행 파일과 DLL
- updater 또는 launcher가 별도 존재하는 경우 해당 파일
- 포함된 자체 네이티브 addon

요구 사항:

- SHA-256 digest 사용
- RFC 3161 타임스탬프 사용
- CI는 서명 후 `signtool verify /pa /all /v` 또는 동등한 검증 실행
- PowerShell `Get-AuthenticodeSignature` 결과가 `Valid`가 아니면 배포 실패
- 서명 인증서 subject와 thumbprint를 허용 목록으로 확인
- 개인키는 저장소, 환경 파일, 설치 payload에 두지 않음
- 가능하면 HSM 또는 관리형 원격 서명 서비스 사용
- 인증서 만료·교체·폐기 runbook 유지

빌드 인터페이스를 다음처럼 명시적으로 추가한다.

```powershell
.\build-windows-installer.ps1 `
  -Release `
  -SigningMode CertificateStore `
  -CertificateThumbprint '<CI secret/reference>' `
  -ExpectedPublisher 'CN=<approved publisher>' `
  -TimestampUrl 'https://<approved-rfc3161-service>'
```

- `-Release`에서는 `SigningMode=None`, 빈 publisher, 빈 timestamp URL을 거부한다.
- PFX 암호나 private key를 command line 인자로 받지 않는다. 인증서 저장소, HSM 또는 관리형 원격 서명 provider의 key reference만 받는다.
- `CertificateStore`, `AzureTrustedSigning` 등 provider별 adapter를 분리하되, 모든 mode는 동일한 sign/verify 계약을 구현한다.
- 예상 publisher는 release configuration에 두고, private key와 분리한다.
- thumbprint 하나를 영구 정책으로 고정하지 않는다. 동일 publisher의 현재·다음 인증서와 유효 기간을 가진 승인 key 목록으로 rollover한다.

서명 순서:

1. 로컬 보안 서비스, helper EXE와 자체 DLL을 각각 서명·검증한다.
2. Inno Setup의 `SignTool` 설정과 `SignedUninstaller=yes`를 사용해 생성되는 uninstaller도 서명한다.
3. 모든 내부 PE 서명이 유효한 staging payload로 installer를 컴파일한다.
4. 최종 setup EXE에 서명하고 RFC 3161 타임스탬프를 적용한다.
5. setup EXE와 깨끗한 VM에 설치된 모든 자체 PE를 다시 열거해 signature, publisher와 timestamp를 검증한다.
6. 하나라도 `Valid`가 아니면 release artifact를 만들지 않는다.

[`build-windows-installer.ps1`](../build-windows-installer.ps1)은 설치기 생성 후 서명 단계와 fail-closed 검증을 추가해야 한다. 개발 빌드에서만 명시적 `-SkipSigning`을 허용하고, `dist/release` 대상에서는 이 옵션을 거부한다.

### 8.2 CEP ZXP 서명

Adobe CEP는 `ZXPSignCmd`를 이용한 ZXP 패키징·서명을 제공한다. ZXP 서명은 패키지 출처와 설치 전후 변경 여부 확인에 유용하지만, ZIP 기반 payload의 코드 열람을 막지는 못한다.

정책:

- 운영 CEP 배포는 서명된 ZXP 또는 Adobe가 지원하는 설치 흐름을 사용한다.
- 단순 폴더 복사와 `PlayerDebugMode=1`은 개발 전용으로 제한한다.
- timestamp를 포함한다.
- 대상 Premiere/CEP 버전별 설치 검증을 수행한다.
- 서명 호환 문제가 발생해도 운영 사용자에게 debug mode 활성화를 영구 해결책으로 제공하지 않는다.

Phase 0의 첫 번째 기술 결정은 “디버그 모드 없이 실제 지원 Premiere 버전에서 로드되는 운영 CEP 설치 경로”를 확정하는 것이다. 기본 후보는 다음 순서로 검증한다.

1. Windows에서 `ZXPSignCmd`로 certificate와 timestamp가 포함된 ZXP를 생성한다.
2. Adobe Marketplace 또는 대상 환경에서 검증된 UPIA/Adobe 지원 설치 흐름으로 설치한다.
3. Inno installer가 필요하면 raw CEP 폴더를 복사하지 않고 검증된 Adobe 설치 흐름을 호출하는 bootstrap 역할만 맡긴다.
4. 설치 후 `PlayerDebugMode`가 없거나 `0`인 새 Windows 사용자에서 Premiere를 시작하고 패널 로드와 Node 의존 기능을 시험한다.
5. ZXP signature, 설치 결과, 지원 Premiere/CEP 버전과 installer 로그를 증거로 보관한다.

ZXP/UPIA 호환성 검증이 끝나기 전에 `PlayerDebugMode`만 제거해서는 안 된다. 반대로 debug mode 없이는 로드할 수 없는 raw-copy installer를 운영판으로 공개해서도 안 된다. 검증된 설치 경로를 확정하지 못하면 Phase 0은 실패이며 공개 출시를 중단한다.

### 8.3 공개 artifact 정책

기본 공개 배포물은 저장소 정책에 따라 다음 하나로 제한한다.

```text
dist/release/TF-agent-<version>-setup.exe
```

오프라인 런타임이 필요하면 별도 `optional-runtime-pack`을 만들며, 플러그인 원본 폴더나 raw payload zip을 사용자에게 배포하지 않는다. 설치기 안의 payload가 추출 가능하다는 사실은 인정하되, 불필요하게 원본을 별도 산출물로 제공하지 않는다.

업그레이드는 동일 Inno `AppId`와 version comparison을 사용하는 서명된 setup installer가 담당한다. 별도의 `-update.exe`가 setup과 동일 payload·동일 동작이라면 생성하지 않는다. 이 정책을 적용할 때 [`README.md`](../README.md), [`docs/DISTRIBUTION_GUIDE.md`](DISTRIBUTION_GUIDE.md), [`docs/INSTALL-MANUAL-KO.md`](INSTALL-MANUAL-KO.md), 관련 harness와 artifact 테스트도 함께 바꾼다.

## 9. 안전한 업데이트 설계

### 9.1 서명된 update manifest

업데이트 서버는 RFC 8785 JSON Canonicalization Scheme으로 canonicalize한 UTF-8 manifest bytes와 분리된 Ed25519 서명을 제공한다. 숫자와 Unicode 표현을 포함한 canonicalization test vector를 구현 언어별로 공유한다.

검증기는 canonicalization 전에 strict I-JSON 입력만 받아야 한다. duplicate member name, lone surrogate/잘못된 Unicode, NaN·Infinity, RFC 8785로 상호 운용할 수 없는 숫자 범위와 trailing data를 거부한다. signature 검증용 object와 실제 업데이트에 사용하는 object는 동일한 strict parser가 만든 동일 object여야 하며, 검증 후 다른 parser로 원문을 다시 해석하지 않는다.

```json
{
  "schemaVersion": 1,
  "keyId": "release-2026-01",
  "channel": "stable",
  "version": "0.2.0",
  "minimumSupportedVersion": "0.1.10",
  "publishedAt": "2026-08-11T00:00:00Z",
  "artifact": {
    "url": "https://download.example.com/TF-agent-0.2.0-setup.exe",
    "sha256": "hex",
    "size": 12345678,
    "authenticodePublisher": "expected subject"
  },
  "blockedVersions": [],
  "releaseNotesUrl": "https://example.com/releases/0.2.0"
}
```

분리된 signature envelope:

```json
{
  "schemaVersion": 1,
  "algorithm": "Ed25519",
  "keyId": "release-2026-01",
  "signatureEncoding": "base64url-nopad",
  "signature": "base64url-signature"
}
```

서명 규격:

- Ed25519를 기본 알고리즘으로 고정하고 algorithm confusion을 허용하지 않음
- 서명 대상은 BOM 없는 UTF-8 RFC 8785 canonical manifest bytes 정확히 하나
- envelope의 `keyId`와 manifest의 `keyId`가 동일해야 함
- signature는 padding 없는 base64url로 고정
- manifest 서명 개인키는 오프라인 또는 관리형 KMS/HSM에 보관
- 검증 공개키는 서명된 로컬 서비스에 포함
- JSON schema와 필드 type을 검증하되 artifact URL을 사용하기 전에 signature부터 확인

키 회전:

1. 로컬 서비스에는 장기 root 공개키와 승인된 release 공개키 집합을 포함한다.
2. 새 release 공개키는 기존 신뢰 release key 또는 오프라인 root key가 서명한 `key-transition` 문서로만 추가한다.
3. transition 문서는 새 `keyId`, algorithm, 공개키 bytes, `notBefore`, `notAfter`, 용도와 이전 key ID를 포함한다.
4. 일반 update manifest가 임의 공개키를 전달하거나 key ID만으로 신뢰를 만들 수 없다.
5. key 폐기는 root key가 서명한 revocation 문서와 새 로컬 서비스 release를 함께 사용한다.
6. root private key는 일상 release signing과 분리해 오프라인 보관한다.
7. root key 침해는 정상 온라인 rotation으로 해결할 수 없는 최상위 사고로 취급하고 별도 복구 설치기와 사용자 공지가 필요하다.

### 9.2 업데이트 검증 순서

1. HTTPS로 manifest와 서명을 내려받는다.
2. 내장 공개키로 manifest 서명을 검증한다.
3. schema, channel, 시간과 version monotonicity를 확인한다.
4. 허용된 HTTPS host인지 확인한다.
5. 임시 파일에 다운로드하고 크기 제한을 확인한다.
6. SHA-256이 manifest와 일치하는지 확인한다.
7. Authenticode가 유효하고 예상 publisher인지 확인한다.
8. 현재 버전보다 낮은 rollback 설치를 기본 거부한다.
9. 검증이 모두 끝난 후에만 실행한다.
10. 설치 실패 시 이전 버전을 보존하거나 원자적으로 복구한다.

URL, 해시 또는 publisher 하나라도 다르면 “경고 후 계속”이 아니라 실패해야 한다.

### 9.3 런타임 다운로드

[`runtime-common.ps1`](../runtime-common.ps1)의 SHA-256 검증을 유지하면서 다음을 추가한다.

- runtime manifest 자체에 디지털 서명 적용
- 허용 host 목록
- HTTPS redirect의 최종 host 재검증
- 최대 다운로드 크기
- 부분 다운로드 파일의 안전한 이름과 ACL
- 압축 해제 시 path traversal와 symlink 거부
- 실행 파일 Authenticode 또는 공급자 signature 확인 가능 시 추가 검증
- 오래된 runtime과 CVE 대응을 위한 최소/차단 버전 정책

## 10. 자격증명과 비밀 관리

### 10.1 비밀 분류

| 종류 | 저장 위치 | 클라이언트 전달 |
|---|---|---|
| 코드 서명 개인키 | HSM/관리형 서명 서비스 | 금지 |
| update manifest 개인키 | KMS/HSM/오프라인 서명 환경 | 금지 |
| 제작사 외부 API 키 | TF agent 서버 비밀 저장소 | 금지 |
| 결제/webhook 비밀 | 서버 비밀 저장소 | 금지 |
| 사용자 Typecast/ElevenLabs 키 | 로컬 서비스 DPAPI CurrentUser | 평문 반환 금지 |
| 사용자 미디어 API 키 | 로컬 서비스 DPAPI CurrentUser | 평문 반환 금지 |
| 로그인 refresh token | OS 보안 저장소, 가능하면 서버 세션 | CEP localStorage 금지 |
| 짧은 access token | 로컬 서비스 메모리/보호 저장소 | 필요한 범위에서만 |

### 10.2 Windows DPAPI 사용 기준

- CurrentUser 범위로 `CryptProtectData`/`CryptUnprotectData`를 사용한다.
- `CRYPTPROTECT_LOCAL_MACHINE`은 같은 PC의 다른 사용자도 복호화 가능하므로 사용자 API 키에는 사용하지 않는다.
- 암호문 파일 ACL을 현재 사용자 SID로 제한한다.
- 파일에는 schema version, key ID, 생성·갱신 시각만 평문 metadata로 둔다.
- optional entropy를 사용한다면 entropy 자체를 같은 위치에 평문 저장하지 않는다.
- 복호화된 키는 요청 직전에만 메모리에 두고 로그·예외·telemetry에 넣지 않는다.
- 키 삭제 시 암호문과 파생 캐시를 함께 제거한다.
- Windows 프로필 이전이나 재설치로 복호화가 실패하면 재입력을 요청하고 실패 원인을 명확히 표시한다.

### 10.3 외부 API 호출 대행

CEP가 키를 받아 직접 HTTP 요청하지 않는다. 다음과 같이 로컬 서비스에 의미 기반 요청을 보낸다.

- `media.search`
- `tts.listVoices`
- `tts.testCredential`
- `tts.generate`

로컬 서비스가 암호화 저장소에서 키를 읽고 provider allowlist, TLS, timeout, 응답 크기와 content type을 확인한다. CEP에는 필요한 응답 필드만 반환한다.

### 10.4 로그 redaction

기존 redaction 패턴을 유지하면서 다음을 보장한다.

- Authorization, Cookie, API key, access/refresh token 제거
- URL query의 `token`, `key`, `signature` 제거
- 요청 body 전체 로깅 금지
- 사용자 자막·프롬프트·파일 경로는 기본적으로 telemetry 제외
- 오류 응답 body는 길이 제한 후 allowlist 필드만 보관
- crash dump에 복호화 키가 포함되지 않도록 민감 작업 프로세스 분리
- 테스트에 sentinel 비밀을 넣어 모든 로그·예외·repr에서 누출되지 않는지 확인

### 10.5 기존 localStorage 자격증명 마이그레이션

마이그레이션은 provider 단위의 versioned transaction으로 수행한다. 모든 키를 한 번에 옮기거나, 저장 성공을 확인하기 전에 legacy 값을 지우지 않는다.

provider별 순서:

1. migration schema version과 해당 provider 완료 marker를 확인한다.
2. 완료되지 않았다면 legacy localStorage에서 값을 한 번 읽는다.
3. 값이 없으면 해당 provider를 `no-legacy-value`로 완료 처리한다.
4. 값이 있으면 인증된 IPC로 `credential.importLegacy`를 호출한다. 요청에 평문 키 외에 provider, migration version과 idempotency ID를 포함한다.
5. 서비스는 provider 형식과 크기를 확인하고 DPAPI CurrentUser로 암호화한 뒤 임시 파일에 쓰고 flush한다.
6. 서비스는 암호문을 다시 읽어 복호화·동등성을 검증하고 원자적으로 최종 파일로 이동한다.
7. 서비스는 평문이 아닌 credential ID, provider, 저장 version과 성공 상태만 반환한다.
8. CEP는 성공 응답을 받은 해당 provider의 legacy 필드만 제거한다. 다른 provider 값은 유지한다.
9. TTS provider라면 `process.env.TYPECAST_API_KEY` 또는 `ELEVENLABS_API_KEY`의 대응 값을 즉시 삭제한다.
10. 모든 provider가 성공 또는 값 없음 상태일 때만 전체 migration version을 완료 처리한다.

실패 처리:

- IPC 연결, DPAPI 저장, verify 또는 atomic rename 중 실패하면 legacy 값을 유지하고 다음 시작 때 같은 idempotency ID로 재시도한다.
- 서비스는 같은 idempotency ID를 중복 저장하지 않는다.
- 새 저장소와 legacy 값이 동시에 있으면 새 저장소의 credential ID를 우선하되, 값 충돌을 사용자에게 알려 덮어쓰기·유지 결정을 받는다.
- migration 도중 강제 종료되어도 둘 중 적어도 하나의 사용 가능한 사본이 남아야 한다.
- migration 완료 후 CEP에 키 평문을 다시 반환하지 않는다.
- cleanup release를 정하기 전까지 migration reader는 유지하되 legacy writer는 즉시 제거한다.

필수 장애 주입 테스트는 legacy read 전후, 서비스 write 전후, DPAPI verify 전후, ACK 전후, provider field 삭제 전후와 environment 삭제 전후의 강제 종료를 포함한다.

## 11. 인증과 라이선스

### 11.1 서버가 최종 권한을 판정

클라이언트 코드의 boolean, 파일, registry 값만으로 유료 기능을 활성화하면 안 된다. 서버가 다음 정보를 기준으로 권한을 판정한다.

- 계정 ID
- 제품과 plan
- 구매·구독·환불 상태
- 허용 기능 목록
- 등록 장치 수
- 클라이언트 최소 버전
- 위험 또는 폐기 상태

### 11.2 토큰 설계

권장 access token 특성:

- 5~30분 수준의 짧은 만료
- `iss`, `aud`, `sub`, `iat`, `exp`, `jti` 포함
- 제품·기능 scope 포함
- 클라이언트/설치 instance ID 포함 가능
- 서버 공개키로 검증 가능한 서명
- 재발급에는 보호된 refresh 세션 사용
- 서버에서 `jti` 또는 세션을 폐기할 수 있음
- 로그에는 전체 토큰을 남기지 않고 해시 prefix만 기록

### 11.3 장치 등록

- 무작위 install instance key pair를 로컬 서비스에서 생성한다.
- 개인키는 non-exportable OS 저장소 또는 DPAPI로 보호한다.
- 서버에는 공개키와 사용자 친화적 장치 이름만 등록한다.
- 하드웨어 fingerprint만으로 사용자를 고정하지 않는다.
- 장치 교체·분실 시 사용자가 직접 해제할 수 있게 한다.
- 비정상적으로 많은 등록과 빠른 지역 이동은 차단보다 추가 인증 신호로 우선 사용한다.

### 11.4 오프라인 사용

완전한 오프라인 영구 라이선스는 복제 방지가 어렵다. 필요한 경우 다음의 제한된 lease를 사용한다.

- 서버가 서명한 3~7일 만료 권한 파일
- 계정, 제품, 기능, 설치 공개키, 발급·만료 시각 포함
- 로컬 서비스가 공개키로 검증
- 마지막 정상 서버 시간과 rollback 징후를 보호 저장
- 만료 전 사용자에게 명확히 안내
- 네트워크 복구 후 자동 갱신
- 장기간 완전 오프라인 고객은 별도 기업 계약과 수동 서명 정책 적용

최초 로그인과 장치 등록은 온라인 상태에서 완료해야 한다. lease 발급·갱신 시 서버는 nonce에 대한 장치 개인키 서명을 확인하고, lease의 `devicePublicKeyHash`가 현재 등록 공개키와 정확히 일치하도록 한다. 로컬 서비스도 사용할 때마다 일치 여부를 검사한다.

| 상태 | 판정 | 기능 동작 | 사용자 메시지 |
|---|---|---|---|
| `online-valid` | 서버 권한과 장치 proof 정상 | 허용 scope 전체 | 정상, 만료 임박 시에만 갱신 상태 표시 |
| `offline-valid` | 네트워크 없음, 서명 lease 유효 | lease scope 기능 허용 | 오프라인 사용 중과 남은 기간 표시 |
| `offline-nearing-expiry` | 만료 24시간 이내 | 기존 작업 허용, 새 장기 작업 전 경고 | 연결하여 갱신하도록 지속적이되 방해하지 않는 안내 |
| `offline-expired` | lease 만료 | 로컬 무료 기능과 결과 열람은 유지, 서버/유료 실행만 차단 | 재연결 필요와 데이터가 삭제되지 않음을 표시 |
| `clock-rollback-suspected` | 보호된 마지막 서버 시간보다 로컬 시간이 허용 오차 이상 과거 | 유료 실행 일시 차단, 프로젝트 열람·복구는 유지 | 자동 시간 설정과 온라인 재검증 안내 |
| `revoked-at-last-check` | 마지막 온라인 응답에서 계정/장치 폐기 | 유료 실행 차단, 로그아웃·지원 경로 제공 | 폐기 이유를 노출 가능한 범위에서 표시 |
| `server-outage-with-valid-lease` | 서버 장애, lease 유효 | offline-valid와 동일 | 서버 장애와 남은 lease 표시 |
| `server-outage-without-lease` | 최초 사용 또는 lease 없음 | 무료 기능만 허용 | 장애 복구 후 인증 필요 안내 |

시간 rollback 기본 허용 오차는 5분으로 시작하고 실제 지원 데이터를 보고 조정한다. 마지막 정상 서버 시간, lease ID와 마지막 monotonic 관찰 상태는 DPAPI로 보호하고 rollback 의심만으로 사용자 프로젝트나 자격증명을 삭제하지 않는다. 재설치·프로필 초기화로 보호 상태가 사라지면 새 장치 등록 또는 온라인 재인증을 요구한다.

오프라인 동안 서버는 즉시 폐기를 전달할 수 없다. 따라서 lease 최대 기간이 최악의 폐기 지연 시간이다. 이 한계를 약관과 기업 정책에 반영한다.

## 12. CEP 렌더러와 웹 보안

### 12.1 Node.js와 mixed-context 축소

최종 목표는 [`CSXS/manifest.xml`](../CSXS/manifest.xml)의 `--enable-nodejs`와 `--mixed-context`를 제거하거나, 최소한 외부 데이터를 표시하는 주 패널에서 분리하는 것이다.

단계적 이전:

1. `child_process` 호출 목록을 작성한다.
2. 각 호출을 의미 기반 로컬 서비스 작업으로 대체한다.
3. 직접 `fs` 읽기·쓰기를 파일 핸들 기반 서비스 API로 대체한다.
4. 키와 네트워크 provider 호출을 서비스로 옮긴다.
5. Node 의존 기능이 없는 화면에서 Node 통합을 제거한다.
6. 전체 회귀 검증 후 mixed-context를 제거한다.

기존 기능이 Node에 의존하므로 manifest 플래그를 먼저 지우면 안 된다. 기능별 이동과 검증 후 제거해야 한다.

### 12.2 CSP와 외부 콘텐츠

프로덕션 HTML에 가능한 범위의 Content Security Policy를 적용한다.

- 기본 `default-src 'self'`
- script는 패키지 내부 파일만 허용
- `eval`, 동적 `Function`, 원격 script 금지
- connect 대상은 필요한 provider/로컬 서비스 allowlist로 제한
- image/media 대상도 실제 요구 host만 허용
- object/embed 금지
- frame이 필요하지 않으면 frame 금지

CEP Chromium의 실제 CSP 지원 범위를 대상 Premiere 버전별로 확인해야 한다. 지원하지 않는 지시문이 있더라도 코드 레벨 allowlist를 별도로 유지한다.

### 12.3 DOM 안전

- 외부 문자열은 기본적으로 `textContent`로 표시한다.
- `innerHTML`은 상수 template 또는 검증된 sanitizer 결과에만 사용한다.
- SVG는 script, event attribute, external reference, `foreignObject`, 위험 URL을 제거한다.
- AI/검색 API가 반환한 URL은 `https`, host allowlist, 길이 제한을 검사한다.
- 파일명과 자막 텍스트를 HTML, CSS selector, shell 문자열에 직접 삽입하지 않는다.
- `window.open`, shell open, explorer open 대상도 scheme·경로를 검증한다.

### 12.4 네트워크 요청

- TLS 인증서 오류를 무시하지 않는다.
- HTTP를 허용하지 않는다.
- redirect 횟수와 최종 host를 제한한다.
- 요청 timeout, 응답 최대 크기와 content type을 검사한다.
- JSON parsing 전에 크기를 제한한다.
- 다운로드 파일은 임시 위치에 저장 후 검증하고 원자적으로 이동한다.
- 재시도는 idempotent 작업에서만 제한적으로 사용한다.
- provider 오류 body를 그대로 사용자나 로그에 노출하지 않는다.

## 13. 파일 시스템과 프로세스 실행

### 13.1 경로 검증

모든 파일 작업은 다음 순서를 따른다.

1. 입력 경로를 절대 경로로 정규화한다.
2. 허용 root를 절대 경로로 정규화한다.
3. 대상이 허용 root 자신 또는 하위인지 case-insensitive 비교한다.
4. `..`, alternate data stream, device path, UNC, symlink/junction을 고려한다.
5. 쓰기 전 부모와 최종 대상의 reparse point 정책을 확인한다.
6. 기존 파일 덮어쓰기 정책을 명시한다.
7. 임시 파일을 같은 볼륨에 만들고 원자적으로 rename한다.

사용자가 선택한 라이브러리 폴더는 읽기 허용 root가 될 수 있지만 실행 허용 root가 되어서는 안 된다.

### 13.2 프로세스 허용 목록

허용 가능한 실행 파일 예:

- 설치 관리자가 검증한 FFmpeg
- 관리 런타임의 정확한 Python/Node 경로
- 서명된 TF agent helper
- 사용자 요청으로 위치를 여는 `explorer.exe`

각 실행은 다음을 고정한다.

- 검증된 절대 실행 파일 경로
- 배열 형태의 인자
- 명시적 working directory
- 최소 환경 변수
- 숨김 창 여부
- timeout과 취소
- stdout/stderr 최대 크기
- 허용 exit code

금지:

- 사용자 입력을 포함한 `cmd.exe /c` 문자열
- 사용자 입력을 포함한 `powershell -Command` 문자열
- PATH 탐색에 의존하는 중요 실행
- 다운로드한 파일을 검증 없이 실행
- 관리자 권한으로 미디어 처리

레거시 CLI 호환 때문에 shell wrapper가 필요한 경우 사용자 입력을 shell 문법으로 조합하지 않고, 고정된 executable과 인자 파일 또는 stdin protocol로 교체한다.

### 13.3 임시 파일

- `%LOCALAPPDATA%\TFAgent\tmp\<session-id>`처럼 제품 전용 root 사용
- 예측 불가능한 이름과 현재 사용자 ACL 사용
- 비밀이 든 request 파일은 가능한 한 사용하지 않음
- 필요 시 DPAPI 암호화 또는 제한 ACL과 짧은 수명 적용
- 정상 종료와 다음 시작 시 만료 파일 정리
- 삭제 실패 파일에는 비밀을 남기지 않음
- 설치 폴더 안에 개발용 `tmp`가 남지 않도록 패키지 검사

## 14. Premiere 호스트 경계

### 14.1 공개 호스트 함수

[`host/index.jsx`](../host/index.jsx)의 `TFPremiere` 공개 함수는 사실상 Premiere 편집 권한 API다. 다음 원칙을 적용한다.

- 공개 함수 이름과 입력 schema 목록을 문서화한다.
- 범용 `eval` 또는 임의 함수 이름 dispatch를 제공하지 않는다.
- 숫자는 finite/range 검사한다.
- 트랙·시퀀스·클립 ID는 실행 직전 다시 해석한다.
- 파일 작업은 허용 extension과 path를 확인한다.
- 파괴적 작업은 preview/preflight와 명시적 사용자 확인을 거친다.
- 자동 편집은 기존 transaction hash, stale snapshot, linked media와 collision 검증을 유지한다.
- 작업 실패 시 일부 적용 상태와 복구 방법을 반환한다.
- 호스트 오류에 프로젝트의 민감한 전체 내용을 포함하지 않는다.

### 14.2 AI 출력은 명령이 아니라 비신뢰 데이터

Codex 또는 다른 모델이 생성한 결과는 신뢰하지 않는다.

- JSON Schema로 구조와 허용 작업을 검증한다.
- 모델이 shell, URL, 파일 경로, JSX 함수명을 직접 지정하지 못하게 한다.
- 최대 작업 수와 범위를 제한한다.
- 현재 sequence fingerprint와 대상 identity를 재검증한다.
- 사용자 preview와 적용 단계를 분리한다.
- 같은 plan의 중복 실행을 막는다.
- 모델 출력 문자열을 코드로 평가하지 않는다.

## 15. 서버 보안

클라이언트 강화만 하고 서버가 약하면 유료 기능과 사용자 정보가 보호되지 않는다.

필수 항목:

- TLS만 허용하고 HSTS 적용
- 계정 비밀번호를 직접 다룬다면 검증된 identity provider와 MFA 지원
- access/refresh token 분리와 rotation
- 결제 webhook signature 검증과 replay 방지
- 사용자·장치·IP·기능 단위 rate limit
- tenant/user authorization을 모든 객체 조회에서 재검증
- SQL/NoSQL injection 방지와 parameterized query
- 제작사 비밀을 KMS/secret manager에 저장
- 환경별 dev/staging/prod 계정과 키 분리
- 관리 콘솔에 강한 MFA, 최소 권한과 감사 로그
- 개인정보 보존 기간과 삭제 절차
- 백업 암호화와 복구 훈련
- dependency/SAST/secret scan과 보안 업데이트 정책
- incident response 연락망과 침해 통지 판단 절차

## 16. 무결성 검사와 변조 대응

### 16.1 파일 manifest

프로덕션 빌드 시 다음 파일의 상대 경로, 크기와 SHA-256을 생성한다.

- `CSXS/manifest.xml`
- 모든 실행되는 client JS/HTML/CSS
- `host/index.jsx`
- bundled library
- 로컬 서비스와 helper binary
- runtime contract 파일

manifest는 build system의 개인키로 서명한다. 공개키는 서명된 로컬 서비스에 포함한다.

### 16.2 검사 시점

- 설치 완료 직후
- 로컬 서비스 시작 시
- 유료 기능 세션 발급 전
- 업데이트 적용 전후
- 사용자가 “설치 복구”를 실행할 때

### 16.3 변조 발견 시 동작

- 유료 서버 토큰 발급 또는 민감 작업을 거부한다.
- Premiere 프로젝트를 자동 수정하지 않는다.
- 사용자에게 손상된 상대 파일과 공식 재설치 경로를 알려준다.
- 비밀이나 전체 로컬 경로가 없는 진단 코드만 생성한다.
- 자동으로 사용자 파일을 삭제하지 않는다.
- 공식 서명 설치기로 복구할 수 있게 한다.

로컬 무결성 검사는 공격 비용을 높이지만 완전한 DRM은 아니다. 공격자가 UI와 서비스 모두를 교체할 수 있기 때문이다. 서버는 장치 공개키, 세션, 버전과 위험 신호를 별도로 확인해야 한다.

## 17. 빌드와 공급망 보안

### 17.1 CI 원칙

- 보호된 branch와 리뷰 승인 후에만 release workflow 실행
- release 빌드 환경을 일회성으로 생성
- 의존성 lockfile과 해시 고정
- 서명 비밀을 일반 build job에 노출하지 않음
- build job과 signing job 분리
- artifact provenance와 SBOM 생성
- 빌드 로그에서 비밀 redaction
- release artifact의 SHA-256과 서명 결과 보관
- 동일 source revision에서 재현 가능한 부분을 최대화

### 17.2 의존성

- Node/Python 패키지의 production allowlist 유지
- 개발 dependency는 payload에 포함하지 않음
- install script에서 무제한 latest 버전 설치 금지
- runtime lock에 버전, URL, 해시, 라이선스와 출처 기록
- 자동 취약점 스캔 결과를 검토하되 무조건적인 자동 major upgrade는 금지
- FFmpeg, 모델, wheel과 runtime의 재배포 라이선스 확인

### 17.3 서명키 운영

- 개인키를 Git, `.env`, CI plain variable, 개발자 PC 파일로 보관하지 않음
- 최소 인원만 release 서명 권한 보유
- 서명 요청에 release SHA, version, artifact hash 기록
- production과 test 인증서 분리
- 키 교체와 폐기 훈련
- 서명 이상 사용에 대한 알림

## 18. Telemetry, 개인정보와 탐지

수집 목적이 명확하지 않은 telemetry는 추가하지 않는다. 필요한 경우 사용자에게 고지하고 최소한으로 수집한다.

권장 이벤트:

- 익명화된 설치·업데이트 성공/실패 코드
- 서명/무결성 검증 실패 코드
- 로그인·토큰 갱신 결과 코드
- 장치 등록·해제
- 기능별 성공/실패와 버전
- 비정상적인 요청 속도

수집 금지 또는 기본 제외:

- 프로젝트명과 전체 파일 경로
- 자막/프롬프트/대본 원문
- API 키와 토큰
- 사용자 미디어 내용
- 명시적 동의 없는 음성·이미지
- 필요 이상의 IP 원본 장기 보관

보안 이벤트에는 correlation ID를 사용하고, 사용자 지원용 진단 bundle은 생성 전에 민감 정보 검사를 거친다.

## 19. 단계별 구현 계획

### Phase 0: 긴급 배포 차단선

목표: 현재 구조를 유지하면서 가장 큰 공개 배포 위험을 먼저 차단한다.

Phase 0의 단일 권위 build/sign/install 순서는 다음과 같다. 다른 절의 서명 설명은 이 순서를 보충하며 충돌 시 이 순서가 우선한다.

1. 고정 source revision에서 테스트를 통과한다.
2. 로컬 서비스/helper EXE·DLL 같은 내부 PE를 먼저 Authenticode 서명·검증한다.
3. 서명된 내부 PE와 production web/JSX만으로 immutable CEP payload를 만든다.
4. CEP payload를 수정하지 않은 상태에서 ZXP를 만들고 certificate와 timestamp로 서명한다.
5. `ZXPSignCmd -verify`와 대상 Adobe 설치 도구의 검증으로 ZXP를 확인한다.
6. 검증된 ZXP bytes를 변경하지 않고 Inno bootstrap payload에 넣는다.
7. Inno를 `SignedUninstaller=yes`와 승인 SignTool 설정으로 컴파일하여 uninstaller를 서명한다.
8. 최종 setup EXE를 Authenticode 서명·타임스탬프한다.
9. setup signature와 embedded ZXP hash를 검증한다.
10. clean VM에 설치한 뒤 설치된 자체 PE signature, ZXP/CEP 설치 증거, 파일 inventory와 panel load를 검증한다.

어떤 signed artifact도 서명 이후 수정·재압축·주입하지 않는다. 변경이 필요하면 영향을 받는 artifact와 모든 외부 container를 새로 만들고 안쪽부터 다시 서명한다.

변경 대상:

- [`build-windows-installer.ps1`](../build-windows-installer.ps1)
- [`installer/TF-agent.iss`](../installer/TF-agent.iss)
- [`install-premiere-agent.ps1`](../install-premiere-agent.ps1)
- [`package-premiere-agent.ps1`](../package-premiere-agent.ps1)
- [`verify-premiere-agent-package.ps1`](../verify-premiere-agent-package.ps1)
- [`CSXS/manifest.xml`](../CSXS/manifest.xml)
- [`README.md`](../README.md)
- [`docs/DISTRIBUTION_GUIDE.md`](DISTRIBUTION_GUIDE.md)
- [`docs/INSTALL-MANUAL-KO.md`](INSTALL-MANUAL-KO.md)
- installer artifact를 검증하는 tests와 harnesses
- 신규 ZXP packaging/signing script와 certificate configuration

작업:

1. 운영/개발 설치 옵션 분리
2. 지원 Premiere/CEP matrix에서 `ZXPSignCmd` + Adobe 지원 설치 흐름을 검증하고 선택 기록 작성
3. Inno bootstrap이 raw-copy 대신 검증된 signed CEP 설치를 수행하도록 변경
4. 운영 설치의 `PlayerDebugMode` 설정 제거
5. 공개 release artifact와 생성 uninstaller를 포함한 모든 자체 PE Authenticode 서명·검증
6. package 금지 파일 목록 강화
7. `tmp`, probe, source map, 개발 문서, 테스트 dependency 검출 시 실패
8. setup과 동일한 duplicate update EXE 생성 제거 및 관련 문서·테스트 갱신
9. release 출력은 정책상 setup installer 하나로 정리
10. 깨끗한 Windows VM에서 설치·패널 로드·업그레이드·제거 검증

완료 조건:

- `Get-AuthenticodeSignature`가 `Valid`
- clean VM의 새 사용자에서 Premiere가 패널을 로드
- 운영 설치 후 `PlayerDebugMode`를 새로 만들거나 변경하지 않음
- 설치 폴더에 금지 파일이 0개
- 설치·제거·재설치가 모두 성공
- signed ZXP/Adobe 설치 경로와 target matrix evidence가 보관됨
- 자동 업데이트 서명 기능이 없다면 업데이트 endpoint와 UI가 비활성화됨

### Phase 1: 자격증명 보호

변경 대상:

- [`client/tts-credential-settings.js`](../client/tts-credential-settings.js)
- [`client/index.js`](../client/index.js)
- [`client/tts-provider-api.js`](../client/tts-provider-api.js)
- 신규 `security-service` 또는 `desktop-service` 모듈
- 설치·제거 스크립트

작업:

1. CurrentUser DPAPI 저장소 구현
2. Named Pipe IPC와 schema 구현
3. TTS와 미디어 키 CRUD를 서비스로 이전
4. provider 요청을 서비스로 이전
5. 기존 localStorage key를 1회 migration 후 삭제
6. 로그·환경 변수·임시 파일 누출 테스트
7. 계정 전환, 프로필 손상, 키 삭제 UX 구현

완료 조건:

- localStorage에서 API 키 문자열이 발견되지 않음
- 설치 폴더·로그·프로세스 인자에 키가 나타나지 않음
- 다른 Windows 사용자로 암호문 복호화 불가
- 키 저장·조회·삭제·연결 테스트·TTS 생성 회귀 통과
- provider별 장애 주입 migration 테스트에서 키 손실이 없음
- 유료 원격 기능을 공개한다면 최소 파일 manifest 검증과 서버 세션 발급 거부가 적용됨

### Phase 2: 권한 축소와 로컬 서비스화

작업:

1. 모든 `child_process.spawn` 사용처 목록화
2. FFmpeg, Python, clipboard, 파일 열기 작업을 의미 기반 API로 이전
3. 허용 executable과 path root 정책 구현
4. CEP 직접 `fs` 사용 축소
5. 외부 네트워크 호출 대행
6. CSP와 DOM 입력 검증 강화
7. 가능한 패널에서 Node/mixed-context 제거

완료 조건:

- CEP가 임의 명령 문자열을 실행할 수 없음
- IPC fuzz/invalid schema 요청이 안전하게 거부됨
- path traversal, UNC, symlink/junction 테스트 통과
- 변조된 UI가 허용 목록 밖 실행 파일을 시작하지 못함

### Phase 3: 라이선스와 서버 경계

작업:

1. 계정/entitlement 서버 구현
2. 장치 공개키 등록
3. 짧은 access token과 refresh rotation
4. 오프라인 lease 구현
5. 핵심 유료 로직 서버 이동
6. 환불·장치 해제·세션 폐기 운영 도구
7. rate limit과 보안 감사

완료 조건:

- 클라이언트 boolean 수정만으로 유료 기능이 실행되지 않음
- 만료·폐기·잘못된 audience 토큰 거부
- 다른 장치에서 offline lease 복제 사용 거부
- 서버 장애와 오프라인 grace UX 검증

### Phase 4: 프로덕션 빌드와 무결성

작업:

1. bundle/minify/mangle pipeline
2. source map 비공개 보관
3. 서명된 파일 manifest
4. 로컬 서비스 시작 시 무결성 검사
5. update manifest 공개키 서명
6. rollback과 publisher 검사
7. 변조 복구 UX

Phase 4 이전 공개판은 자동 업데이트를 제공하지 않는다. 자동 업데이트를 공개하려면 Phase 4의 signed update manifest, rollback, hash와 publisher 검증을 먼저 완료한다. 마찬가지로 Phase 1의 최소 무결성 검사가 없는 상태에서는 변조 저항이 필요한 유료 원격 기능을 공개하지 않는다.

완료 조건:

- 핵심 파일 1byte 변경 시 서비스가 민감 기능 거부
- update manifest나 installer 교체 시 설치 거부
- 정상 업데이트와 실패 후 복구 통과
- 공개 artifact에 원본 source map과 금지 파일 없음

### Phase 5: UXP/Hybrid 전환 평가

Premiere UXP 지원 범위가 현재 기능을 충족하는지 기능별로 조사한다.

- UXP DOM으로 대체 가능한 호스트 호출
- ExtendScript/QE 의존 기능
- 파일 시스템과 프로세스 요구
- Hybrid native addon 필요성
- Creative Cloud Marketplace 권한과 판매 방식
- CEP와 UXP의 병행 지원 기간

UXP `.ccx`도 ZIP 기반이므로 전환 자체가 소스 은닉을 보장하지 않는다. 장점은 현대적 권한 모델, 공식 설치 흐름과 Marketplace 통합이며, 핵심 보호는 여전히 서버/네이티브 경계에 둔다.

## 20. 파일별 변경 매트릭스

| 파일/영역 | 현재 역할 | 필요한 보안 변경 |
|---|---|---|
| `CSXS/manifest.xml` | CEP 권한과 진입점 | 운영 debug 분리, Node/mixed-context 단계적 축소 |
| `client/index.js` | UI, 파일, 프로세스, 키, 네트워크 | 키 제거, 서비스 API 전환, DOM/경로 검증 |
| `client/tts-credential-settings.js` | TTS 키 localStorage | DPAPI 서비스 CRUD로 전면 교체 |
| `client/tts-provider-api.js` | worker 실행과 키 전달 | 서비스 대행, 평문 request 파일 제거 |
| `client/codex-adapter.js` | CLI 프로세스 실행 | 고정 실행 경로, 인자 protocol, shell wrapper 축소 |
| `host/index.jsx` | Premiere 조작 API | 공개 schema, 범위/identity/preflight 강화 |
| `install-premiere-agent.ps1` | CEP 설치와 debug registry | 운영 debug 제거, 서명/무결성 확인 |
| `package-premiere-agent.ps1` | raw payload 구성 | production output만 복사, 금지 파일 fail |
| `verify-premiere-agent-package.ps1` | 패키지 검증 | hash manifest, secret/source-map/dev artifact 검사 |
| `build-windows-installer.ps1` | Inno installer 생성 | Authenticode sign/timestamp/verify, release fail-closed |
| `installer/TF-agent.iss` | 설치 payload와 실행 | 최소 payload, ACL, 안전한 복구/제거 |
| `runtime-common.ps1` | runtime 다운로드·해시 | 서명된 manifest, host/redirect/size 검증 |
| `runtime-lock.json` | runtime 버전과 해시 | schema 서명, 출처·라이선스·차단 버전 |
| 신규 local service | 없음 | DPAPI, IPC, allowlist, integrity, license 담당 |
| 신규 backend | 없음/범위 외 | entitlement, 비밀, 독점 로직, revocation 담당 |

## 21. 테스트 전략

### 21.1 자동 테스트

#### 패키지

- 금지 경로와 확장자가 포함되면 실패
- manifest 필수 파일 누락 시 실패
- source map, `.env`, token 형태, private key header 검사
- 빌드 version과 manifest version 불일치 실패
- Authenticode publisher 불일치 실패

#### 자격증명

- DPAPI round-trip
- 다른 사용자/잘못된 entropy 복호화 실패
- migration 후 localStorage 삭제
- 오류와 로그에 sentinel key 미노출
- 삭제 후 암호문과 메모리 cache 미사용

#### IPC

- 잘못된 protocol version, operation, type, range, size 거부
- nonce replay와 만료 요청 거부
- 다른 사용자 SID 연결 거부
- 허용 목록 밖 path/executable/URL 거부
- timeout, 취소, 서비스 종료와 재시작

#### 라이선스

- 만료·미래 발급·잘못된 signature/audience/device 거부
- refresh token rotation과 reuse 탐지
- 장치 한도와 해제
- offline lease 만료와 clock rollback 처리
- 서버 폐기 즉시 또는 다음 온라인 확인 시 반영

#### 업데이트

- manifest signature 변조 거부
- payload hash/size/publisher 변조 거부
- HTTPS redirect host 이탈 거부
- downgrade 거부
- 설치 중단 후 이전 정상 버전 복구

### 21.2 수동 QA

release qualification은 깨끗한 Windows VM에서 수행한다. 별도 사용자 프로필 검증은 개발 smoke test로만 추가할 수 있으며 이를 대체하지 않는다.

1. 이전 버전이 없는 신규 설치
2. 정상 구버전에서 업데이트
3. 손상된 기존 설치 복구
4. 오프라인 설치 및 오프라인 lease
5. Windows 표준 사용자 권한 설치
6. Premiere 여러 지원 버전에서 패널 로딩
7. API 키 저장·삭제·provider 연결
8. Premiere 종료 중 서비스와 설치기 동작
9. 백신/SmartScreen 표시와 서명 publisher 확인
10. 설치 파일 한 개 수정 후 무결성 오류 UX
11. 업데이트 다운로드 중 네트워크 중단
12. 제거 후 비밀·서비스·예약 작업·임시 파일 잔존 여부

### 21.3 침투 관점 검증

- 설치기 압축 해제 후 노출되는 정보 목록 작성
- localStorage, IndexedDB, CEP cache에서 비밀 검색
- 프로세스 command line과 environment에서 비밀 검색
- Named Pipe ACL과 replay 시도
- path traversal, malicious SVG/JSON/subtitle/file name 입력
- DOM 삽입과 외부 URL scheme 우회 시도
- 서명된 파일 교체·rollback·가짜 manifest 시도
- 라이선스 token 복사와 다른 장치 재사용 시도
- 서버 API object-level authorization과 rate limit 검증

이 검증은 사용자 프로젝트 사본과 격리된 테스트 계정에서 수행한다.

### 21.4 재현 가능한 release validation runbook

단일 진입점 `scripts/verify-security-release.ps1`을 새로 만들고 release 승인자는 이 스크립트와 clean VM checklist 결과만을 증거로 사용한다. 스크립트가 아직 없으면 Phase 0이 완료되지 않은 것이다.

예정 실행 형태:

```powershell
.\build-windows-installer.ps1 -Release <approved-signing-options>

.\scripts\verify-security-release.ps1 `
  -InstallerPath .\dist\release\TF-agent-<version>-setup.exe `
  -ExpectedVersion <version> `
  -ExpectedPublisher 'CN=<approved publisher>' `
  -EvidenceRoot .\artifacts\security-release\<version>
```

검증 스크립트의 필수 출력:

- `artifact-sha256.json`
- `authenticode-setup.txt`
- `authenticode-installed-pe.txt`
- `payload-file-inventory.txt`
- `forbidden-file-scan.txt`
- `secret-scan-redacted.txt`
- `package-verification.txt`
- `test-results.xml` 또는 동등한 machine-readable 결과
- `build-source-revision.txt`
- `release-config-redacted.json`

clean VM 수동 검증은 다음 증거를 같은 root의 `manual-qa`에 보관한다.

- Windows edition/build, architecture와 patch level
- Premiere 정확한 version과 CEP runtime version
- VM snapshot ID와 신규 사용자 여부
- 설치 로그와 패널 boot 결과
- 대표 workflow 결과
- registry의 PlayerDebugMode 전후 상태
- 설치 파일 inventory와 ACL 요약
- 업그레이드/복구/제거 결과
- 제거 후 잔존 파일·service·process·scheduled task 보고서

지원 matrix는 `docs/SUPPORTED_PREMIERE_MATRIX.md` 같은 단일 파일에 정확한 Windows/Premiere version을 명시하고 release마다 승인한다. 현재 [`CSXS/manifest.xml`](../CSXS/manifest.xml)의 `[14.0,99.9]`처럼 넓은 범위를 그대로 QA 범위로 간주하지 않는다. manifest의 production 범위는 실제 통과한 matrix와 일치하도록 줄인다.

역할:

| 역할 | 책임 |
|---|---|
| Build owner | 고정 source revision에서 build와 내부 테스트 실행 |
| Signing owner/service | 승인 artifact hash만 서명하고 기록 보존 |
| Security verifier | signature, secret, payload, update와 integrity gate 확인 |
| Premiere QA owner | clean VM의 지원 matrix workflow 실행 |
| Release approver | 모든 증거의 version·SHA 일치 확인 후 게시 승인 |

별도 사용자 프로필 테스트는 개발 smoke test로 유용하지만 clean VM release qualification을 대신할 수 없다. 내부 evidence는 공개 설치기와 분리하며 사용자 개인정보·비밀을 포함하지 않는다.

## 22. 출시 보안 체크리스트

release마다 다음 profile을 하나 이상 선언한다.

| Profile | 공개 기능 | 추가 필수 통제 |
|---|---|---|
| `B` Baseline/manual setup | 서명된 setup을 사용한 수동 설치·업그레이드, 로컬 기능 | Phase 0·1, 자동 update endpoint/UI 비활성화 증거, 서버 기반 유료 기능 비활성화 증거 |
| `A` Automatic update | B + 앱 내 자동 업데이트 | SEC-05, signed update manifest, hash/size/publisher/rollback 검증과 Phase 4 update gate |
| `P` Paid remote | B + 서버 기반/라이선스 기능 | SEC-08, SEC-09, Phase 3 권한 토큰, 최소 파일 무결성, 세션 거부·폐기 증거 |

`A`와 `P`는 독립적으로 또는 함께 선언할 수 있다. 아래 항목의 `[B]`, `[A]`, `[P]`는 해당 profile에서 필수라는 뜻이다. 해당하지 않는 항목은 빈칸으로 두지 않고 release approver가 `N/A`, 이유와 disablement evidence 경로를 기록한다.

### 빌드 전

- [ ] `[B/A/P]` release source revision이 승인됨
- [ ] `[B/A/P]` dependency lock과 runtime lock이 검토됨
- [ ] `[B/A/P]` secret scan 결과가 깨끗함
- [ ] `[B/A/P]` 공개 artifact 정책이 확인됨
- [ ] `[B/A/P]` version이 manifest, installer, 적용되는 서버 정책과 일치함
- [ ] `[B]` automatic update endpoint/UI와 paid remote 기능의 비활성화 상태 또는 추가 profile 선언이 확인됨

### 빌드 후

- [ ] `[B/A/P]` 설치기 Authenticode `Valid`
- [ ] `[B/A/P]` 예상 publisher와 timestamp 확인
- [ ] `[P]` 파일 hash manifest signature 확인; P 미선언 시 N/A와 paid remote 비활성화 증거
- [ ] `[B/A/P]` 금지 파일·source map·개발 폴더 0개
- [ ] `[B/A/P]` API 키·token·private key marker 0개
- [ ] `[B/A/P]` artifact 크기와 SHA-256 기록
- [ ] `[B/A/P]` SBOM과 provenance를 내부 보관

### 설치 QA

- [ ] `[B/A/P]` 깨끗한 VM 설치 성공
- [ ] `[B/A/P]` 운영 설치가 PlayerDebugMode를 활성화하지 않음
- [ ] `[B/A/P]` Premiere 패널 로딩과 핵심 workflow 성공
- [ ] `[B/A/P]` local service가 현재 사용자 권한으로만 실행
- [ ] `[B/A/P]` API 키가 localStorage와 로그에 없음
- [ ] `[B/A/P]` 동일 setup을 이용한 수동 업그레이드와 제거 성공
- [ ] `[A]` 자동 업데이트 성공, 실패 rollback과 publisher/hash 거부 성공; A 미선언 시 endpoint/UI 비활성화 증거
- [ ] `[B/A/P]` 설치 폴더에 tmp/probe/test/cache 없음
- [ ] `[P]` 변조 파일에서 유료 세션/민감 작업 거부; P 미선언 시 paid remote 비활성화 증거

### 게시

- [ ] `[B/A/P]` 공식 HTTPS 위치만 사용
- [ ] `[A]` update manifest 서명 완료; A 미선언 시 update endpoint가 artifact를 게시하지 않음을 확인
- [ ] `[A]` rollback/blocked version 정책 확인; A 미선언 시 N/A 사유 기록
- [ ] `[P]` token scope/expiry/revocation과 blocked client 정책 확인; P 미선언 시 N/A 사유 기록
- [ ] `[B/A/P]` release notes와 지원 경로 준비
- [ ] `[B/A/P]` 인증서와 다운로드 모니터링 활성화, A/P이면 관련 서버 모니터링 포함
- [ ] `[B/A/P]` 사고 대응 담당자와 적용되는 폐기 절차 확인

## 23. 사고 대응

### 23.1 설치기 또는 서명키 침해 의심

1. 배포를 즉시 중단한다.
2. 인증서와 서명 서비스 감사 기록을 보존한다.
3. 인증서 폐기 필요성을 CA와 검토한다.
4. update manifest에서 영향 버전을 차단한다.
5. 새 키와 깨끗한 빌드 환경으로 복구 버전을 만든다.
6. 사용자에게 영향 범위, 확인 방법과 공식 복구 절차를 알린다.
7. 침해 artifact의 hash를 공개하고 지원팀에 전달한다.

### 23.2 API 키 노출

1. 노출된 제작사 비밀을 즉시 회전한다.
2. 사용자 소유 키라면 해당 사용자에게 provider 폐기·재발급 절차를 안내한다.
3. 로그와 telemetry에서 추가 노출 범위를 조사한다.
4. 원인이 된 저장·로그·오류 경로를 차단한다.
5. 필요 시 관련 세션과 refresh token을 폐기한다.

### 23.3 악성 또는 변조 업데이트

1. manifest와 다운로드 호스팅을 비활성화하거나 안전 버전으로 고정한다.
2. 서명 검증을 통과했는지 확인하여 signing environment 침해 여부를 구분한다.
3. 영향 버전을 서버에서 차단한다.
4. 공식 서명 복구 설치기를 별도 공지한다.
5. 자동 삭제보다 사용자 확인이 가능한 복구 설치를 우선한다.

## 24. 운영 지표

보안 강화가 실제로 작동하는지 다음 지표를 추적한다.

- 서명되지 않은 release artifact 수: 항상 0
- release payload 금지 파일 수: 항상 0
- client 저장소의 평문 API 키 수: 항상 0
- 지원 버전 중 PlayerDebugMode를 요구하는 운영 버전 수: 목표 0
- 무결성 실패율과 복구 성공률
- 토큰 폐기 반영 시간
- 보안 업데이트 평균 배포 시간
- dependency critical 취약점의 미해결 기간
- 설치·업데이트 서명 검증 실패 원인 분포

지표를 위해 민감한 프로젝트 데이터나 API 키를 수집해서는 안 된다.

## 25. 피해야 할 잘못된 해결책

다음 항목만 적용하고 보안이 해결됐다고 판단하면 안 된다.

- JavaScript 난독화만 적용
- ZIP/installer에 비밀번호 설정
- 라이선스 boolean 이름 숨기기
- API 키를 Base64로 저장
- 암호화 키를 같은 JavaScript 파일에 포함
- installer 파일명이나 extension ID를 비밀처럼 취급
- 클라이언트 시간만 보고 영구 오프라인 라이선스 검증
- 자체 서명 인증서를 사용자에게 무조건 신뢰하도록 안내
- 운영 문제 해결을 위해 PlayerDebugMode를 항상 활성화
- hash를 payload와 같은 무서명 위치에만 게시
- “로컬호스트니까 안전하다”고 가정하고 IPC 인증 생략
- 백신 예외나 관리자 권한을 기본 설치 조건으로 요구

## 26. 의사결정 기준

### CEP를 단기 유지해야 하는 경우

- 현재 ExtendScript/QE 기능이 제품 핵심이며 UXP 대체 API가 부족함
- 빠르게 서명·키 보호·서비스 격리를 적용해야 함
- 기존 Premiere 버전 지원이 중요함

이 경우에도 운영 debug 제거, 로컬 서비스, 서버 권한과 서명된 배포는 적용한다.

### UXP로 이동해야 하는 경우

- 대상 Premiere 버전이 UXP 지원 범위에 들어옴
- 공식 Marketplace와 Creative Cloud 설치 흐름이 중요함
- Node/mixed-context 의존을 제거할 수 있음
- 최신 권한 모델과 장기 Adobe 지원 방향이 중요함

### UXP Hybrid 또는 네이티브 서비스를 선택해야 하는 경우

- OS 보안 저장소, 고성능 처리, 무결성 검증과 제한된 시스템 작업이 필요함
- JavaScript 밖으로 핵심 로직을 옮길 가치가 있음
- 각 플랫폼의 네이티브 빌드·서명·업데이트 비용을 감당할 수 있음

## 27. 공식 참고 자료

- Adobe CEP Resources 및 ZXPSignCmd: <https://github.com/Adobe-CEP/CEP-Resources>
- Adobe CEP 패키징·설치 가이드: <https://github.com/Adobe-CEP/Getting-Started-guides/tree/master/Package%20Distribute%20Install>
- Premiere Pro UXP 배포 개요: <https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/overview/>
- Premiere Pro UXP 패키징: <https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/package/>
- Premiere Pro UXP Marketplace: <https://developer.adobe.com/premiere-pro/uxp/plugins/distribution/adobe-marketplace/>
- Microsoft `CryptProtectData`: <https://learn.microsoft.com/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata>
- Microsoft SignTool: <https://learn.microsoft.com/windows/win32/seccrypto/signtool>

## 28. 최종 권고

TF agent의 첫 번째 보안 투자 순서는 다음과 같다.

1. 공개 설치기 서명과 운영 debug 제거
2. 패키지 오염 차단
3. API 키를 DPAPI 기반 로컬 서비스로 이동
4. shell·파일·네트워크 권한을 의미 기반 IPC로 격리
5. 서버 기반 권한과 짧은 수명의 토큰 도입
6. 독점 로직과 제작사 비밀을 서버로 이동
7. signed update manifest와 파일 무결성 검증
8. 프로덕션 최소화·선택적 난독화
9. UXP/Hybrid 전환

예산이나 일정 때문에 모든 단계를 한 번에 수행할 수 없더라도 Phase 0과 Phase 1은 상용 공개 배포 전에 완료해야 한다. 자동 업데이트를 함께 공개하려면 SEC-05와 Phase 4의 업데이트 서명·rollback·publisher 검증도 선행한다. 변조 저항이 필요한 유료 원격 기능을 공개하려면 SEC-09의 최소 파일 무결성 검사와 서버 세션 거부도 선행한다. 해당 통제가 없으면 기능을 “경고와 함께” 켜는 대신 배포 범위에서 제외한다. 난독화를 먼저 적용하는 것은 우선순위가 아니다. 공개된 CEP 코드를 공격자가 모두 읽었다고 가정해도 비밀, 라이선스와 핵심 서비스를 사용할 수 없는 구조가 최종 목표다.
