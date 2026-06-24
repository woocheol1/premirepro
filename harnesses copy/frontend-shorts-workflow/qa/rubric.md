# QA Rubric

Score each area 0-2.

## 1. Scope Control

0: Changes backend/schema/package/lockfile or direct workflow behavior without approval.

1: Mostly scoped, but includes avoidable unrelated UI/state churn.

2: Only scoped shorts frontend/local draft changes were made.

## 2. TDD Discipline

0: No failing test was added for new behavior.

1: Test was added but RED was not clearly observed or assertion is too implementation-focused.

2: Focused failing test was observed before patch and passes after patch.

## 3. Shorts Isolation

0: Direct workflow tabs/routes appear in shorts detail or shorts entry points route to direct workflow incorrectly.

1: Isolation works in main path but lacks regression coverage.

2: Shorts route/card/sidebar behavior is covered and direct workflow strings are absent from shorts detail implementation.

## 4. Local Draft Boundary

0: Real upload/save/API/generation/export logic was introduced without approval.

1: Local draft exists but handoff shape is unclear or not visible to downstream tabs.

2: Local draft shape is explicit and relevant tabs can read prepared values.

## 5. Video Ordering And Selection

0: Imported videos cannot be ordered or selected.

1: Ordering/selection works but order labels are unclear or stale after updates.

2: Imported videos show 1-based order, reorder correctly, and selected summaries are compact and current.

## 6. SRT/Scene/Export Placeholder Wiring

0: Placeholder tabs do not reflect current draft or imply real execution.

1: Some draft values are visible but incomplete or ambiguous.

2: SRT, scene, and export tabs clearly reflect draft state and state that execution is not connected.

## 7. Verification

0: No relevant automated verification.

1: Target tests pass but lint/call-site/browser/build checks are missing without explanation.

2: Target tests, shorts regression tests, eslint, `rg`, and practical browser/build checks are reported.

## Required QA Findings

Flag as failure if any are true:
- DB schema, backend API, dependency, or lockfile changed without explicit approval.
- `ShortsProjectDetail.tsx` imports direct workflow layout/sidebar components.
- Direct workflow tab labels appear in the rendered shorts detail UI.
- A button or effect performs real upload, split, subtitle extraction, render, save, or export.
- Imported video object URLs are leaked by a changed cleanup path.
