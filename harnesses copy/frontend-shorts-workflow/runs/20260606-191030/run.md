# Run 20260606-191030

## Request

Continue the shorts workflow using the project-local harness and run through tests.

## Task

Extend the shorts export placeholder so the local export payload preview shows:

- the explicit ordered video sequence after reorder
- the selected scene candidate source using the current video order

This keeps the future API boundary visible without adding persistence, backend calls, upload, split, subtitle extraction, render, or export execution.

## Recon

Relevant files:

- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:

- `ShortsExportPanel`
- `ShortsWorkflowDraft.orderedVideos`
- `ShortsSceneCandidate`
- `selectedSceneCandidate`
- `workflowDraft`

Constraints:

- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, split, subtitle extraction, render, export, or API request execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:

- `previews export payload video sequence and selected scene source after reorder`

Command:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:

- The payload preview did not expose a list named `payload 영상 배치 순서`.
- The payload preview did not expose `selectedSceneSource`.

Result:

- Failed for the expected missing export payload sequence/selected-scene-source UI.

## Patch

Updated `ShortsExportPanel` to receive `selectedSceneCandidate`.

The export payload preview now:

- derives `selectedSceneSource` from `workflowDraft.orderedVideos` by source video id
- falls back to the local candidate snapshot if the current ordered video is unavailable
- renders a `payload 영상 배치 순서` list with 1-based order and filename

No API call, backend call, upload, save, split, subtitle extraction, render, or export execution was added.

## Verify

Target test:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 31 tests.

Shorts regression test group:

- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 43 tests.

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

- `rg -n "ShortsExportPanel|selectedSceneCandidate=|selectedSceneSourceLabel|payload 영상 배치 순서|selectedSceneSource" frontend/src/pages/ShortsProjectDetail.tsx frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: export panel call-site passes `selectedSceneCandidate`; payload sequence and selected source assertions are covered.

Harness validation:

- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
- Result: passed.

Browser QA:

- Route: `/projects/shorts/harness-export-payload-sequence`
- Result:
  - Imported two local in-memory video files.
  - Created a scene candidate from the second video.
  - Reordered the second video to first place.
  - Export payload preview showed `1 · export-seq-browser-b.webm`.
  - Export payload preview showed `2 · export-seq-browser-a.mp4`.
  - Export payload preview showed `selectedSceneSource · 1번 export-seq-browser-b.webm`.
  - Export payload preview kept `execution · not-connected`.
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
- Export payload preview is still local UI state only and is not persisted.
- Real export, save, API integration, SRT extraction, scene split, and render execution remain intentionally unimplemented.
