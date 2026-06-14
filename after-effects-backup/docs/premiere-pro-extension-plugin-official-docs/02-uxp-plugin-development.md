# UXP Plugin Development

UXP는 Premiere Pro 신규 확장 개발의 기본 경로다. JavaScript, HTML, CSS로 플러그인을 만들고, Premiere DOM API로 프로젝트와 시퀀스를 조작한다.

## 필수 도구

| 항목 | 공식 문서 기준 |
| --- | --- |
| Premiere Pro | v25.6 이상 |
| UXP Developer Tool | v2.2 이상 |
| 개발자 모드 | Premiere 설정의 Plugins 탭에서 Enable developer mode 활성화 후 재시작 |
| 코드 편집기 | VS Code, Cursor 등 |
| Node.js | 프레임워크, 번들러, TypeScript 샘플 사용 시 필요 |

UDT는 플러그인 생성, 로드, 감시, 디버그, 패키징을 담당한다. 첫 실행 때 Developer Mode를 활성화해야 하며 관리자 권한이 필요할 수 있다.

## 기본 프로젝트 구조

UDT의 `premierepro-quick-starter` 템플릿은 대체로 아래 구조를 만든다.

```text
plugin-root/
  manifest.json
  index.html
  index.js
  README.md
```

`manifest.json`은 플러그인의 ID, 이름, 버전, 호스트 호환성, entrypoints, 권한을 정의한다. UI는 HTML/CSS/Spectrum 컴포넌트로 만들고, 로직은 UXP JavaScript 런타임에서 실행된다.

## 개발 워크플로

1. UDT에서 Create Plugin 또는 Add Plugin으로 플러그인을 등록한다.
2. Premiere Pro를 실행하고 UDT가 Premiere를 인식하는지 확인한다.
3. Load 또는 Load & Watch로 플러그인을 로드한다.
4. 소스 파일 수정은 Watch가 자동 반영한다.
5. `manifest.json` 수정 후에는 Unload 후 다시 Load해야 한다.
6. Debug를 열면 Chromium DevTools 기반 디버거로 Elements, Console, Sources, Network를 볼 수 있다.

## Entry Points

UXP 플러그인의 실행 표면은 `entrypoints`다.

| 타입 | 용도 | UI 성격 |
| --- | --- | --- |
| `panel` | 지속적으로 열어두는 도킹 가능한 작업 UI | Premiere 패널처럼 동작 |
| `command` | 메뉴에서 실행되는 단발성 작업 | UI 없음 또는 modal dialog |

하나의 플러그인은 여러 panel과 여러 command를 동시에 가질 수 있다. 모든 항목은 Premiere의 Window > UXP Plugins 메뉴 아래에 플러그인별로 묶인다.

## `entrypoints.setup()`

JavaScript에서는 `uxp` 모듈의 `entrypoints.setup()`으로 manifest의 entrypoint ID와 구현 코드를 연결한다.

주요 hook:

- Plugin: `create()`, `destroy()`
- Panel: `create(rootNode)`, `show(rootNode)`, `hide(rootNode)`, `destroy(rootNode)`
- Command: manifest의 command ID와 같은 키에 handler 연결

공식 문서는 Premiere에서 일부 panel lifecycle hook 동작이 아직 기대와 다를 수 있다고 경고한다. 라이프사이클에 강하게 의존하는 기능은 실제 Premiere 버전에서 검증해야 한다.

## Manifest 핵심

| 필드 | 의미 |
| --- | --- |
| `manifestVersion` | Premiere UXP 기본 문서는 manifest version 5를 다룬다. Hybrid는 version 6 이상이 필요하다. |
| `id` | 플러그인 고유 ID. Marketplace 배포 시 Developer Distribution의 ID와 일치해야 한다. |
| `name` | 사용자에게 보이는 플러그인 이름 |
| `version` | `major.minor.patch` 형식 |
| `host` | 예: `{ "app": "premierepro", "minVersion": "25.6.0" }` |
| `entrypoints` | `panel`, `command` 선언 |
| `requiredPermissions` | 네트워크, 파일, 클립보드, 외부 실행 등 권한 |
| `addon` | UXP Hybrid Plugin의 `.uxpaddon` 선언 |

개발 중에는 `host`를 배열로 둘 수 있지만, 배포용 `.ccx`는 단일 host object여야 한다. Marketplace 검증에서 배열 host는 실패할 수 있다.

## Modal Dialog

Panel과 Command 모두 modal dialog를 열 수 있다. Command는 별도 지속 UI가 없으므로 입력이 필요한 단발 작업에 modal dialog가 적합하다. Panel에서는 설정, 확인, 보조 입력처럼 집중이 필요한 순간에만 사용하는 편이 좋다.

## 공식 원문

- Building your first UXP plugin: https://developer.adobe.com/premiere-pro/uxp/plugins/
- Essential Development Tools: https://developer.adobe.com/premiere-pro/uxp/introduction/essentials/dev-tools/
- Plugin Concepts: https://developer.adobe.com/premiere-pro/uxp/plugins/concepts/
- UXP Manifest: https://developer.adobe.com/premiere-pro/uxp/plugins/concepts/manifest/
- UXP Entrypoints: https://developer.adobe.com/premiere-pro/uxp/plugins/concepts/entrypoints/
- Panels and Commands: https://developer.adobe.com/premiere-pro/uxp/plugins/concepts/panels-and-commands/
- Plugin Tutorials: https://developer.adobe.com/premiere-pro/uxp/plugins/tutorials/

