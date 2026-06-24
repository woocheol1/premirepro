# Run 20260606-182721

## Request

Continue the shorts workflow using the project-local harness.

## Task

Improve the `장면 선택/분할` tab under `/projects/shorts/:id` with a local scene split request draft preview.

The preview must show selected source video, local scene candidate count, selected scene, imported SRT count, local draft target, and execution boundary without sending a split request or creating server-side scenes.

## Recon

Relevant files:
- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Relevant symbols:
- `ShortsSceneSplitPanel`
- `ShortsSceneCandidate`
- `ShortsWorkflowDraft`
- `formatSceneTimeRange`
- `createShortsSceneCandidate`

Constraints:
- No DB schema changes.
- No backend API changes.
- No dependency or lockfile changes.
- No real upload, save, split, subtitle extraction, API request, render, or export execution.
- Existing `/project/:id/direct/...` behavior remains unchanged.
- Direct workflow tabs must not render in shorts detail.

## RED

Added test:
- `previews the scene split request draft from selected source, candidates, and SRT state without running split`

Command:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`

Expected failure:
- Missing accessible region named `쇼츠 장면 분할 요청 초안`.

Result:
- Failed for the expected missing region before the UI patch.

## Patch

Added `ShortsSceneSplitRequestDraftPanel` to the scene split tab.

The panel shows local draft boundary fields:
- `요청 상태 · 영상 필요/후보 필요/준비 가능`
- `sourceVideo · none` or `n번 filename`
- `sceneCandidates · n개`
- `selectedScene · none` or `장면 n · 00:00 - 00:15`
- `srtFiles · n개`
- `target · local-draft`
- `execution · not-connected`

The panel states that the actual scene split request is not sent yet.

No API call, backend call, save, upload, subtitle extraction, split, render, or export execution was added.

## Verify

Target test:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed, 28 tests.

Shorts regression test group:
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- Result: passed, 5 files / 40 tests.

ESLint:
- `cd frontend && npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Result: passed.

Build check:
- `cd frontend && npm run build:check`
- Result: failed on existing global TypeScript errors outside touched files.
- Touched files were not listed in build errors.

Direct workflow/API search:
- `cd frontend && rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout|fetch\(|/api/projects|split-scene|split-video|scene-split|generate-subtitles|transcribe|axios|apiClient" src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- Result: implementation file clean; direct workflow strings appear only in absence assertions.

Harness validation:
- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
- Result: passed.

Browser QA:
- Route: `/projects/shorts/harness-scene-split-request-draft`
- Result:
  - Imported two local video files and one local SRT file.
  - Initial scene draft showed `요청 상태 · 후보 필요`, `sourceVideo · 1번 scene-browser-a.mp4`, `sceneCandidates · 0개`, `srtFiles · 1개`, and `execution · not-connected`.
  - After selecting the second source video and adding one local scene candidate, draft showed `요청 상태 · 준비 가능`, `sourceVideo · 2번 scene-browser-b.webm`, `sceneCandidates · 1개`, `selectedScene · 장면 1 · 00:00 - 00:15`, `target · local-draft`, and the no-send notice.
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
- Scene split request draft is local UI state only and is not persisted.
- Real scene split, SRT sync, save, and API integration remain intentionally unimplemented.
