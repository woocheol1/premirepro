# CEP Implementation Methods

조사일: 2026-05-27 KST

이 문서는 Adobe-CEP 공식 문서와 PProPanel 샘플에 있는 CEP 구현 방법을 정리한다. 신규 개발에는 UXP를 우선하지만, 기존 CEP 패널 유지보수와 UXP 이전에는 CEP 구조를 이해해야 한다.

## 공식 CEP 개발 기본 구조

Adobe CEP Getting Started guide가 제시하는 기본 구조:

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

폴더 역할:

| 폴더 | 역할 |
| --- | --- |
| `CSXS` | `manifest.xml` 저장. extension 로딩 필수 |
| `client` | panel UI용 HTML, JavaScript, CSS, `CSInterface.js` |
| `host` | host app을 조작하는 ExtendScript `.jsx` |

## `manifest.xml` 구현 항목

최소 manifest에서 확인할 항목:

| 항목 | 의미 |
| --- | --- |
| `ExtensionBundleId` | extension bundle 고유 ID |
| `Extension Id` | 실제 panel extension ID. 보통 bundle ID + `.panel` |
| `HostList` | 지원 host app과 version. Premiere Pro는 `PPRO` |
| `RequiredRuntimeList` | CSXS runtime version |
| `MainPath` | panel의 HTML 진입점 |
| `ScriptPath` | ExtendScript `.jsx` 경로 |
| `AutoVisible` | extension load 시 표시 여부 |
| `UI Type` | `Panel`, `ModalDialog`, `Modeless`, `Custom` 등 |
| `Menu` | Window > Extensions 메뉴에 표시될 이름 |
| `Geometry Size` | 기본 panel 크기 |

Premiere Pro용 host 예시는 `Host Name="PPRO"` 형태다.

## Client JavaScript와 ExtendScript 연결

CEP panel의 browser-side JavaScript는 `CSInterface`를 통해 ExtendScript를 호출한다.

기본 패턴:

```javascript
var csInterface = new CSInterface();
csInterface.evalScript("hostFunction()");
```

host `.jsx`:

```javascript
function hostFunction() {
  // app, project, sequence 등 host ExtendScript API 사용
}
```

주의점:

- `evalScript()`는 string 기반 호출이므로 입력값 escaping과 injection 위험을 조심한다.
- 결과 callback을 설계해 성공/실패를 UI에 반영한다.
- ExtendScript는 ECMAScript 3 계열이므로 최신 JS 문법을 그대로 쓰면 안 된다.
- CEP panel JavaScript와 ExtendScript runtime은 다르다.

## CEP Extension 타입

공식 CEP Cookbook의 타입:

| Type | 특징 |
| --- | --- |
| `Panel` | 일반 Adobe app panel처럼 dock, workspace 참여, flyout menu 가능 |
| `ModalDialog` | host interaction을 막는 modal window |
| `Modeless` | host interaction은 막지 않는 별도 window |
| `Embedded` | Panel과 유사하지만 undock 불가 |
| `Custom` | invisible extension. lifecycle 동안 UI 표시 안 함 |

## Unsigned panel 개발 로드

개발 중 unsigned extension을 로드하려면 debug mode 설정이 필요하다. PProPanel README는 Premiere Pro 23.x에서 CEP11이 통합되어 기존 설정이 있어도 CSXS.11 key 설정이 다시 필요할 수 있다고 설명한다.

일반 설치 위치:

```text
Windows: C:\Program Files (x86)\Common Files\Adobe\CEP\extensions
macOS:   /Library/Application Support/Adobe/CEP/extensions
```

주의점:

- macOS는 root `/Library`이며 사용자 `~/Library`가 아니다.
- debug mode, log level, registry/plist 설정은 CEP version에 맞춰야 한다.
- Premiere Pro version이 바뀌면 CSXS key version도 달라질 수 있다.

## 디버그와 로깅

Adobe PProPanel README 기준:

- VS Code와 Adobe ExtendScript debugging extension을 사용한다.
- panel-side JavaScript와 ExtendScript를 각각 디버그한다.
- CEP logging을 켜면 진단이 가능하지만 성능에 영향을 줄 수 있다.

CEP log 예:

```text
Windows: %AppData%\Local\Temp\csxs11-PPRO.log
macOS:   /Library/Logs/CSXS/csxs11-PPRO.log
```

## 패키징과 배포

CEP extension은 `.zxp`로 패키징한다.

공식 자료에서 언급되는 도구:

- Adobe Exchange/Developer Distribution 흐름
- UPIA command-line utility
- `ZXPSignCMD`

ZXPSignCMD 흐름:

1. self-signed 또는 commercial certificate 준비
2. extension directory를 `.zxp`로 sign
3. timestamp authority 사용
4. Creative Cloud/Exchange/enterprise 배포 경로에 제출 또는 제공

UXP와의 차이:

- UXP는 `.ccx`와 Creative Cloud Desktop 설치 중심이다.
- CEP는 `.zxp`, signing, Extension Manager/UPIA 계열 흐름이 남아 있다.

## CEP 12 Cookbook 구현 참고

CEP 12 Cookbook은 다음 구현/호환성 정보를 제공한다.

- CEP는 CEF 기반 HTML extension runtime이다.
- CEP 12는 Chromium 99, Node.js 17.7.1 계열로 문서화되어 있다.
- Premiere Pro 25.0이 CEP 12 통합 표에 포함되어 있다.
- CEF/Node version 변경에 따라 node modules 재빌드나 업데이트가 필요할 수 있다.
- CSP, cookies, CORS 동작은 CEP version 업데이트에 따라 달라질 수 있다.
- `--enable-nodejs`, `--mixed-context` 같은 CEF command line 설정은 library 동작에 영향을 준다.

## UXP 이전 팁

| CEP 구현 | UXP 대응 |
| --- | --- |
| `CSXS/manifest.xml` | `manifest.json` |
| `Window > Extensions` menu | `Window > UXP Plugins` menu |
| `CSInterface.evalScript()` | `require("premierepro")` |
| CEP panel `Panel` | UXP `panel` entrypoint |
| CEP invisible/custom | UXP plugin lifecycle + hidden menu 옵션 검토 |
| ZXP signing | CCX packaging |
| arbitrary file/process access | permission, picker, token, consent 기반 접근 |

이전할 때는 단순 포팅보다 재구성이 필요하다. 공식 UXP migration 자료는 UXP가 browser가 아니며 CEP와 feature parity가 완전하지 않다고 설명한다.

## 공식 원문

- Adobe CEP Resources: https://github.com/Adobe-CEP/CEP-Resources
- CEP 12 Cookbook: https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md
- CEP Getting Started Guides: https://github.com/Adobe-CEP/Getting-Started-guides
- Adobe CEP Samples: https://github.com/Adobe-CEP/Samples
- PProPanel: https://github.com/Adobe-CEP/Samples/tree/master/PProPanel
- TypeScript sample: https://github.com/Adobe-CEP/Samples/tree/master/TypeScript
- CEP to UXP Migration Guide: https://github.com/Adobe-CEP/CEP-Resources/tree/master/UXP-Migration-Guide
- ZXPSignCMD: https://github.com/Adobe-CEP/CEP-Resources/tree/master/ZXPSignCMD

