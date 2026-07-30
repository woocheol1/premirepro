# Utility Folder Organizer Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Utility > Folder Organizer into a dense dark dashboard matching the supplied visual direction without changing its Premiere host behavior.

**Architecture:** Preserve the existing DOM IDs and JavaScript state machine. Recompose the folder panel markup into semantic header, control, preview, and result regions, then style those regions with scoped `.utility-folder-*` rules so other Utility subtabs remain unchanged.

**Tech Stack:** CEP HTML, CSS, ES5 client JavaScript, Node built-in test runner

---

### Task 1: Lock the redesigned structure with a regression test

**Files:**
- Modify: `tests/panel-regressions.test.js`

- [ ] **Step 1: Add the failing structure assertions**

Add assertions to the existing `utility tool tab exposes folder organization preview before apply` test:

```js
assert.match(folderPanel, /class="utility-folder-hero"/);
assert.match(folderPanel, /class="utility-folder-control-column"/);
assert.match(folderPanel, /class="utility-folder-review-column"/);
assert.match(folderPanel, /class="utility-folder-mode-tabs"/);
assert.match(folderPanel, /class="utility-folder-result-card"/);
```

- [ ] **Step 2: Run the targeted test and verify it fails**

Run: `node --test --test-name-pattern="utility tool tab exposes folder organization" tests/panel-regressions.test.js`

Expected: FAIL because the new scoped classes are absent.

### Task 2: Recompose the folder organizer markup

**Files:**
- Modify: `client/index.html`

- [ ] **Step 1: Preserve behavioral hooks while adding semantic regions**

Keep `scanUtilityProjectButton`, `utilityProjectStatus`, `utilityItemCount`, `utilityModeStatus`, `utilityLastResult`, all option IDs, both action IDs, `utilityOrganizationSummary`, and `utilityOrganizationPreviewList`. Add the following scoped structure around them:

```html
<section class="silence-block utility-status-block utility-folder-hero">
  <!-- existing heading, scan command, and four status cards -->
</section>
<div class="utility-folder-grid">
  <div class="utility-folder-control-column">
    <!-- workflow, organization basis, advanced settings, actions -->
  </div>
  <div class="utility-folder-review-column">
    <!-- preview and result cards -->
  </div>
</div>
```

- [ ] **Step 2: Represent the organization basis as compact tabs backed by the existing select**

Use accessible labels for the three common choices while retaining `utilityOrganizeModeInput` as the single value source:

```html
<div class="utility-folder-mode-tabs" aria-hidden="true">
  <span class="active">확장자</span>
  <span>미디어 타입</span>
  <span>소스 폴더</span>
</div>
```

Do not add a second interactive state model; the select remains the control.

- [ ] **Step 3: Add a result presentation shell**

```html
<section class="silence-block utility-folder-result-card" aria-label="적용 상태">
  <strong>적용 상태</strong>
  <p id="utilityStatus" class="utility-status-line" aria-live="polite">프로젝트를 스캔하거나 미리보기를 실행하세요.</p>
</section>
```

- [ ] **Step 4: Run the targeted test**

Run: `node --test --test-name-pattern="utility tool tab exposes folder organization" tests/panel-regressions.test.js`

Expected: PASS.

### Task 3: Apply the reference-inspired visual system

**Files:**
- Modify: `client/styles.css`

- [ ] **Step 1: Style the hero and summary cards**

Add scoped rules using existing design tokens:

```css
.utility-folder-hero {
  padding: 14px;
  border-color: rgba(255, 177, 66, 0.18);
  background: linear-gradient(145deg, rgba(255, 177, 66, 0.06), rgba(36, 40, 41, 0.94) 34%);
}

.utility-folder-panel .utility-status-card {
  min-height: 64px;
  background: linear-gradient(145deg, var(--surface-3), var(--surface-2));
}
```

- [ ] **Step 2: Style the two-column workspace and connected steps**

```css
.utility-folder-control-column,
.utility-folder-review-column {
  display: grid;
  gap: 10px;
  min-height: 0;
}

.utility-folder-panel .utility-workflow-steps {
  position: relative;
}

.utility-folder-panel .utility-workflow-step span {
  border: 1px solid rgba(255, 177, 66, 0.72);
}
```

- [ ] **Step 3: Style preview groups, empty states, and apply status**

Ensure section headings, counts, planned move rows, generated bins, warnings, disabled Apply, success, and error status remain visually distinct without changing renderer output.

- [ ] **Step 4: Add narrow-width stacking**

At `max-width: 760px`, keep the current one-column layout and remove any fixed heights that could clip actions or preview rows.

- [ ] **Step 5: Run the full JavaScript regression suite**

Run: `node --test tests/*.test.js`

Expected: all tests pass.

### Task 4: Browser verification

**Files:**
- Inspect: `client/index.html`
- Inspect: `client/styles.css`

- [ ] **Step 1: Render desktop and narrow panel widths**

Capture the folder organizer at approximately 1280px and 620px widths using the local browser harness or Playwright Chromium.

- [ ] **Step 2: Exercise important states**

Inspect default, disabled Apply, populated preview, long project/item names, empty preview, warning, success, and error states. Verify hover and keyboard focus on scan, select, advanced settings, preview, and apply controls.

- [ ] **Step 3: Correct only folder-scoped visual defects**

Keep fixes under `.utility-folder-panel` or a `.utility-folder-*` class so Chapter, Subtitle Removal, and Audio Utility tabs retain their current layout.

- [ ] **Step 4: Re-run tests after visual corrections**

Run: `node --test tests/*.test.js`

Expected: all tests pass.
