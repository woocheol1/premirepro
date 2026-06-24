# Shorts Workflow Task

## Request

Paste the user request here.

## Scope

Target tab/flow:

Allowed:
- [ ] `/projects/shorts/:id` UI/local state
- [ ] Shorts project list/card/sidebar routing
- [ ] Tests
- [ ] Browser QA

Not allowed unless explicitly approved:
- [ ] DB schema changes
- [ ] Backend API changes
- [ ] New dependency
- [ ] Lockfile changes
- [ ] Real upload/save/generation/split/export execution
- [ ] Existing `/project/:id/direct/...` behavior changes

## Recon Notes

Files/symbols:

Existing behavior:

Reuse decision:

## TDD Plan

Failing tests to add:

Expected RED failure:

## Patch Plan

Smallest UI/local state change:

Draft boundary fields:

Risk controls:

## Verify Commands

- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- `cd frontend && npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
- `cd frontend && rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout|fetch\\(|/api/projects|generate-subtitles|transcribe|axios|apiClient" src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- `cd frontend && npm run build:check`

## QA Summary

Rubric score:

Failures:

Next improvement:
