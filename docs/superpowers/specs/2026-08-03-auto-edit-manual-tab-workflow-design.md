# Automatic Edit Manual Tab Workflow

## Goal

Make Automatic Edit fully user-triggered and reduce vertical overload by replacing the single long workflow with three internal tabs: Analysis, Edit Plan, and Apply.

Opening Automatic Edit must never query Premiere, analyze a sequence, generate a plan, retry work, or change tabs automatically. Every operation begins only after an explicit user action.

## Confirmed Direction

- Use the approved three-stage horizontal tab structure.
- Show only the active stage panel; inactive panels remain hidden and non-focusable.
- Keep the existing dark TF Agent design system, restrained amber primary treatment, Korean typography, and current safety boundaries.
- Preserve existing analysis, planning, preview, confirmation, cancellation, provenance, and host-apply behavior unless this document explicitly changes its trigger or presentation.

## Non-Goals

- Do not change the automatic-edit analysis or planning algorithms.
- Do not add background refresh, polling, or prefetching.
- Do not switch or open another Premiere sequence.
- Do not change the existing original-preservation or safe compatibility-apply boundary.
- Do not add a frontend framework, image asset, or new host API.

## Interaction Contract

### Opening and reopening

- `openAutoEditWorkflow` only opens the tool, renders cached state, and restores the last user-selected internal tab when it is still valid.
- A fresh session opens on Analysis with `aria-busy="false"`, the status `아직 실행하지 않음`, and no Premiere host call.
- Without cached state, the sequence label reads `아직 확인하지 않음`; it must not claim that a connection check is running.
- Reopening with cached analysis or a cached edit plan shows that state without validating or refreshing it.
- Only an explicit Analyze or Reanalyze action replaces cached analysis and invalidates downstream plan state.

### Tab navigation

- The tab order is `분석`, `편집안`, `적용`.
- Analysis is always available.
- Edit Plan unlocks only after a successful analysis.
- Apply unlocks only after a validated, confirmable plan exists.
- Completing an operation unlocks the next tab but never switches to it automatically.
- Users move between unlocked tabs by clicking a tab, using Left/Right arrow keys, or pressing a visible next-step navigation button.
- Locked tabs use `aria-disabled="true"`, are skipped by keyboard activation, and explain their prerequisite in accessible copy.
- Changing tabs is presentation-only and never calls the host or planner.

## Information Architecture

### Compact persistent header

The persistent area contains only:

- `자동 편집` title and one-line purpose copy.
- A compact active-sequence strip showing cached sequence name or `아직 확인하지 않음`.
- The three-stage tablist.

The existing tall sequence gate, English kicker, multi-line gate explanation, and automatic-checking state are removed from the persistent header. Sequence safety copy moves into the Analysis panel and the final confirmation modal.

### Analysis tab

- Primary empty-state command: `현재 시퀀스 확인 및 분석`.
- The command calls the existing snapshot-and-analysis flow only after the click.
- While running, the same tab shows progress and a cancel action; other execution commands are disabled.
- Successful analysis displays the five existing metrics and the keep/remove/move distribution in a compact grid.
- The completion state exposes `편집안 설정으로 이동`, which changes only the selected internal tab.
- Reanalysis is explicit and warns that an existing plan will be invalidated.

### Edit Plan tab

- Shows a compact read-only analysis summary rather than repeating all five large metrics.
- Contains the Korean IME-safe instruction field, three existing strategy choices, character count, and `편집안 만들기`.
- Plan generation requires existing analysis and never runs analysis implicitly.
- Editing the direction invalidates only the existing plan and leaves analysis intact.
- Successful generation unlocks Apply and presents `적용 검토로 이동`; it does not change tabs automatically.

### Apply tab

- Contains the existing timeline preview, legend, selectable operation list, warnings, duration summary, and original-preserved message.
- The final apply command and compact status/progress area belong to this tab instead of consuming height beneath every stage.
- Confirmation remains modal, cancel-first, focus-trapped, and returns focus to the opener.
- Applying still revalidates the live active sequence and plan provenance before invoking the existing safe host boundary.

## State and Data Flow

The workflow state and visible-tab state remain separate.

- Add `state.autoEditView` with the exact values `analysis`, `proposal`, or `apply`.
- `autoEditView` changes only from user navigation.
- `autoEditStage` continues to describe operation state such as idle, snapshot, analysis, planning, validation, preview, apply, error, or cancelled.
- `autoEditBusy` controls conflicting commands and `aria-busy`; it never selects a tab.
- Analysis success stores the current snapshot and unlocks Edit Plan.
- Plan success stores the validated proposal and unlocks Apply.
- Reanalysis clears proposal, simulation, apply result, and plan provenance before replacing analysis.
- Direction changes clear proposal and simulation without clearing analysis.

## Error and Recovery Behavior

- Errors remain visible in the tab where the user started the failing action.
- No failure triggers an automatic retry, refresh, or tab change.
- Retry is always a visible user action and repeats only the failed stage.
- A missing or changed active sequence produces a clear Analysis-tab error and keeps later tabs locked.
- A stale snapshot during generation keeps Edit Plan selected, clears invalid downstream state, and exposes an explicit action that takes the user back to Analysis without starting analysis.
- Cancellation returns to the same tab with stable cached data where safe; late asynchronous results remain ignored through the existing run token.

## Responsive and Accessibility Requirements

- At 360×520 and 420×760, only one workflow pane contributes to document height.
- The tablist remains one row, with Korean labels that do not split by syllable.
- The active pane owns vertical scrolling; inactive panes use `hidden` and contain no reachable focus targets.
- The tablist implements `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, and matching `role="tabpanel"` semantics.
- Focus remains visible, returns predictably after modal close, and is not moved when an operation completes.
- Busy, error, unlocked, completed, and locked states are distinguishable without relying on color alone.
- Reduced-motion preferences remain respected; no layout property animation is introduced.

## Expected Code Scope

- `client/index.html`: compact header, internal tablist, and three tabpanels using existing control IDs where possible.
- `client/index.js`: remove tab-open refresh and first-proposal lazy analysis; add presentation-only tab selection, tab gating, keyboard navigation, and state-aware rendering.
- `client/styles.css`: scoped compact tab/panel layout and responsive behavior using existing tokens.
- `DESIGN.md`: replace the single long-workspace contract with the approved manual three-stage workflow contract.
- `tests/auto-edit-controller.test.js`: explicit-trigger and state-transition regression coverage.
- `tests/auto-edit-ui-contract.test.js` and `tests/auto_edit_ui_harness.py`: markup, accessibility, height, focus, and real-browser interaction coverage.

## Verification

### Controller behavior

- Opening Automatic Edit produces zero `getAutoEditSnapshot` calls and leaves `autoEditBusy` false.
- Clicking Analysis produces the first snapshot call and unlocks Edit Plan only after success.
- Clicking Edit Plan or Apply tabs never produces a host call.
- Clicking Generate without analysis fails closed and never analyzes implicitly.
- Successful generation unlocks Apply without changing the selected tab.
- Reopening never refreshes cached state.

### Browser behavior

- In real Chromium at 360×520, 420×760, and a wide viewport, entering the tool shows Analysis, no running indicator, and no host calls.
- Each unlocked tab is mouse- and keyboard-accessible; locked tabs cannot activate.
- Only the active panel is visible and focusable.
- Analysis, generation, error, cancel, retry, preview, confirmation, and success states have no horizontal overflow or clipped primary actions.
- The active content region uses materially less initial vertical space than the current three-section stack.

### Safety and compatibility

- Existing auto-edit model, planner, host snapshot, provenance, cancellation, and transaction tests remain green.
- `node --check client/index.js` passes.
- No new automatic host call appears in page load, tool-open, tab-navigation, or render paths.
