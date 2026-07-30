# Explicit Sequence Selection Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Silence Removal and Subtitle tabs use the Auto Edit tab's persistent sequence selector and require an explicit user click before changing the active Premiere sequence or loading sequence-bound targets.

**Architecture:** Keep the existing per-feature state and host calls, but remove every auto-apply trigger from tab entry, list refresh, and select change. Both feature panels retain an always-visible sequence controller; only their explicit apply buttons call the existing target refresh functions, which own active-sequence switching and target discovery.

**Tech Stack:** Vanilla HTML, CSS, ES5-compatible CEP JavaScript, Node.js built-in test runner.

---

### Task 1: Pin the explicit-apply contract with regression tests

**Files:**
- Modify: `tests/panel-regressions.test.js:1807-1875`
- Modify: `tests/panel-regressions.test.js:2570-2635`

- [ ] **Step 1: Rewrite the Silence Removal sequence-flow assertions**

Assert that the list refresh button calls only `refreshSilenceSequences`, tab entry performs only a silent list refresh, select change contains no target refresh, the gate is always visible, and target refresh remains bound only to the explicit apply button.

```js
assert.match(js, /on\(els\.refreshSilenceSequencesButton,\s*"click",\s*refreshSilenceSequences\)/);
assert.match(js, /on\(els\.refreshSilenceGateButton,\s*"click",\s*refreshSilenceTargets\)/);
assert.doesNotMatch(js, /refreshSilenceSequencesAndAutoApply|autoApplySelectedSilenceSequence/);
assert.match(openMatch[1], /refreshSilenceSequences\(\{\s*silent:\s*true\s*\}\)/);
assert.doesNotMatch(openMatch[1], /refreshSilenceTargets|autoApply/);
assert.doesNotMatch(selectionMatch[1], /refreshSilenceTargets|autoApply/);
assert.match(renderGateMatch[1], /els\.silenceRefreshGate\.hidden = false/);
assert.match(renderGateMatch[1], /classList\.toggle\("is-verified",\s*!needsGate\)/);
```

- [ ] **Step 2: Rewrite the Subtitle sequence-flow assertions**

Assert that tab entry, list refresh, and select change never schedule or call apply; the explicit apply button remains the only apply entry point.

```js
assert.match(js, /on\(els\.refreshSubtitleSequencesButton,\s*"click",\s*refreshSubtitleSequences\)/);
assert.match(js, /on\(els\.refreshSubtitleGateButton,\s*"click",\s*applySelectedSubtitleSequence\)/);
assert.doesNotMatch(js, /subtitleAutoApplyTimer|scheduleSubtitleSequenceAutoApply/);
assert.match(openMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true\s*\}\)/);
assert.doesNotMatch(openMatch[1], /applySelectedSubtitleSequence|autoApply/);
assert.doesNotMatch(selectionMatch[1], /applySelectedSubtitleSequence|autoApply/);
assert.doesNotMatch(sequenceRefreshMatch[1], /shouldAutoApply|scheduleSubtitleSequenceAutoApply/);
```

- [ ] **Step 3: Run the tests and confirm the intended red state**

Run: `node --test tests/panel-regressions.test.js`

Expected: FAIL because the current implementation still contains Silence Removal and Subtitle auto-apply paths.

### Task 2: Make Silence Removal sequence selection explicit and persistent

**Files:**
- Modify: `client/index.html:1469-1500`
- Modify: `client/index.js:1496-1500,4970-4980,13682-13735`
- Modify: `client/styles.css:2054-2133,5216-5246`
- Test: `tests/panel-regressions.test.js:1807-1875`

- [ ] **Step 1: Match the Auto Edit controller markup**

Keep the existing selector and buttons, but give the block the same compact persistent-controller structure and remove the duplicate sequence action below the workflow steps.

```html
<div id="silenceRefreshGate" class="subtitle-refresh-gate auto-edit-sequence-gate silence-refresh-gate" role="status" aria-live="polite">
  <div class="subtitle-refresh-gate-copy">
    <strong id="silenceRefreshGateTitle">시퀀스 선택</strong>
    <span id="silenceRefreshGateMessage">무음 제거할 시퀀스를 선택하고 적용하세요.</span>
  </div>
  <label class="field subtitle-sequence-picker auto-edit-sequence-picker">
    <span>작업 시퀀스</span>
    <select id="silenceSequenceSelect"></select>
  </label>
  <div class="subtitle-refresh-gate-actions auto-edit-sequence-gate-actions">
    <button id="refreshSilenceSequencesButton" type="button">목록 새로고침</button>
    <button id="refreshSilenceGateButton" class="primary-action" type="button">선택 시퀀스 적용</button>
  </div>
</div>
```

- [ ] **Step 2: Remove automatic application entry points**

Bind list refresh directly and make tab entry list-only.

```js
on(els.refreshSilenceSequencesButton, "click", refreshSilenceSequences);

function openSilenceWorkflow() {
  closePanel(els.settingsPanel);
  setWorkspaceTab("tools");
  setToolDetail("silence");
  renderSilenceRefreshGate();
  if (!state.silenceProjectSequences.length && !state.silenceSequenceListBusy) {
    refreshSilenceSequences({ silent: true });
  }
}
```

Delete `refreshSilenceSequencesAndAutoApply` and `autoApplySelectedSilenceSequence`. Remove the call from `handleSilenceSequenceSelectionChange`; selection change clears stale targets and renders status only.

- [ ] **Step 3: Keep the selector visible after application**

```js
if (els.silenceRefreshGate) {
  els.silenceRefreshGate.hidden = false;
  els.silenceRefreshGate.classList.toggle("is-verified", !needsGate);
}
if (els.silenceReviewLayout) {
  els.silenceReviewLayout.hidden = needsGate;
}
if (els.silenceActions) {
  els.silenceActions.hidden = needsGate;
}
```

Use `시퀀스 선택` before validation and `시퀀스 적용 완료` after validation. Continue disabling scan/apply when the selected sequence differs from the validated one.

- [ ] **Step 4: Run the Silence Removal regression test**

Run: `node --test --test-name-pattern="silence tab gates clip refresh" tests/panel-regressions.test.js`

Expected: PASS.

### Task 3: Make Subtitle sequence selection explicit and persistent

**Files:**
- Modify: `client/index.html:810-840`
- Modify: `client/index.js:1512-1514,5047-5065,18651-18847`
- Modify: `client/styles.css:2054-2133,5216-5246`
- Test: `tests/panel-regressions.test.js:2570-2635`

- [ ] **Step 1: Match the Auto Edit controller markup**

Add the compact `auto-edit-sequence-gate`, picker, and action classes to the existing Subtitle selector. Keep both list refresh and explicit apply buttons visible at all times.

```html
<div id="subtitleRefreshGate" class="subtitle-refresh-gate auto-edit-sequence-gate" role="status" aria-live="polite">
  <div class="subtitle-refresh-gate-copy">
    <strong id="subtitleRefreshGateTitle">시퀀스 선택</strong>
    <span id="subtitleRefreshGateMessage">자막 작업할 시퀀스를 선택하고 적용하세요.</span>
  </div>
  <label class="field subtitle-sequence-picker auto-edit-sequence-picker">
    <span>작업 시퀀스</span>
    <select id="subtitleSequenceSelect"></select>
  </label>
  <div class="subtitle-refresh-gate-actions auto-edit-sequence-gate-actions">
    <button id="refreshSubtitleSequencesButton" type="button">목록 새로고침</button>
    <button id="refreshSubtitleGateButton" class="primary-action" type="button">선택 시퀀스 적용</button>
  </div>
</div>
```

- [ ] **Step 2: Remove scheduled and option-driven auto apply**

```js
on(els.refreshSubtitleSequencesButton, "click", refreshSubtitleSequences);

function openSubtitleWorkflow() {
  closePanel(els.settingsPanel);
  setWorkspaceTab("tools");
  setToolDetail("subtitle");
  refreshSubtitleActionAvailability();
  refreshSubtitleProjectHistoryOnTabOpen();
  if (!state.subtitleProjectSequences.length && !state.subtitleSequenceListBusy) {
    refreshSubtitleSequences({ silent: true });
  }
  if (!state.subtitleEngine && !state.subtitleEngineBusy) {
    refreshSubtitleEngineStatus();
  }
}
```

Delete `subtitleAutoApplyTimer`, `scheduleSubtitleSequenceAutoApply`, all `autoApply` options, and the calls from tab entry, list completion, and select change. `applySelectedSubtitleSequence` remains bound to the explicit apply button and continues to call `refreshSubtitleSources`.

- [ ] **Step 3: Preserve the applied controller while gating the workbench**

Keep `subtitleRefreshGate.hidden = false` and its verified compact state. Hide the setup and generate controls only when the selected sequence has not been explicitly applied.

- [ ] **Step 4: Run the Subtitle regression tests**

Run: `node --test --test-name-pattern="subtitle.*sequence|subtitle controls" tests/panel-regressions.test.js`

Expected: PASS.

### Task 4: Verify both workflows and the surrounding CEP panel

**Files:**
- Verify: `client/index.html`
- Verify: `client/index.js`
- Verify: `client/styles.css`
- Verify: `tests/panel-regressions.test.js`
- Verify: `tests/ai-edit-panel.test.js`

- [ ] **Step 1: Run targeted suites**

Run: `node --test tests/panel-regressions.test.js tests/ai-edit-panel.test.js`

Expected: all tests PASS.

- [ ] **Step 2: Run syntax and whitespace checks**

Run: `node --check client/index.js`

Expected: exit code 0.

Run: `git diff --check -- client/index.html client/index.js client/styles.css tests/panel-regressions.test.js`

Expected: no whitespace errors.

- [ ] **Step 3: Inspect the final behavior contract**

Run:

```powershell
rg -n "AutoApply|autoApply|scheduleSubtitleSequenceAutoApply|autoApplySelectedSilenceSequence|refreshSilenceSequencesAndAutoApply" client/index.js tests/panel-regressions.test.js
```

Expected: no results for the removed sequence auto-apply paths.

- [ ] **Step 4: Perform CEP visual QA when Premiere is available**

At narrow and wide panel widths, verify that both selectors remain visible after apply, the two buttons fit without overflow, list refresh updates options without switching the active Premiere sequence, select change does not switch, and explicit apply switches and loads targets exactly once.
