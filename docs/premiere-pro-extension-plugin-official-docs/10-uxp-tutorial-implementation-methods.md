# UXP Tutorial Implementation Methods

조사일: 2026-05-27 KST

이 문서는 Adobe Premiere Pro UXP 공식 Tutorials 섹션에 있는 구현 방법을 실행 관점으로 재정리한 것이다.

공식 Tutorials는 다음 주제를 다룬다.

- UDT Deep Dive
- Add Lifecycle Hooks
- Add Commands
- Add Multiple Panels
- Add Modal Dialogs
- Inter Plugin Communication

## 1. UDT 개발 도구 사용법

UDT는 UXP 플러그인의 생성, 등록, 로드, 감시, 디버그, 패키징을 담당한다.

주요 구현 흐름:

1. Premiere Pro와 UDT를 실행한다.
2. UDT에서 Connected Applications에 Premiere가 보이는지 확인한다.
3. Create Plugin으로 새 플러그인을 만들거나 Add Plugin으로 기존 `manifest.json`을 등록한다.
4. Load 또는 Load & Watch로 Premiere에 로드한다.
5. Debug 버튼으로 DevTools를 열어 console, network, DOM, sources를 검사한다.
6. Package로 `.ccx` 배포 패키지를 만든다.

주의점:

- Load & Watch는 소스 변경 자동 반영에 유용하지만 `manifest.json` 변경은 자동 반영되지 않는다.
- manifest 변경 후에는 Unload 후 다시 Load 또는 Load & Watch가 필요하다.
- 번들러/프레임워크 프로젝트는 source manifest와 distribution folder를 UDT Advanced options로 연결하는 방식이 권장된다.
- UDT가 npm/yarn dependency를 자동 설치하지 않는다. 별도로 `npm install` 또는 `yarn install`이 필요하다.
- TypeScript 프로젝트는 build step이 있으므로 UDT Watch만으로는 변경이 반영되지 않을 수 있다.

## 2. Command Entrypoint 구현

Command는 Premiere 메뉴의 Window > UXP Plugins 아래에 나타나는 단발성 실행 항목이다.

필수 단계:

1. `manifest.json`의 `entrypoints`에 `"type": "command"`를 선언한다.
2. command별 `id`와 `label`을 지정한다.
3. JavaScript에서 handler function을 만든다.
4. `entrypoints.setup()` 또는 `module.exports`로 command ID와 handler를 연결한다.

두 가지 연결 방법:

| 방법 | 사용 상황 | 핵심 |
| --- | --- | --- |
| `entrypoints.setup()` | 패널과 커맨드를 같이 쓰거나 entrypoint가 여러 개인 일반 플러그인 | `commands: { commandId: handler }` |
| `module.exports` | UI가 없는 command-only 소형 플러그인 | `main`을 JS 파일로 지정하고 `module.exports.commands` 사용 |

주의점:

- `entrypoints.setup()`은 한 번만 호출할 수 있다. 여러 entrypoint가 필요하면 한 번의 setup 호출에 모두 넣어야 한다.
- Command는 지속 UI가 없지만 modal dialog를 띄워 입력이나 결과 표시를 할 수 있다.
- `label`은 localization 가능한 구조로 둘 수 있다.

최소 구조:

```javascript
const { entrypoints } = require("uxp");

function runCommand() {
  console.log("Command invoked");
}

entrypoints.setup({
  commands: {
    myCommand: runCommand
  }
});
```

```json
{
  "entrypoints": [
    {
      "type": "command",
      "id": "myCommand",
      "label": { "default": "Run Command" }
    }
  ]
}
```

## 3. Lifecycle Hooks 구현

Lifecycle hook은 plugin 또는 panel의 생성, 표시, 숨김, 파괴 시점에 실행되는 callback이다.

공식 문서 기준 hook:

| 레벨 | Hook | 용도 |
| --- | --- | --- |
| Plugin | `create()` | plugin container 생성 시 setup |
| Plugin | `destroy()` | plugin unload 전 cleanup |
| Panel | `create(rootNode)` | panel DOM 생성 시 초기화 |
| Panel | `show(rootNode, data)` | panel 표시 시 DOM 추가/상태 갱신 |
| Panel | `hide(rootNode, data)` | panel 숨김 시 cleanup |
| Panel | `destroy(rootNode)` | panel 파괴 시 cleanup |

주의점:

- 이 튜토리얼은 panel이 있는 plugin에 적용된다. command에는 별도 lifecycle hook이 없다.
- Premiere에서 `hide()`와 `destroy()` hook은 아직 기대대로 동작하지 않을 수 있다고 공식 문서가 경고한다.
- multi-panel plugin에서는 lifecycle hook이 panel별로 완전히 구분되지 않고 모두 fire될 수 있는 제한이 있다.
- 대부분의 hook은 Promise를 반환할 수 있다.

구현 팁:

- DOM을 panel별로 다르게 붙여야 하면 `show(rootNode)`에서 해당 panel content를 append한다.
- cleanup을 `hide()`에만 의존하지 말고 재진입 가능한 UI 구성으로 만든다.
- hook 안에서 오래 걸리는 작업은 async 처리하고 사용자가 알 수 있는 상태 표시를 둔다.

## 4. Multiple Panels 구현

하나의 UXP plugin은 여러 panel entrypoint를 가질 수 있다. 각 panel은 Window > UXP Plugins > Plugin Name 아래 별도 메뉴 항목으로 나타난다.

구현 방식:

1. `manifest.json`에 여러 `"type": "panel"` entrypoint를 선언한다.
2. 각 panel에 고유 `id`, `label`, size constraints를 준다.
3. 동일 HTML document를 공유할지, HTML fragment를 나눌지 결정한다.
4. `entrypoints.setup().panels`에 panel ID별 hook을 정의한다.
5. 필요하면 `pluginManager`와 `showPanel()`로 다른 panel을 programmatically open한다.

중요 개념:

- 여러 panel은 같은 JavaScript context를 공유할 수 있다.
- 같은 context를 공유하면 변수, 함수, custom event로 panel 간 통신이 가능하다.
- panel은 API로 열 수 있지만 닫는 것은 사용자가 Premiere UI에서 해야 한다.
- programmatic panel control에는 `ipc.enablePluginCommunication` permission이 필요하다.

권한 예:

```json
{
  "requiredPermissions": {
    "ipc": { "enablePluginCommunication": true }
  }
}
```

UI 구성 방법:

| 방법 | 장점 | 주의점 |
| --- | --- | --- |
| 단일 `index.html`에 여러 wrapper 배치 | 단순하고 panel 간 상태 공유가 쉬움 | 불필요한 DOM이 한 문서에 커질 수 있음 |
| panel별 HTML fragment를 `fetch()`로 로드 | 코드 분리와 유지보수에 좋음 | 비동기 로드와 event listener 연결 순서 관리 필요 |

## 5. Modal Dialog 구현

Modal dialog는 Premiere와의 상호작용을 막고 사용자 입력/확인을 받는 임시 창이다. Command UI 또는 Panel 보조 UI로 쓸 수 있다.

기본 방법:

1. HTML에 `<dialog>` 요소를 둔다.
2. JavaScript에서 dialog element를 찾는다.
3. `dialog.uxpShowModal(options)`를 호출한다.
4. dialog 내부 버튼에서 `dialog.close(value)`로 닫는다.
5. `uxpShowModal()`의 Promise 결과를 `await`해서 후속 작업을 처리한다.

`uxpShowModal()` 주요 option:

| Option | 의미 |
| --- | --- |
| `title` | dialog 제목 |
| `titleVisibility` | 제목 표시 여부 |
| `resize` | resize 허용 여부 |
| `size` | 기본 크기 |
| `minSize` | 최소 크기 |
| `maxSize` | 최대 크기 |

반환값 처리:

- `dialog.close("ok")`면 caller가 `"ok"`를 받는다.
- `dialog.close("cancel")`이면 `"cancel"`을 받는다.
- 사용자가 OS 창 닫기 버튼이나 Esc로 닫으면 `"reasonCanceled"`를 받을 수 있다.
- `"reasonCanceled"`를 반드시 정상 cancel 흐름으로 처리해야 한다.

복잡한 dialog 구현 팁:

- 여러 `<dialog>`를 둘 수 있지만 같은 modal origin에서는 한 번에 하나만 여는 것이 기본이다.
- dialog 안에서 다른 dialog를 열어 chained modal flow를 만들 수 있다.
- `require("./manifest.json")`로 plugin version 같은 metadata를 읽을 수 있다.
- 외부 HTML fragment는 `fetch("./fragment.html").then(res => res.text())`로 로드한다.
- Template Literal로 `innerHTML`을 만들 때는 `trim()`으로 앞뒤 공백을 제거하는 것이 안전하다.
- 복잡한 dialog는 Singleton class로 만들고 DOM element와 event listener 중복 생성을 막는다.
- listener 중복 방지를 위해 `dataset.listenersAttached` 같은 guard를 둘 수 있다.
- dialog CSS는 dialog 전용 class로 scope를 걸어 panel CSS와 충돌하지 않게 한다.
- validation 실패는 조용히 무시하지 말고 alert, inline message 등으로 사용자가 알 수 있게 한다.
- `alert()`를 쓰려면 manifest에 `featureFlags.enableAlerts`가 필요하다.

## 6. Inter Plugin Communication 구현

Inter Plugin Communication은 같은 Premiere 안에 설치된 다른 UXP plugin의 command를 실행하거나 panel을 표시하는 기능이다.

역할:

- Requester: 다른 plugin을 찾고 호출하는 쪽
- Responder: command/panel entrypoint를 노출하고 호출받는 쪽

Requester 권한:

```json
{
  "requiredPermissions": {
    "ipc": { "enablePluginCommunication": true }
  }
}
```

Requester 구현 흐름:

1. `const { pluginManager } = require("uxp")`
2. `pluginManager.plugins`에서 target plugin ID를 찾는다.
3. `plugin.enabled`로 활성 상태를 확인한다.
4. `plugin.manifest.commands`와 `plugin.manifest.panels`로 실제 entrypoint를 확인한다.
5. `plugin.invokeCommand("commandId", payload)`로 command를 실행한다.
6. `plugin.showPanel("panelId")`로 panel을 표시한다.

Responder 구현 흐름:

1. manifest에 호출받을 command와 panel entrypoint를 선언한다.
2. `entrypoints.setup()`에서 command handler를 구현한다.
3. payload를 받을 command는 argument 구조를 안전하게 확인한다.

주의점:

- entrypoint가 없어도 명확한 오류가 보이지 않을 수 있다. 호출 전 `plugin.manifest.commands`, `plugin.manifest.panels`를 확인한다.
- 사용자가 Creative Cloud Desktop에서 plugin을 비활성화했을 수 있으므로 `plugin.enabled`를 확인한다.
- payload에 method/function은 전달할 수 없다.
- cross-application communication은 지원하지 않는다. 예: Premiere에서 Photoshop plugin 호출 불가.
- `showPanel()`은 panel을 표시할 수 있지만 숨기거나 닫을 수는 없다.

## 공식 원문

- Plugin Tutorials: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/
- UDT Deep Dive: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/udt-deep-dive/
- Plugin Workflows: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/udt-deep-dive/plugin-workflows/
- Add Commands: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/add-commands/
- Add Lifecycle Hooks: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/add-lifecycle-hooks/
- Add Multiple Panels: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/add-panels/
- Add Modal Dialogs: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/add-modal-dialogs/
- Inter Plugin Communication: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/inter-plugin-comm/

