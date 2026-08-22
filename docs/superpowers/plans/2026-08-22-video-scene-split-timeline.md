# Video Scene Split Timeline Implementation Plan

## Approved revision: multi-source card catalog (2026-08-23)

- [ ] Add a selectable multi-original strip and make probing/detection sequential.
- [ ] Generate cached exact-segment midpoint thumbnails in one bounded FFmpeg extraction per source.
- [ ] Show only the selected original's scene cards, play the exact range inline, and expose one hover/focus timeline command per card.
- [ ] Reuse the Library size-slider behavior and persist 120-340px sizing with a 220px reset.
- [ ] Progressively mount scene cards, lazy-decode thumbnails, and isolate offscreen card rendering to prevent post-analysis stalls.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve semantic video analysis while adding a separate scene-split workspace that detects frame-aligned cuts, previews them clearly, and inserts selected source ranges into the active Premiere timeline.

**Architecture:** Extend the existing analysis model/runtime with deterministic cut-boundary utilities and FFmpeg detection, then keep the new scene-split DOM/state orchestration in a focused controller module. Add one dedicated bulk CEP host command so source In/Out restoration and sequential placement happen within a single host call. Improve the semantic timeline by assigning readable minimum scene widths instead of compressing every scene into the viewport.

**Tech Stack:** Vanilla CEP JavaScript, ExtendScript, FFmpeg/FFprobe, Node `node:test`, Python Playwright harness, existing token-driven CSS.

---

### Task 1: Frame-aligned scene segment model

**Files:**
- Modify: `client/video-analysis-model.js`
- Modify: `tests/video-analysis-model.test.js`

- [ ] Add failing Given/When/Then tests for sorting cut timestamps, snapping them to source frames, removing duplicate boundaries, adding `0` and duration endpoints, and returning one whole-video segment when no cuts exist.
- [ ] Run `node --test tests/video-analysis-model.test.js` and confirm the new assertions fail because `createSceneSegments` is missing.
- [ ] Add `createSceneSegments(cutSeconds, durationSeconds, frameRate)` and `alignScenesToSegments(scenes, segments, durationSeconds)` exports. Segment IDs remain stable from start/end frames; semantic scenes snap to the detected segment edges with the greatest overlap.
- [ ] Re-run `node --test tests/video-analysis-model.test.js` and confirm all model tests pass.

### Task 2: FFmpeg cut detection and semantic-boundary alignment

**Files:**
- Modify: `client/video-analysis-runtime.js`
- Modify: `tests/video-analysis-runtime.test.js`

- [ ] Add failing tests proving `buildSceneDetectionArgs` uses `select=gt(scene\,0.32),showinfo`, `parseSceneCutTimes` extracts `pts_time`, and `detectSceneSegments` returns frame-aligned model segments.
- [ ] Add a failing reducer test proving semantic results use `prepared.sceneSegments` as their final boundaries.
- [ ] Run `node --test tests/video-analysis-runtime.test.js` and confirm the new detection and alignment contracts fail.
- [ ] Implement the FFmpeg argument builder, bounded stderr parser, cached detector-version result, cancellation-aware process call, and reducer alignment.
- [ ] Update source preparation so semantic analysis obtains scene segments once and reuses the cached result.
- [ ] Re-run `node --test tests/video-analysis-runtime.test.js` and confirm all runtime tests pass.

### Task 3: Safe Premiere bulk insertion

**Files:**
- Modify: `host/index.jsx`
- Create: `tests/video-scene-split-host.test.js`

- [ ] Add a host sandbox test with a mock project item and active sequence. Assert one selected range sets source In/Out, inserts at the playhead, and restores original source marks.
- [ ] Add a multi-range test asserting source-order placement and linked video/audio insertion through `sequence.insertClip`.
- [ ] Add a sequence-change/invalid-range test asserting remaining ranges do not run and the response identifies the failed segment.
- [ ] Run `node --test tests/video-scene-split-host.test.js` and confirm the missing `insertSceneSplitSegments` command fails.
- [ ] Implement `insertSceneSplitSegments(jsonString)` with exact media-path resolution/import, frame-aligned validated ranges, active-sequence identity protection, sequential placement receipts, and `finally` restoration of original ProjectItem In/Out.
- [ ] Expose the command on `PremiereAgent` and re-run the host test.

### Task 4: Separate analysis subtabs and scene-split controller

**Files:**
- Create: `client/video-scene-split-controller.js`
- Modify: `client/index.html`
- Modify: `client/index.js`
- Modify: `tests/video-analysis-ui.test.js`
- Create: `tests/video-scene-split-controller.test.js`

- [ ] Add failing markup tests for `의미 분석` and `장면 분할` tabs, independent tabpanels, scene file input, detect command, segment list, player, status, and three Premiere apply buttons.
- [ ] Add failing controller tests for tab state, explicit detection, segment selection/playback, checked-source ordering, all-source ordering, duplicate-apply prevention, and partial host failure display.
- [ ] Run the two test files and confirm the new contracts fail.
- [ ] Add accessible tab markup using the existing compact tab pattern. Keep the current semantic workspace inside its original panel and add a separate scene-split panel without automatic work on tab switch.
- [ ] Implement the controller with injected runtime, model, file URL, and `hostJsonCall` dependencies. Reuse validated source metadata and detector cache without sharing transient selection/error state.
- [ ] Initialize the controller beside the semantic controller in `client/index.js` and re-run the controller/UI tests.

### Task 5: Readable timeline and token-driven styling

**Files:**
- Modify: `client/video-analysis-controller.js`
- Modify: `client/styles.css`
- Modify: `DESIGN.md`
- Modify: `tests/video-analysis-controller.test.js`
- Modify: `tests/video-analysis-ui.test.js`

- [ ] Add failing tests proving a completed source computes a minimum readable timeline width from scene count and selected scenes request inline centering without changing playback time.
- [ ] Add failing UI contract checks for token-backed subtab, segment list, segment selection, sticky apply dock, and responsive overflow rules.
- [ ] Implement a minimum scene width through the existing analysis component tokens; `맞춤` remains available but the first populated result opens at readable width.
- [ ] Render scene blocks with number and short title only, keep full title/timecode in the list and selected summary, and scroll a newly selected block into the viewport.
- [ ] Style the scene-split workspace with existing surfaces, line, accent, cyan, typography, 4px rhythm, and 7-8px radii. Preserve a document-level no-overflow contract at 360×520 while allowing timeline-local horizontal scrolling.
- [ ] Document the subtab and readable-timeline component contract in `DESIGN.md` and re-run the affected tests.

### Task 6: Full verification and manual QA

**Files:**
- Modify only files required to fix failures discovered by verification.
- Evidence: `.omo/evidence/video-scene-split/`

- [ ] Run `node --test tests/video-analysis-model.test.js tests/video-analysis-runtime.test.js tests/video-analysis-controller.test.js tests/video-analysis-ui.test.js tests/video-scene-split-controller.test.js tests/video-scene-split-host.test.js`.
- [ ] Run the broader relevant regression suite with `node --test tests/panel-regressions.test.js`.
- [ ] Start the existing development preview and use the project Playwright harness to capture 375px, 768px, and 1280px scene-split and semantic-timeline states.
- [ ] Verify keyboard tab switching, focus rings, empty/detecting/ready/applying/partial/error states, local horizontal scrolling, and absence of document-level horizontal overflow.
- [ ] Run a Premiere host probe when Premiere is available: apply one scene, non-contiguous checked scenes, and all scenes; verify source In/Out, order, playhead start, and restored ProjectItem marks. If Premiere is unavailable, record that limitation and retain the host sandbox evidence.
- [ ] Run `git diff --check` and report changed files, passing commands, visual evidence, and any unavailable Premiere-only observation.
