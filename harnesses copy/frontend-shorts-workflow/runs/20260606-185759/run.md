# Run 20260606-185759

## Request

Continue the shorts workflow using the project-local harness.

## Task

Keep local scene candidate source order aligned with the current ordered video draft after video reorder.

Scene candidates store a source video id and a source order snapshot when created. The UI and future handoff boundary must display the current video order, not a stale order captured before reorder.

## Recon

Relevant files:
- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:
- `ShortsSceneCandidate`
- `ShortsSceneSplitPanel`
- `ShortsSceneSplitRequestDraftPanel`
- `ShortsWorkflowDraft.orderedVideos`
- `handleMoveVideo`

Constraints:
- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, split, subtitle extraction, render, export, or API request execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:
- `keeps scene candidate source order aligned after video reorder`

Command:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:
- `selectedSceneSource · 1번 scene-sync-b.webm` was missing after reordering the source video.

Result:
- Failed for the expected stale/missing source order display.

## Patch

Updated scene candidate display logic to derive source order/name from `workflowDraft.orderedVideos` by `sourceVideoId` when available.

Updated:
- `ShortsSceneSplitRequestDraftPanel`
  - adds `selectedSceneSource · n번 filename`
  - uses current ordered video draft for selected scene source
- `ShortsSceneSplitPanel`
  - candidate list source label uses current ordered video draft
  - selected scene summary source label uses current ordered video draft

The stored `ShortsSceneCandidate` shape remains unchanged as a local snapshot. Display and handoff preview now prefer the current video order.

No API call, backend call, upload, save, split, subtitle extraction, render, or export execution was added.

## Verify

Target test:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 30 tests.

Shorts regression test group:
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 42 tests.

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
- Route: `/projects/shorts/harness-scene-order-sync`
- Result:
  - Imported two local videos.
  - Created a scene candidate from the second video; candidate showed `2번 · scene-sync-browser-b.webm`.
  - Reordered that source video to first place.
  - Scene split draft showed `sourceVideo · 1번 scene-sync-browser-b.webm` and `selectedSceneSource · 1번 scene-sync-browser-b.webm`.
  - Scene candidate card showed `1번 · scene-sync-browser-b.webm`.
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
- Scene candidates are still local UI state only and are not persisted.
- Real scene split, SRT sync, save, and API integration remain intentionally unimplemented.
