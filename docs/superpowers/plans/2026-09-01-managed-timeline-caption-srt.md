# Managed Timeline Caption SRT Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace unsupported CEP caption-track reading with a project-side managed SRT workflow that supports first export, repeat overwrite detection, safe loading, and timeline-caption review.

**Architecture:** Add a small UMD module that owns deterministic managed-file naming, file signatures, and bounded `fs.watchFile` lifecycle. Keep Premiere/project validation and subtitle-result construction in the existing panel controller, and add one static accessible modal to present missing-file, existing-file, waiting, success, and error states without invoking undocumented Premiere APIs.

**Tech Stack:** CEP HTML/CSS/ES5-compatible JavaScript, Node `fs`/`path`, existing subtitle SRT/source/history models, Node test runner, Python Playwright browser harness, Premiere ExtendScript host context.

---

## File Map

- Create `client/subtitle-managed-srt.js`: managed path, signature, BOM normalization, and watcher lifecycle only.
- Create `tests/subtitle-managed-srt.test.js`: real temporary-file tests for the managed SRT module.
- Create `tests/subtitle_managed_srt_ui_harness.py`: browser scenarios for modal states and responsive behavior.
- Modify `client/index.html`: load the module and add the static managed-SRT modal.
- Modify `client/index.js`: replace timeline-caption host reads with managed-file orchestration and source loading.
- Modify `client/styles.css`: modal, path, metadata, waiting, and narrow-layout rules.
- Modify `tests/subtitle-timeline-caption-editor.test.js`: change the source contract from CEP read to managed SRT.
- Modify `tests/panel-regressions.test.js`: remove assertions that require `readSequenceCaptions` from the timeline-source UI.
- Modify `DESIGN.md`: record the managed-SRT interaction contract.
- Keep `host/index.jsx` unchanged: legacy `readSequenceCaptions` remains available for unrelated callers but is no longer used by the timeline-source review flow.

### Task 1: Managed SRT file model

**Files:**
- Create: `client/subtitle-managed-srt.js`
- Create: `tests/subtitle-managed-srt.test.js`

- [ ] **Step 1: Write failing deterministic path and signature tests**

```js
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const model = require("../client/subtitle-managed-srt.js");

test("Given a saved project and sequence When the managed path is built Then it is stable beside the project", () => {
  // Given
  const projectPath = path.join("D:", "Work", "브랜드 필름.prproj");

  // When
  const first = model.managedSrtPath(projectPath, "메인 / 01", path);
  const second = model.managedSrtPath(projectPath, "메인 / 01", path);

  // Then
  assert.equal(first, second);
  assert.equal(path.dirname(first), path.dirname(projectPath));
  assert.match(path.basename(first), /^브랜드-필름__메인-01__timeline-captions\.srt$/);
});

test("Given an unsaved project When the managed path is built Then it rejects the request", () => {
  assert.throws(
    () => model.managedSrtPath("", "Main", path),
    (error) => error && error.code === "TIMELINE_SRT_PROJECT_UNSAVED"
  );
});

test("Given file metadata When signatures are compared Then only a changed size or mtime is newer", () => {
  const before = model.fileSignature({ size: 120, mtimeMs: 1000 });
  assert.equal(model.signatureChanged(before, model.fileSignature({ size: 120, mtimeMs: 1000 })), false);
  assert.equal(model.signatureChanged(before, model.fileSignature({ size: 121, mtimeMs: 1000 })), true);
  assert.equal(model.signatureChanged(before, model.fileSignature({ size: 120, mtimeMs: 1001 })), true);
});

test("Given a UTF-8 BOM SRT When normalized Then the BOM is removed without changing captions", () => {
  assert.equal(model.normalizeSrtText("\uFEFF1\n00:00:00,000 --> 00:00:01,000\n안녕\n"), "1\n00:00:00,000 --> 00:00:01,000\n안녕\n");
});
```

- [ ] **Step 2: Run the tests and confirm RED**

Run:

```bash
node --test tests/subtitle-managed-srt.test.js
```

Expected: FAIL because `client/subtitle-managed-srt.js` does not exist.

- [ ] **Step 3: Implement path and signature primitives**

Create the UMD module with this public surface:

```js
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSubtitleManagedSrt = api;
  }
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function managedError(code, message) {
    var error = new Error(message);
    error.code = code;
    return error;
  }

  function safePart(value, fallback) {
    var text = String(value || "").trim()
      .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[-. ]+|[-. ]+$/g, "");
    return (text || fallback || "sequence").slice(0, 80);
  }

  function managedSrtPath(projectPath, sequenceName, pathApi) {
    var normalized = String(projectPath || "").trim();
    var projectBase;
    if (!normalized) {
      throw managedError("TIMELINE_SRT_PROJECT_UNSAVED", "Premiere 프로젝트를 먼저 저장하세요.");
    }
    projectBase = pathApi.basename(normalized, pathApi.extname(normalized));
    return pathApi.join(
      pathApi.dirname(normalized),
      safePart(projectBase, "project") + "__" + safePart(sequenceName, "sequence") + "__timeline-captions.srt"
    );
  }

  function fileSignature(stat) {
    return stat ? {
      size: Number(stat.size || 0),
      mtimeMs: Number(stat.mtimeMs || (stat.mtime && stat.mtime.getTime()) || 0)
    } : null;
  }

  function signatureChanged(before, after) {
    if (!after || after.size <= 0) return false;
    if (!before) return true;
    return before.size !== after.size || before.mtimeMs !== after.mtimeMs;
  }

  function normalizeSrtText(value) {
    return String(value || "").replace(/^\uFEFF/, "");
  }

  return {
    managedSrtPath: managedSrtPath,
    fileSignature: fileSignature,
    signatureChanged: signatureChanged,
    normalizeSrtText: normalizeSrtText
  };
}));
```

- [ ] **Step 4: Run the tests and confirm GREEN**

Run:

```bash
node --test tests/subtitle-managed-srt.test.js
```

Expected: 4 tests pass.

- [ ] **Step 5: Add failing watcher lifecycle tests**

Add tests using a temporary directory and real `fs.watchFile`:

```js
test("Given a missing managed file When a valid SRT appears Then the watcher resolves once and unhooks", async () => {
  // Given
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-agent-managed-srt-"));
  const target = path.join(directory, "timeline.srt");
  const watcher = model.waitForSrtChange(fs, target, null, { intervalMs: 20, timeoutMs: 1000 });

  // When
  fs.writeFileSync(target, "1\n00:00:00,000 --> 00:00:01,000\n새 자막\n", "utf8");
  const result = await watcher.promise;

  // Then
  assert.equal(result.path, target);
  assert.ok(result.signature.size > 0);
  watcher.cancel();
  fs.rmSync(directory, { recursive: true, force: true });
});

test("Given an existing file When it stays unchanged Then cancellation rejects with the typed code", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-agent-managed-srt-"));
  const target = path.join(directory, "timeline.srt");
  fs.writeFileSync(target, "existing", "utf8");
  const before = model.fileSignature(fs.statSync(target));
  const watcher = model.waitForSrtChange(fs, target, before, { intervalMs: 20, timeoutMs: 1000 });

  watcher.cancel();
  await assert.rejects(watcher.promise, (error) => error && error.code === "TIMELINE_SRT_WAIT_CANCELLED");
  fs.rmSync(directory, { recursive: true, force: true });
});
```

- [ ] **Step 6: Implement the bounded watcher**

Add `waitForSrtChange(fsApi, filePath, beforeSignature, options)` that:

- calls `fsApi.watchFile(filePath, { interval: intervalMs }, listener)`;
- resolves only when `signatureChanged(beforeSignature, fileSignature(current))`;
- rejects after `timeoutMs` with `TIMELINE_SRT_WAIT_TIMEOUT`;
- exposes `{ promise, cancel }`;
- calls `unwatchFile` and clears its timer exactly once on every terminal path.

- [ ] **Step 7: Run model tests**

Run:

```bash
node --test tests/subtitle-managed-srt.test.js
```

Expected: all managed-SRT model tests pass with no open-handle warning.

### Task 2: Timeline-source contract tests

**Files:**
- Modify: `tests/subtitle-timeline-caption-editor.test.js:12-100`
- Modify: `tests/panel-regressions.test.js:5070-5200`

- [ ] **Step 1: Replace the CEP-read assertions with managed-file assertions**

The timeline loader test must assert:

```js
assert.match(html, /subtitle-managed-srt\.js/);
assert.match(load[1], /subtitleManagedSrt\.managedSrtPath/);
assert.match(load[1], /subtitleNgModel\.parseSrtEntries/);
assert.match(load[1], /rememberTimeline/);
assert.doesNotMatch(load[1], /hostJsonCall\("readSequenceCaptions"/);
assert.doesNotMatch(load[1], /saveSubtitleHistoryRecord|applySubtitleReflowToResult/);
```

The source-verification test must assert:

```js
assert.match(verify[1], /node\.fs\.statSync/);
assert.match(verify[1], /subtitleManagedSrt\.fileSignature/);
assert.match(verify[1], /subtitleManagedSrt\.signatureChanged/);
assert.doesNotMatch(verify[1], /hostJsonCall\("readSequenceCaptions"/);
```

Update the panel regression that currently requires `readSequenceCaptions` in `loadTimelineCaptionSource` so it instead requires the managed modal and exact project/sequence ownership checks.

- [ ] **Step 2: Run the focused tests and confirm RED**

Run:

```bash
node --test --test-name-pattern="timeline|source" tests/subtitle-timeline-caption-editor.test.js
node --test --test-name-pattern="timeline-caption|timeline captions" tests/panel-regressions.test.js
```

Expected: FAIL because the UI still calls `readSequenceCaptions`.

### Task 3: Static modal and panel integration

**Files:**
- Modify: `client/index.html:15-19,1533-1540,2960-3020`
- Modify: `client/styles.css:5084-5135,16304-16345,16590-16680`
- Modify: `client/index.js:470-490,1725-1740,3038-3052,37650-37900`

- [ ] **Step 1: Load the managed-SRT module**

Add before `subtitle-source-model.js`:

```html
<script defer src="./subtitle-managed-srt.js"></script>
```

Bind it in `client/index.js`:

```js
var subtitleManagedSrt = typeof TFAgentSubtitleManagedSrt !== "undefined"
  ? TFAgentSubtitleManagedSrt
  : null;
```

- [ ] **Step 2: Add the accessible static modal**

Add a hidden dialog near the existing subtitle status modal:

```html
<div id="subtitleTimelineSrtModal" class="subtitle-timeline-srt-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="subtitleTimelineSrtModalTitle" aria-describedby="subtitleTimelineSrtModalDescription" hidden>
  <section class="subtitle-timeline-srt-modal" tabindex="-1">
    <header>
      <div>
        <h2 id="subtitleTimelineSrtModalTitle">타임라인 캡션 SRT 관리</h2>
        <p id="subtitleTimelineSrtModalDescription">Premiere에서 아래 경로로 캡션을 내보내면 TF agent가 검수 화면에 불러옵니다.</p>
      </div>
      <button id="closeSubtitleTimelineSrtModalButton" type="button" aria-label="타임라인 캡션 SRT 관리 닫기">닫기</button>
    </header>
    <dl class="subtitle-timeline-srt-meta">
      <div><dt>프로젝트</dt><dd id="subtitleTimelineSrtProjectName">-</dd></div>
      <div><dt>시퀀스</dt><dd id="subtitleTimelineSrtSequenceName">-</dd></div>
      <div><dt>파일 상태</dt><dd id="subtitleTimelineSrtFileState">-</dd></div>
    </dl>
    <div class="subtitle-timeline-srt-path-block">
      <span>내보낼 경로</span>
      <output id="subtitleTimelineSrtPath"></output>
    </div>
    <p id="subtitleTimelineSrtGuidance" class="subtitle-timeline-srt-guidance" role="status" aria-live="polite"></p>
    <footer class="subtitle-timeline-srt-actions">
      <button id="cancelSubtitleTimelineSrtWaitButton" type="button" hidden>대기 취소</button>
      <button id="openSubtitleTimelineSrtFolderButton" type="button">프로젝트 폴더 열기</button>
      <button id="loadExistingSubtitleTimelineSrtButton" type="button" hidden>기존 파일 불러오기</button>
      <button id="waitSubtitleTimelineSrtButton" class="primary-action" type="button">내보내기 대기 시작</button>
    </footer>
  </section>
</div>
```

- [ ] **Step 3: Add state and element registrations**

Add state fields:

```js
subtitleTimelineManagedSnapshot: null,
subtitleTimelineManagedWait: null,
subtitleTimelineManagedModalOpen: false,
```

Register every modal element in the existing element ID list and bind close, folder, existing-load, wait, and cancel handlers.

- [ ] **Step 4: Implement project/sequence snapshot creation**

Add:

```js
async function resolveSubtitleTimelineManagedSnapshot() {
  var context = await fetchSubtitleProjectContext();
  var sequence = context && context.activeSequence ? context.activeSequence : null;
  var projectPath = normalizePath(context && context.projectPath ? context.projectPath : "");
  var filePath;
  var stat = null;
  if (!sequence || !subtitleSequenceKeyFromContext(context)) {
    throw new Error("현재 열린 Premiere 시퀀스를 확인하지 못했습니다.");
  }
  filePath = subtitleManagedSrt.managedSrtPath(projectPath, sequence.name || sequence.sequenceName, node.path);
  try {
    stat = node.fs.statSync(filePath);
  } catch (error) {
    if (!error || error.code !== "ENOENT") throw error;
  }
  return {
    context: context,
    sequenceKey: subtitleSequenceKeyFromContext(context),
    projectName: context.projectName || node.path.basename(projectPath),
    sequenceName: sequence.name || sequence.sequenceName || "Sequence",
    projectPath: projectPath,
    filePath: filePath,
    signature: subtitleManagedSrt.fileSignature(stat)
  };
}
```

- [ ] **Step 5: Replace timeline source selection behavior**

`handleSubtitleReviewSourceClick` must:

- activate `timeline`;
- preserve the generated store entry;
- show `타임라인 캡션 새로고침을 눌러 프로젝트 옆 관리 SRT를 확인하세요.`;
- not call `loadTimelineCaptionSource` automatically.

The refresh button calls `openSubtitleTimelineSrtModal()`, which refreshes context and renders either missing or existing file copy.

- [ ] **Step 6: Implement modal rendering and focus behavior**

Render:

- missing: `아직 관리 SRT가 없습니다. Premiere 캡션 내보내기에서 아래 경로를 선택하세요.`;
- existing: `기존 관리 SRT가 있습니다. 바로 불러오거나 Premiere에서 같은 파일로 덮어쓴 뒤 기다릴 수 있습니다.`;
- waiting first export: `파일 생성을 기다리는 중입니다.`;
- waiting overwrite: `기존 파일의 변경을 기다리는 중입니다. Premiere에서 같은 이름으로 덮어쓰세요.`.

Escape and close cancel an active watcher, hide the modal, and return focus to `refreshTimelineCaptionsButton`.

- [ ] **Step 7: Add responsive CSS**

Use existing tokens and modal z-index. Required rules:

```css
.subtitle-timeline-srt-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: grid;
  place-items: center;
  padding: 12px;
  background: var(--overlay-scrim);
}

.subtitle-timeline-srt-modal-overlay[hidden] { display: none; }

.subtitle-timeline-srt-modal {
  display: grid;
  gap: 10px;
  width: min(620px, 100%);
  max-height: calc(100vh - 24px);
  overflow-y: auto;
  padding: 14px;
  border: 1px solid var(--line-strong);
  border-radius: 8px;
  background: var(--surface);
}

.subtitle-timeline-srt-path-block output {
  display: block;
  overflow-wrap: anywhere;
  word-break: break-word;
}

@media (max-width: 620px) {
  .subtitle-timeline-srt-actions {
    grid-template-columns: minmax(0, 1fr);
  }
}
```

- [ ] **Step 8: Run focused contract tests**

Run:

```bash
node --test tests/subtitle-managed-srt.test.js tests/subtitle-timeline-caption-editor.test.js
node --test --test-name-pattern="timeline-caption|timeline captions" tests/panel-regressions.test.js
```

Expected: managed module and source-wiring tests pass.

### Task 4: Managed file load and source freshness

**Files:**
- Modify: `client/index.js:37270-37360,37762-37890`
- Modify: `tests/subtitle-timeline-caption-editor.test.js:36-100`

- [ ] **Step 1: Implement exact managed-file loading**

Replace the body of `loadTimelineCaptionSource(options)` with a snapshot-driven loader:

```js
async function loadTimelineCaptionSource(options) {
  var settings = options || {};
  var snapshot = settings.snapshot || await resolveSubtitleTimelineManagedSnapshot();
  var currentContext = await fetchSubtitleProjectContext();
  var text;
  var entries;
  var result;
  if (subtitleSequenceKeyFromContext(currentContext) !== snapshot.sequenceKey) {
    throw new Error("시퀀스가 변경되었습니다. 타임라인 캡션 새로고침을 다시 실행하세요.");
  }
  text = subtitleManagedSrt.normalizeSrtText(node.fs.readFileSync(snapshot.filePath, "utf8"));
  entries = subtitleNgModel.parseSrtEntries(text);
  if (!entries.length) {
    throw new Error("관리 SRT가 비어 있거나 자막 형식이 올바르지 않습니다.");
  }
  result = captionResultFromSequence({
    sequenceKey: snapshot.sequenceKey,
    sequenceID: currentContext.activeSequence.sequenceID,
    sequenceName: snapshot.sequenceName,
    captions: entries
  }, currentContext, createSubtitleRunDir());
  result.timelineCaptionSource = {
    kind: "managed-srt",
    path: snapshot.filePath,
    sequenceKey: snapshot.sequenceKey,
    signature: subtitleManagedSrt.fileSignature(node.fs.statSync(snapshot.filePath)),
    loadedAt: new Date().toISOString()
  };
  result = prepareTimelineCaptionResult(result, {
    sequenceKey: snapshot.sequenceKey,
    sequenceName: snapshot.sequenceName
  }, { index: 0, name: "관리 SRT", captions: entries });
  state.subtitleTimelineTracks = [{ index: 0, name: "관리 SRT", captions: entries }];
  state.subtitleTimelineTrackIndex = 0;
  state.subtitleReviewStore = subtitleSourceModel.rememberTimeline(
    state.subtitleReviewStore,
    snapshot.sequenceKey,
    0,
    result
  );
  state.subtitleReviewStore = subtitleSourceModel.activate(state.subtitleReviewStore, "timeline", snapshot.sequenceKey, 0);
  displayActiveSubtitleReviewResult(result);
  return result;
}
```

Keep the existing try/finally busy-state and status rendering around this minimum loader.

- [ ] **Step 2: Implement first-export and overwrite waiting**

`startSubtitleTimelineSrtWait(snapshot)` must:

1. cancel any prior wait;
2. call `subtitleManagedSrt.waitForSrtChange(node.fs, snapshot.filePath, snapshot.signature, { intervalMs: 750, timeoutMs: 120000 })`;
3. render the waiting modal;
4. await the watcher;
5. refresh the project/sequence snapshot;
6. reject a sequence mismatch;
7. call `loadTimelineCaptionSource({ snapshot: refreshed, force: true })`;
8. close the modal after successful display;
9. preserve the prior result on timeout, cancellation, parse error, or read error;
10. clear `state.subtitleTimelineManagedWait` in `finally`.

- [ ] **Step 3: Replace source freshness verification**

`verifyTimelineCaptionSourceUnchanged(result)` must stop calling the host and instead:

```js
async function verifyTimelineCaptionSourceUnchanged(result) {
  var source = result && result.timelineCaptionSource ? result.timelineCaptionSource : null;
  var current;
  if (!source || source.kind !== "managed-srt") return null;
  await ensureLoadedSubtitleMatchesCurrentSequence("캡션 트랙 생성", result);
  current = subtitleManagedSrt.fileSignature(node.fs.statSync(source.path));
  if (subtitleManagedSrt.signatureChanged(source.signature, current)) {
    throw new Error("관리 SRT가 변경되었습니다. 타임라인 캡션을 새로고침한 뒤 편집 내용을 다시 확인하세요.");
  }
  return current;
}
```

- [ ] **Step 4: Dispose the watcher at every lifecycle boundary**

Call `cancelSubtitleTimelineSrtWait("sequence-change")` from:

- subtitle sequence reset/change;
- leaving the subtitle tool;
- modal close/Escape;
- successful load;
- error/timeout;
- a new refresh action.

- [ ] **Step 5: Run focused tests**

Run:

```bash
node --check client/index.js
node --test tests/subtitle-managed-srt.test.js tests/subtitle-timeline-caption-editor.test.js
node --test --test-name-pattern="subtitle.*timeline|timeline.*subtitle" tests/panel-regressions.test.js
```

Expected: all focused tests pass and `readSequenceCaptions` is absent from the timeline-source loader and verifier.

### Task 5: Real-browser modal QA

**Files:**
- Create: `tests/subtitle_managed_srt_ui_harness.py`
- Create/update evidence: `harnesses/premiere-agent-runtime-qa/runs/subtitle-managed-srt-ui-latest/`

- [ ] **Step 1: Create the Playwright harness**

The harness uses PEP 723 metadata, starts from the existing local panel server convention, and injects:

- a CEP `getContext` fixture with a saved project and active sequence;
- a Node-compatible in-page filesystem fixture for missing, existing, changed, and malformed SRT states;
- an exposed panel test hook only in the routed `index.js` response.

Drive these observable scenarios:

```python
def verify_existing_file_choices(page: Page) -> None:
    page.locator('[data-subtitle-review-source="timeline"]').click()
    page.locator("#refreshTimelineCaptionsButton").click()
    expect(page.locator("#subtitleTimelineSrtModal")).to_be_visible()
    expect(page.locator("#loadExistingSubtitleTimelineSrtButton")).to_be_visible()
    expect(page.locator("#waitSubtitleTimelineSrtButton")).to_have_text("덮어쓰기 대기 시작")


def verify_overwrite_loads_new_text(page: Page) -> None:
    page.locator("#waitSubtitleTimelineSrtButton").click()
    page.evaluate("window.__subtitleManagedSrtHarness.overwrite('새 타임라인 자막')")
    expect(page.locator("#subtitlePreview")).to_contain_text("새 타임라인 자막")
    expect(page.locator("#subtitleReviewSourceStatus")).to_contain_text("관리 SRT")
```

- [ ] **Step 2: Capture responsive screenshots**

At 375x820, 768x820, and 1280x900 capture:

- missing-file modal;
- existing-file modal;
- overwrite-waiting modal;
- successful review state.

Assert no horizontal overflow and that long Korean paths wrap.

- [ ] **Step 3: Run the browser harness**

Run:

```bash
BASE_URL=http://127.0.0.1:8765 uv run tests/subtitle_managed_srt_ui_harness.py
```

Expected: exit 0 and twelve screenshots under the evidence directory.

### Task 6: Design contract and final verification

**Files:**
- Modify: `DESIGN.md`
- Review: `docs/superpowers/specs/2026-09-01-managed-timeline-caption-srt-design.md`

- [ ] **Step 1: Update the design contract**

Add one component rule:

```markdown
- Timeline caption review uses one project-side managed SRT per saved project and active sequence. Refresh presents an explicit missing/existing/overwrite state, never invokes unsupported CEP caption enumeration, never mutates an existing SRT before user confirmation, and disposes its bounded watcher on cancellation, sequence change, success, error, timeout, or tool exit. The modal wraps exact paths and stacks actions below 620px.
```

- [ ] **Step 2: Run the full relevant verification set**

Run:

```bash
node --check client/index.js
node --test tests/subtitle-managed-srt.test.js tests/subtitle-source-model.test.js tests/subtitle-timeline-caption-editor.test.js
node --test --test-name-pattern="subtitle" tests/panel-regressions.test.js
git diff --check -- client/subtitle-managed-srt.js client/index.html client/index.js client/styles.css tests/subtitle-managed-srt.test.js tests/subtitle-timeline-caption-editor.test.js tests/subtitle_managed_srt_ui_harness.py tests/panel-regressions.test.js DESIGN.md
```

Expected: syntax check exits 0, all focused tests pass, and diff check is clean. Record unrelated pre-existing full-suite failures separately without modifying them.

- [ ] **Step 3: Run the Premiere manual scenario**

Use a saved QA project with an existing caption track:

1. select `타임라인 캡션`;
2. click refresh and verify the exact project-side path;
3. start first-export waiting;
4. export the caption track from Premiere to that path;
5. observe automatic load;
6. change one Premiere caption;
7. choose overwrite waiting and overwrite the same file;
8. observe the new text;
9. switch sequences and verify a different managed filename;
10. cancel a wait and verify no later file change is consumed.

Save screenshots and a short artifact-backed result under `harnesses/premiere-agent-runtime-qa/runs/subtitle-managed-srt-ui-latest/`.

- [ ] **Step 4: Release-harness boundary check**

Confirm no installer, runtime pack, dependency, model, public artifact, or `dist/release` file changed. Do not build or publish an installer for this source-only change. If packaging is modified during execution, stop and run the full offline installer release workflow before claiming a public candidate.

- [ ] **Step 5: Final review checkpoint**

Review only the files in this plan, preserve all unrelated dirty-worktree changes, and present the implementation/test/QA evidence. Do not create a git commit from the debugging workflow unless the user separately requests one.
