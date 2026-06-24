# Workflow

## Phase 1: Recon

Output artifact:
- Short note naming relevant files, symbols, existing tests, and constraints.

Actions:
- Trace current page state and props before editing.
- Identify whether the task is tab-local or touches routing/project entry points.
- Confirm no backend/schema/package work is needed.
- Check existing UI patterns and Material Symbols usage.

Handoff to TDD:
- Target behavior is expressed as user-observable assertions.
- Existing symbols to reuse are named.
- Non-goals are explicit.

## Phase 2: TDD

Output artifact:
- Failing test in the nearest related test file.

Actions:
- Add a focused failing test before production changes.
- Prefer React Testing Library user-visible queries.
- Include direct workflow non-exposure assertions when the task touches shorts detail layout/tabs.
- Run the targeted test and confirm failure is caused by missing behavior, not a typo or setup error.

Handoff to Patch:
- RED command and failure reason are known.

## Phase 3: Patch

Output artifact:
- Minimal scoped code change.

Rules:
- Prefer feature-local state inside `ShortsProjectDetail.tsx` unless an existing store is already the source of truth.
- Keep new types small and explicit.
- Reuse existing `ShortsWorkflowDraft` as the tab-to-tab local boundary when data must be shared.
- Avoid introducing API clients, backend calls, schema fields, new packages, or lockfile updates.
- Preserve existing direct/longform route behavior.

## Phase 4: Verify

Output artifact:
- Command results and call-site checks.

Default commands:
- `cd frontend && npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx`
- `cd frontend && npm run test:unit -- src/pages/__tests__/Projects.shorts-entry.test.tsx src/components/__tests__/Sidebar.shorts.test.tsx src/components/__tests__/ProjectCard.shorts.test.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx src/store/__tests__/useProjectStore.shorts.test.ts`
- `cd frontend && npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx`
- `cd frontend && rg -n "대본 업로드|TTS 생성|이미지 업로드|YouTube 업로드|DirectProjectSidebar|DirectProjectLayout|fetch\\(|/api/projects|generate-subtitles|transcribe|axios|apiClient" src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx -S`
- `cd frontend && npm run build:check` when practical.

Browser/manual QA:
- Open `/projects/shorts/:id`.
- Exercise the changed tab flow.
- Confirm direct workflow tabs are absent.
- Confirm no real upload/save/generation/export starts.

## Phase 5: QA

Output artifact:
- QA summary against `qa/rubric.md`.

Actions:
- Score behavior, isolation, verification, and UI clarity.
- Classify failures as output defect, harness defect, or scope defect.
- If the same omission would repeat, propose a harness improvement under `improvements/`.

## Handoff Contracts

### Local Imported Video List State

Owner:
- `영상 리스트` tab.

Shape:
- Browser local items containing stable local id, `File`, object URL, imported timestamp, and optional duration.

Rules:
- `accept="video/*"` and `multiple` for import.
- No upload or persistence.
- Object URLs must be revoked on cleanup.

### Ordered Video Items

Owner:
- `영상 리스트` tab, exposed through `ShortsWorkflowDraft.orderedVideos`.

Shape:
- `id`, 1-based `order`, `name`, `size`, `type`, `lastModified`, optional `duration`.

Rules:
- UI must display explicit 1, 2, 3, 4 order.
- Reorder must update visible order and draft order.

### Future Persistence/API Payload Boundary

Owner:
- `ShortsWorkflowDraft` and `내보내기` placeholder.

Shape:
- `projectId`
- `orderedVideos`
- `selectedVideoId/order/name`
- `srtSourceVideoId/order/name`
- `sceneSourceVideoId/order/name`
- `srtGenerationMethod`
- `openAiSubtitleApiAvailable`
- `srtFileCount`, `srtCueCount`
- `sceneCandidateCount`
- selected output ids

Rules:
- This is a display/local draft boundary only.
- Do not send payloads or add backend fields until a task explicitly authorizes API work.

### Tab-To-Tab Shared Draft Data

Producer tabs:
- `영상 리스트`: ordered videos and selected video.
- `SRT 자막`: subtitle method, source video, imported SRT metadata.
- `장면 선택/분할`: scene source and local scene candidates.
- `내보내기`: selected output options and payload preview.

Consumer tabs:
- Dashboard, SRT readiness, scene candidate board, export readiness.

Rules:
- Tabs read from local draft state, not from direct workflow stores.
- Placeholder copy must state that execution is not connected.

## Sample Task

Task:
> In the shorts `영상 리스트` tab, allow imported videos to be arranged as 1, 2, 3, 4 using up/down controls. Show selected video info compactly at the top, and prepare local draft wiring so `SRT 자막`, `장면 선택/분할`, and `내보내기` can read the ordered video arrangement. Do not implement DB/API/upload/save/convert/split/export logic.

Expected run:
- RED test for 1-based order display and reorder updates.
- RED test for SRT/scene/export placeholder reading ordered draft.
- Patch local state and `ShortsWorkflowDraft`.
- Verify related tests, eslint, `rg` direct workflow isolation, and browser QA if available.
