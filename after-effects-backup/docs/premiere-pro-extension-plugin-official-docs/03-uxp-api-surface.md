# UXP API Surface

UXP 플러그인은 두 API 층을 함께 사용한다.

- UXP Core APIs: UI, 파일, 네트워크, 클립보드, OS 정보, shell 같은 공통 기능
- Premiere DOM APIs: 프로젝트, 시퀀스, 트랙, 클립, 마커, 이펙트, 익스포트 같은 Premiere 도메인 기능

## 접근 방식

UXP Core API는 전역 객체 또는 `require()` 모듈로 접근한다.

```javascript
const uxp = require("uxp");
const fs = require("fs");
const os = require("os");
```

Premiere DOM API는 `premierepro` 모듈로 접근한다.

```javascript
const app = require("premierepro");
```

공식 문서는 HTML DOM과 Premiere DOM을 구분하라고 강조한다. HTML DOM은 패널 UI를 조작하고, Premiere DOM은 프로젝트/시퀀스/클립 등 Premiere 문서 모델을 조작한다.

## 비동기성

UXP의 Premiere API는 CEP/ExtendScript와 다르다.

- CEP/ExtendScript 호출은 동기식이어서 Premiere UI를 막을 수 있었다.
- UXP의 method 호출은 대체로 비동기이며 Promise를 반환한다.
- 속성 getter/setter는 개발자가 다루기 쉽게 동기식처럼 설계된 항목이 있다.

샘플 저장소의 `premiere-api` 패널은 `async`/`await` 패턴을 참고하기 좋은 공식 예제다.

## 버전 호환성

호환성은 두 축으로 봐야 한다.

| 축 | 의미 |
| --- | --- |
| Premiere version | 어떤 Premiere DOM API를 쓸 수 있는지 결정 |
| UXP version | 어떤 UXP Core API를 쓸 수 있는지 결정 |

예를 들어 공식 문서는 Premiere v25.6이 UXP v8.1을 포함한다고 설명한다. 특정 API가 더 높은 UXP 또는 Premiere 버전에만 있으면, 낮은 버전에서 오류가 날 수 있다. 따라서 manifest의 `host.minVersion`, 런타임 버전 체크, fallback을 같이 설계해야 한다.

## 주요 Premiere DOM 영역

공식 `ppro_reference`는 Application, Project, Sequence, Track, Clip, Marker, Metadata, EncoderManager, SourceMonitor, Transcript 등 Premiere 객체 모델을 문서화한다. 저장소 기준으로 class 문서가 수십 개 있고, 이벤트와 constants도 별도 섹션으로 제공된다.

플러그인에서 자주 보게 되는 영역:

- 프로젝트 열기/닫기, active project 조회
- active sequence 조회와 sequence 설정
- 비디오/오디오 트랙과 track item 접근
- clip/project item metadata 처리
- marker 생성/조회
- effects, components, transitions 제어
- import/export, encoder 관련 기능
- transcript, project conversion 관련 API

## 주요 UXP Core 영역

공식 UXP JavaScript Reference는 다음 범주를 제공한다.

- Global Members: Crypto, Fetch, WebSocket, Clipboard, HTML DOM, HTML Events 등
- Modules: `uxp`, `fs`, `os`
- `uxp` 하위 모듈: entry points, host information, secure storage, persistent file storage, plugin manager, shell, versions, XMP

파일 시스템과 네트워크는 `manifest.json`의 `requiredPermissions` 설계가 중요하다. 외부 파일/링크/프로세스 접근은 사용자의 동의와 권한 선언이 얽힌다.

## UI API

공식 문서는 UXP UI 구성 방식으로 세 가지를 설명한다.

- 표준 HTML elements
- Spectrum UXP Widgets
- Spectrum Web Components

Premiere용 문서는 앞으로 Spectrum Web Components 사용을 권장한다. React 사용 시 React Spectrum 자체보다 Spectrum Web Components의 React wrappers를 검토하라는 FAQ도 있다.

## TypeScript와 ESLint

공식 샘플 저장소는 다음 패키지를 안내한다.

- `@adobe/premierepro`: Premiere Pro UXP API TypeScript declarations
- `@adobe/eslint-plugin-premierepro`: Premiere UXP API 호출 실수를 잡는 ESLint 플러그인

JavaScript 프로젝트에서도 `jsconfig.json`에 타입을 지정하면 Cursor/VS Code 자동완성과 inline docs를 활용할 수 있다.

## 공식 원문

- Understanding UXP APIs: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/apis/
- Premiere DOM APIs: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/dom-apis/
- Premiere API Reference: https://developer.adobe.com/premiere-pro/uxp/ppro_reference/
- UXP API Reference: https://developer.adobe.com/premiere-pro/uxp/uxp-api/
- User Interfaces: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/user-interfaces/
- TypeScript Support: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/typescript-support/
- ESLint Support: https://developer.adobe.com/premiere-pro/uxp/resources/fundamentals/eslint-support/
- Recipes: https://developer.adobe.com/premiere-pro/uxp/resources/recipes/
- UXP Premiere Pro Samples: https://github.com/AdobeDocs/uxp-premiere-pro-samples

