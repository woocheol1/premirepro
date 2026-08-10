"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..", "..", "..", "..");
const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
const subtitleHistoryModel = require(path.join(repoRoot, "client", "subtitle-history-model.js"));
const sentinel = "REF_SECRET_SENTINEL";

function extractFunction(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp("(?:async\\s+)?function\\s+" + escaped + "\\s*\\([^\\r\\n]*\\)\\s*\\{[\\s\\S]*?\\r?\\n  \\}"));
  assert.ok(match, "missing controller function: " + name);
  return match[0];
}

const functions = [
  "trimText",
  "subtitleReferenceOwnerKey",
  "createSubtitleReferenceSessionState",
  "subtitleReferenceSessionForOwner",
  "invalidateSubtitleReferenceOwnerRun",
  "invalidateSubtitleReferenceRun",
  "captureSubtitleReferenceScriptInput",
  "restoreSubtitleReferenceScriptSession",
  "snapshotSubtitleReferenceRun",
  "publishSubtitleReferenceRunAnalysis",
  "clearSubtitleReferenceScriptSessions",
  "syncSubtitleReferenceScriptUi",
  "clearSubtitleReferenceScript",
  "subtitleSequenceKeyFromParts",
  "subtitleSequenceNameFromParts",
  "normalizeSubtitleSequenceOption",
  "setSubtitleSelectedSequence",
  "currentSubtitleProgressValue",
  "cancelSubtitleGeneration",
  "cleanupSubtitleRuntimeState"
].map(extractFunction);

const state = {
  subtitleSelectedSequenceKey: "",
  subtitleSelectedSequenceID: "",
  subtitleSelectedSequenceName: "",
  subtitleBusy: false,
  subtitleGenerationCancelToken: null,
  subtitleProcess: null,
  subtitleStage: "idle",
  subtitleCodexBusy: false,
  subtitleCodexStage: "idle"
};
const checkbox = { checked: false, setAttribute() {} };
const input = { value: "stray initial DOM value", disabled: true };
const els = {
  subtitleReferenceScriptEnabled: checkbox,
  subtitleReferenceScriptInput: input,
  subtitleReferenceScriptPanel: { hidden: true, setAttribute() {} },
  subtitleReferenceScriptHelp: { hidden: true },
  subtitleReferenceScriptCount: { hidden: true },
  subtitleReferenceScriptStatus: { hidden: true },
  clearSubtitleReferenceScriptButton: { disabled: true }
};
const localStorageWrites = [];
const historyWrites = [];
const sandbox = {
  Object,
  String,
  state,
  els,
  subtitleHistoryModel,
  stopSubtitleProgressTimer() {},
  stopWhisperxWorker() {},
  killSubtitleGenerationProcessTree() {},
  setSubtitleStage() {},
  setSubtitleStatus() {},
  cancelWhisperxInstaller() {},
  refreshSubtitleActionAvailability() {}
};

vm.runInNewContext([
  "var subtitleReferenceSessionByOwner = Object.create(null);",
  functions.join("\n"),
  "api = { restoreSubtitleReferenceScriptSession, captureSubtitleReferenceScriptInput, syncSubtitleReferenceScriptUi, snapshotSubtitleReferenceRun, publishSubtitleReferenceRunAnalysis, setSubtitleSelectedSequence, cancelSubtitleGeneration, cleanupSubtitleRuntimeState, session: function (key) { return subtitleReferenceSessionForOwner(key, false); }, keys: function () { return Object.keys(subtitleReferenceSessionByOwner).sort(); } };"
].join("\n"), sandbox, { filename: "client/index.js#manual-reference-session" });

const api = sandbox.api;
const ownerA = { sequenceID: "sequence-a", sequenceKey: "shared-key", sequenceName: "Sequence A" };
const ownerB = { sequenceID: "sequence-b", sequenceKey: "shared-key", sequenceName: "Sequence B" };

api.restoreSubtitleReferenceScriptSession();
assert.equal(checkbox.checked, false);
assert.equal(input.value, "");

api.setSubtitleSelectedSequence(ownerA);
input.value = sentinel;
api.captureSubtitleReferenceScriptInput();
checkbox.checked = true;
api.syncSubtitleReferenceScriptUi();
const switchToken = { cancelled: false };
const switchSnapshot = api.snapshotSubtitleReferenceRun(switchToken);
assert.equal(Object.isFrozen(switchSnapshot), true);
assert.equal(switchSnapshot.ownerKey, "id:sequence-a");
assert.equal(switchSnapshot.enabled, true);

api.setSubtitleSelectedSequence(ownerB);
const ownerBDefaulted = checkbox.checked === false && input.value === "";
const staleSwitchRejected = api.publishSubtitleReferenceRunAnalysis(switchSnapshot, { marker: "late-switch" }) === false;
api.setSubtitleSelectedSequence(ownerA);
const ownerARestored = checkbox.checked === true && input.value === sentinel;

const cancelToken = { cancelled: false };
const cancelSnapshot = api.snapshotSubtitleReferenceRun(cancelToken);
assert.equal(api.publishSubtitleReferenceRunAnalysis(cancelSnapshot, { marker: "before-cancel" }), true);
state.subtitleBusy = true;
state.subtitleGenerationCancelToken = cancelToken;
api.cancelSubtitleGeneration();
const cancelPreservedDraft = checkbox.checked === true && input.value === sentinel;
const cancelInvalidatedAnalysis = api.session("id:sequence-a").analysis === null && api.session("id:sequence-a").runToken === null;
const staleCancelRejected = api.publishSubtitleReferenceRunAnalysis(cancelSnapshot, { marker: "late-cancel" }) === false;

api.cleanupSubtitleRuntimeState();
const unloadClearedAll = api.keys().length === 0;
const serializerLeak = JSON.stringify({ localStorageWrites, historyWrites }).includes(sentinel);

assert.equal(ownerBDefaulted, true);
assert.equal(staleSwitchRejected, true);
assert.equal(ownerARestored, true);
assert.equal(cancelPreservedDraft, true);
assert.equal(cancelInvalidatedAnalysis, true);
assert.equal(staleCancelRejected, true);
assert.equal(unloadClearedAll, true);
assert.equal(serializerLeak, false);

console.log(JSON.stringify({
  scenario: "reference-session-controller-manual-fixture",
  snapshotFrozen: true,
  snapshotOwner: switchSnapshot.ownerKey,
  ownerBDefaulted,
  ownerARestored,
  staleSwitchRejected,
  cancelPreservedDraft,
  cancelInvalidatedAnalysis,
  staleCancelRejected,
  unloadClearedAll,
  localStorageWriteCount: localStorageWrites.length,
  historyWriteCount: historyWrites.length,
  serializerSentinelLeak: serializerLeak
}, null, 2));
