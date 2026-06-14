# CEP Legacy Panels

CEP는 Premiere Pro에서 오래 사용된 HTML/JavaScript 확장 패널 기술이다. 현재 새 개발의 기본 선택지는 UXP이며, CEP는 기존 패널 유지보수와 이전 작업의 대상으로 봐야 한다.

## 공식 상태

Adobe CEP Samples의 PProPanel README는 2025년 11월 업데이트 기준으로 다음을 안내한다.

- Premiere Pro 25.6에서 CEP extensions는 UXP Extensibility로 대체되었다.
- 새 개발은 UXP에서 시작하라고 권장한다.
- CEP extensions는 계속 지원되지만, Adobe는 CEP와 UXP를 일정 기간 함께 지원한 뒤 CEP extensibility 제거 계획을 언급한다.

따라서 신규 기능은 UXP로 잡고, 기존 CEP 패널은 유지보수와 점진 이전 계획을 세우는 것이 안전하다.

## CEP 구조

기본 구조:

```text
extension-root/
  CSXS/
    manifest.xml
  client/
    index.html
    index.js
    CSInterface.js
  host/
    index.jsx
```

핵심 개념:

- `CSXS/manifest.xml`이 extension ID, host, UI type, menu, size, script path를 정의한다.
- Premiere Pro host ID는 `PPRO`다.
- 패널 UI는 HTML/CSS/JavaScript로 만든다.
- Premiere 조작은 ExtendScript `.jsx`를 통해 수행하는 경우가 많다.
- 패널 JS와 ExtendScript 사이 통신은 `CSInterface.evalScript()`를 사용한다.

## CEP Extension 타입

공식 CEP Cookbook은 다음 타입을 다룬다.

- `Panel`: 도킹 가능하고 workspace에 참여하는 일반 패널
- `ModalDialog`: host interaction을 막는 modal 창
- `Modeless`: host interaction을 막지 않는 창
- `Embedded`: undock 불가 패널
- `Custom`: invisible extension

## CEP 12와 Premiere Pro

Adobe CEP 12 Cookbook은 Premiere Pro 25.0에 CEP 12가 통합된 것으로 표기한다. CEP 12의 기반은 CEF/Chromium 99, Node.js 17.7.1 계열로 문서화되어 있다. 기존 CEP 11 이하에서 사용하던 node modules, cookie, CSP, CORS 동작 차이는 버전 업그레이드 시 반드시 테스트해야 한다.

## 설치와 디버그

PProPanel README의 Premiere 패널 개발 흐름:

1. Creative Cloud로 Premiere Pro 설치
2. PProPanel 또는 자체 패널 준비
3. unsigned panels 로드를 위한 debug mode 설정
4. extension directory에 패널 폴더 배치
5. VS Code와 ExtendScript debugging extension으로 JS/ExtendScript 디버그
6. 배포 시 ZXP 패키징과 서명

일반 extension directory:

```text
Windows: C:\Program Files (x86)\Common Files\Adobe\CEP\extensions
macOS:   /Library/Application Support/Adobe/CEP/extensions
```

## PProPanel

PProPanel은 Premiere Pro ExtendScript API를 폭넓게 exercise하는 공식 CEP 샘플이다. 기존 CEP 기능을 이해하거나 UXP로 이전할 때 비교 대상으로 유용하다.

관련 공식 샘플:

- PProPanel: Premiere Pro panel
- TypeScript/PProPanel-vscode: TypeScript declaration과 VS Code 개발 예시
- Redirect: iframe/external website 예시
- Websocket: WebSocket 사용 예시
- XmpSamplePanel: XMP metadata 조작 예시

## UXP 이전 관점

Adobe CEP to UXP Technical Migration Guide는 Photoshop 중심 예시가 많지만, CEP와 UXP의 근본 차이를 이해하는 데 유용하다. Premiere 이전 시에는 Premiere UXP 문서를 우선하고, 일반 migration 포인트만 참고한다.

주요 차이:

| CEP | UXP |
| --- | --- |
| CEF 기반 브라우저-like 환경 | 브라우저가 아닌 UXP runtime |
| `manifest.xml` | `manifest.json` |
| `CSInterface.evalScript()`로 ExtendScript 호출 | `require("premierepro")`로 Premiere DOM 직접 접근 |
| 임의 파일/프로세스 접근이 상대적으로 자유로움 | permission, sandbox, user consent 중심 |
| `.zxp` 패키징/서명 | `.ccx` 패키징 |
| Panel/Modal/Modeless/Custom | Panel/Command 중심 |

## 공식 원문

- Adobe CEP Resources: https://github.com/Adobe-CEP/CEP-Resources
- CEP 12 Cookbook: https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md
- CEP Getting Started Guides: https://github.com/Adobe-CEP/Getting-Started-guides
- Adobe CEP Samples: https://github.com/Adobe-CEP/Samples
- PProPanel: https://github.com/Adobe-CEP/Samples/tree/master/PProPanel
- TypeScript sample: https://github.com/Adobe-CEP/Samples/tree/master/TypeScript
- CEP to UXP Migration Guide: https://github.com/Adobe-CEP/CEP-Resources/tree/master/UXP-Migration-Guide
- ZXPSignCMD: https://github.com/Adobe-CEP/CEP-Resources/tree/master/ZXPSignCMD

