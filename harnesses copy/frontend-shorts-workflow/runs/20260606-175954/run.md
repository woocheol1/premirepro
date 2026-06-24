# Run 20260606-175954

## Request

Continue the shorts workflow using the project-local harness.

## Task

Improve the `내보내기` tab under `/projects/shorts/:id` with a local export payload preview. The preview must reflect selected outputs and local draft source fields without sending any payload or starting export work.

## Recon

Relevant files:
- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:
- `ShortsExportPanel`
- `ShortsWorkflowDraft`
- `EXPORT_OUTPUT_OPTIONS`
- `exportOutputSelection`

Constraints:
- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real export/render/upload/save execution.
- Existing direct workflow behavior remains unchanged.

## RED

Added test:
- `previews the local export payload boundary with selected outputs and draft source fields`

Command:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:
- Missing accessible region named `쇼츠 내보내기 payload 미리보기`.

Result:
- Failed for the expected missing region.

## Patch

Updated `ShortsExportPanel` to show:
- `쇼츠 내보내기 payload 미리보기` region.
- Selected outputs list based on `exportOutputSelection`.
- Local boundary fields:
  - `orderedVideos`
  - `srtSourceVideo`
  - `sceneSourceVideo`
  - `srtGenerationMethod`
  - `srtFiles`
  - `sceneCandidateCount`
  - `projectId`
  - `execution · not-connected`
- Copy stating that real payload transmission is not executed.

No API call, backend call, save, render, upload, or export execution was added.

## Verify

Target test:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 25 tests.

Shorts regression test group:
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 37 tests.

ESLint:
- `cd frontend && npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed.

Direct workflow/API search:
- `cd frontend && rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout|fetch\(|/api/projects|generate-subtitles|transcribe|axios|apiClient" src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: implementation file clean; direct workflow strings appear only in absence assertions.

Harness validation:
- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
- Result: passed.

Build check:
- `cd frontend && npm run build:check`
- Result: failed on existing global TypeScript errors outside touched files.
- Touched files were not listed in build errors.

Browser QA:
- Route: `/projects/shorts/harness-export-payload-check`
- Result: selected outputs reflected, disabled SRT package absent from selected output list, SRT/scene source fields reflected, direct workflow tabs absent, no page errors.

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
- Export payload preview is display-only and is not persisted.
- Real export/render/upload/API payload submission remains intentionally unimplemented.
