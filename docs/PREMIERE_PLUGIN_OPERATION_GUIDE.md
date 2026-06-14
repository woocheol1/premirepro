# Premiere Pro CEP 플러그인 정상 작동 구조 가이드

## 목적

이 문서는 Premiere Pro에서 CEP 기반 플러그인이 안정적으로 실행되도록 만드는 기술 구조, 기능 경계, 설치 및 재설치 스크립트 기준을 정의한다. 특정 제품의 사용 설명서가 아니라, 같은 유형의 플러그인을 다시 만들거나 유지보수할 때 따라야 하는 작동 구조 가이드라인이다.

## 기본 아키텍처

Premiere Pro용 CEP 플러그인은 네 개의 런타임을 분리해서 설계해야 한다.

1. **CEP Manifest**
   - Adobe가 패널을 발견하고 Premiere Pro에 로드하기 위한 선언 파일이다.
   - `ExtensionBundleId`, `Extension Id`, `Host Name="PPRO"`, `MainPath`, `ScriptPath`, 패널 크기, 메뉴명을 명확히 지정한다.
   - Node.js 기능이 필요한 패널이면 CEF command line에 `--enable-nodejs`, `--mixed-context`를 선언한다.

2. **Client UI**
   - CEP Chromium 안에서 실행되는 HTML/CSS/JavaScript 패널이다.
   - Premiere 내부 API를 직접 조작하지 않고, `CSInterface.evalScript()`로 host script에 요청한다.
   - 로컬 bridge와 통신할 때는 `127.0.0.1` 고정 포트, 인증 토큰, timeout을 사용한다.
   - UI는 기능별 탭, 상태 표시, 실행 중/실패/완료 상태를 명확히 나누어야 한다.

3. **Host ExtendScript**
   - Premiere Pro 프로세스 안에서 실행되는 `.jsx` 스크립트다.
   - `app.project`, `activeSequence`, track, clip, ProjectItem 같은 Premiere DOM 접근은 이 계층에만 둔다.
   - 외부 입력은 JSON으로 받고, 모든 응답은 `{ ok, data }` 또는 `{ ok, error }` 형태로 직렬화한다.
   - 허용된 액션만 실행하는 allowlist 구조를 사용한다.

4. **Local Bridge**
   - CEP 패널과 외부 CLI/프로세스 사이를 연결하는 로컬 HTTP 서버다.
   - `127.0.0.1`에만 바인딩하고, 요청 origin과 인증 토큰을 확인한다.
   - 장시간 실행 작업은 HTTP 단발 응답이 아니라 Server-Sent Events 같은 스트림으로 상태를 전달한다.
   - Premiere를 실제로 변경하는 일은 bridge가 직접 하지 않고, 검증된 액션 JSON을 패널로 돌려보낸 뒤 host script가 실행한다.

## 런타임 연결 흐름

정상 작동 흐름은 아래 순서를 따라야 한다.

1. Premiere Pro가 CEP manifest를 읽고 패널을 로드한다.
2. Client UI가 `CSInterface.js`를 초기화하고 extension root 경로를 확인한다.
3. Client UI가 로컬 token 파일을 읽거나 생성한다.
4. Client UI가 bridge health check를 호출한다.
5. bridge가 없으면 CEP Node 연동으로 `bridge/server.js`를 백그라운드 실행한다.
6. bridge가 `/api/health`, `/api/settings`, `/api/agents` 같은 상태 API를 제공한다.
7. 사용자가 기능을 실행하면 Client UI가 필요한 Premiere context를 host script에서 가져온다.
8. bridge가 CLI나 외부 엔진을 실행하고 결과를 검증한다.
9. Premiere 변경이 필요한 경우 bridge는 허용된 action JSON만 반환한다.
10. Client UI가 `evalScript()`로 host script의 action runner를 호출한다.
11. host script가 Premiere DOM을 조작하고 결과를 bridge에 다시 보고한다.

이 구조에서 중요한 원칙은 “외부 프로세스는 계획과 검증을 담당하고, Premiere 변경은 host script만 담당한다”는 점이다.

## Premiere 조작 기능 설계 기준

Premiere DOM 조작 기능은 작은 액션 단위로 나누어야 한다. 각 액션은 입력 검증, 실행, 결과 요약을 가져야 하며 실패해도 전체 패널이 멈추지 않아야 한다.

권장 액션 범위:

- sequence marker 추가
- audio/video track mute 설정
- timeline clip 선택
- media import
- ProjectItem insert/overwrite
- MOGRT 삽입
- caption track 생성
- clip disable, move, remove, rename
- sequence in/out, work area 설정
- scene edit detection 실행
- Project panel 선택 항목으로 sequence 생성
- Project panel bin 정리

액션 runner는 다음 규칙을 지켜야 한다.

- action `type`이 없으면 실패 처리한다.
- allowlist에 없는 `type`은 실행하지 않는다.
- track/clip index는 0 기반 정수로 검증한다.
- 파일 경로가 필요한 기능은 파일 존재 여부를 확인한다.
- Premiere API가 버전별로 없을 수 있으므로 메서드 존재 여부를 확인한 뒤 실행한다.
- 여러 액션을 실행할 때 각 액션의 성공/실패를 개별 수집한다.

## 안전한 AI/CLI 연동 기준

AI 또는 CLI가 Premiere 작업을 제안하는 구조라면 다음 경계를 반드시 둔다.

- 일반 대화 모드와 실제 편집을 수행하는 agent 모드를 분리한다.
- agent 모드는 자유 텍스트 실행이 아니라 정해진 JSON schema를 출력하게 한다.
- bridge에서 JSON parse, schema 검증, action 개수 제한을 적용한다.
- host script에서도 다시 action type allowlist를 확인한다.
- unsupported 요청은 실행하지 말고 설명과 계획만 반환한다.
- 실행 결과는 다시 bridge에 보고해 “실제로 적용됨”과 “계획만 생성됨”을 구분한다.

권장 출력 계약:

```json
{
  "reply": "사용자에게 보여줄 요약",
  "warnings": [],
  "actions": []
}
```

## 기능별 구현 가이드라인

### 라이브러리 브라우저

- 로컬 폴더 연결 정보는 CEP localStorage 또는 앱 데이터 폴더에 저장한다.
- 파일 탐색은 bridge 또는 CEP Node 파일 시스템 API로 수행한다.
- 미디어 유형은 확장자 기반으로 1차 분류하고, Premiere import는 host script에서 수행한다.
- timeline 추가는 `importFiles()` 후 ProjectItem을 찾아 `insertClip` 또는 `overwriteClip`으로 연결한다.
- 파일 미리보기는 Chromium이 지원하는 이미지/비디오/오디오에 한정하고, 지원하지 않는 형식은 메타데이터만 표시한다.

### 무음 제거

- 먼저 host script에서 active sequence의 audio clip 후보를 수집한다.
- 선택 clip이 있으면 우선 사용하고, 없으면 첫 audio clip을 fallback으로 삼을 수 있다.
- 분석은 외부 엔진이나 bridge에서 수행하되, 실제 삭제는 host script에서 range 단위로 실행한다.
- threshold dB, 최소 무음 길이, padding, ripple 여부를 사용자가 조정할 수 있어야 한다.
- 적용 전 preview/review 단계를 두어 제거하지 않을 구간을 선택할 수 있게 한다.

### 자막 생성

- 전사 엔진은 Premiere 내부가 아니라 별도 Python/CLI 환경에서 실행한다.
- CUDA 가능 여부와 연산 타입은 설치/상태 확인 단계에서 감지한다.
- 결과는 SRT 또는 segment JSON으로 만든 뒤 host script에서 caption track으로 가져온다.
- 긴 전사 작업은 timeout을 길게 두고 진행 상태를 UI에 표시한다.

### 디자인 템플릿

- 선택 clip의 텍스트, 폰트, 색상, transform, opacity, effects, keyframes 같은 속성을 캡처한다.
- 템플릿은 JSON 파일로 저장하고, 적용할 속성 범위를 사용자가 선택할 수 있어야 한다.
- Premiere DOM에서 읽을 수 없는 속성은 실패시키기보다 warnings에 남긴다.

### Project Bin 정리

- Project panel 정리는 파일 시스템 이동이 아니라 ProjectItem의 bin 이동으로 한정한다.
- 기준은 source folder, media type, extension 정도로 제한한다.
- dry run 옵션을 두면 실제 이동 전 결과를 확인할 수 있다.

## 보안 및 안정성 기준

로컬 bridge는 아래 조건을 만족해야 한다.

- `127.0.0.1` 또는 `::1` 요청만 허용한다.
- `file://`, `null`, localhost origin만 허용한다.
- 모든 API 요청에 token을 요구한다.
- token 비교는 timing-safe 방식으로 처리한다.
- API key, bearer token, 긴 secret은 로그에서 redact한다.
- bridge는 Premiere extension root를 작업 디렉터리로 사용하되, arbitrary shell 실행을 노출하지 않는다.
- child process는 취소/종료 시 tree kill을 지원한다.

## 설치 구조

Windows CEP 확장은 일반적으로 다음 위치에 설치한다.

```text
%APPDATA%\Adobe\CEP\extensions\<extension-id>
```

설치 스크립트는 다음 파일이 있는지 먼저 검증해야 한다.

- `CSXS/manifest.xml`
- `client/index.html`
- `client/index.js`
- `client/styles.css`
- `client/lib/CSInterface.js`
- `host/index.jsx`
- 외부 엔진 설치 스크립트가 있다면 해당 스크립트

설치 방식은 두 가지를 지원할 수 있다.

- **Copy mode**: 배포/사용자 설치 기본값. 필요한 파일만 CEP extension 폴더로 복사한다.
- **Link mode**: 개발 모드. CEP extension 폴더를 소스 폴더 symlink로 연결한다.

배포 안정성을 우선하면 copy mode를 기본으로 둔다. 개발 중에는 link mode가 빠르지만 권한 문제와 잘못된 소스 폴더 노출 위험이 있다.

## 단일 설치 스크립트 기준

설치 스크립트는 “덮어쓰기”가 아니라 “정리 후 새 설치”여야 한다. 별도 제거 스크립트를 두지 않고, 설치 스크립트 하나가 기존 설치가 있으면 제거한 뒤 새로 설치해야 한다. 기존 설치가 없으면 바로 설치한다.

필수 단계:

1. 설치 원본 경로와 대상 경로를 출력한다.
2. 필수 파일 누락 여부를 확인한다.
3. 실행 중인 관련 `node.exe`, `CEPHtmlEngine.exe` 프로세스를 종료한다.
4. CEP cache와 해당 extension 로그를 삭제한다.
5. 현재 extension id, legacy id, `.panel` 변형, backup 폴더를 정리한다.
6. CEP debug mode와 verbose logging을 HKCU `Software\Adobe\CSXS.*`에 설정한다.
7. 기존 설치 폴더가 있으면 제거한다.
8. copy 또는 symlink 방식으로 설치한다.
9. Premiere Pro 설치 여부와 현재 실행 여부를 안내한다.
10. Codex/외부 CLI가 필요한 경우 PATH 감지만 수행하고, 없더라도 패널 설치 자체는 실패시키지 않는다.
11. 설치 후 Premiere Pro 재시작과 `Window > Extensions (Legacy)` 메뉴 진입을 안내한다.

안전한 삭제 기준:

- 삭제 대상이 허용된 CEP extension root 또는 temp root 아래인지 확인한다.
- reparse point/symlink는 재귀 삭제하지 말고 링크 자체만 삭제한다.
- 설치 스크립트는 설치된 CEP extension 폴더 안에서 실행하지 않는다. 설치 원본 폴더에서 실행해야 한다.
- 실패 시 어떤 경로를 삭제하지 못했는지 명확히 출력한다.

권장 명령:

```powershell
.\install-premiere-agent.ps1 -Mode Copy
```

일반 사용자를 위한 `.cmd` wrapper는 PowerShell 실행 정책 문제를 줄이기 위해 아래처럼 동작하게 한다.

```bat
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%install-premiere-agent.ps1" -Mode Copy
```

## 진단 체크리스트

패널이 Premiere Pro에서 보이지 않을 때:

- CEP extension 폴더에 manifest가 있는지 확인한다.
- manifest의 Host가 `PPRO`인지 확인한다.
- `PlayerDebugMode=1`이 CSXS registry에 설정되어 있는지 확인한다.
- Premiere Pro를 완전히 종료 후 재시작한다.
- CEP cache와 `CEPHtmlEngine...PPRO...log`를 삭제한다.

패널은 열리지만 기능이 작동하지 않을 때:

- client boot error가 화면에 표시되는지 확인한다.
- bridge health check가 성공하는지 확인한다.
- token 파일이 client와 bridge에서 같은 위치를 바라보는지 확인한다.
- Node 실행 파일을 찾을 수 있는지 확인한다.
- bridge stderr log를 확인한다.

Premiere 변경 액션이 실패할 때:

- active project와 active sequence가 있는지 확인한다.
- track/clip index가 현재 timeline과 맞는지 확인한다.
- 사용하는 Premiere API가 해당 버전에서 제공되는지 확인한다.
- host script 응답이 JSON으로 파싱 가능한지 확인한다.
- bridge schema와 host action allowlist가 같은 action set을 갖는지 확인한다.

외부 CLI/AI 연동이 실패할 때:

- CLI binary가 PATH에 있는지 확인한다.
- 로그인 상태를 별도 status API로 확인한다.
- sandbox 설정이 의도한 범위인지 확인한다.
- 긴 실행은 timeout과 cancellation이 동작하는지 확인한다.
- 최종 출력이 JSON contract를 지키는지 확인한다.

## 유지보수 원칙

- manifest id, bridge port, token 위치, data directory는 문서화하고 한 곳에서 관리한다.
- bridge action schema와 host script allowlist는 항상 함께 수정한다.
- Premiere DOM 접근 코드는 host script 바깥으로 빼지 않는다.
- 설치 스크립트는 사용자의 다른 CEP extension을 삭제하지 않도록 경로 검증을 유지한다.
- 재설치 시 캐시 정리를 포함해 Premiere가 오래된 패널 파일을 잡고 있는 문제를 줄인다.
- 기능 추가는 UI 버튼, bridge 검증, host action, schema, 설치 필수 파일 목록, 진단 문서를 함께 업데이트한다.
