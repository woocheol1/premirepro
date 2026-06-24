# Intake

## Required Task Inputs

Capture these before a run:
- Target tab or flow: `영상 리스트`, `SRT 자막`, `장면 선택/분할`, `내보내기`, sidebar/card/list routing, or dashboard.
- Desired user-visible behavior.
- Explicit non-goals.
- Whether backend/API/DB persistence is allowed. Default: not allowed.
- Verification expectations beyond the default gates.

## Default Assumptions

- Work is limited to `/projects/shorts/:id` unless the task mentions project list/card/sidebar creation or routing.
- Files remain local browser state only.
- Object URLs are used only for preview and must be revoked when no longer needed.
- Existing `contentFormat: 'shorts'` / `content_format` fields are reused when routing/project classification is in scope.
- No real generation, split, export, upload, storage, backend call, schema change, dependency install, or lockfile edit is allowed.

## Recon Checklist

Always inspect:
- `frontend/src/pages/ShortsProjectDetail.tsx`
- `frontend/src/pages/__tests__/ShortsProjectDetail.test.tsx`

Inspect when routing/project entry is in scope:
- `frontend/src/pages/Projects.tsx`
- `frontend/src/components/ProjectCard.tsx`
- `frontend/src/components/Sidebar.tsx`
- `frontend/src/utils/projectRouting.ts`
- `frontend/src/App.tsx`
- Existing shorts-related tests.

Search patterns:
- `rg -n "ShortsProjectDetail|ShortsSceneSplitPanel|ShortsExportPanel|ShortsSrt" frontend/src`
- `rg -n "contentFormat|content_format|/projects/shorts|/project/:id/direct|direct/dashboard" frontend/src`
- `rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout" frontend/src`
- `rg -n "type=\"file\"|accept=\"video|URL.createObjectURL|<video" frontend/src`

## Blocking Questions

Ask only when the answer changes implementation boundaries:
- Is persistence/API work explicitly allowed for this task?
- Should an existing direct/longform route be intentionally changed?
- Is a new dependency or lockfile change explicitly approved?

Otherwise, proceed with local-only frontend changes.
