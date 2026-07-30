# Subtitle Per-Sequence Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store and expose at most one explicitly loaded subtitle result per Premiere sequence without cross-sequence restoration or replacement.

**Architecture:** Add a small UMD-compatible pure model that owns sequence identity, version-2 index construction, migration collapse, and per-sequence replacement. Keep filesystem and CEP host calls in `client/index.js`, where index writes become same-directory temporary-file replacements and every load/write path rechecks project and sequence ownership before changing UI state.

**Tech Stack:** CEP HTML/JavaScript, ExtendScript host bridge, Node filesystem APIs available inside CEP, Node `node:test` regression suite.

---

## File map

- Create `client/subtitle-history-model.js`: pure sequence identity, record matching, v1 collapse, v2 index, and same-sequence replacement functions.
- Create `tests/subtitle-history-model.test.js`: behavior tests for identity, migration, replacement, and isolation.
- Modify `client/index.html`: load the model before `client/index.js` and update history copy for sequence slots.
- Modify `client/index.js`: integrate the model, v2 storage, explicit loading, selection reset, and save-before-display behavior.
- Modify `client/styles.css`: visually distinguish selected sequence, stored subtitle, and empty sequence rows using existing tokens.
- Modify `tests/panel-regressions.test.js`: lock caller wiring, no-auto-restore behavior, load guards, and success-only replacement.

The repository already contains unrelated uncommitted changes in all four modified production files. Every patch must target only the named subtitle functions and nearby markup/styles. Git commit steps are intentionally excluded because the user did not authorize commits.

### Task 1: Pure sequence-slot model

**Files:**
- Create: `client/subtitle-history-model.js`
- Test: `tests/subtitle-history-model.test.js`

- [ ] **Step 1: Write failing identity and matching tests**

Create tests using `node:test` with Given/When/Then blocks. Cover `sequenceID` priority, `sequenceKey` fallback, and rejection of name-only records:

```js
const assert = require("node:assert/strict");
const test = require("node:test");
const history = require("../client/subtitle-history-model.js");

test("uses sequenceID before sequenceKey when building subtitle ownership", () => {
  // Given
  const source = { sequenceID: "42", sequenceKey: "legacy-key", sequenceName: "Interview" };
  // When
  const key = history.sequenceOwnerKey(source);
  // Then
  assert.equal(key, "id:42");
});

test("rejects sequence-name-only subtitle ownership", () => {
  // Given
  const record = { sequenceName: "Duplicate Name" };
  // When
  const key = history.recordSequenceOwnerKey(record);
  // Then
  assert.equal(key, "");
});
```

- [ ] **Step 2: Run the new test and verify red**

Run: `node --test tests/subtitle-history-model.test.js`

Expected: FAIL because `client/subtitle-history-model.js` does not exist.

- [ ] **Step 3: Implement the UMD model identity boundary**

Use the same UMD shape as `subtitle-ng-model.js`. Implement:

```js
function sequenceOwnerKey(source) {
  var data = source && typeof source === "object" ? source : {};
  var sequenceID = trimText(data.sequenceID || data.id || "");
  var sequenceKey = trimText(data.sequenceKey || "");
  if (sequenceID) {
    return "id:" + sequenceID;
  }
  return sequenceKey ? "key:" + sequenceKey : "";
}

function recordSequenceOwnerKey(record) {
  var source = record && typeof record === "object" ? record : {};
  return sequenceOwnerKey(source) ||
    sequenceOwnerKey(source.target) ||
    sequenceOwnerKey(source.activeSequence);
}

function recordMatchesSequence(record, sequence) {
  var recordKey = recordSequenceOwnerKey(record);
  var sequenceKey = sequenceOwnerKey(sequence);
  return !!recordKey && !!sequenceKey && recordKey === sequenceKey;
}
```

Export these functions as `TFAgentSubtitleHistoryModel` in the browser and `module.exports` in Node.

- [ ] **Step 4: Add failing migration and replacement tests**

Add tests proving:

```js
test("keeps only the newest valid subtitle record for each sequence", () => {
  // Given
  const records = [
    { id: "a-old", sequenceID: "A", updatedAt: "2026-01-01T00:00:00Z" },
    { id: "a-new", target: { sequenceID: "A" }, updatedAt: "2026-02-01T00:00:00Z" },
    { id: "b", activeSequence: { sequenceID: "B" }, createdAt: "2026-01-15T00:00:00Z" },
    { id: "unknown", sequenceName: "No identity" }
  ];
  // When
  const result = history.collapseRecordsBySequence(records);
  // Then
  assert.deepEqual(result.records.map((record) => record.id), ["a-new", "b"]);
  assert.equal(result.skipped, 1);
});

test("replaces one sequence without changing another sequence", () => {
  // Given
  const current = [
    { id: "a-old", sequenceID: "A" },
    { id: "b", sequenceID: "B" }
  ];
  // When
  const next = history.replaceRecordForSequence(current, { id: "a-new", sequenceID: "A" });
  // Then
  assert.deepEqual(next.map((record) => record.id), ["a-new", "b"]);
});
```

- [ ] **Step 5: Implement collapse, replacement, and v2 index construction**

Implement and export:

```js
function recordTimestamp(record) {
  return String((record && (record.updatedAt || record.createdAt)) || "");
}

function collapseRecordsBySequence(records) {
  var source = Array.isArray(records) ? records.slice() : [];
  var seen = {};
  var kept = [];
  var skipped = 0;
  var ownerKey;
  var i;
  source.sort(function (left, right) {
    return recordTimestamp(right).localeCompare(recordTimestamp(left));
  });
  for (i = 0; i < source.length; i += 1) {
    ownerKey = recordSequenceOwnerKey(source[i]);
    if (!ownerKey) {
      skipped += 1;
    } else if (!seen[ownerKey]) {
      seen[ownerKey] = true;
      kept.push(source[i]);
    }
  }
  return { records: kept, skipped: skipped };
}

function replaceRecordForSequence(records, record) {
  var ownerKey = recordSequenceOwnerKey(record);
  var source = Array.isArray(records) ? records : [];
  if (!ownerKey) {
    return source.slice();
  }
  return [record].concat(source.filter(function (item) {
    return recordSequenceOwnerKey(item) !== ownerKey;
  }));
}

function recordForSequence(records, sequence) {
  var ownerKey = sequenceOwnerKey(sequence);
  var source = Array.isArray(records) ? records : [];
  var i;
  if (!ownerKey) {
    return null;
  }
  for (i = 0; i < source.length; i += 1) {
    if (recordSequenceOwnerKey(source[i]) === ownerKey) {
      return source[i];
    }
  }
  return null;
}

function buildSequenceSlots(records) {
  var collapsed = collapseRecordsBySequence(records).records;
  var slots = {};
  var ownerKey;
  var record;
  var i;
  for (i = 0; i < collapsed.length; i += 1) {
    record = collapsed[i];
    ownerKey = recordSequenceOwnerKey(record);
    slots[ownerKey] = {
      sequenceID: String(record.sequenceID || ""),
      sequenceKey: String(record.sequenceKey || ""),
      recordId: String(record.id || ""),
      runDir: String(record.historyRunDir || record.runDir || ""),
      updatedAt: recordTimestamp(record)
    };
  }
  return slots;
}

function buildIndex(projectKey, records, updatedAt) {
  return {
    version: 2,
    projectKey: String(projectKey || ""),
    updatedAt: String(updatedAt || ""),
    recordsBySequence: buildSequenceSlots(records)
  };
}
```

Each slot must include `sequenceID`, `sequenceKey`, `recordId`, `runDir`, and `updatedAt`. `collapseRecordsBySequence` sorts by `updatedAt || createdAt` descending per owner while preserving one record per owner.

- [ ] **Step 6: Run the focused unit test green**

Run: `node --test tests/subtitle-history-model.test.js`

Expected: all model tests PASS.

### Task 2: Load the model and make index persistence sequence-scoped

**Files:**
- Modify: `client/index.html:8-20`
- Modify: `client/index.js:1-330, 19434-20014`
- Test: `tests/panel-regressions.test.js`

- [ ] **Step 1: Write failing wiring and index-version regression tests**

Add assertions that:

```js
assert.match(html, /<script defer src="\.\/subtitle-history-model\.js"><\/script>[\s\S]*<script defer src="\.\/index\.js"><\/script>/);
assert.match(js, /TFAgentSubtitleHistoryModel/);
assert.match(js, /subtitleHistoryModel\.buildIndex\(/);
assert.match(js, /version:\s*2/);
assert.doesNotMatch(refreshFunctionBody, /restoreSubtitleHistoryRecord\(/);
```

Extract function bodies by name as the existing panel regression tests do so assertions are scoped and do not false-match unrelated code.

- [ ] **Step 2: Run the focused regression test red**

Run: `node --test --test-name-pattern="subtitle history.*sequence|sequence-scoped subtitle" tests/panel-regressions.test.js`

Expected: FAIL because the new model script and v2 integration are absent.

- [ ] **Step 3: Load and resolve the model**

Add `subtitle-history-model.js` before `index.js` in `client/index.html`. In `client/index.js`, resolve browser global first and CommonJS second, matching existing optional model patterns, then fail clearly if required methods are missing.

- [ ] **Step 4: Store explicit sequence ownership in every record**

In `createSubtitleHistoryRecord`, derive identity from the resolved target first and the active sequence second, then add:

```js
sequenceID: identity.sequenceID,
sequenceKey: identity.sequenceKey,
sequenceOwnerKey: identity.ownerKey,
```

In `normalizeSubtitleHistoryRecord`, reject records whose project key differs and preserve the same three ownership properties. Do not derive ownership from `sequenceName`.

- [ ] **Step 5: Replace the v1 index writer with a same-directory v2 writer**

Build the payload through `subtitleHistoryModel.buildIndex`. Write JSON to `index.json.tmp-<unique suffix>`, then call `node.fs.renameSync(tempPath, indexPath)`. On error, remove only that verified temporary file and rethrow. Never mutate `state.subtitleHistoryRecords` before the rename succeeds.

- [ ] **Step 6: Load v2 slots and migrate v1 records safely**

For v2, read only `recordsBySequence[*].runDir/record.json`, normalize each record, and verify the record owner equals its slot owner. For v1 or a corrupt index, scan existing run folders, normalize records, and pass them through `collapseRecordsBySequence`. Return one record per sequence plus the skipped count. Do not return or persist a project-wide `activeId`.

- [ ] **Step 7: Run model and storage regression tests**

Run: `node --test tests/subtitle-history-model.test.js tests/panel-regressions.test.js`

Expected: PASS for the new model and index assertions; unrelated pre-existing failures must be reported separately.

### Task 3: Explicit load and sequence-change clearing

**Files:**
- Modify: `client/index.js:18829-19156, 19917-20014, 22534-23058`
- Modify: `client/index.html:1170-1185`
- Modify: `client/styles.css` near `.subtitle-history-*`
- Test: `tests/panel-regressions.test.js`

- [ ] **Step 1: Write failing UI-state regression tests**

Assert that the selection change handler calls a dedicated `clearLoadedSubtitleForSequenceChange`, and that the helper clears:

```js
state.subtitleResult = null;
state.activeSubtitleHistoryId = "";
state.activeSubtitlePreviewIndex = -1;
state.subtitleInsight = null;
state.subtitleNgCandidates = [];
```

Assert `refreshSubtitleProjectHistoryOnTabOpen` calls refresh with `{ restoreActive: false }`, and `refreshSubtitleProjectHistory` never calls `restoreSubtitleHistoryRecord`.

- [ ] **Step 2: Run the explicit-load regression test red**

Run: `node --test --test-name-pattern="explicit subtitle load|clears loaded subtitle" tests/panel-regressions.test.js`

Expected: FAIL because selection currently leaves the loaded result intact and tab refresh requests automatic restoration.

- [ ] **Step 3: Implement the selection reset helper**

Create `clearLoadedSubtitleForSequenceChange` that clears only transient loaded-result state, rerenders preview/word/NG/history UI, and preserves files plus `state.subtitleHistoryRecords`. Call it whenever the selected sequence owner changes, including dropdown selection and history-row selection.

- [ ] **Step 4: Render one row per project sequence**

Join `state.subtitleProjectSequences` with `state.subtitleHistoryRecords` through `recordForSequence`. Each row shows sequence name and one of:

- `자막 없음 · 새 자막을 생성하세요.`
- `<count>개 자막 · <updated time>` with `불러오기`, `자막 보기`, and `위치 열기`

Add `is-selected-sequence`, `has-subtitle`, and `is-empty-sequence` classes. Remove `기록 제거`; replacement happens only through successful regeneration and the user requested one slot per sequence.

- [ ] **Step 5: Add an asynchronous explicit-load guard**

Implement `loadSubtitleHistoryRecordForSequence(record)`:

1. Resolve the record's sequence from the project sequence list.
2. Update selected sequence state and clear previous loaded state if the owner changed.
3. Fetch fresh Premiere context.
4. Require record owner, selected owner, and current active-sequence owner to match.
5. Only then call `restoreSubtitleHistoryRecord` and set `activeSubtitleHistoryId`.

Add `subtitleHistoryLoadBusy` so duplicate load clicks return while the first call is running. `markSubtitleHistoryActive` must no longer write an active ID into the project index.

- [ ] **Step 6: Update copy and styles**

Change the history heading copy to `시퀀스별 자막` and explain that each sequence has one saved subtitle and loading is manual. Use existing CSS custom properties and focus styles; do not introduce new raw palette values.

- [ ] **Step 7: Run explicit-load and UI regressions**

Run: `node --test tests/panel-regressions.test.js`

Expected: all panel regressions PASS.

### Task 4: Success-only replacement and downstream sequence guards

**Files:**
- Modify: `client/index.js:19719-19840, 20660-20810, 21800-22530, 23540-24570`
- Test: `tests/panel-regressions.test.js`
- Test: `tests/subtitle-history-model.test.js`

- [ ] **Step 1: Write failing replacement-order regression tests**

Extract `generateSubtitleFromSelection` and assert the source order is:

```js
const saveIndex = body.indexOf("saveSubtitleHistoryRecord(historyRecord)");
const publishIndex = body.indexOf("state.subtitleResult = generatedSubtitleResult");
assert.ok(saveIndex >= 0 && publishIndex > saveIndex);
```

Add source assertions that failed history save throws when a saved project already has a project key, and that the catch restores the previous result instead of clearing another sequence's slot.

- [ ] **Step 2: Run success-only replacement tests red**

Run: `node --test --test-name-pattern="subtitle replacement|publishes generated subtitle" tests/panel-regressions.test.js`

Expected: FAIL because the current function publishes `state.subtitleResult` before saving history.

- [ ] **Step 3: Make `saveSubtitleHistoryRecord` replace only its owner slot**

Normalize and validate the new record, compute `nextRecords = subtitleHistoryModel.replaceRecordForSequence(existing.records, saved)`, atomically write the v2 index, then assign `state.subtitleHistoryRecords = nextRecords`. Return the previous same-sequence record so post-commit cleanup can be attempted without touching other owners.

- [ ] **Step 4: Publish generated results only after persistence succeeds**

Keep `generatedSubtitleResult` local through reflow and validation. For saved projects, create and save its record before assigning `state.subtitleResult`. If record/index save fails, throw and restore the previous loaded result. For unsaved projects, allow the generated result as a temporary current result and show the existing unsaved-project notice.

- [ ] **Step 5: Guard editing, export, and caption application**

Add `ensureLoadedSubtitleMatchesCurrentSequence(actionLabel)` and call it before processed SRT writes, SRT export, caption-track creation, and any Premiere mutation based on `state.subtitleResult`. It must fetch current context and require exact strong-owner equality among the loaded record/target, selected sequence, and active sequence.

- [ ] **Step 6: Safely retire the prior same-sequence run**

After successful index replacement, verify the old run directory resolves inside `subtitleProjectHistoryDir(context)`, differs from the new run directory, and is not referenced by any remaining slot. Only then remove it recursively. Cleanup failure must be reported as a non-blocking status suffix and must not roll back the new indexed record.

- [ ] **Step 7: Run the subtitle behavior tests**

Run: `node --test tests/subtitle-history-model.test.js tests/panel-regressions.test.js tests/subtitle-ng-model.test.js tests/subtitle-codex-model.test.js`

Expected: all tests PASS.

### Task 5: Full verification and focused diff review

**Files:**
- Verify all files above without modifying unrelated dirty files.

- [ ] **Step 1: Run JavaScript syntax checks**

Run:

```powershell
node --check client/subtitle-history-model.js
node --check client/index.js
node --check tests/subtitle-history-model.test.js
node --check tests/panel-regressions.test.js
```

Expected: every command exits 0.

- [ ] **Step 2: Run the complete Node test suite**

Run: `node --test tests/*.test.js`

Expected: all Node tests PASS. If PowerShell does not expand the glob for Node, run `node --test tests`.

- [ ] **Step 3: Check patch integrity**

Run: `git diff --check -- client/subtitle-history-model.js client/index.html client/index.js client/styles.css tests/subtitle-history-model.test.js tests/panel-regressions.test.js`

Expected: no whitespace errors; CRLF conversion warnings are informational.

- [ ] **Step 4: Review only the scoped diff**

Run: `git diff -- client/subtitle-history-model.js client/index.html client/index.js client/styles.css tests/subtitle-history-model.test.js tests/panel-regressions.test.js`

Expected: changes are limited to sequence-scoped subtitle storage, explicit loading, guards, UI status, and tests. Do not stage, commit, reset, or modify unrelated working-tree changes.

- [ ] **Step 5: Record manual QA boundary**

Report that automated tests cover host-call boundaries and state transitions. Live verification of two real Premiere sequences remains a manual QA item unless an active Premiere session is available.
