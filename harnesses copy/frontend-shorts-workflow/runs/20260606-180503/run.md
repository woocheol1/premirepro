# Run 20260606-180503

## Request

Continue the shorts workflow using the project-local harness.

## Task

Add an export readiness check to the `내보내기` tab under `/projects/shorts/:id`.

The check must read only local draft state and show whether video placement and scene candidates are ready for a future export handoff. It must not start export work or call backend/API code.

## Recon

Relevant files:
- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:
- `ShortsExportPanel`
- `ShortsWorkflowDraft`
- `canPrepareExport`
- `exportOutputSelection`

Constraints:
- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, split, render, subtitle extraction, or export execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:
- `shows export readiness checks from local draft blockers and ready state`

Command:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:
- Missing accessible region named `쇼츠 내보내기 준비 체크`.

Result:
- Failed for the expected missing region before the UI patch.

## Patch

Updated `ShortsExportPanel` to show:
- `쇼츠 내보내기 준비 체크` region.
- Overall local draft state:
  - `전체 상태 · 준비 대기`
  - `전체 상태 · 준비 가능`
- Per-boundary checks:
  - `영상 배치 · 필요/확인됨`
  - `장면 후보 · 필요/확인됨`
  - `산출물 · n개 선택`
  - `실행 · 미연결`
- Copy stating this is a local draft check and real export execution is not connected.

The readiness state is derived from existing local draft values:
- ordered imported video count
- scene candidate count
- selected export output count

No API call, backend call, save, render, upload, subtitle extraction, split, or export execution was added.

## Verify

Shorts regression test group:
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 38 tests.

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
- Route: `/projects/shorts/harness-export-readiness-check`
- Result:
  - Initial export tab showed `전체 상태 · 준비 대기`, `영상 배치 · 필요`, `장면 후보 · 필요`, `산출물 · 3개 선택`, and `실행 · 미연결`.
  - After importing `readiness-browser.mp4` and adding one local scene candidate, export tab showed `전체 상태 · 준비 가능`, `영상 배치 · 확인됨`, `장면 후보 · 확인됨`, and `실행 · 미연결`.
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
- Export readiness is local UI state only and is not persisted.
- Real upload/save/subtitle extraction/split/export/API integration remains intentionally unimplemented.
