# UXP Recipes Reference Tips

조사일: 2026-05-27 KST

이 문서는 Adobe Premiere Pro UXP 공식 Recipes 섹션의 구현 방법과 주의점을 기능별로 정리한다.

공식 Recipes는 짧은 코드 예시와 권한 설정을 중심으로 구성되어 있다. 모든 예시는 Premiere v25.6, UDT v2.2, Manifest v5 이상을 기준으로 다룬다.

## 1. Filesystem Operations

UXP는 기본적으로 sandboxed file access를 사용한다.

Sandbox 위치:

| 위치 | URL scheme | 접근 |
| --- | --- | --- |
| Plugin folder | `plugin:/` | read-only |
| Plugin data folder | `plugin-data:/` | read-write, persistent |
| Plugin temp folder | `plugin-temp:/` | read-write, temporary |
| Arbitrary path | `file:/` 또는 absolute path | `fullAccess` 필요 |

`localFileSystem` permission:

| 값 | 의미 | 권장 상황 |
| --- | --- | --- |
| `plugin` | plugin sandbox만 접근. 기본값 | config, plugin data, temp |
| `request` | file/folder picker로 사용자 선택 위치 접근 | 사용자 파일을 다루는 일반 workflow |
| `fullAccess` | unrestricted filesystem 접근 | 반드시 필요한 경우만 |

두 API 선택:

| API | 접근 방식 | 적합한 사용 |
| --- | --- | --- |
| `require("uxp").storage.localFileSystem` | Entry object 기반 | directory traversal, metadata, token, 여러 작업 |
| `require("fs")` | path 기반 | 단순 read/write, Node.js `fs`에 익숙한 작업 |

구현 팁:

- 먼저 `plugin`, 그 다음 `request`, 마지막으로 `fullAccess`를 고려한다.
- `fullAccess`는 사용자 설치 저항을 만들 수 있으므로 최소화한다.
- user-selected file/folder는 `getFileForOpening()`, `getFileForSaving()`, `getFolder()`를 사용한다.
- 반복 접근이 필요한 사용자 선택 항목은 session token 또는 persistent token을 만든다.
- persistent token은 `localStorage` 또는 plugin data folder에 저장한다.
- token은 파일 이동/삭제로 invalid가 될 수 있으므로 실패 시 token을 제거하고 다시 선택하게 한다.
- temp folder의 내용은 자동 삭제될 수 있으므로 중요한 데이터는 data folder 또는 사용자 지정 위치에 저장한다.
- file operation은 항상 `try...catch`로 감싸고, 인코딩은 명시한다.
- 오래 걸리는 batch 작업은 progress 또는 상태 메시지를 표시한다.

대표 패턴:

```javascript
const { localFileSystem, domains, fileTypes } = require("uxp").storage;

const file = await localFileSystem.getFileForOpening({
  initialDomain: domains.userDocuments,
  types: fileTypes.text
});

if (file) {
  const text = await file.read();
}
```

```javascript
const fs = require("fs");
const config = JSON.parse(await fs.readFile("plugin:/config.json", "utf8"));
await fs.writeFile("plugin-data:/state.json", JSON.stringify(config), "utf-8");
```

## 2. Network Operations

UXP plugin은 기본적으로 인터넷에 연결할 수 없다. `manifest.json`에 domain allowlist가 필요하다.

```json
{
  "requiredPermissions": {
    "network": {
      "domains": ["https://api.example.com", "https://*.adobe.io"]
    }
  }
}
```

API 선택:

| API | 적합한 상황 |
| --- | --- |
| `fetch()` | 대부분의 HTTP JSON/text/binary 요청 |
| `XMLHttpRequest` | progress event, upload tracking, legacy compatibility |
| `WebSocket` | real-time bidirectional client connection |

구현 팁:

- UXP에서 network API는 global로 제공되므로 import가 필요 없다.
- response는 `json()`, `text()`, `blob()` 등 필요한 타입으로 parse하고 모두 Promise이므로 `await`한다.
- allowlist에 없는 domain 요청은 permission error로 실패한다.
- macOS에서는 보안상 `http://`가 제한될 수 있으므로 `https://`를 사용한다.
- WebSocket은 client only다. plugin이 WebSocket server를 host할 수 없다.
- CORS는 서버가 허용해야 한다. plugin 쪽 manifest만으로 해결되지 않는다.
- timeout은 `AbortController`로 처리한다.
- HTTP 오류는 `response.ok`를 확인한다.
- network failure, offline, server failure, permission mismatch를 구분해 사용자에게 알려야 한다.

대표 패턴:

```javascript
async function safeFetch(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}
```

## 3. Launch External Processes

외부 파일 열기, 브라우저 열기, URL scheme 실행은 `uxp.shell` 모듈을 사용한다.

```javascript
const { shell } = require("uxp");
```

권한:

```json
{
  "requiredPermissions": {
    "launchProcess": {
      "extensions": [".pdf", ".mp4", ""],
      "schemes": ["https", "mailto"]
    }
  }
}
```

메서드:

| 메서드 | 용도 |
| --- | --- |
| `shell.openPath(path, developerText)` | 파일 또는 폴더를 OS 기본 앱으로 열기 |
| `shell.openExternal(url, developerText)` | URL scheme으로 브라우저/메일/앱 열기 |

구현 팁:

- 외부 실행에는 항상 사용자 동의 dialog가 필요하다.
- `developerText`는 사용자가 이해할 수 있는 명확한 설명으로 작성한다.
- folder open을 허용하려면 `extensions`에 빈 문자열 `""`을 넣는다.
- local file은 `openExternal("file://...")`이 아니라 `openPath()`를 사용한다.
- platform-specific scheme은 `require("os").platform()`으로 OS를 확인한 뒤 사용한다.
- URL query parameter는 `encodeURIComponent()`로 인코딩한다.
- CLI command 실행은 가능하지만 parameter 전달과 output capture에 제한이 있다. 외부 CLI를 핵심 workflow로 쓰려면 UXP만으로 충분한지 재검토한다.
- return value가 빈 문자열이면 성공, 그 외 문자열은 error/denial로 처리한다.

## 4. Clipboard Operations

Clipboard 접근은 `navigator.clipboard`를 사용한다.

권한:

| 값 | 의미 |
| --- | --- |
| `read` | clipboard 읽기 |
| `readAndWrite` | 읽기와 쓰기 |

API:

| 메서드 | 용도 |
| --- | --- |
| `navigator.clipboard.setContent()` | MIME object를 clipboard에 쓰기 |
| `navigator.clipboard.getContent()` | clipboard에서 MIME object 읽기 |

구현 팁:

- 필요한 최소 권한을 사용한다. 읽기만 필요하면 `read`를 쓴다.
- text는 `{ "text/plain": value }` 형태로 다룬다.
- clipboard에 text가 없을 수 있으므로 MIME key 존재를 확인한다.
- future consent 가능성을 고려해 권한 요청 이유를 명확히 설계한다.

대표 패턴:

```javascript
await navigator.clipboard.setContent({ "text/plain": "Premiere UXP" });
const data = await navigator.clipboard.getContent();
const text = data["text/plain"];
```

## 5. Host Environment Information

환경 감지는 세 모듈을 사용한다.

| 모듈 | 주요 정보 |
| --- | --- |
| `require("uxp").host` | host name, version, uiLocale |
| `require("uxp").versions` | UXP runtime version, plugin version |
| `require("os")` | platform, release, arch, memory, home directory |

구현 팁:

- macOS는 `os.platform() === "darwin"`, Windows는 `"win32"`로 감지한다.
- platform별 file path, URL scheme, keyboard shortcut, UI convention을 분기한다.
- API compatibility는 host version과 UXP version을 모두 확인한다.
- version string parse 실패 가능성도 고려한다.
- unsupported version이면 조용히 실패하지 말고 fallback 또는 명확한 안내를 제공한다.

## 6. CSS Styling

UXP는 표준 CSS 일부를 지원하며 class, inline style, JavaScript style 변경을 사용할 수 있다.

구현 방법:

- HTML class와 stylesheet 사용
- inline style 사용
- JavaScript의 `element.style` 사용
- theme class를 body에 적용하고 CSS variables로 전체 스타일 변경

Theme-aware 구현:

```javascript
function updateTheme(theme) {
  document.body.classList.remove("theme-light", "theme-dark");
  document.body.classList.add(theme.includes("dark") ? "theme-dark" : "theme-light");
}

document.theme.onUpdated.addListener(updateTheme);
updateTheme(document.theme.getCurrent());
```

주의점:

- UXP는 browser가 아니며 모든 CSS property를 지원하지 않는다.
- 공식 문서는 CSS Grid Layout이 사용 가능하지 않다고 경고한다.
- CSS preprocessor Sass/SCSS는 UXP가 직접 이해하지 못하므로 build step으로 CSS로 transpile해야 한다.
- Premiere UXP는 다른 Adobe 앱의 Spectrum CSS variables 일부가 아직 지원되지 않을 수 있다.
- UI 일관성을 위해 Spectrum components 사용을 우선 검토한다.

## 7. Creating HTML Elements

UI element는 HTML markup 또는 JavaScript DOM method로 만들 수 있다.

| 방식 | 적합한 상황 |
| --- | --- |
| HTML markup | panel UI, 정적 구조, 유지보수 |
| JavaScript DOM 생성 | command-only modal, 동적 UI |
| Spectrum Widgets `sp-*` 동적 생성 | `document.createElement("sp-button")` 가능 |
| Spectrum Web Components | HTML markup 정의 필요 |

주의점:

- Command plugin은 지속 panel UI가 없으므로 modal dialog를 JS로 생성하는 패턴이 자주 쓰인다.
- 동적으로 생성한 dialog도 document에 append 후 show/showModal/uxpShowModal로 표시한다.
- 이벤트 리스너를 반복해서 붙이지 않도록 guard를 둔다.

## 8. HTML Events And Listeners

공식 문서는 JavaScript event listener 방식을 권장한다.

권장:

```javascript
button.addEventListener("click", handleClick);
```

가능하지만 주의:

```html
<button onclick="handleClick(event)">Click</button>
```

inline event handler를 쓰려면 다음 권한이 필요하다.

```json
{
  "requiredPermissions": {
    "allowCodeGenerationFromStrings": true
  }
}
```

주의점:

- `allowCodeGenerationFromStrings`는 string에서 code execution을 허용하므로 보안 위험이 있다.
- `addEventListener()`는 같은 element에 여러 listener를 붙일 수 있어 유지보수에 유리하다.
- Spectrum component도 일반 DOM event처럼 listener를 붙인다.

자주 쓰는 event:

- `click`
- `input`
- `change`
- `submit`
- `keydown`
- `keyup`
- `focus`
- `blur`

## 9. Debugging Techniques

기본은 UDT Debug이다. 간단한 확인은 console logging과 dialog debugging을 쓴다.

구현 팁:

- `console.log`, `console.warn`, `console.error`를 구분해 사용한다.
- UDT Debug를 열면 Chromium DevTools 기반 console, DOM inspector, sources, network를 볼 수 있다.
- `alert()`, `confirm()`, `prompt()`는 Premiere에서 아직 완전하지 않을 수 있다고 공식 문서가 경고한다.
- alert 계열을 쓰려면 manifest에 `featureFlags.enableAlerts`가 필요하다.
- production build에는 debug UI와 developer tools 노출을 제거한다.

## 10. JavaScript Modules

UXP plugin은 CommonJS module system을 사용한다.

```javascript
// utils.js
function multiply(a, b) {
  return a * b;
}

module.exports = { multiply };
```

```javascript
// index.js
const { multiply } = require("./utils.js");
```

구현 팁:

- 상대 경로를 명확히 적고 `.js` 확장자를 포함한다.
- UXP `require()`는 global path를 탐색하지 않는다.
- 큰 plugin은 `lib/`, `components/`, `services/` 같은 구조로 나누는 것이 유지보수에 좋다.
- JSON 파일은 `require("./manifest.json")`처럼 import할 수 있다.
- HTML/CSS fragment는 `require()`가 아니라 `fetch()` 또는 file API를 사용한다.

## 공식 원문

- Recipes root: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/
- Filesystem Operations: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/filesystem-operations/
- Network Operations: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/network/
- Launch External Processes: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/external-process/
- Clipboard Operations: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/clipboard/
- Host Environment Information: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/host-info/
- CSS Styling: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/css-styling/
- Creating HTML Elements: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/html-elements/
- HTML Events and Listeners: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/html-events/
- Debugging Techniques: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/debug/
- JavaScript Modules: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/js-modules/

