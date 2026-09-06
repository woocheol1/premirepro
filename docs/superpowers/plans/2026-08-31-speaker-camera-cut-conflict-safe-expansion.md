# Speaker Camera Cut Conflict-Safe Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow useful native/ordinary mixed camera-cut timelines while deterministically preventing overlap, shared-track, and locked-track conflicts.

**Architecture:** The host converts reviewed rows into one non-overlapping execution plan before touching Premiere, preflights the unique mapped tracks, and applies one desired state per track. The client model permits shared video tracks but exposes duplicate microphone conflicts, while the UI turns native detection into an actionable warning rather than a global block.

**Tech Stack:** Adobe CEP ExtendScript, browser JavaScript, Node `node:test`, Python Playwright harness via `uv`.

---

### Task 1: Lock the expanded host contract with failing tests

**Files:**
- Modify: `tests/multicam-apply-host.test.js`

- [ ] Add an overlap fixture where `host 0-6 @ 0.70` and `guest 5-10 @ 0.90` produces two execution segments split at 5 seconds and one resolved conflict interval.
- [ ] Add a tie fixture where equal confidence keeps the previous host camera through 6 seconds before switching to the guest.
- [ ] Add a shared-video fixture mapping two unique microphones to V1 and assert V1 is written once per interval without order-dependent disable state.
- [ ] Change the native fixture to expect successful analysis/application with `nativeMulticamPassthrough: true`.
- [ ] Add a locked mapped-track fixture and assert top-level failure, zero QE razor calls, and unchanged clip visibility.
- [ ] Run `node --test tests/multicam-apply-host.test.js` and confirm RED failures name the missing normalization, passthrough, and lock preflight behavior.

### Task 2: Build one deterministic host execution plan

**Files:**
- Modify: `host/index.jsx:12000-12700`
- Test: `tests/multicam-apply-host.test.js`

- [ ] Replace native hard-guard calls with `multicamNativeSequenceContext(sequence)` metadata in analyze/apply results and warnings.
- [ ] Add `resolveMulticamExecutionSegments(segments, frameDuration)` that atomizes boundaries, selects by confidence then previous-speaker continuity then review order, and merges adjacent identical winners.
- [ ] Add the resolution metadata fields `reviewedSegments`, `executionSegments`, `resolvedConflictIntervals`, and `resolutionPolicy` to the apply result.
- [ ] Replace mapping-order clip writes with a per-media-type desired track-state map so shared video tracks are assigned exactly once.
- [ ] Add mapped-track lock preflight using the readable `isLocked`/`locked` method-property contract before `prepareMulticamBoundaryList` runs.
- [ ] Run the host tests after each behavior and keep the earlier adjacent-boundary, existing-edit, and rollback cases green.

### Task 3: Permit shared cameras and surface duplicate microphone conflicts

**Files:**
- Modify: `client/multicam-model.js:100-360`
- Modify: `tests/multicam-model.test.js`

- [ ] Write RED tests showing two mappings may share a video index while keeping different audio indexes.
- [ ] Write a RED test for `speakerMappingConflicts()` reporting the duplicate audio index and affected speakers.
- [ ] Change capacity/default/next-mapping logic to consume unique audio tracks while allowing video reuse and cycling available video indexes.
- [ ] Preserve all valid rows in normalization; expose duplicate microphone conflicts instead of silently dropping a row.
- [ ] Run `node --test tests/multicam-model.test.js` and confirm shared-camera and conflict-report tests pass.

### Task 4: Convert the native block into warnings and local conflict gating

**Files:**
- Modify: `client/index.js:24100-25250`
- Modify: `client/index.html:1739-1828`
- Modify: `client/i18n.js:1230-1275`
- Modify: `DESIGN.md`
- Test: `tests/multicam-ui-contract.test.js`
- Test: `tests/multicam-native-ui-state.test.js`

- [ ] Write RED UI contract assertions that native detection keeps analyze/apply enabled, preserves mappings, and renders `현재 각도로 처리` warning text.
- [ ] Add mapping-conflict state to action availability so only analyze/apply are disabled for duplicate microphones; mapping controls stay editable.
- [ ] Update completion copy to show resolved overlap count when nonzero.
- [ ] Update the persistent notice and translations without introducing new colors, spacing, or layout primitives.
- [ ] Run the focused UI and panel-regression tests.

### Task 5: Exercise the browser flow and final regressions

**Files:**
- Modify: `tests/multicam_audio_recovery_ui_harness.py`
- Evidence: `.omo/evidence/multicam-audio-recovery-20260801/`

- [ ] Change the native harness scenario to assert actions remain enabled, mappings remain visible, and current-angle warning text is visible.
- [ ] Run `uv run tests/multicam_audio_recovery_ui_harness.py` and inspect 375/768/1280 and native-warning screenshots.
- [ ] Run all focused multicam tests and the filtered multicam panel regressions.
- [ ] Run `node --test tests/*.test.js`; report unrelated existing failures without editing them.
- [ ] Run syntax and `git diff --check`, remove only task-owned temporary files, and leave the pre-existing dirty worktree intact.

No Git commit is included because the user did not request a history write and the shared worktree already contains unrelated changes.

