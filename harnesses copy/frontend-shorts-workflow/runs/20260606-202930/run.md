# Run: SRT extraction draft downstream wiring

## Scope

- Project route: `/projects/shorts/:id`
- Target files:
  - `frontend/src/pages/ShortsProjectDetail.tsx`
  - `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`
- No DB schema, backend API, dependency, lockfile, upload, save, conversion, split, subtitle extraction, or export execution changes.

## Recon

- Existing `srtExtractionJobs.length` was already derived into `ShortsWorkflowDraft.srtExtractionJobCount`.
- `SRT 자막` tab could queue local-only per-video subtitle extraction draft jobs.
- `장면 선택/분할` and `내보내기` tabs did not yet expose the queued SRT job count in their downstream draft boundaries.

## TDD

Added failing tests first:

- Queued SRT extraction jobs appear in the scene split request draft.
- Queued SRT extraction jobs appear in the export readiness and payload preview.

RED result:

- `npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- Failed as expected: missing `srtExtractionJobs` and subtitle readiness text.

## Patch

- Added `SRT 추출 작업 n개` summary when local extraction jobs exist.
- Added `srtExtractionJobs · n개` to scene split request draft fields.
- Added subtitle readiness to export readiness checks.
- Added `srtExtractionJobs · n개` to export payload preview.

## Verify

- `npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
  - Passed: 39 tests.
- `npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
  - Passed: 51 tests.
- `npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
  - Passed.
- `rg` direct workflow/API connection check
  - Direct workflow strings only appear in negative test assertions.
- `npm run build:check`
  - Failed on existing global TypeScript errors outside touched files.
- Browser route check
  - `http://127.0.0.1:5174/projects/shorts/harness-srt-queue` opened to TFstudio login.
  - Auth blocked UI verification beyond login.

## QA Notes

- The downstream draft wiring remains local-only.
- Actual subtitle extraction, scene splitting, persistence, upload, and export execution remain intentionally unimplemented.
