const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function applySilenceRemovalSource() {
  const source = read("client/index.js");
  const match = source.match(/(async function applySilenceRemoval\(\) \{[\s\S]*?\r?\n  \})\r?\n\r?\n  function silenceRemovalPayload/);
  assert.ok(match, "applySilenceRemoval is missing");
  return match[1];
}

function discardPausedSilenceRemovalSource() {
  const source = read("client/index.js");
  const match = source.match(/(async function discardPausedSilenceRemovalForSequenceChange\(\) \{[\s\S]*?\r?\n  \})\r?\n\r?\n  function updateSilenceActionAvailability/);
  assert.ok(match, "discardPausedSilenceRemovalForSequenceChange is missing");
  return match[1];
}

function silenceApplyBatchSize() {
  const source = read("client/index.js");
  const match = source.match(/var SILENCE_APPLY_BATCH_SIZE = (\d+);/);
  assert.ok(match, "SILENCE_APPLY_BATCH_SIZE is missing");
  return Number(match[1]);
}

test("silence removal batches dozens of ranges to avoid per-range DOM refreshes", () => {
  const batchSize = silenceApplyBatchSize();

  assert.ok(batchSize >= 32, "a silence batch must amortize host calls and DOM refreshes across dozens of ranges");
  assert.ok(batchSize <= 128, "a silence batch must stay bounded for CEP payload size and progress checkpoints");
});

test("silence removal pauses inside a batch and resumes from the next unfinished range", async () => {
  const ranges = Array.from({ length: 54 }, (_, index) => ({
    id: "range-" + (index + 1),
    timelineStart: (index + 1) * 10,
    timelineEnd: ((index + 1) * 10) + 1
  }));
  const preview = {
    ranges: ranges,
    options: { thresholdDb: -35 },
    targets: [{ id: "target-1" }],
    detectedRanges: ranges.length,
    truncated: false
  };
  const statuses = [];
  let cancelFirstRun = true;
  let beginCalls = 0;
  let inspectCalls = 0;
  let applyCalls = 0;
  let commitCalls = 0;
  let rollbackCalls = 0;
  const appliedRangeIds = [];
  const sandbox = {
    state: {
      hostPremiere: true,
      silenceBusy: false,
      silenceApplyInProgress: false,
      silenceApplyFinalizing: false,
      silenceApplyCancelToken: null,
      silenceApplyRestartReady: false,
      silenceApplyResumeState: null,
      silenceWorkMode: "sequence",
      silenceClipSelection: null,
      silencePreview: preview,
      silenceTargets: [{ id: "target-1" }]
    },
    SILENCE_MAX_APPLY_RANGES: 5000,
    SILENCE_APPLY_BATCH_SIZE: silenceApplyBatchSize(),
    SILENCE_DOM_REFRESH_DELAY_MS: 0,
    HOST_ACTION_TIMEOUT_MS: 1000,
    silenceTargetsValidatedForSelection() { return true; },
    async ensureCurrentSilencePreviewForAction() {},
    updateRangeCheckedFromUi() { return preview.ranges.slice(); },
    silenceSettingsSignature() { return "same"; },
    silenceRemovalPayload() { return preview.options; },
    silenceApplyOptions(options) { return options; },
    silenceSequenceKeyFromTargets() { return "sequence-1"; },
    silenceSelectedSequenceKey() { return "sequence-1"; },
    setSilenceBusy(value) { sandbox.state.silenceBusy = !!value; },
    updateSilenceActionAvailability() {},
    updateSilenceStepFlow() {},
    setSilenceStatus(message) { statuses.push(message); },
    async hostJsonCall(name, payload) {
      if (name === "beginSilenceRemovalTransaction") {
        beginCalls += 1;
        return JSON.stringify({
          ok: true,
          data: {
            transactionId: "transaction-1",
            originalSequenceKey: "sequence-1",
            stagedSequenceKey: "sequence-1",
            identityReady: false
          }
        });
      }
      if (name === "inspectSilenceRemovalTransaction") {
        inspectCalls += 1;
        return JSON.stringify({
          ok: true,
          data: { stagedSequenceKey: "staging-1", identityReady: true }
        });
      }
      if (name === "applySilenceRanges") {
        const processedRanges = cancelFirstRun ? payload.ranges.slice(0, 1) : payload.ranges;
        applyCalls += 1;
        assert.equal(payload.sequenceKey, "staging-1");
        assert.equal(payload.ranges.length, cancelFirstRun ? 54 : 53);
        appliedRangeIds.push(...processedRanges.map((range) => range.id));
        if (cancelFirstRun && applyCalls === 1) {
          sandbox.state.silenceApplyCancelToken.cancelled = true;
        }
        return JSON.stringify({
          ok: true,
          data: {
            removedRanges: processedRanges.length,
            removedDuration: processedRanges.length * 0.5,
            errors: [],
            retryDiagnostics: [],
            failedRanges: [],
            cancelled: cancelFirstRun && applyCalls === 1,
            needsDomRefreshRetry: false,
            domRefreshRetryRanges: []
          }
        });
      }
      if (name === "refreshSilenceRemovalTransaction") {
        return JSON.stringify({ ok: true, data: { refreshed: true, stagedSequenceKey: "staging-1" } });
      }
      if (name === "commitSilenceRemovalTransaction") {
        commitCalls += 1;
        return JSON.stringify({
          ok: true,
          data: {
            committed: true,
            verification: { requestedRanges: ranges.length, remainingRanges: 0 },
            activeSequenceKey: "staging-1",
            activeSequenceName: "Main",
            backupSequenceName: "Main [TF silence original]"
          }
        });
      }
      throw new Error("unexpected host call: " + name);
    },
    parseHostResult(raw) { return JSON.parse(raw); },
    async rollbackSilenceRemoval() {
      rollbackCalls += 1;
      return { rollbackVerified: true };
    },
    async delay() {},
    createSilenceApplyCancelToken() { return { cancelled: false, cancelFilePath: "cancel.flag" }; },
    clearSilenceApplyCancelFile() {},
    errorMessage(error) { return error && error.message ? error.message : String(error); },
    handleSilenceSequenceChangedError() { return false; },
    setSilenceSelectedSequence() {},
    setSilenceCurrentSequenceFromData() {},
    setSilenceValidatedSequenceFromData() {},
    async refreshSilenceSequences() {},
    async refreshSilenceTargets() {},
    renderSilenceRanges() {},
    renderSilenceRefreshGate() {},
    formatSilenceResult() { return "완료"; },
    addMessage() {},
    requestSilenceRemovalCancel() {}
  };

  vm.runInNewContext(applySilenceRemovalSource(), sandbox, { filename: "client/index.js" });

  await sandbox.applySilenceRemoval();

  assert.equal(applyCalls, 1, "stop must prevent the next range from starting");
  assert.equal(commitCalls, 0, "a stopped transaction must never commit");
  assert.equal(beginCalls, 1);
  assert.equal(inspectCalls, 1, "a delayed clone identity must resolve before the first apply call");
  assert.equal(rollbackCalls, 0, "pause must preserve the staging transaction for resume");
  assert.equal(sandbox.state.silencePreview, preview, "reviewed ranges must remain available for restart");
  assert.equal(sandbox.state.silenceApplyRestartReady, true);
  assert.equal(
    sandbox.state.silenceBusy,
    false,
    "stopping removal must unlock sequence refresh and reselection controls"
  );
  assert.equal(sandbox.state.silenceApplyResumeState.remainingRanges.length, 53);
  assert.equal(sandbox.state.silenceApplyResumeState.remainingRanges[0].id, "range-53");
  assert.equal(sandbox.state.silenceApplyResumeState.remainingRanges.at(-1).id, "range-1");
  assert.deepEqual(appliedRangeIds, ["range-54"], "ripple removal must start at the back-most range");
  assert.match(statuses.at(-1), /재시작/);

  cancelFirstRun = false;
  applyCalls = 0;
  await sandbox.applySilenceRemoval();

  assert.equal(applyCalls, 1, "restart must continue with only the unfinished range");
  assert.equal(beginCalls, 1, "restart must reuse the existing staging transaction");
  assert.equal(inspectCalls, 1, "restart must reuse the resolved staging identity");
  assert.equal(commitCalls, 1);
  assert.equal(rollbackCalls, 0);
  assert.equal(sandbox.state.silencePreview, null);
  assert.equal(sandbox.state.silenceApplyRestartReady, false);
  assert.equal(sandbox.state.silenceApplyResumeState, null);
  assert.equal(appliedRangeIds.length, 54);
  assert.equal(appliedRangeIds[0], "range-54");
  assert.equal(appliedRangeIds.at(-1), "range-1", "restart must preserve back-to-front order");
});

test("silence apply button becomes stop, finalizing, and restart controls", () => {
  const source = read("client/index.js");
  const css = read("client/styles.css");
  const availability = source.match(/function updateSilenceActionAvailability\(\) \{([\s\S]*?)\r?\n  function formatTimeLabel/);
  const apply = source.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\r?\n  function silenceRemovalPayload/);

  assert.ok(availability, "updateSilenceActionAvailability is missing");
  assert.ok(apply, "applySilenceRemoval is missing");
  assert.match(apply[1], /if \(state\.silenceApplyInProgress\) \{\s*requestSilenceRemovalCancel\(\)/);
  assert.match(apply[1], /setSilenceBusy\(true\);\s*try \{\s*await ensureCurrentSilencePreviewForAction\(\)/);
  assert.match(apply[1], /remainingRanges\.slice\(0, SILENCE_APPLY_BATCH_SIZE\)/);
  assert.match(apply[1], /await rollbackSilenceRemoval\(transactionId\)/);
  assert.match(availability[1], /"제거 중지"/);
  assert.match(availability[1], /"최종 검증 중"/);
  assert.match(availability[1], /"제거 재시작"/);
  assert.match(css, /\.silence-apply-button\.is-stop-action/);
});

test("applying another sequence discards the paused transaction before loading its targets", async () => {
  const source = read("client/index.js");
  const refresh = source.match(/async function refreshSilenceTargets\(options\) \{([\s\S]*?)\r?\n  function renderSilenceTargets/);
  const rollbackCalls = [];
  const statuses = [];
  const sandbox = {
    state: {
      silenceApplyRestartReady: true,
      silenceApplyResumeState: {
        transactionId: "paused-transaction",
        sequenceKey: "sequence-1"
      }
    },
    silenceSelectedSequenceKey() { return "sequence-2"; },
    async rollbackSilenceRemoval(transactionId) { rollbackCalls.push(transactionId); },
    setSilenceStatus(message) { statuses.push(message); },
    errorMessage(error) { return error && error.message ? error.message : String(error); }
  };

  assert.ok(refresh, "refreshSilenceTargets is missing");
  assert.match(refresh[1], /await discardPausedSilenceRemovalForSequenceChange\(\)/);
  vm.runInNewContext(discardPausedSilenceRemovalSource(), sandbox, { filename: "client/index.js" });

  const discarded = await sandbox.discardPausedSilenceRemovalForSequenceChange();

  assert.equal(discarded, true);
  assert.deepEqual(rollbackCalls, ["paused-transaction"]);
  assert.equal(sandbox.state.silenceApplyResumeState, null);
  assert.equal(sandbox.state.silenceApplyRestartReady, false);
  assert.match(statuses.at(-1), /새 시퀀스/);
});

test("silence stop writes a cooperative cancel flag that the host checks before destructive work", () => {
  const source = read("client/index.js");
  const host = read("host/index.jsx");
  const request = source.match(/function requestSilenceRemovalCancel\(\) \{([\s\S]*?)\r?\n  function updateSilenceActionAvailability/);
  const apply = source.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\r?\n  function silenceRemovalPayload/);
  const hostApply = host.match(/function applySilenceRanges\(payload\) \{([\s\S]*?)\r?\n  function premiereUndoCommandId/);

  assert.ok(request, "requestSilenceRemovalCancel is missing");
  assert.ok(apply, "applySilenceRemoval is missing");
  assert.ok(hostApply, "host applySilenceRanges is missing");
  assert.match(request[1], /writeFileSync/);
  assert.match(apply[1], /cancelFilePath/);
  assert.match(host, /function silenceRemovalCancelled\(payload\)/);
  assert.match(hostApply[1], /silenceRemovalCancelled\(payload\)/);
  assert.match(hostApply[1], /cancelled:\s*false/);
});
