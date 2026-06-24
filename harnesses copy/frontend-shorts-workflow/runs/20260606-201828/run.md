# Run 20260606-201828

## Request

다음 단계로 쇼츠 상세 `SRT 자막` 탭을 진행한다.

## Task

- `영상 리스트`에서 선택한 단일/다중 영상 대상이 `SRT 자막` 탭에서 영상별 전체 자막 추출 단위로 준비되도록 한다.
- 실제 WhisperX/OpenAI 실행, 업로드, 저장, DB/API 연결은 구현하지 않는다.
- OpenAI API 방식은 기존 설정 store의 API key status를 읽어 준비/차단 상태를 표시한다.

## Recon

Relevant files:

- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant reused symbols:

- `ShortsWorkflowDraft`
- `ShortsSrtGenerationMethod`
- `useSettingsStore`
- `ApiKeyStatus`
- existing SRT source selection draft fields

Findings:

- Existing direct subtitle flow is project/audio/save oriented.
- Current shorts imported videos are local browser object URLs, so backend extraction cannot read them without upload/persistence boundary work.
- No upload/save/API execution was added in this run.

## RED

Added failing tests before implementation:

- `queues selected videos as per-video full subtitle extraction draft jobs`
- `blocks OpenAI subtitle extraction queue when API settings are unavailable`

Expected failure:

- `쇼츠 SRT 추출 작업 큐` region did not exist.

Result:

- Failed as expected, 2 failing tests / 35 passing tests.

## Patch

Updated `ShortsProjectDetail.tsx`:

- Added local `ShortsSrtExtractionJob` draft type.
- Added `srtExtractionJobs` page-local state.
- Added `srtExtractionJobCount` to `ShortsWorkflowDraft`.
- Added `ShortsSrtExtractionQueuePanel`.
- Added `선택 영상 전체 자막 추출 준비` action.
- Selected SRT source videos now create one local draft job per video:
  - `범위 · 전체 영상`
  - `방식 · WhisperX` or `방식 · OpenAI API`
  - `상태 · API 미연결`
- OpenAI method with disconnected settings blocks queue creation and shows `OpenAI API 설정 필요`.

Updated tests:

- Covered multi-video job queue creation.
- Covered OpenAI settings blocker.
- Covered `queuedJobs` in the request boundary.

## Verify

Target test:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 37 tests.

Shorts regression test group:

- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 49 tests.

ESLint:

- `cd frontend && npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed.

Build check:

- `cd frontend && npm run build:check`
- Result: failed on existing global TypeScript errors outside touched files.
- Touched files were not listed in the build errors.

Direct workflow/API search:

- `cd frontend && rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout|fetch\(|/api/projects|upload-video|save-video|split-scene|split-video|generate-subtitles|transcribe|axios|apiClient" src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: implementation file clean; direct workflow strings appear only in absence assertions.

Call-site search:

- `rg -n "ShortsSrtExtractionQueuePanel|srtExtractionJobs|queuedJobs|선택 영상 전체 자막 추출 준비|SRT 추출 작업 큐" frontend/src/pages/ShortsProjectDetail.tsx frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: all call sites are contained in shorts detail and its tests.

Browser QA:

- Actual Chrome extension browser was connected.
- Route opened: `http://127.0.0.1:5174/projects/shorts/harness-srt-queue`
- Result: blocked by the TFstudio login screen.
- No auth bypass or login-state code changes were made.

## QA Rubric

- Scope Control: 2/2
- TDD Discipline: 2/2
- Shorts Isolation: 2/2
- Local Draft Boundary: 2/2
- SRT Single/Multi Target Wiring: 2/2
- Verification: 1/2, because actual browser QA is blocked by login.

Total: 11/12.

## Residual Risks

- Actual browser QA still needs a logged-in TFstudio session.
- Real WhisperX/OpenAI extraction needs a proper upload/persistence/API boundary because local object URLs are not server-readable.
- Repository-wide `build:check` remains blocked by existing unrelated TypeScript errors.
