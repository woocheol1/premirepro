# Run: SRT captions tab UX redesign and duplicate handling

## Request

- Improve the shorts project `SRT 자막` tab layout and interaction flow.
- Remove the fixed `Draft Boundary` section.
- Separate source-video row focus from extraction include/exclude checkbox state.
- Make SRT output editable by caption row.
- Rename `가져온 SRT` to `SRT 목록`.
- Do not keep stacking regenerated SRT for the same source video; overwrite by source video, and provide deletion.

## Recon

- Main page/component: `frontend/src/pages/ShortsProjectDetail.tsx`
- Main regression tests: `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Reused parser utilities from `frontend/src/utils/srtParser.ts`:
  - `parseSrtToSegments`
  - `segmentsToSrt`
  - `srtTimeToSeconds`
  - `secondsToSrtTime`
- SRT extraction flow still uses existing `projectApi.extractShortsSubtitles`.
- No new package, lockfile, DB schema, or new route contract was added.

## Patch Summary

- Removed the fixed SRT draft boundary block from the tab surface.
- Rebuilt the SRT tab into a wider extraction workspace plus `SRT 목록` and caption editor columns.
- Source video rows now act as current/focus selection.
- Checkbox buttons independently toggle extraction inclusion and default to checked for imported videos.
- Added keyboard movement for source rows and caption rows.
- Replaced plain SRT preview with per-caption editable rows for number, start time, end time, and text.
- Generated SRT items are upserted by `sourceVideoId` so rerunning extraction for the same video overwrites the prior item.
- Added delete action for SRT list items.

## Verification

- `npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
  - Passed: 5 files, 61 tests.
- `npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
  - Passed.
- `npx tsc --noEmit --pretty false --jsx react-jsx --target ES2020 --module ESNext --moduleResolution bundler --allowSyntheticDefaultImports --esModuleInterop --skipLibCheck --types "vite/client,node" src/pages/ShortsProjectDetail.tsx`
  - Passed.
- `rg` direct workflow import/API checks on `ShortsProjectDetail.tsx` and its test file
  - No direct workflow component/layout imports found.
  - Direct workflow tab labels appear only in negative test assertions.
- `node C:\Users\User\.agents\skills\harness-manager\scripts\validate-harness.mjs harnesses/frontend-shorts-workflow`
  - Passed.

## Browser QA

Target: `http://127.0.0.1:5174/projects/shorts/harness-srt-keyboard`

Playwright checks:

- License/settings API responses mocked for app entry.
- Imported two local video payloads.
- Opened `SRT 자막`.
- Confirmed `Draft Boundary` is absent.
- Confirmed direct workflow labels are absent.
- Confirmed 2 source rows and 2 include toggles.
- Confirmed toggles default to checked.
- Confirmed row click changes current row without changing checkbox state.
- Confirmed checkbox click disables extraction inclusion while row remains current.
- Confirmed ArrowDown moves source row focus and Space toggles include state.
- Imported an SRT payload with 2 cues.
- Confirmed 2 editable caption rows and 2 textareas.
- Edited the first caption text to `수정된 첫 문장입니다.`
- Confirmed ArrowDown moves caption row focus.
- Deleted the SRT and confirmed the empty state.
- SRT import/edit/delete phase made no `/api/*` requests.

## Build Check

- `npm run build:check`
  - Failed on existing project-wide TypeScript errors outside the touched SRT files.
  - Examples:
    - `src/components/DirectProjectSidebar.tsx(147,43): Property 'hasShorts' does not exist`
    - `src/components/shortsV2/ShortsGenerateStep.tsx(10,8): no exported member 'ShortsV2Settings'`
    - `src/features/thumbnail-creator/utils/styleConverter.ts(107,19): Cannot find name 'hexToRgba'`

## QA Rubric

- Scope Control: 2
- TDD Discipline: 2
- Shorts Isolation: 2
- Local Draft Boundary: 2
- Video Ordering And Selection: 2
- SRT/Scene/Export Wiring: 2
- Verification: 2, with full buildcheck blocked by pre-existing global TypeScript errors.

## Residual Risks

- Browser QA did not press the SRT extraction execution button because that path calls the real subtitle extraction API.
- Full frontend build remains blocked until unrelated TypeScript errors are cleaned up.
