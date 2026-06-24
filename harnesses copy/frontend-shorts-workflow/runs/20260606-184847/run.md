# Run 20260606-184847

## Request

Continue the shorts workflow using the project-local harness.

## Task

Improve the `영상 리스트` tab under `/projects/shorts/:id` with a local video placement request draft preview.

The preview must show imported video order, selected video, downstream tab handoff boundary, local draft target, and execution boundary without uploading, saving, or sending any API payload.

## Recon

Relevant files:
- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:
- `ShortsVideoListPanel`
- `ShortsVideoItem`
- `ShortsWorkflowDraft`
- `workflowDraft.orderedVideos`
- `handleMoveVideo`

Constraints:
- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, subtitle extraction, split, render, export, or API request execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:
- `previews the video placement request draft with ordered videos and downstream boundary`

Command:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:
- Missing accessible region named `쇼츠 영상 배치 요청 초안`.

Result:
- Failed for the expected missing region before the UI patch.

## Patch

Added `ShortsVideoPlacementRequestDraftPanel` to the video list tab.

The panel shows local draft boundary fields:
- `요청 상태 · 영상 필요/준비 가능`
- `orderedVideos · n개`
- `selectedVideo · none` or `n번 filename`
- `downstream · SRT/장면/내보내기`
- `target · local-draft`
- `execution · not-connected`
- ordered video chips such as `1 · filename`

The panel updates after video reorder and selection changes.

No API call, backend call, upload, save, split, subtitle extraction, render, or export execution was added.

## Verify

Target test:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 29 tests.

Shorts regression test group:
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 41 tests.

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

Harness validation:
- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
- Result: passed.

Browser QA:
- Route: `/projects/shorts/harness-video-placement-draft`
- Result:
  - Empty video list draft showed `요청 상태 · 영상 필요`, `orderedVideos · 0개`, and `selectedVideo · none`.
  - After importing three local videos, draft showed `요청 상태 · 준비 가능`, `orderedVideos · 3개`, `selectedVideo · 1번 placement-browser-a.mp4`, `downstream · SRT/장면/내보내기`, and `execution · not-connected`.
  - After moving the second video up, draft showed `1 · placement-browser-b.webm`, `2 · placement-browser-a.mp4`, and `3 · placement-browser-c.mov`.
  - After selecting the third video, draft showed `selectedVideo · 3번 placement-browser-c.mov`, `target · local-draft`, and the no-send notice.
  - Direct workflow tab labels were absent.
  - No page errors were captured.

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
- Video placement draft is local UI state only and is not persisted.
- Real video upload/save/API integration remains intentionally unimplemented.
