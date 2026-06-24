# Run 20260606-200717

## Request

쇼츠 프로젝트 상세의 `영상 리스트`와 `SRT 자막` 탭을 보완한다.

## Task

- `영상 리스트`에서 많은 영상을 가져와도 페이지가 과하게 길어지지 않도록 리스트/미리보기 영역을 조밀하게 제한한다.
- 선택한 영상 요약은 우측 큰 패널이 아니라 상단/작은 컨텍스트로 유지한다.
- `SRT 자막` 탭에서 가져온 영상 목록을 단일 또는 다중 대상으로 선택해 전체 자막 추출 요청 초안을 준비할 수 있게 한다.
- 실제 DB/API 연결, 업로드, 저장, 변환, 분할, 내보내기, 자막 추출 실행은 구현하지 않는다.

## Recon

Relevant files:

- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:

- `ShortsVideoListPanel`
- `ShortsSrtSourceVideoPanel`
- `ShortsSrtExtractionRequestDraftPanel`
- `ShortsWorkflowDraft`
- `workflowDraft.orderedVideos`

Constraints:

- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.
- Video files remain browser local state/object URL only.

## RED

Added failing tests before implementation:

- `keeps imported video list and preview bounded for dense layouts`
- `selects all imported videos as full subtitle extraction targets`

Initial failure:

- Imported video list still used the taller `max-h-[520px]` layout.
- `SRT 전체 영상 선택` control did not exist.

## Patch

Updated `ShortsVideoListPanel`:

- Reduced panel padding and gaps for a denser dark workflow layout.
- Limited imported video list to `max-h-[320px]` with internal `overflow-y-auto`.
- Limited preview video to `max-h-[320px]`.
- Kept the imported video ordering controls and selected preview behavior local-only.

Updated SRT local draft state:

- Extended `ShortsWorkflowDraft` with `srtSourceVideoIds`, `srtSourceVideos`, and `srtSourceVideoCount`.
- Added single-source selection and multi-source toggle handling.
- Added all-video selection for full caption extraction target drafts.
- Added `sourceVideos` and `SRT 추출 대상 영상` display in the request boundary.
- Kept `execution · not-connected` and avoided any backend/API execution.

No upload, save, transcode, WhisperX/OpenAI call, scene split, export, or persistence logic was added.

## Verify

Target test:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 35 tests.

Shorts regression test group:

- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 47 tests.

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

Browser QA:

- Actual Chrome extension browser was connected.
- Route opened: `http://127.0.0.1:5174/projects/shorts/harness-dense-srt-multi`
- Result: blocked by the TFstudio login screen.
- Observation: page showed `TFstudio 로그인`, email/password fields, and login button.
- No credential bypass or auth-code modification was performed because that would not be actual-environment QA and is outside this task.

Official docs checked:

- React `Updating Arrays in State`: https://react.dev/learn/updating-arrays-in-state

## QA Rubric

- Scope Control: 2/2
- TDD Discipline: 2/2
- Shorts Isolation: 2/2
- Local Draft Boundary: 2/2
- Video Layout Density: 2/2
- SRT Single/Multi Target Wiring: 2/2
- Verification: 1/2, because actual browser QA is blocked by login.

Total: 13/14.

## Residual Risks

- Actual browser QA still needs a logged-in TFstudio session.
- Repository-wide `build:check` remains blocked by unrelated existing TypeScript errors.
- SRT extraction targets are local draft state only; real WhisperX/OpenAI extraction, persistence, upload, and API payload execution remain intentionally unimplemented.
