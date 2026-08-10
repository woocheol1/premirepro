const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");
const client = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8").replace(/\r\n/g, "\n");
const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8").replace(/\r\n/g, "\n");

function extractClientFunction(name, nextName) {
  const pattern = new RegExp(`(async )?function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}\\n\\n  (?:async )?function ${nextName}`);
  const match = client.match(pattern);
  assert.ok(match, `${name} is missing`);
  return match[0].replace(new RegExp(`\\n\\n  (?:async )?function ${nextName}$`), "");
}

function liveSyncSandbox(activeTool, initialKey, nextKey) {
  const calls = [];
  const sandbox = {
    state: {
      activeTool,
      timelineSelectionWatchBusy: false,
      timelineSelectionWatchKey: initialKey,
      silenceBusy: false,
      subtitleBusy: false,
      subtitleSourceBusy: false,
      subtitleSequenceListBusy: false,
      subtitleSequenceSyncBusy: false
    },
    document: { visibilityState: "visible" },
    HOST_SEEK_TIMEOUT_MS: 8000,
    isSilenceClipMode() { return false; },
    silenceTargetsValidatedForSelection() { return true; },
    selectedSilenceAnalysisRange() { return { mode: "selected" }; },
    subtitleTargetsValidatedForSelection() { return true; },
    selectedSubtitleTarget() { return { mode: "selected" }; },
    async hostJsonCall(name) {
      assert.equal(name, "inspectTimelineSelection");
      return JSON.stringify({ ok: true, data: { selectionKey: nextKey } });
    },
    parseHostResult(raw) { return JSON.parse(raw); },
    async selectSilenceCurrentClipRange(options) { calls.push(["silence", options]); },
    async selectSubtitleCurrentClipRange(options) { calls.push(["subtitle", options]); }
  };
  return { sandbox, calls };
}

test("silence current-clip range refreshes when Premiere timeline selection changes", async () => {
  const { sandbox, calls } = liveSyncSandbox("silence", "selection-a", "selection-b");
  vm.runInNewContext(
    extractClientFunction("currentTimelineSelectionWatcherIsActive", "pollCurrentTimelineSelection"),
    sandbox,
    { filename: "client/index.js" }
  );
  vm.runInNewContext(
    extractClientFunction("pollCurrentTimelineSelection", "startCurrentTimelineSelectionWatcher"),
    sandbox,
    { filename: "client/index.js" }
  );

  await sandbox.pollCurrentTimelineSelection();

  assert.equal(sandbox.state.timelineSelectionWatchKey, "selection-b");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "silence");
  assert.equal(calls[0][1].automatic, true);
});

test("subtitle current-clip range refreshes when Premiere timeline selection changes", async () => {
  const { sandbox, calls } = liveSyncSandbox("subtitle", "selection-a", "selection-b");
  vm.runInNewContext(
    extractClientFunction("currentTimelineSelectionWatcherIsActive", "pollCurrentTimelineSelection"),
    sandbox,
    { filename: "client/index.js" }
  );
  vm.runInNewContext(
    extractClientFunction("pollCurrentTimelineSelection", "startCurrentTimelineSelectionWatcher"),
    sandbox,
    { filename: "client/index.js" }
  );

  await sandbox.pollCurrentTimelineSelection();

  assert.equal(sandbox.state.timelineSelectionWatchKey, "selection-b");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "subtitle");
  assert.equal(calls[0][1].automatic, true);
});

test("completed silence analysis is not cleared by automatic current-clip watching", async () => {
  const { sandbox, calls } = liveSyncSandbox("silence", "selection-a", "selection-b");
  sandbox.state.silencePreview = { ranges: [{ id: "silence-1" }] };
  vm.runInNewContext(
    extractClientFunction("currentTimelineSelectionWatcherIsActive", "pollCurrentTimelineSelection"),
    sandbox,
    { filename: "client/index.js" }
  );
  vm.runInNewContext(
    extractClientFunction("pollCurrentTimelineSelection", "startCurrentTimelineSelectionWatcher"),
    sandbox,
    { filename: "client/index.js" }
  );

  await sandbox.pollCurrentTimelineSelection();

  assert.equal(calls.length, 0);
  assert.equal(sandbox.state.timelineSelectionWatchKey, "selection-a");
  assert.equal(sandbox.state.silencePreview.ranges.length, 1);
});

test("generated subtitle result is not cleared by automatic current-clip watching", async () => {
  const { sandbox, calls } = liveSyncSandbox("subtitle", "selection-a", "selection-b");
  sandbox.state.subtitleResult = { processedEntries: [{ text: "kept" }] };
  vm.runInNewContext(
    extractClientFunction("currentTimelineSelectionWatcherIsActive", "pollCurrentTimelineSelection"),
    sandbox,
    { filename: "client/index.js" }
  );
  vm.runInNewContext(
    extractClientFunction("pollCurrentTimelineSelection", "startCurrentTimelineSelectionWatcher"),
    sandbox,
    { filename: "client/index.js" }
  );

  await sandbox.pollCurrentTimelineSelection();

  assert.equal(calls.length, 0);
  assert.equal(sandbox.state.timelineSelectionWatchKey, "selection-a");
  assert.equal(sandbox.state.subtitleResult.processedEntries[0].text, "kept");
});

test("subtitle current-clip selection sets Premiere In Out before confirming the range", async () => {
  const steps = [];
  const target = {
    id: "selected-sequence-a-s6000-e15000",
    mode: "selected",
    timelineStart: 6,
    timelineEnd: 15
  };
  const sandbox = {
    state: {
      subtitleBusy: false,
      subtitleSourceBusy: false,
      subtitleSequenceListBusy: false,
      subtitleSequenceSyncBusy: false,
      subtitleTargetSequenceKey: "id:sequence-a",
      hostPremiere: true
    },
    SILENCE_TARGET_TIMEOUT_MS: 300000,
    subtitleSelectedSequenceKey() { return "id:sequence-a"; },
    setSubtitleStatus() {},
    setSubtitleCurrentClipRefreshBusy() {},
    async refreshSubtitleSources() {
      steps.push("refresh");
      return [target];
    },
    subtitleTargetByMode() { return target; },
    async hostJsonCall(name, payload) {
      steps.push("inout");
      assert.equal(name, "setSubtitleSelectionInOut");
      assert.equal(payload.sequenceKey, "id:sequence-a");
      return JSON.stringify({ ok: true, data: { inPoint: 6, outPoint: 15 } });
    },
    parseHostResult(raw) { return JSON.parse(raw); },
    selectSubtitleTarget(value) {
      steps.push("select");
      assert.equal(value, target);
      return true;
    },
    formatTimeLabel(value) { return String(value); }
  };
  vm.runInNewContext(
    extractClientFunction("selectSubtitleCurrentClipRange", "hasSubtitleGenerationTarget"),
    sandbox,
    { filename: "client/index.js" }
  );

  const selected = await sandbox.selectSubtitleCurrentClipRange();

  assert.equal(selected, target);
  assert.deepEqual(steps, ["refresh", "inout", "select"]);
  assert.match(host, /setSubtitleSelectionInOut:\s*function/);
});

test("automatic subtitle deselection shows an idle status without asking for another click", async () => {
  const statuses = [];
  const sandbox = {
    state: {
      subtitleBusy: false,
      subtitleSourceBusy: false,
      subtitleSequenceListBusy: false,
      subtitleSequenceSyncBusy: false,
      subtitleTargetSequenceKey: "id:sequence-a",
      hostPremiere: true
    },
    SILENCE_TARGET_TIMEOUT_MS: 300000,
    subtitleSelectedSequenceKey() { return "id:sequence-a"; },
    setSubtitleStatus(text, isError) { statuses.push({ text, isError }); },
    setSubtitleCurrentClipRefreshBusy() {},
    async refreshSubtitleSources() { return [{ id: "sequence-a", mode: "sequence" }]; },
    subtitleTargetByMode() { return null; },
    async hostJsonCall() { throw new Error("In Out must not run without a selected clip"); },
    parseHostResult(raw) { return JSON.parse(raw); },
    selectSubtitleTarget() { throw new Error("A sequence fallback must not be confirmed as the selected clip"); },
    formatTimeLabel(value) { return String(value); }
  };
  vm.runInNewContext(
    extractClientFunction("selectSubtitleCurrentClipRange", "hasSubtitleGenerationTarget"),
    sandbox,
    { filename: "client/index.js" }
  );

  const selected = await sandbox.selectSubtitleCurrentClipRange({ automatic: true });
  const finalStatus = statuses.at(-1);

  assert.equal(selected, null);
  assert.notEqual(finalStatus.isError, true);
  assert.doesNotMatch(finalStatus.text, /다시 누르세요/);
  assert.match(finalStatus.text, /자동으로 반영/);
});

test("Premiere host exposes a stable timeline selection snapshot", () => {
  const inspect = host.match(/function inspectTimelineSelection\(\) \{([\s\S]*?)\n  \}/);
  assert.ok(inspect, "inspectTimelineSelection is missing");
  assert.match(inspect[1], /selectedTimelineRange\(sequence\)/);
  assert.match(inspect[1], /selectionKey/);
  assert.match(host, /inspectTimelineSelection:\s*function/);
});

async function verifyRecoveryAfterEmptySelection(activeTool) {
  const hostKeys = ["sequence-a|none", "sequence-a|selection-b"];
  const refreshCalls = [];
  let selectedMode = "selected";
  let hostCallCount = 0;
  const sandbox = {
    state: {
      activeTool,
      timelineSelectionWatchBusy: false,
      timelineSelectionWatchKey: "sequence-a|selection-a",
      silenceBusy: false,
      subtitleBusy: false,
      subtitleSourceBusy: false,
      subtitleSequenceListBusy: false,
      subtitleSequenceSyncBusy: false
    },
    document: { visibilityState: "visible" },
    HOST_SEEK_TIMEOUT_MS: 8000,
    isSilenceClipMode() { return false; },
    silenceTargetsValidatedForSelection() { return true; },
    selectedSilenceAnalysisRange() { return { mode: selectedMode }; },
    subtitleTargetsValidatedForSelection() { return true; },
    selectedSubtitleTarget() { return { mode: selectedMode }; },
    async hostJsonCall() {
      const selectionKey = hostKeys[hostCallCount];
      hostCallCount += 1;
      return JSON.stringify({ ok: true, data: { selectionKey } });
    },
    parseHostResult(raw) { return JSON.parse(raw); },
    async selectSilenceCurrentClipRange() {
      refreshCalls.push("silence");
      selectedMode = refreshCalls.length === 1 ? "sequence" : "selected";
    },
    async selectSubtitleCurrentClipRange() {
      refreshCalls.push("subtitle");
      selectedMode = refreshCalls.length === 1 ? "sequence" : "selected";
    }
  };
  vm.runInNewContext(
    extractClientFunction("currentTimelineSelectionWatcherIsActive", "pollCurrentTimelineSelection"),
    sandbox,
    { filename: "client/index.js" }
  );
  vm.runInNewContext(
    extractClientFunction("pollCurrentTimelineSelection", "startCurrentTimelineSelectionWatcher"),
    sandbox,
    { filename: "client/index.js" }
  );

  await sandbox.pollCurrentTimelineSelection();
  await sandbox.pollCurrentTimelineSelection();

  assert.equal(hostCallCount, 2, "watching must continue while the timeline selection is empty");
  assert.equal(refreshCalls.length, 2, "the newly selected clip must refresh without another row click");
  assert.equal(sandbox.state.timelineSelectionWatchKey, "sequence-a|selection-b");
}

test("silence current-clip watch recovers after empty timeline selection", async () => {
  await verifyRecoveryAfterEmptySelection("silence");
});

test("subtitle current-clip watch recovers after empty timeline selection", async () => {
  await verifyRecoveryAfterEmptySelection("subtitle");
});
