# Harness Run: Codex CLI Title Generation First Test Plan

Date: 2026-06-10
Mode: run
Project: `C:\CursorDevelopment\app\auto_movie2`
Harness: `harnesses/codex-cli-imagegen-bridge`

## 결론: 추천 연결 방식 1안

추천 1안은 기존 AI provider factory에 `codex`를 넣지 않고, Flask backend에 별도 Codex CLI local bridge surface를 추가하는 방식이다.

1차 검증은 Settings 화면에 `Codex CLI` 전용 카드를 추가하고, 이 카드에서:

1. `Codex CLI 연결 확인`
2. binary/version/auth status 표시
3. 샘플 주제로 `제목 생성 테스트`

까지 수행한다.

기존 `/api/ai/generate-titles`와 `TitleSynopsisSelector`에 바로 `provider='codex'`를 끼워 넣는 방식은 1차 테스트로 부적합하다. 해당 경로는 시작부터 API key를 요구하고, `get_ai_service(provider)`가 현재 Google provider만 지원하기 때문이다.

## 공식 Codex 근거

- Codex manual helper 결과: local manual already current.
- Manual path: `C:\Users\User\AppData\Local\Temp\openai-docs-cache\codex-manual.md`
- Official Codex CLI docs: https://developers.openai.com/codex/cli
- Official Codex CLI reference: https://developers.openai.com/codex/cli/reference
- Official Codex auth docs: https://developers.openai.com/codex/auth
- Official Codex AGENTS.md guidance: https://developers.openai.com/codex/guides/agents-md
- Codex CLI non-interactive mode: `codex exec` 사용. `codex-manual.md:8099`
- `codex exec`는 progress를 `stderr`, 최종 agent message를 `stdout`에 출력한다. `codex-manual.md:8121`
- `--json`을 켜면 stdout이 JSONL event stream이 된다. `codex-manual.md:8162`, `codex-manual.md:8168`
- `codex exec`는 저장된 CLI auth를 기본 재사용한다. `codex-manual.md:8223`
- automation에서 job-level `OPENAI_API_KEY`/`CODEX_API_KEY` 노출은 피해야 한다. `codex-manual.md:8231`
- 설치된 CLI 확인:
  - `codex --version`: `codex-cli 0.139.0`
  - `codex login status --help`: `status` command 확인
  - `codex exec --help`: `--json`, `--ephemeral`, `--sandbox`, `--cd`, `--output-schema`, `--output-last-message` 확인

## 현재 구조 근거

### Backend routing

| 대상 | 근거 | 판단 |
| --- | --- | --- |
| AI controller prefix | `backend/app/__init__.py:288` | `ai_controller_bp`는 `/api/ai` prefix로 등록된다. |
| Settings controller prefix | `backend/app/__init__.py:286` | Settings route는 `/api` prefix에 붙는다. |
| Thumbnail Wizard prefix | `backend/app/__init__.py:383`, `backend/app/__init__.py:425` | `/api/thumbnail-wizard/recommend-titles`가 별도 feature route다. |

### 기존 제목 생성

| 대상 | 근거 | 판단 |
| --- | --- | --- |
| 대본 단계 제목 생성 route | `backend/app/api/controllers/ai_controller.py:5219` | `/api/ai/generate-titles`가 1차 응답 shape 참고 대상이다. |
| request 필드 | `backend/app/api/controllers/ai_controller.py:5223`-`backend/app/api/controllers/ai_controller.py:5237` | topic, genre, contentType, contentFormat, language, tone, count, provider, model, additionalContext, titleStyleProfile, titleStyleMix를 받는다. |
| 기존 API key gate | `backend/app/api/controllers/ai_controller.py:5239`-`backend/app/api/controllers/ai_controller.py:5241` | Codex CLI auth에는 맞지 않는다. |
| 기존 provider factory 호출 | `backend/app/api/controllers/ai_controller.py:5246` | `get_ai_service(provider)`는 현재 Google만 지원한다. |
| response shape | `backend/app/api/controllers/ai_controller.py:5331` | `{ titles, provider, model }`를 반환한다. Codex 테스트도 이 shape와 호환시키면 이후 연결이 쉽다. |
| frontend 호출부 | `frontend/src/components/script/TitleSynopsisSelector.tsx:345` | 일반 모드는 `/api/ai/generate-titles`를 `fetch`로 직접 호출한다. |
| frontend provider 고정 | `frontend/src/components/script/TitleSynopsisSelector.tsx:131`, `frontend/src/components/script/TitleSynopsisSelector.tsx:157` | `SCRIPT_UPLOAD_AI_PROVIDER = 'google'`로 고정되어 있어 바로 provider toggle을 넣으면 영향이 크다. |
| frontend title parsing | `frontend/src/components/script/TitleSynopsisSelector.tsx:363`-`frontend/src/components/script/TitleSynopsisSelector.tsx:368` | string 또는 `{ title, description }` 배열을 수용한다. Codex 응답은 `{ title, description }[]`가 적합하다. |

### AI provider factory

| 대상 | 근거 | 판단 |
| --- | --- | --- |
| factory registry | `backend/app/services/ai/provider_factory.py:35`-`backend/app/services/ai/provider_factory.py:39` | 등록 provider는 Google뿐이다. |
| unsupported provider error | `backend/app/services/ai/provider_factory.py:45`-`backend/app/services/ai/provider_factory.py:51` | `codex`를 넣으면 API key 기반 `BaseAIService`와 충돌한다. |
| available providers | `backend/app/services/ai/provider_factory.py:58`-`backend/app/services/ai/provider_factory.py:69` | 현재 `['google']`만 반환한다. |
| BaseAIService API key 가정 | `backend/app/services/ai/base_ai_service.py:30`-`backend/app/services/ai/base_ai_service.py:43` | 생성자부터 API key를 요구/검증한다. Codex CLI local session과 맞지 않는다. |
| BaseAIService title contract | `backend/app/services/ai/base_ai_service.py:151`-`backend/app/services/ai/base_ai_service.py:177` | `{ title, description }[]` contract는 참고 가능하다. |

### Google 제목 생성 로직

| 대상 | 근거 | 판단 |
| --- | --- | --- |
| GoogleProvider title delegation | `backend/app/services/ai/google_provider.py:74`-`backend/app/services/ai/google_provider.py:97` | 제목 생성은 `ContentGenerator`에 위임된다. |
| Gemini JSON mode | `backend/app/services/ai/generators/content_generator.py:326`-`backend/app/services/ai/generators/content_generator.py:335` | 기존 Google은 response schema를 사용한다. Codex는 별도 parser/schema 전략이 필요하다. |
| 제목 normalize | `backend/app/services/ai/generators/content_generator.py:361`-`backend/app/services/ai/generators/content_generator.py:371` | 결과 후처리 contract 참고 가능. |

### Settings UI

| 대상 | 근거 | 판단 |
| --- | --- | --- |
| API tab rendering | `frontend/src/pages/Settings.tsx:595`-`frontend/src/pages/Settings.tsx:641` | API tab 안에 `API_SERVICES` 카드와 YouTube OAuth card가 렌더링된다. Codex card를 여기에 추가하는 것이 가장 작다. |
| ApiKeyCard 구조 | `frontend/src/components/settings/ApiKeyCard.tsx:111`-`frontend/src/components/settings/ApiKeyCard.tsx:125` | API key 입력 전용 props다. Codex card를 이 컴포넌트로 재사용하면 잘못된 UI가 된다. |
| ApiService id union | `frontend/src/components/settings/apiServices.ts:28`-`frontend/src/components/settings/apiServices.ts:49` | `id`가 `google | elevenlabs | typecast`로 제한되어 있고 API key 필드 전제다. Codex를 여기에 추가하지 않는다. |
| TestButton 재사용 가능 | `frontend/src/components/settings/ApiKeyCard.tsx:171`-`frontend/src/components/settings/ApiKeyCard.tsx:176` | 버튼 UI 패턴은 참고 가능하지만 Codex는 별도 card가 낫다. |

### SSE / stream 참고

| 대상 | 근거 | 판단 |
| --- | --- | --- |
| backend SSE 예 | `backend/app/api/controllers/ai_controller.py:7140`, `backend/app/api/controllers/ai_controller.py:7176`, `backend/app/api/controllers/ai_controller.py:7671` | Flask `Response`, `stream_with_context`, `text/event-stream` 패턴이 이미 있다. |
| frontend SSE 예 | `frontend/src/api/grokApi.ts:480`-`frontend/src/api/grokApi.ts:554` | fetch streaming + `AbortController` 패턴을 참고할 수 있다. |
| frontend dependency | `frontend/package.json:21` | `@microsoft/fetch-event-source`가 이미 있어 새 dependency 없이 SSE 선택지가 있다. |

## Codex CLI 연결 지점 제안

### Backend

새 backend surface:

- `backend/app/api/controllers/codex_cli_controller.py`
- prefix 후보: `/api/codex-cli`

새 service module:

- `backend/app/services/codex_cli/adapter.py`
- `backend/app/services/codex_cli/discovery.py`
- `backend/app/services/codex_cli/runner.py`
- `backend/app/services/codex_cli/title_generation.py`
- `backend/app/services/codex_cli/schemas.py` 또는 constants module

초기 endpoints:

| endpoint | 목적 | response |
| --- | --- | --- |
| `GET /api/codex-cli/status` | binary/version/auth 상태 확인 | `{ available, version, authStatus, binarySource, message }` |
| `POST /api/codex-cli/title-test` | Settings에서 샘플 제목 생성 테스트 | `{ success, titles, provider: "codex-cli", model, runStatus, error? }` |
| `POST /api/codex-cli/run/cancel` | 2차에서 cancel 지원 | `{ status: "cancelled" }` |
| `POST /api/codex-cli/title-test/stream` | 2차에서 SSE stream 지원 | SSE events |

1차는 sync `title-test`로 시작하고 timeout을 짧게 둔다. JSONL parser는 내부에서 사용하되 frontend에 raw stream을 노출하지 않는다. SSE는 2차로 미뤄도 된다. 사용자가 “진행 로그”가 필요하다고 승인하면 `/stream`을 추가한다.

### Frontend

새 파일 후보:

- `frontend/src/lib/codexCliApi.ts`
- `frontend/src/components/settings/CodexCliCard.tsx`

Settings 삽입 지점:

- `frontend/src/pages/Settings.tsx:595`-`frontend/src/pages/Settings.tsx:641` 안에서 `API_SERVICES.map(...)` 뒤, `YouTubeOAuthCard` 앞 또는 뒤에 `CodexCliCard`를 배치한다.

초기에는 Zustand store를 만들지 않고 `CodexCliCard` local state로 처리한다. Settings를 떠나면 상태가 사라져도 된다. 연결 상태를 앱 전체에서 재사용하게 될 때만 `useCodexCliStore`를 추가한다.

## Settings UI 추가 계획

`CodexCliCard` UI:

- Header:
  - icon: `terminal` 또는 `smart_toy`
  - title: `Codex CLI`
  - subtitle: `로컬 Codex CLI 로그인 세션으로 텍스트 생성 테스트`
- Status row:
  - Binary: 발견됨 / 없음
  - Version: `codex-cli 0.139.0` 같은 redacted-safe 값
  - Auth: 연결됨 / 로그인 필요 / 확인 실패
  - Run: idle / running / success / failed / timeout
- Actions:
  - `연결 확인`
  - `제목 생성 테스트`
  - 2차에서 `실행 취소`
- Sample inputs:
  - topic: 기본값 예시 `직장인이 퇴근 후 부업을 시작하는 이야기`
  - count: 기본 3
  - language: 기본 `한국어`
- Result:
  - `{ title, description }[]`를 리스트로 표시
  - raw stdout/stderr/token/account는 표시하지 않음

중요 UI 경계:

- API key input을 보여주지 않는다.
- `OPENAI_API_KEY`, `CODEX_API_KEY`, access token 입력칸을 만들지 않는다.
- 기존 Google/Vertex card와 같은 `ApiKeyCard`에 넣지 않는다.

## 제목 생성 1차 테스트 계획

### 왜 `/api/ai/generate-titles` 직접 확장이 아닌가

기존 route는 `provider`가 무엇이든 먼저 `get_api_key_from_settings(provider)`를 호출한다. Codex CLI auth는 Settings DB의 API key가 아니므로 이 gate를 통과할 수 없다.

또한 `get_ai_service(provider)`는 현재 Google만 지원한다. `codex`를 추가하려면 `BaseAIService`의 API key 가정까지 우회해야 한다. 이 변경은 1차 연결 테스트치고 범위가 크다.

### 1차 endpoint contract

`POST /api/codex-cli/title-test`

Request:

```json
{
  "topic": "직장인이 퇴근 후 부업을 시작하는 이야기",
  "genre": "정보",
  "language": "한국어",
  "tone": "설명체",
  "count": 3
}
```

Response:

```json
{
  "success": true,
  "titles": [
    { "title": "퇴근 후 2시간, 인생이 바뀐 이유", "description": "부업 시작의 현실적 동기를 강조" }
  ],
  "provider": "codex-cli",
  "model": "codex-default",
  "runStatus": "completed"
}
```

Error response:

```json
{
  "success": false,
  "titles": [],
  "provider": "codex-cli",
  "runStatus": "failed",
  "error": "Codex CLI 로그인이 필요합니다."
}
```

### Codex prompt contract

Prompt는 backend에서 고정 template으로 만든다.

핵심 규칙:

- 파일 읽기/수정/명령 실행 없이 제목만 생성하라고 지시.
- JSON만 출력하라고 지시.
- `titles` 배열은 정확히 `count`개.
- 각 item은 `title`, `description`만 포함.
- 한국어 제목.

실행 command 후보:

```powershell
codex exec --json --ephemeral --sandbox read-only --cd C:\CursorDevelopment\app\auto_movie2 -
```

stdin으로 prompt를 전달한다. 실제 구현 전 설치된 CLI에서 `--sandbox`, `--ephemeral`, `--cd`, `-` 조합을 dry-run/fake-run으로 검증한다.

JSONL parsing:

- stdout 각 줄을 JSON으로 parse.
- `item.completed` 중 agent message text를 후보로 수집.
- 마지막 agent message에서 JSON object 추출.
- 실패 시 stderr tail은 redaction 후 error detail로 내부 log에만 남긴다.

## backend/frontend/config/test 예상 변경 파일

Backend 예상:

- `backend/app/__init__.py`: 새 blueprint 등록.
- `backend/app/api/controllers/codex_cli_controller.py`: status/title-test endpoint.
- `backend/app/services/codex_cli/__init__.py`: package marker/export.
- `backend/app/services/codex_cli/adapter.py`: command metadata, Windows `.cmd` 처리.
- `backend/app/services/codex_cli/discovery.py`: `shutil.which`, `where.exe`, version/auth probe.
- `backend/app/services/codex_cli/runner.py`: `subprocess.Popen`, stdin, timeout, stdout/stderr capture, JSONL parser hook.
- `backend/app/services/codex_cli/title_generation.py`: prompt builder, response parser, title normalization.
- `tests/...`: discovery/runner/parser/controller 테스트. 기존 테스트 관례 확인 후 위치 확정.

Frontend 예상:

- `frontend/src/lib/codexCliApi.ts`: status/title-test API wrapper.
- `frontend/src/components/settings/CodexCliCard.tsx`: Settings card.
- `frontend/src/pages/Settings.tsx`: API tab에 card 삽입.
- `frontend/src/components/settings/__tests__/CodexCliCard.test.tsx` 또는 기존 테스트 위치에 맞춘 테스트.

Config/env:

- 1차는 새 env var 없음.
- 1차는 DB schema 없음.
- 1차는 package/lockfile 변경 없음.
- 선택 옵션으로만 `CODEX_HOME` override 지원 가능하지만, 1차에서는 앱이 저장/요청하지 않는다.

## 승인 필요 항목

| 항목 | 해당 여부 | 이유 |
| --- | --- | --- |
| 3개 이상 파일 변경 | 승인 필요 | backend controller/service/frontend card/API wrapper/test로 3개 이상 확실. |
| 새 파일/디렉터리 생성 | 승인 필요 | `backend/app/services/codex_cli/`, `codex_cli_controller.py`, `CodexCliCard.tsx` 등. |
| public API endpoint/payload/response 변경 | 승인 필요 | `/api/codex-cli/status`, `/api/codex-cli/title-test` 추가. |
| frontend state/data flow 변경 | 승인 필요 | Settings UI local state와 API wrapper 추가. Zustand는 1차 제외 가능. |
| env/config 변경 | 1차 불필요 | 새 env var 없이 기존 CLI auth session 사용. |
| DB schema 변경 | 불필요 | Codex credential/run history 저장하지 않음. |
| package/lockfile 변경 | 불필요 | Python stdlib `subprocess`, 기존 axios/fetch 사용. |
| external process execution 추가 | 승인 필요 | backend에서 `codex` CLI를 spawn. |
| credential/secret handling 변경 | 승인 필요 | token을 저장하지 않더라도 auth status probe/redaction 정책이 필요. |
| 기존 Google/Vertex/OpenAI API key 흐름 변경 | 변경 금지 | 기존 flow는 reference-only. |

## 보안/비용/호환성/UI/테스트 리스크

Security:

- Browser가 직접 process spawn하면 안 된다. 반드시 backend bridge를 통한다.
- 실행 command는 `codex` allowlist만 허용한다.
- prompt/user input은 stdin으로 전달하고 shell string 조립을 피한다.
- Windows `.cmd` shim은 adapter에서 명시 처리한다.
- `~/.codex/auth.json`, token, email/account detail은 읽거나 응답하지 않는다.
- stdout/stderr/error logs는 redaction 후 저장/표시한다.

Cost:

- 사용자의 Codex CLI auth plan/API key/access token 정책에 따라 과금/쿼터가 달라질 수 있다.
- Settings test에는 count 기본값 3, timeout을 두고 반복 실행을 막는 UI 상태가 필요하다.

Compatibility:

- Windows에서 `codex`와 `codex.cmd`가 모두 발견된다.
- `codex exec --json` event shape는 설치 버전과 공식 문서 기준으로 parser를 방어적으로 작성해야 한다.
- `codex app-server`는 공식 문서상 experimental/unsupported 영역이므로 1차에서는 제외한다.

UI/UX:

- API key 카드와 섞이면 사용자가 Codex CLI auth를 key 입력으로 오해한다.
- Settings의 test card에서 먼저 검증하고, 성공 후 기존 제목 생성 화면으로 확장한다.

Testing:

- 실제 Codex CLI가 없는 환경에서도 fake runner test가 돌아야 한다.
- 실제 Codex login 상태에 의존하는 테스트는 manual 또는 opt-in integration test로 분리한다.

## 단계별 구현 계획

### Phase 1: Backend status

목표:

- `GET /api/codex-cli/status` 구현.

구현:

- `shutil.which('codex')` 우선.
- Windows 보조로 `where.exe codex`.
- `codex --version` 실행.
- `codex login status` 실행하되 stdout/stderr를 redaction하고, 응답에는 status enum만 반환.

검증:

- fake command로 binary missing/version parse/login status parse 테스트.
- 실제 수동: Settings 없이 curl/Postman으로 status endpoint 확인.

### Phase 2: Settings card

목표:

- Settings API tab에 Codex CLI 연결 확인 버튼 추가.

구현:

- `CodexCliCard` 추가.
- local state: `status`, `isChecking`, `error`, `version`, `authStatus`.
- `frontend/src/lib/codexCliApi.ts` 추가.

검증:

- 버튼 클릭 시 status 표시.
- binary missing/auth failed/success 표시.
- API key input이 없는지 확인.

### Phase 3: Backend title-test

목표:

- `POST /api/codex-cli/title-test` 구현.

구현:

- prompt builder.
- `codex exec --json --ephemeral --sandbox read-only --cd <project-root> -`
- stdin prompt.
- timeout.
- JSONL event parser.
- final message JSON parser.
- response `{ success, titles, provider, model, runStatus }`.

검증:

- fake JSONL success/failure parser test.
- timeout test.
- malformed JSON fallback test.
- stderr redaction test.

### Phase 4: Settings title generation test

목표:

- Settings card에서 직접 샘플 제목 생성.

구현:

- topic/count input.
- `제목 생성 테스트` button.
- result list 표시.
- running/failed/timeout 상태 표시.

검증:

- 연결 확인 성공 후 제목 생성.
- 로그인 필요 상태에서 명확한 메시지.
- timeout/failure에서 UI 복구.

### Phase 5: Existing title flow 확장 여부 결정

목표:

- Settings test가 성공한 뒤 기존 `TitleSynopsisSelector`에 Codex 선택을 넣을지 결정.

가능한 확장:

- 작은 확장: `TitleSynopsisSelector` 내부에 hidden/dev provider override 또는 설정 기반 provider toggle 추가.
- 더 나은 확장: `/api/ai/generate-titles` 내부에 Codex branch를 직접 넣지 않고, shared title-generation facade를 만들고 Google/Codex를 분기.

주의:

- 기존 Google hardcode를 바로 바꾸면 regression 위험이 있다.
- `/api/ai/generate-titles`에 Codex를 넣으려면 `api_key` gate를 provider별로 분기해야 한다.

## 테스트 계획

Local CLI:

- `where.exe codex`
- `codex --version`
- `codex login status --help`
- 승인 후 실제 `codex login status` 실행. 출력은 redacted parser로만 확인.

Backend unit:

- binary discovery.
- version parse.
- login status parse.
- `.cmd` invocation normalization.
- fake JSONL parser:
  - `thread.started`
  - `turn.started`
  - `item.completed` agent message
  - `turn.completed`
  - `error`
- timeout/cancel process cleanup.

Frontend:

- CodexCliCard initial/render/status loading.
- status success/failure display.
- title-test success list.
- title-test error recovery.

Manual:

- Settings -> Codex CLI -> 연결 확인.
- Settings -> Codex CLI -> 제목 생성 테스트.
- 기존 Google/Vertex Settings 연결 테스트가 그대로 작동하는지 확인.
- 기존 `/api/ai/generate-titles` Google 경로가 그대로 작동하는지 확인.

## 구현 전 사용자에게 확인해야 할 질문

1. 1차 구현 범위를 `Settings CodexCliCard + /api/codex-cli/status + /api/codex-cli/title-test`로 승인할지.
2. 제목 생성 테스트는 Settings 내부 샘플 입력으로 먼저 할지, 기존 `TitleSynopsisSelector` UI까지 바로 연결할지.
3. 실제 `codex login status` 실행 결과에서 계정명/email/workspace 같은 식별 정보가 나오면 UI에는 숨기고 `connected`만 표시하는 방식으로 괜찮은지.
4. `codex exec` timeout 기본값을 몇 초로 둘지. 1차 권장값은 60초.
5. 1차에서 SSE/cancel까지 포함할지, sync title-test 성공 후 2차로 미룰지.

## 최소 승인 문구 제안

아래 범위로 구현을 시작하면 된다.

> 승인합니다. 기존 Google API / Vertex AI / OpenAI API key 흐름은 변경하지 말고, Codex CLI는 별도 local bridge로만 추가하세요. 1차 구현 범위는 `GET /api/codex-cli/status`, `POST /api/codex-cli/title-test`, Settings의 `CodexCliCard`, frontend API wrapper, 관련 테스트까지입니다. 새 dependency, DB schema, env var 추가는 하지 말고, Codex auth token/API key 값은 읽거나 저장하거나 출력하지 마세요. 제목 생성은 Settings에서 샘플 테스트로 먼저 검증하고, 기존 `/api/ai/generate-titles` 연동은 성공 후 별도 승인으로 진행하세요.

## Harness QA

| 기준 | 점수 | 근거 |
| --- | --- | --- |
| Evidence Quality | 2 | backend/frontend/settings/Codex docs에 `path:line` 근거 포함 |
| Existing Provider Isolation | 2 | 기존 Google/Vertex/OpenAI API key flow 변경 금지 |
| Codex CLI Boundary | 2 | 별도 `/api/codex-cli/*`, adapter/runner/process lifecycle 분리 |
| imagegen Selector Boundary | 2 | 이번 1차 범위에서 imagegen 제외, Codex auth와 분리 유지 |
| Approval Gate Discipline | 2 | file/API/state/process/secret gates 표로 분류 |
| Security Coverage | 2 | process allowlist, stdin, redaction, timeout, no browser spawn 포함 |
| Verification Completeness | 2 | CLI/status/fake JSONL/Settings UI/title-test/regression 포함 |
