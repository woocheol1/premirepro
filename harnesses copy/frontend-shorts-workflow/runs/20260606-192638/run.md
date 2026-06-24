# Run 20260606-192638

## Request

Continue the shorts workflow using the project-local harness and run through tests.

## Task

Extend the SRT extraction request placeholder so the local request boundary shows the current ordered video sequence after reorder.

This keeps the future SRT extraction API payload boundary visible without adding persistence, backend calls, upload, subtitle extraction, save, split, render, or export execution.

## Recon

Relevant files:

- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:

- `ShortsSrtExtractionRequestDraftPanel`
- `ShortsWorkflowDraft.orderedVideos`
- `workflowDraft.srtSourceVideoId`
- `workflowDraft.srtGenerationMethod`
- `useSettingsStore.apiKeyStatus.openai`

Constraints:

- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, split, subtitle extraction, render, export, or API request execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:

- `previews the SRT request video sequence and selected source after reorder`

Command:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:

- The SRT request draft did not expose a list named `SRT 요청 영상 배치 순서`.

Result:

- Failed for the expected missing ordered video list in the SRT request boundary.
- The existing `sourceVideo` field was already using the current reordered source.

## Patch

Updated `ShortsSrtExtractionRequestDraftPanel` to render the current `workflowDraft.orderedVideos` sequence.

The SRT request boundary now:

- shows a `SRT 요청 영상 배치 순서` list
- renders 1-based order and filename for each imported video
- keeps `sourceVideo`, `engine`, `openAiApi`, `target`, and `execution` fields local-only

No API call, backend call, upload, save, subtitle extraction, render, split, or export execution was added.

## Verify

Target test:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 32 tests.

Shorts regression test group:

- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 44 tests.

ESLint:

- `cd frontend && npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed.

Build check:

- `cd frontend && npm run build:check`
- Result: failed on existing global TypeScript errors outside touched files.
- Touched files were not listed in build errors.

Direct workflow/API search:

- `cd frontend && rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout|fetch\(|/api/projects|upload-video|save-video|split-scene|split-video|generate-subtitles|transcribe|axios|apiClient" src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: implementation file clean; direct workflow strings appear only in absence assertions.

Call-site search:

- `rg -n "SRT 요청 영상 배치 순서|previews the SRT request video sequence|ShortsSrtExtractionRequestDraftPanel|workflowDraft\.orderedVideos" frontend/src/pages/ShortsProjectDetail.tsx frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: request panel renders current ordered video draft; test coverage added.

Harness validation:

- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
- Result: passed.

Browser QA:

- Route: `/projects/shorts/harness-srt-sequence`
- Result:
  - Preloaded OpenAI settings store as connected.
  - Imported two local in-memory video files.
  - Selected OpenAI API subtitle method.
  - Selected the second video as SRT extraction source.
  - Reordered the second video to first place.
  - SRT request boundary showed `1 · srt-sequence-browser-b.webm`.
  - SRT request boundary showed `2 · srt-sequence-browser-a.mp4`.
  - SRT request boundary showed `sourceVideo · 1번 srt-sequence-browser-b.webm`.
  - SRT request boundary showed `engine · openai-whisper`, `openAiApi · available`, and `execution · not-connected`.
  - Direct workflow tab labels were absent.
  - No console errors or page errors were captured.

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
- SRT request boundary is still local UI state only and is not persisted.
- Real SRT extraction, OpenAI/WhisperX invocation, save, API integration, scene split, and export execution remain intentionally unimplemented.
