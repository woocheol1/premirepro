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

test("current clip ranges are snapshots without a continuous Premiere selection watcher", () => {
  assert.doesNotMatch(client, /CURRENT_TIMELINE_SELECTION_REFRESH_INTERVAL_MS/);
  assert.doesNotMatch(client, /timelineSelectionWatch/);
  assert.doesNotMatch(client, /pollCurrentTimelineSelection|startCurrentTimelineSelectionWatcher|stopCurrentTimelineSelectionWatcher/);
  assert.doesNotMatch(client, /select(?:Silence|Subtitle)CurrentClipRange\(\{\s*automatic:\s*true/);
});

test("background tab and focus sync leave captured current clip ranges unchanged", () => {
  const silenceSync = extractClientFunction("syncSilenceTargetsOnTabOpen", "toggleToolButton");
  const subtitleFocus = extractClientFunction("handleSubtitleHostFocus", "openSubtitleWorkflow");

  assert.match(silenceSync, /state\.silencePreview/);
  assert.match(silenceSync, /selected && selected\.mode === "selected"/);
  assert.match(subtitleFocus, /state\.subtitleResult/);
  assert.match(subtitleFocus, /selected && selected\.mode === "selected"/);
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

test("silence current-clip selection sets Premiere In Out before fixing the range", async () => {
  const steps = [];
  const statuses = [];
  const target = {
    id: "selected-sequence-a-s6000-e15000",
    mode: "selected",
    timelineStart: 6,
    timelineEnd: 15
  };
  const sandbox = {
    state: {
      silenceBusy: false,
      silenceTargetSequenceKey: "id:sequence-a",
      hostPremiere: true
    },
    SILENCE_TARGET_TIMEOUT_MS: 300000,
    isSilenceClipMode() { return false; },
    silenceTargetsValidatedForSelection() { return true; },
    silenceSequenceKeyFromTargets() { return "id:sequence-a"; },
    setSilenceStatus(text) { statuses.push(text); },
    setSilenceCurrentClipRefreshBusy() {},
    async hostJsonCall(name, payload) {
      steps.push("inout");
      assert.equal(name, "setSilenceSelectionInOut");
      assert.equal(payload.sequenceKey, "id:sequence-a");
      return JSON.stringify({ ok: true, data: { inPoint: 6, outPoint: 15 } });
    },
    parseHostResult(raw) { return JSON.parse(raw); },
    async refreshSilenceTargets() { steps.push("refresh"); },
    silenceAnalysisRangeByMode() { return target; },
    selectSilenceAnalysisRange(mode) {
      steps.push("select");
      assert.equal(mode, "selected");
      return true;
    },
    errorMessage(error) { return error.message; },
    formatTimeLabel(value) { return String(value); }
  };
  vm.runInNewContext(
    extractClientFunction("selectSilenceCurrentClipRange", "subtitleRangeChipLabel"),
    sandbox,
    { filename: "client/index.js" }
  );

  await sandbox.selectSilenceCurrentClipRange();

  assert.deepEqual(steps, ["inout", "refresh", "select"]);
  assert.match(statuses.at(-1), /범위를 고정했습니다/);
  assert.match(statuses.at(-1), /다시 누를 때만 갱신/);
});

test("subtitle current-clip selection asks for an explicit retry when nothing is selected", async () => {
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

  const selected = await sandbox.selectSubtitleCurrentClipRange();
  const finalStatus = statuses.at(-1);

  assert.equal(selected, null);
  assert.equal(finalStatus.isError, true);
  assert.match(finalStatus.text, /다시 누르세요/);
  assert.doesNotMatch(finalStatus.text, /자동으로 반영/);
});

test("Premiere host exposes a stable timeline selection snapshot", () => {
  const inspect = host.match(/function inspectTimelineSelection\(\) \{([\s\S]*?)\n  \}/);
  assert.ok(inspect, "inspectTimelineSelection is missing");
  assert.match(inspect[1], /selectedTimelineRange\(sequence\)/);
  assert.match(inspect[1], /selectionKey/);
  assert.match(host, /inspectTimelineSelection:\s*function/);
});
