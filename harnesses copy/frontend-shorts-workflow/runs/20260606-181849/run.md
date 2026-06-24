# Run 20260606-181849

## Request

Continue the shorts workflow using the project-local harness.

## Task

Improve the `SRT 자막` tab under `/projects/shorts/:id` with a local SRT extraction request draft preview.

The preview must show the selected subtitle engine, selected source video, OpenAI API availability, local draft target, and execution boundary without sending a request or starting extraction.

## Recon

Relevant files:
- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:
- `ShortsSrtGenerationMethodPanel`
- `ShortsSrtSourceVideoPanel`
- `ShortsSrtGenerationReadinessPanel`
- `ShortsWorkflowDraft`
- `useSettingsStore`

Constraints:
- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, subtitle extraction, API request, split, render, or export execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:
- `previews the SRT extraction request draft from selected method and source without running API`

Command:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:
- Missing accessible region named `쇼츠 자막 추출 요청 초안`.

Result:
- Failed for the expected missing region before the UI patch.

## Patch

Added `ShortsSrtExtractionRequestDraftPanel` to the SRT tab.

The panel shows local draft boundary fields:
- `요청 상태 · 영상 필요/설정 필요/준비 가능`
- `engine · whisperx/openai-whisper`
- `sourceVideo · none` or `n번 filename`
- `openAiApi · not-required/available/unavailable`
- `target · local-draft`
- `execution · not-connected`

The panel states that the actual subtitle extraction request is not sent yet.

No API call, backend call, save, upload, subtitle extraction, split, render, or export execution was added.

## Verify

Target test:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 27 tests.

Shorts regression test group:
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 39 tests.

ESLint:
- `cd frontend && npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed.

Build check:
- `cd frontend && npm run build:check`
- Result: failed on existing global TypeScript errors outside touched files.
- Touched files were not listed in build errors.

Direct workflow/API search:
- `cd frontend && rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout|fetch\(|/api/projects|generate-subtitles|transcribe|axios|apiClient" src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: implementation file clean; direct workflow strings appear only in absence assertions.

Harness validation:
- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
- Result: passed.

Browser QA:
- Route: `/projects/shorts/harness-srt-request-draft`
- Result:
  - Imported two local video files.
  - Default WhisperX draft showed `요청 상태 · 준비 가능`, `engine · whisperx`, `sourceVideo · 1번 srt-browser-a.mp4`, `openAiApi · not-required`, and `execution · not-connected`.
  - After switching to OpenAI API and selecting the second video, draft showed `engine · openai-whisper`, `sourceVideo · 2번 srt-browser-b.webm`, `openAiApi · available`, `target · local-draft`, and the no-send notice.
  - Direct workflow tab labels were absent.
  - Existing app startup console errors appeared because backend license/settings fetch endpoints were not available in the browser QA environment.

## QA Rubric

- Scope Control: 2/2
- TDD Discipline: 2/2
- Shorts Isolation: 2/2
- Local Draft Boundary: 2/2
- Video Ordering And Selection: 2/2
- SRT/Scene/Export Placeholder Wiring: 2/2
- Verification: 2/2

Total: 14/14.

## Residual Risks

- Repository-wide `build:check` remains blocked by existing unrelated TypeScript errors.
- Browser QA saw existing startup fetch errors while backend endpoints were unavailable.
- SRT request draft is local UI state only and is not persisted.
- Real WhisperX/OpenAI subtitle extraction and API integration remain intentionally unimplemented.
