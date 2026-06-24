# Run 20260606-193543

## Request

Continue the shorts workflow using the project-local harness.

## Task

Extend the scene split request placeholder so the local request boundary shows the current ordered video sequence after reorder.

This keeps the future scene split API payload boundary visible without adding persistence, backend calls, upload, subtitle extraction, save, split, render, or export execution.

## Recon

Relevant files:

- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:

- `ShortsSceneSplitRequestDraftPanel`
- `ShortsWorkflowDraft.orderedVideos`
- `workflowDraft.sceneSourceVideoId`
- `selectedSceneCandidate`

Constraints:

- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, split, subtitle extraction, render, export, or API request execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:

- `previews the scene split request video sequence and selected source after reorder`

Command:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:

- The scene split request draft did not expose a list named `장면 분할 요청 영상 배치 순서`.

Result:

- Failed for the expected missing ordered video list in the scene split request boundary.
- The existing `sourceVideo` and `selectedSceneSource` fields were already using the current reordered source.

## Patch

Updated `ShortsSceneSplitRequestDraftPanel` to render the current `workflowDraft.orderedVideos` sequence.

The scene split request boundary now:

- shows a `장면 분할 요청 영상 배치 순서` list
- renders 1-based order and filename for each imported video
- keeps `sourceVideo`, `sceneCandidates`, `selectedScene`, `selectedSceneSource`, `srtFiles`, `target`, and `execution` fields local-only

No API call, backend call, upload, save, subtitle extraction, render, split, or export execution was added.

## Verify

Target test:

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 33 tests.

Shorts regression test group:

- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 45 tests.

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

- `rg -n "장면 분할 요청 영상 배치 순서|previews the scene split request video sequence|ShortsSceneSplitRequestDraftPanel" frontend/src/pages/ShortsProjectDetail.tsx frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: request panel renders current ordered video draft; test coverage added.

Harness validation:

- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
- Result: passed.

Browser QA:

- Route: `/projects/shorts/harness-scene-sequence`
- Result:
  - Imported two local in-memory video files.
  - Selected the second video as scene candidate source.
  - Added one local scene candidate.
  - Reordered the second video to first place.
  - Scene split request boundary showed `1 · scene-sequence-browser-b.webm`.
  - Scene split request boundary showed `2 · scene-sequence-browser-a.mp4`.
  - Scene split request boundary showed `sourceVideo · 1번 scene-sequence-browser-b.webm`.
  - Scene split request boundary showed `selectedSceneSource · 1번 scene-sequence-browser-b.webm`.
  - Scene split request boundary showed `execution · not-connected`.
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
- Scene split request boundary is still local UI state only and is not persisted.
- Real scene split, save, API integration, SRT extraction, and export execution remain intentionally unimplemented.
