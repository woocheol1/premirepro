# Official Samples Reference

조사일: 2026-05-27 KST

AdobeDocs의 `uxp-premiere-pro-samples` 저장소는 Premiere Pro UXP 공식 샘플이다. 공식 문서는 새로 시작할 때 UDT starter templates와 이 samples repository를 같이 보라고 안내한다.

## 공식 샘플 저장소

- Repository: https://github.com/AdobeDocs/uxp-premiere-pro-samples
- API docs: https://developer.adobe.com/premiere-pro/uxp/

공식 root README 기준 prerequisites:

| Tool | Version |
| --- | --- |
| Premiere Pro stable 또는 beta | 25.2 이상 |
| UXP Developer Tool | 2.2 이상 |
| Node.js | LTS 18.x 이상 |
| Code editor | VS Code, Cursor 등 |

Premiere Pro Developer Mode를 Settings > Plugins > Enable developer mode에서 켜고 재시작해야 한다.

## 샘플 목록

| Sample | 용도 | Stack | Build |
| --- | --- | --- | --- |
| `premiere-api` | Premiere UXP API 전반을 버튼으로 실행해 보는 reference panel | TypeScript | 필요 |
| `metadata-handler` | project item metadata 관리 production-style workflow | JavaScript | 불필요 |
| `oauth-workflow-sample` | OAuth 2.0 authorization-code flow 예시 | JavaScript + Node.js server | server 필요 |

## `premiere-api`

가장 중요한 공식 참조 샘플이다. 특정 API가 어떻게 동작하는지 보고 싶을 때 먼저 실행해 볼 패널이다.

구조:

```text
sample-panels/premiere-api/
  html/
    src/
    assets/
    scripts/
    index.ts
    index.html
    manifest.json
    package.json
    tsconfig.json
    eslint.config.mjs
  build-html/
    manifest.json
```

중요점:

- source는 `html/` 아래에 있다.
- UDT는 build 후 생성되는 `build-html/manifest.json`을 가리켜야 한다.
- `build-html/`은 `npm run build` 전에는 없다.
- TypeScript 변경 후에는 `npm run build`와 UDT Reload가 필요하다.
- `manifest.json` 변경 후에는 UDT Unload 후 Load가 필요하다.
- `fix-imports.js` post-build step은 TypeScript가 만든 불필요한 `exports.__esModule` 관련 런타임 문제를 방지한다.

Build:

```bash
cd sample-panels/premiere-api/html
npm install
npm run build
```

API area map:

| File | 다루는 기능 |
| --- | --- |
| `project.ts` | project open/save/close, active project |
| `sequence.ts` | sequence 생성, tracks, in/out, frame rate, settings |
| `projectPanel.ts` | project items, bins, media paths, proxy, labels |
| `markers.ts` | sequence marker 생성/이동/삭제, marker colors |
| `metadata.ts` | XMP metadata, project panel columns, schema |
| `effects.ts` | effect 추가/적용/제거 |
| `transition.ts` | clip start/end transition 추가/제거 |
| `keyframe.ts` | value, keyframe, interpolation |
| `sourceMonitor.ts` | source monitor open/play/pause/position/close |
| `encoderManager.ts` | encode, XMP, encoder launch |
| `export.ts` | sequence frame/full sequence export |
| `import.ts` | file, sequence, After Effects components import |
| `eventManager.ts` | project/encoder event listening |
| `sequenceEditor.ts` | overwrite/insert, MOGRT, clone/remove |
| `transcript.ts` | transcript import/export |
| `projectConverter.ts` | AAF, FCPXML, OTIO export |
| `settings.ts` | scratch disk, ingest settings |
| `appPreference.ts` | application preferences |
| `properties.ts` | sequence properties |
| `prProduction.ts` | active production, production scratch disk |
| `utils.ts` | shared logging |

## `metadata-handler`

metadata workflow를 다루는 production-style panel이다.

기능 범위:

- project item metadata 관리
- column-to-column copy/exchange
- prefix/suffix/sequence numbering을 활용한 batch update
- metadata export
- clip marker export

주의점:

- 공식 README는 다중 선택 항목 metadata update가 item별 individual action으로 수행되어 history/undo queue가 많이 채워질 수 있다고 기록한다.
- 많은 항목을 한 번에 바꾸는 workflow는 undo/redo 영향과 사용자 안내를 따로 설계해야 한다.
- no-build JavaScript sample이므로 UDT에서 해당 `manifest.json`을 바로 Add/Load한다.

## `oauth-workflow-sample`

OAuth 2.0 authorization-code flow를 Premiere UXP plugin에서 구현하는 예시다. Dropbox API를 예로 사용한다.

구성 요소:

- Premiere Pro UXP plugin
- local Node.js server endpoints
- service provider OAuth endpoints

공식 workflow:

1. Plugin이 local server에 session ID를 요청한다.
2. Server가 Premiere session용 unique ID를 반환한다.
3. Plugin이 browser를 열어 server endpoint로 보낸다.
4. 사용자가 browser에서 server와 service 권한을 승인한다.
5. Server/service가 OAuth code grant workflow를 처리한다.
6. Server가 access token을 session ID와 연결해 저장한다.
7. Plugin이 token 준비 여부를 polling/request한다.
8. Plugin이 token을 이용해 server를 통해 service API를 호출한다.

Configuration 핵심:

- Dropbox app 생성
- `account_info.read` scope 활성화
- `Full Dropbox` access type 선택
- Redirect URI를 `http://localhost:8000/callback`로 설정
- `public/config.js`에 API key, secret, public URL 설정
- `server` 폴더에서 `npm install`, `npm start`

주의점:

- OAuth workflow는 plugin 단독으로 끝나지 않고 server component가 필요하다.
- client secret을 plugin bundle에 직접 넣지 않는 구조가 중요하다.
- browser-based login flow가 중단될 수 있으므로 timeout, retry, cancel UX가 필요하다.
- external browser open에는 UXP `launchProcess`/shell permission 설계를 확인해야 한다.

## 샘플을 자기 프로젝트에 적용하는 법

1. 공식 docs에서 개념을 먼저 읽는다.
2. 같은 기능을 `premiere-api` sample에서 찾아 실행한다.
3. 해당 `src/*.ts` 파일의 API 호출 흐름을 확인한다.
4. 내 plugin의 manifest permission과 minVersion을 맞춘다.
5. JavaScript project면 필요한 부분만 CommonJS 방식으로 옮긴다.
6. TypeScript project면 `@adobe/premierepro` 타입을 설치하고 sample 구조를 따른다.
7. UDT Debug에서 console과 runtime result를 확인한다.

## 공식 원문

- Starters and samples: https://developer.adobe.com/premiere-pro/uxp/resources/starters-samples/
- UXP Premiere Pro samples: https://github.com/AdobeDocs/uxp-premiere-pro-samples
- `premiere-api`: https://github.com/AdobeDocs/uxp-premiere-pro-samples/tree/main/sample-panels/premiere-api
- `metadata-handler`: https://github.com/AdobeDocs/uxp-premiere-pro-samples/tree/main/sample-panels/metadata-handler
- `oauth-workflow-sample`: https://github.com/AdobeDocs/uxp-premiere-pro-samples/tree/main/sample-panels/oauth-workflow-sample

