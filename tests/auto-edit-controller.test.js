"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const controllerSource = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const model = require(path.join(root, "client", "auto-edit-model.js"));
const planner = require(path.join(root, "client", "auto-edit-planner.js"));
const transaction = require(path.join(root, "client", "auto-edit-transaction.js"));
const timelineInventoryModel = require(path.join(root, "client", "timeline-inventory-model.js"));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function snapshotFixture(overrides = {}) {
  const sequence = Object.assign({ key: "seq-active", id: "sequence-1", name: "현재 편집", frameRate: 25, duration: 15 }, overrides.sequence || {});
  return {
    type: "autoEditSnapshot",
    schemaVersion: 1,
    activeSequenceOnly: true,
    sequence,
    tracks: {
      video: [
        { index: 0, name: "V1", locked: false, lockStateKnown: true, clipCount: 1, clips: [{ name: "Main", clipNodeId: "v-main", projectItemNodeId: "media-main", occurrenceDiscriminator: "v-main-0", timelineStart: 0, timelineEnd: 10, sourceIn: 0, sourceOut: 10, speed: 1, linkGroupId: "link-main", offline: false, structuralEligibility: { eligible: true } }] },
        { index: 1, name: "V2", locked: false, lockStateKnown: true, clipCount: 1, clips: [{ name: "B roll", clipNodeId: "v-broll", projectItemNodeId: "media-broll", occurrenceDiscriminator: "v-broll-0", timelineStart: 10, timelineEnd: 15, sourceIn: 20, sourceOut: 25, speed: 1, offline: false, structuralEligibility: { eligible: true } }] }
      ],
      audio: [
        { index: 0, name: "A1", locked: false, lockStateKnown: true, muted: false, clipCount: 1, clips: [{ name: "Main audio", clipNodeId: "a-main", projectItemNodeId: "media-main", occurrenceDiscriminator: "a-main-0", timelineStart: 0, timelineEnd: 10, sourceIn: 0, sourceOut: 10, speed: 1, linkGroupId: "link-main", offline: false, structuralEligibility: { eligible: true } }] }
      ]
    },
    captionTracks: [],
    captionFingerprint: "protected-empty",
    capabilities: { activeSequenceOnly: true, mutatingSceneDetection: false, speechAnalysisRead: false, protectedTimelineTextRead: false },
    truncated: false,
    snapshotFingerprint: overrides.snapshotFingerprint || "host-snapshot-1"
  };
}

function emptySnapshot() {
  return { type: "autoEditSnapshot", schemaVersion: 1, activeSequenceOnly: true, sequence: { key: "seq-empty", id: "empty", name: "빈 시퀀스", frameRate: 25, duration: 0 }, tracks: { video: [], audio: [] }, captionTracks: [], captionFingerprint: "protected-empty", truncated: false, snapshotFingerprint: "host-empty" };
}

function timelineInventory(snapshot) {
  const structure = clone(snapshot);
  const projectKey = "fixture-project-1";
  const sequenceKey = structure.sequence.key;
  structure.type = "timelineStructureSnapshot";
  return {
    type: "timelineInventory",
    schemaVersion: 1,
    projectKey,
    project: { id: projectKey, fingerprint: "fixture-project-fingerprint" },
    projectName: "Fixture project",
    activeSequenceKey: sequenceKey,
    sequenceCatalog: [{ sequenceKey, sequenceID: structure.sequence.id, sequenceName: structure.sequence.name, active: true }],
    activeSequence: {
      sequenceKey,
      sequenceID: structure.sequence.id,
      sequenceName: structure.sequence.name,
      structureFingerprint: structure.snapshotFingerprint,
      snapshot: structure
    },
    contentPolicy: { structureOnly: true, clipContent: "onDemand", captionText: "onDemand", transcript: "onDemand" },
    inventoryFingerprint: "inventory-" + structure.snapshotFingerprint
  };
}

function nestedSnapshotFixture() {
  const value = snapshotFixture({
    sequence: { key: "seq-nested-parent", id: "nested-parent", name: "중첩 상위 시퀀스", frameRate: 25, duration: 10 },
    snapshotFingerprint: "host-nested-parent"
  });
  function nestedClip(mediaType) {
    return {
      name: mediaType === "video" ? "Nested video" : "Nested audio",
      clipNodeId: "nested-" + mediaType,
      projectItemNodeId: "nested-sequence",
      occurrenceDiscriminator: "nested-" + mediaType + "-1",
      timelineStart: 0,
      timelineEnd: 10,
      sourceIn: 0,
      sourceOut: 10,
      speed: 1,
      linkGroupId: "nested-link",
      offline: false,
      nested: true,
      structuralEligibility: { eligible: true, reasons: [] }
    };
  }
  value.tracks = {
    video: [{ index: 0, name: "V1", locked: false, lockStateKnown: true, clipCount: 1, clips: [nestedClip("video")] }],
    audio: [{ index: 0, name: "A1", locked: false, lockStateKnown: true, muted: false, clipCount: 1, clips: [nestedClip("audio")] }]
  };
  return value;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((onResolve, onReject) => { resolve = onResolve; reject = onReject; });
  return { promise, resolve, reject };
}

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  toggle(value, enabled) { enabled === undefined ? (this.values.has(value) ? this.values.delete(value) : this.values.add(value)) : enabled ? this.values.add(value) : this.values.delete(value); }
  contains(value) { return this.values.has(value); }
}

class FakeElement {
  constructor(id, document) {
    this.id = id;
    this.ownerDocument = document;
    this.classList = new FakeClassList();
    this.dataset = {};
    this.listeners = {};
    this.children = [];
    this.attributes = {};
    this.textContent = "";
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.hidden = false;
  }
  get firstChild() { return this.children[0] || null; }
  appendChild(node) { this.children.push(node); return node; }
  removeChild(node) { this.children.splice(this.children.indexOf(node), 1); return node; }
  addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] || null; }
  focus() { this.ownerDocument.activeElement = this; }
  async emit(type, event = {}) {
    const payload = Object.assign({ type, target: this, currentTarget: this, preventDefault() {} }, event);
    return Promise.all((this.listeners[type] || []).map((handler) => handler(payload)));
  }
}

function createDom() {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const document = {
    activeElement: null,
    createElement(tag) { return new FakeElement(tag, document); },
    getElementById(id) { return elements[id] || null; },
    querySelector(selector) {
      if (selector === '[name="autoEditStrategy"]:checked') return strategyInputs().find((element) => element.checked) || null;
      return null;
    },
    querySelectorAll(selector) { return selector === '[name="autoEditStrategy"]' ? strategyInputs() : []; }
  };
  const elements = Object.fromEntries(ids.map((id) => [id, new FakeElement(id, document)]));
  function strategyInputs() { return [elements.autoEditModeInput, elements.autoEditFastStrategyInput, elements.autoEditEssentialStrategyInput].filter(Boolean); }
  elements.autoEditModeInput.value = "natural";
  elements.autoEditModeInput.checked = true;
  elements.autoEditFastStrategyInput.value = "fast";
  elements.autoEditEssentialStrategyInput.value = "essential";
  return { document, elements };
}

function createFixture(options = {}) {
  const blockStart = controllerSource.indexOf("  function openAutoEditWorkflow()");
  const blockEnd = controllerSource.indexOf("  function setFrameAiThumbnailStatus", blockStart);
  assert.ok(blockStart >= 0 && blockEnd > blockStart, "real auto-edit controller block is missing");
  const { document, elements } = createDom();
  const hostCalls = [];
  const safeApplyCalls = [];
  const schemaWrites = [];
  const codexCalls = [];
  const cancelCalls = [];
  const audioExportCalls = [];
  const silenceAnalysisCalls = [];
  const deletedFiles = [];
  const fixturePlanner = options.planner === undefined ? planner : options.planner;
  const firstSnapshot = options.snapshot || snapshotFixture();
  const snapshotQueue = (options.snapshots || [firstSnapshot]).slice();
  let lastSnapshot = firstSnapshot;
  const signals = options.signals || [{ id: "silence-main", type: "silence", start: 3, end: 5, confidence: 0.96 }];
  let capabilities = options.capabilities;
  if (capabilities === undefined) {
    try {
      const baseNormalized = model.normalizeSnapshot(firstSnapshot);
      const capability = { type: "silence", snapshotHash: baseNormalized.hash, signals };
      capability.capabilityHash = model.stableHash({ type: capability.type, snapshotHash: capability.snapshotHash, signals: capability.signals });
      capabilities = [capability];
    } catch (_error) {
      capabilities = [];
    }
  }
  const state = {
    hostPremiere: options.hostPremiere === undefined ? true : options.hostPremiere,
    autoEditBusy: false,
    autoEditRunId: 0,
    autoEditCancelToken: null,
    autoEditStage: "idle",
    autoEditView: "analysis",
    autoEditProgress: 0,
    autoEditCurrentSequenceKey: "",
    autoEditCurrentSequenceName: "",
    autoEditSnapshotHash: "",
    autoEditHostSnapshotFingerprint: "",
    autoEditAnalysis: null,
    autoEditAnalysisSummary: null,
    autoEditCandidateHash: "",
    autoEditDirection: null,
    autoEditRequestHash: "",
    autoEditSelectionReceipt: null,
    autoEditProposal: null,
    autoEditProposalHash: "",
    autoEditSimulation: null,
    autoEditAppliedProposalHash: "",
    autoEditLastResult: null,
    autoEditErrorStage: "",
    autoEditFeatureCapabilities: capabilities,
    activeTool: "autoEdit"
  };
  let transactionAppliedCount = 0;
  let transactionTotalOperations = 0;
  let stagingFingerprint = "staging-0";
  async function hostJsonCall(name, payload) {
    hostCalls.push({ name, payload: clone(payload || {}) });
    if (name === "getTimelineInventory") {
      const next = snapshotQueue.length ? snapshotQueue.shift() : lastSnapshot;
      const value = await Promise.resolve(next);
      if (value && value.ok === false) return JSON.stringify(value);
      lastSnapshot = value;
      return JSON.stringify({ ok: true, data: timelineInventory(value) });
    }
    if (name === "applyAutoEditActions") {
      safeApplyCalls.push(clone(payload));
      const result = typeof options.applyResult === "function" ? options.applyResult(payload) : options.applyResult;
      return JSON.stringify(result || { ok: true, data: { applied: payload.actions.length, failed: 0 } });
    }
    if (name === "authorizeAutoEditTransaction") {
      if (options.transactionBeginResult) return JSON.stringify(options.transactionBeginResult);
      return JSON.stringify({ ok: true, data: {
        authorized: true,
        authorizationId: "auto-edit-authorization-fixture-1",
        authorizationHash: model.stableHash({ authorization: "fixture-1" }),
        runHash: payload.runHash,
        planHash: payload.planHash
      } });
    }
    if (name === "beginAutoEditTransaction") {
      transactionTotalOperations = payload.plan.operations.length;
      transactionAppliedCount = 0;
      stagingFingerprint = "staging-0";
      return JSON.stringify({ ok: true, data: {
        state: "ready",
        transactionId: "auto-edit-fixture-1",
        transactionHash: model.stableHash({ transaction: "fixture-1" }),
        runHash: payload.runHash,
        planHash: payload.planHash,
        stagingFingerprint,
        totalOperations: transactionTotalOperations,
        appliedCount: 0,
        maximumBatchSize: 4
      } });
    }
    if (name === "applyAutoEditBatch") {
      if (options.transactionBatchResult) return JSON.stringify(options.transactionBatchResult);
      const appliedInBatch = Math.min(payload.batchSize, transactionTotalOperations - transactionAppliedCount);
      transactionAppliedCount += appliedInBatch;
      stagingFingerprint = `staging-${transactionAppliedCount}`;
      if (payload.cancelRequested) {
        return JSON.stringify({ ok: true, data: {
          state: "rolledBack",
          cancelled: true,
          transactionId: payload.transactionId,
          appliedCount: transactionAppliedCount,
          totalOperations: transactionTotalOperations,
          rollback: { attempted: true, ok: true, stagingDeleted: true, originalReopened: true }
        } });
      }
      return JSON.stringify({ ok: true, data: {
        state: transactionAppliedCount === transactionTotalOperations ? "applied" : "ready",
        transactionId: payload.transactionId,
        transactionHash: payload.transactionHash,
        runHash: payload.runHash,
        planHash: payload.planHash,
        stagingFingerprint,
        appliedCount: transactionAppliedCount,
        totalOperations: transactionTotalOperations
      } });
    }
    if (name === "inspectAutoEditTransaction") {
      return JSON.stringify({ ok: true, data: {
        state: "applied",
        transactionId: payload.transactionId,
        transactionHash: payload.transactionHash,
        stagingFingerprint,
        originalUnchanged: true,
        originalNameUnchanged: true,
        protectedCaptionFingerprintUnchanged: true,
        stagingExists: true,
        stagingActive: true,
        appliedCount: transactionAppliedCount,
        totalOperations: transactionTotalOperations
      } });
    }
    if (name === "finalizeAutoEditTransaction") {
      return JSON.stringify({ ok: true, data: {
        state: "finalized",
        transactionId: payload.transactionId,
        transactionHash: payload.transactionHash,
        originalIdentity: { sequenceKey: "seq-active" },
        stagingIdentity: { sequenceKey: "seq-work" },
        originalUnchanged: true,
        stagingRetained: true,
        stagingActive: true,
        appliedCount: transactionAppliedCount,
        totalOperations: transactionTotalOperations,
        finalSnapshot: { sequence: { duration: options.finalDuration === undefined ? 13 : options.finalDuration } }
      } });
    }
    if (name === "rollbackAutoEditTransaction") {
      return JSON.stringify({ ok: true, data: {
        state: "rolledBack",
        transactionId: payload.transactionId,
        rollback: { attempted: true, ok: true, stagingDeleted: true, originalReopened: true }
      } });
    }
    if (name === "retryAutoEditCleanup") {
      return JSON.stringify({ ok: true, data: {
        state: "rolledBack",
        transactionId: payload.transactionId,
        cleanupRetried: true,
        rollback: { attempted: true, ok: true, stagingDeleted: true, originalReopened: true }
      } });
    }
    throw new Error(`forbidden host action: ${name}`);
  }
  const codexAdapter = {
    async runCodexCli(runner, prompt, runOptions) {
      codexCalls.push({ runner, prompt, options: runOptions });
      if (options.codexRun) return options.codexRun({ runner, prompt, runOptions });
      const request = JSON.parse(prompt.slice(prompt.indexOf("{"))).selectionRequest;
      const selected = request.candidates.filter((candidate) => candidate.kind === "remove").slice(0, 1).map((candidate) => candidate.candidateId);
      return { stdout: JSON.stringify({ version: 1, type: "autoEditCandidateSelection", analysisHash: request.analysisHash, requestHash: request.requestHash, rankedCandidateIds: selected }) };
    },
    cancelRun(token) { cancelCalls.push(token); if (token) token.child = null; return true; }
  };
  const node = {
    available: true,
    fs: {
      mkdirSync() {},
      writeFileSync(file, text) { schemaWrites.push({ file, schema: JSON.parse(text) }); },
      existsSync(file) { return String(file).includes("auto-edit-analysis-"); },
      readFileSync() { return ""; },
      unlinkSync(file) { deletedFiles.push(file); }
    },
    path: path.posix,
    childProcess: {}
  };
  const context = {
    console,
    Promise,
    JSON,
    Math,
    Date,
    setTimeout,
    clearTimeout,
    document,
    window: { TFAutoEditModel: model, TFAutoEditPlanner: fixturePlanner, TFAutoEditTransaction: transaction, TFAgentTimelineInventoryModel: timelineInventoryModel },
    autoEditModel: model,
    autoEditPlanner: fixturePlanner,
    autoEditTransaction: transaction,
    timelineInventoryModel,
    timelineInventoryStore: timelineInventoryModel.createStore(),
    state,
    els: elements,
    node,
    codexAdapter,
    HOST_ACTION_TIMEOUT_MS: 720000,
    SUBTITLE_CODEX_TIMEOUT_MS: 480000,
    SUBTITLE_CODEX_HARD_TIMEOUT_MS: 1800000,
    SILENCE_DEFAULT_DB: -30,
    SILENCE_DEFAULT_MIN_DURATION: 0.5,
    hostJsonCall,
    parseHostResult: JSON.parse,
    errorMessage(error) { return String(error && error.message ? error.message : error || ""); },
    trimText(value) { return String(value || "").trim(); },
    formatSeconds(value) { return Number(value || 0).toFixed(1); },
    on(element, type, handler) { if (element) element.addEventListener(type, handler); },
    closePanel() {},
    setWorkspaceTab() {},
    setToolDetail() {},
    detectCodexRunner() { return options.codexAvailable === false ? null : { command: "codex", label: "codex" }; },
    async exportSubtitleTimelineAudio(target, wavPath) {
      audioExportCalls.push({ target: clone(target), wavPath });
      if (options.audioExport) return options.audioExport({ target, wavPath });
      return wavPath;
    },
    async runFfmpegSilencedetect(mediaPath, thresholdDb, minDuration, sourceIn, sourceOut, cancelToken) {
      silenceAnalysisCalls.push({ mediaPath, thresholdDb, minDuration, sourceIn, sourceOut, cancelToken });
      if (options.silenceRun) return options.silenceRun({ mediaPath, thresholdDb, minDuration, sourceIn, sourceOut, cancelToken });
      return clone(options.analysisSilences || [{ start: 3, end: 5 }]);
    },
    codexAdapterDeps() { return {}; },
    agentLocalRoot() { return "/tmp/tf-agent"; },
    result: null
  };
  vm.runInNewContext(`${controllerSource.slice(blockStart, blockEnd)}\nresult={openAutoEditWorkflow,wireAutoEditEvents,scanAutoEditSequence,refreshAutoEditSequences,generateAutoEditProposal,cancelAutoEditAnalysis,applyAutoEditProposal,renderAutoEditPanel,buildAutoEditCodexPrompt};`, context, { filename: "client/index.js:auto-edit-controller" });
  context.result.wireAutoEditEvents();
  return { api: context.result, state, elements, hostCalls, safeApplyCalls, schemaWrites, codexCalls, cancelCalls, audioExportCalls, silenceAnalysisCalls, deletedFiles };
}

async function scan(fixture) {
  await fixture.api.scanAutoEditSequence();
  return fixture.state.autoEditAnalysis;
}

test("Given active multi-track media without captions, When scanned, Then the real snapshot/model controller produces text-free analysis", async () => {
  const fixture = createFixture();
  const analysis = await scan(fixture);
  assert.equal(analysis.snapshot.occurrences.length, 3);
  assert.equal(analysis.candidates.some((candidate) => candidate.kind === "remove"), true);
  assert.doesNotMatch(JSON.stringify(analysis), /caption|transcript|subtitle|speaker/i);
  assert.deepEqual(fixture.hostCalls.map((call) => call.name), ["getTimelineInventory"]);
  assert.equal(fixture.elements.generateAutoEditProposalButton.disabled, false);
});

test("Given a nested-only active sequence, When analysis starts, Then it waits for timeline audio analysis and builds a confirmable proposal", async () => {
  const silence = deferred();
  const fixture = createFixture({
    snapshot: nestedSnapshotFixture(),
    capabilities: [],
    silenceRun() { return silence.promise; }
  });

  const running = fixture.api.scanAutoEditSequence();
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(fixture.state.autoEditBusy, true);
  assert.equal(fixture.state.autoEditAnalysis, null);
  assert.equal(fixture.audioExportCalls.length, 1);
  assert.equal(fixture.silenceAnalysisCalls.length, 1);
  assert.equal(fixture.silenceAnalysisCalls[0].thresholdDb, -30);
  assert.equal(fixture.silenceAnalysisCalls[0].minDuration, 0.5);

  silence.resolve([{ start: 2, end: 4 }]);
  await running;
  assert.equal(fixture.state.autoEditAnalysis.candidates.some((candidate) => candidate.kind === "remove"), true);
  assert.equal(fixture.state.autoEditAnalysis.snapshot.occurrences.every((item) => item.structuralEligible), true);

  await fixture.api.generateAutoEditProposal();
  assert.equal(fixture.state.autoEditProposal.status, "ready");
  assert.equal(fixture.state.autoEditSimulation.valid, true);
  assert.equal(fixture.deletedFiles.length, 1);
});

test("Given nested timeline audio has no editable silence, When analysis finishes, Then proposal creation is disabled without an empty-plan preview error", async () => {
  const fixture = createFixture({
    snapshot: nestedSnapshotFixture(),
    capabilities: [],
    analysisSilences: []
  });

  await fixture.api.scanAutoEditSequence();

  assert.equal(fixture.state.autoEditAnalysis.candidates.some((candidate) => candidate.kind !== "keep"), false);
  assert.equal(fixture.elements.generateAutoEditProposalButton.disabled, true);
  assert.match(fixture.elements.autoEditStatus.textContent, /편집 후보를 찾지 못/);

  await fixture.api.generateAutoEditProposal();
  assert.doesNotMatch(fixture.elements.autoEditStatus.textContent, /AUTO_EDIT_EMPTY_PLAN/);
  assert.match(fixture.elements.autoEditStatus.textContent, /구조 편집 후보가 없습니다/);
});

test("Given a changed CEP sequence with caption-only fingerprint limits, When confirmed and scanned, Then the new sequence is analyzed", async () => {
  const previous = snapshotFixture();
  const changed = snapshotFixture({
    sequence: { key: "seq-changed", id: "sequence-2", name: "변경한 시퀀스", frameRate: 25, duration: 15 },
    snapshotFingerprint: "host-snapshot-changed"
  });
  changed.captionFingerprint = "";
  changed.captionTracks = [];
  changed.truncated = true;
  changed.capabilities = {
    activeSequenceOnly: true,
    completeSnapshot: false,
    protectedTimelineFingerprints: false,
    protectedTimelineFingerprintStatus: { complete: false, reason: "captionFingerprintIncomplete" },
    protectedTimelineTextRead: false,
    speechAnalysisRead: false,
    mutatingSceneDetection: false
  };
  changed.structuralEligibility = {
    eligible: false,
    reasons: [{ code: "caption_fingerprint_incomplete", reason: "Protected timeline metadata is unavailable." }]
  };
  const fixture = createFixture({ snapshots: [previous, changed, changed] });

  await scan(fixture);
  await fixture.api.refreshAutoEditSequences();
  const analysis = await scan(fixture);

  assert.equal(fixture.state.autoEditCurrentSequenceKey, "seq-changed");
  assert.equal(fixture.state.autoEditCurrentSequenceName, "변경한 시퀀스");
  assert.equal(analysis.snapshot.sequence.key, "seq-changed");
  assert.doesNotMatch(fixture.elements.autoEditStatus.textContent, /Truncated snapshots/);
  assert.deepEqual(fixture.hostCalls.map((call) => call.name), [
    "getTimelineInventory",
    "getTimelineInventory",
    "getTimelineInventory"
  ]);
});

test("Given a completed analysis and a planner load failure, When analysis controls are clicked again, Then each one rebuilds the analysis", async () => {
  const fixture = createFixture({ planner: {} });
  const firstAnalysis = await scan(fixture);

  await fixture.api.generateAutoEditProposal();
  assert.match(fixture.elements.autoEditStatus.textContent, /\[planning\].*TFAutoEditPlanner/);
  assert.equal(fixture.state.autoEditBusy, false);

  await fixture.elements.scanAutoEditSequenceButton.emit("click");
  const secondAnalysis = fixture.state.autoEditAnalysis;
  assert.notEqual(secondAnalysis, firstAnalysis);

  await fixture.elements.refreshAutoEditSequencesButton.emit("click");
  assert.notEqual(fixture.state.autoEditAnalysis, secondAnalysis);
  assert.equal(fixture.state.autoEditStage, "analyzed");
  assert.match(fixture.elements.scanAutoEditSequenceButton.textContent, /재확인.*재분석/);
  assert.deepEqual(fixture.hostCalls.map((call) => call.name), [
    "getTimelineInventory",
    "getTimelineInventory",
    "getTimelineInventory",
    "getTimelineInventory"
  ]);
});

test("Given auto edit is unopened, When the tab opens, Then it stays idle until each stage is explicitly requested", async () => {
  const fixture = createFixture({ codexAvailable: false });
  fixture.api.openAutoEditWorkflow();
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(fixture.hostCalls.length, 0);
  assert.equal(fixture.state.autoEditBusy, false);
  assert.equal(fixture.state.autoEditAnalysis, null);
  assert.equal(fixture.state.autoEditView, "analysis");
  assert.equal(fixture.elements.autoEditAnalysisTabButton.getAttribute("aria-selected"), "true");
  assert.equal(fixture.elements.autoEditProposalTabButton.getAttribute("aria-disabled"), "true");
  assert.equal(fixture.elements.autoEditApplyTabButton.getAttribute("aria-disabled"), "true");
  assert.equal(fixture.elements.generateAutoEditProposalButton.disabled, true);

  await fixture.elements.scanAutoEditSequenceButton.emit("click");

  assert.equal(fixture.hostCalls.length, 1);
  assert.ok(fixture.state.autoEditAnalysis);
  assert.equal(fixture.state.autoEditView, "analysis");
  assert.equal(fixture.elements.autoEditProposalTabButton.getAttribute("aria-disabled"), "false");
  assert.equal(fixture.elements.generateAutoEditProposalButton.disabled, false);

  await fixture.elements.autoEditGoToProposalButton.emit("click");
  assert.equal(fixture.state.autoEditView, "proposal");
  assert.equal(fixture.hostCalls.length, 1);

  await fixture.elements.generateAutoEditProposalButton.emit("click");

  assert.equal(fixture.state.autoEditProposal.status, "ready");
  assert.equal(fixture.state.autoEditView, "proposal");
  assert.equal(fixture.elements.autoEditApplyTabButton.getAttribute("aria-disabled"), "false");
  assert.deepEqual(fixture.hostCalls.map((call) => call.name), ["getTimelineInventory", "getTimelineInventory"]);

  await fixture.elements.autoEditGoToApplyButton.emit("click");
  assert.equal(fixture.state.autoEditView, "apply");
  fixture.api.openAutoEditWorkflow();
  assert.equal(fixture.state.autoEditView, "apply");
  assert.equal(fixture.hostCalls.length, 2);
});

test("Given a preset and no Codex, When proposals are generated and the strategy changes, Then offline hashes are deterministic and stale apply is disabled", async () => {
  const fixture = createFixture({ codexAvailable: false });
  await scan(fixture);
  await fixture.api.generateAutoEditProposal();
  const naturalHash = fixture.state.autoEditProposalHash;
  assert.equal(fixture.state.autoEditProposal.status, "ready");
  assert.equal(fixture.codexCalls.length, 0);
  fixture.elements.autoEditModeInput.checked = false;
  fixture.elements.autoEditFastStrategyInput.checked = true;
  await fixture.elements.autoEditFastStrategyInput.emit("change");
  assert.equal(fixture.state.autoEditProposal, null);
  assert.equal(fixture.elements.applyAutoEditProposalButton.disabled, true);
  await fixture.api.generateAutoEditProposal();
  assert.notEqual(fixture.state.autoEditProposalHash, naturalHash);
});

test("Given a Korean free-form direction, When Codex responds, Then only the bounded candidate request and runtime receipt can build the proposal", async () => {
  const fixture = createFixture();
  await scan(fixture);
  fixture.elements.autoEditInstructionInput.value = "무음은 줄이고 핵심 장면은 자연스럽게 이어 줘";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });
  await fixture.api.generateAutoEditProposal();
  const payload = JSON.parse(fixture.codexCalls[0].prompt.slice(fixture.codexCalls[0].prompt.indexOf("{")));
  const request = payload.selectionRequest;
  assert.equal(request.direction, fixture.elements.autoEditInstructionInput.value);
  assert.equal(request.candidates.length, fixture.state.autoEditAnalysis.candidates.length);
  assert.doesNotMatch(JSON.stringify(request.candidates), /sourceRanges|destination|timelineStartFrame|operations/i);
  assert.equal(Object.prototype.hasOwnProperty.call(request, "operations"), false);
  assert.deepEqual(fixture.schemaWrites[0].schema.properties.rankedCandidateIds.items.enum, request.candidates.map((candidate) => candidate.candidateId));
  assert.equal(fixture.state.autoEditSelectionReceipt.type, "validatedCandidateSelection");
  assert.equal(fixture.state.autoEditProposal.status, "ready");
});

test("Given Codex returns an edit selection, When validation reads it, Then the production output reader completes the proposal", async () => {
  const fixture = createFixture();
  await scan(fixture);
  fixture.elements.autoEditInstructionInput.value = "무음 구간을 줄여 줘";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });

  await fixture.api.generateAutoEditProposal();

  assert.doesNotMatch(fixture.elements.autoEditStatus.textContent, /readCodexOutputText is not defined/);
  assert.equal(fixture.state.autoEditProposal.status, "ready");
});

test("Given Codex ranks cuts that would leave a tiny retained island, When preview runs, Then the controller presents the highest-ranked safe edit", async () => {
  const source = snapshotFixture({
    sequence: { key: "seq-short-island", id: "sequence-short-island", name: "짧은 잔여 구간", frameRate: 24, duration: 6 },
    snapshotFingerprint: "host-short-island"
  });
  source.tracks = {
    video: [{
      index: 0,
      name: "V1",
      locked: false,
      lockStateKnown: true,
      clipCount: 1,
      clips: [{
        name: "Main",
        clipNodeId: "v-short-island",
        projectItemNodeId: "media-short-island",
        occurrenceDiscriminator: "v-short-island-0",
        timelineStart: 0,
        timelineEnd: 6,
        sourceIn: 0,
        sourceOut: 6,
        speed: 1,
        offline: false,
        structuralEligibility: { eligible: true }
      }]
    }],
    audio: []
  };
  const fixture = createFixture({
    snapshot: source,
    analysisSilences: [
      { start: 2, end: 3 },
      { start: 3.25, end: 4.25 }
    ],
    codexRun({ prompt }) {
      const request = JSON.parse(prompt.slice(prompt.indexOf("{"))).selectionRequest;
      return { stdout: JSON.stringify({
        version: 1,
        type: "autoEditCandidateSelection",
        analysisHash: request.analysisHash,
        requestHash: request.requestHash,
        rankedCandidateIds: request.candidates.filter((candidate) => candidate.kind === "remove").map((candidate) => candidate.candidateId)
      }) };
    }
  });
  await scan(fixture);
  assert.equal(fixture.state.autoEditAnalysis.candidates.filter((candidate) => candidate.kind === "remove").length, 2);
  fixture.elements.autoEditInstructionInput.value = "무음 구간을 자연스럽게 줄여 줘";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });

  await fixture.api.generateAutoEditProposal();

  assert.doesNotMatch(fixture.elements.autoEditStatus.textContent, /AUTO_EDIT_TOO_SHORT_KEEP/);
  assert.ok(fixture.state.autoEditProposal, fixture.elements.autoEditStatus.textContent);
  assert.equal(fixture.state.autoEditProposal.status, "ready");
  assert.equal(fixture.state.autoEditProposal.selectedCandidateIds.length, 1);
  assert.equal(fixture.state.autoEditSimulation.valid, true);
});

test("Given Codex selects a keep-only review plan, When preview runs, Then structural apply stays disabled without fake marker success", async () => {
  const fixture = createFixture({
    codexRun({ prompt }) {
      const request = JSON.parse(prompt.slice(prompt.indexOf("{"))).selectionRequest;
      const keepId = request.candidates.find((candidate) => candidate.kind === "keep").candidateId;
      return { stdout: JSON.stringify({
        version: 1,
        type: "autoEditCandidateSelection",
        analysisHash: request.analysisHash,
        requestHash: request.requestHash,
        rankedCandidateIds: [keepId]
      }) };
    }
  });
  await scan(fixture);
  fixture.elements.autoEditInstructionInput.value = "안전하게 검토할 구간을 정해 줘";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });

  await fixture.api.generateAutoEditProposal();

  assert.doesNotMatch(fixture.elements.autoEditStatus.textContent, /AUTO_EDIT_EMPTY_PLAN/);
  assert.equal(fixture.state.autoEditProposal.status, "ready");
  assert.equal(fixture.state.autoEditProposal.plan.operations[0].action, "keep");
  assert.equal(fixture.elements.applyAutoEditProposalButton.disabled, true);
  await fixture.api.applyAutoEditProposal();
  assert.equal(fixture.safeApplyCalls.length, 0);
  assert.equal(fixture.hostCalls.some((call) => call.name === "beginAutoEditTransaction"), false);
  assert.equal(fixture.state.autoEditLastResult, null);
  assert.match(fixture.elements.autoEditStatus.textContent, /\[preview\].*검증된 편집안/);
});

test("Given a free-form direction, When the controller writes the Codex output schema, Then all const properties retain explicit types", async () => {
  const fixture = createFixture();
  await scan(fixture);
  fixture.elements.autoEditInstructionInput.value = "무음을 줄이고 장면을 자연스럽게 이어 줘";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });

  await fixture.api.generateAutoEditProposal();

  const schema = fixture.schemaWrites[0].schema;
  assert.equal(schema.properties.requestHash.type, "string");
  assert.deepEqual(schema.properties.version, { type: "integer", const: 1 });
  assert.equal(schema.properties.type.type, "string");
  assert.equal(schema.properties.analysisHash.type, "string");
  assert.equal(Object.values(schema.properties).every((property) => typeof property.type === "string"), true);
  assert.equal(Object.prototype.hasOwnProperty.call(schema.properties.rankedCandidateIds, "uniqueItems"), false);
});

test("Given repeated free-form planning runs, When Codex files are created, Then each run owns distinct schema and output paths", async () => {
  const fixture = createFixture();
  await scan(fixture);
  fixture.elements.autoEditInstructionInput.value = "첫 번째 방향";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });
  await fixture.api.generateAutoEditProposal();

  fixture.elements.autoEditInstructionInput.value = "두 번째 방향";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });
  await fixture.api.generateAutoEditProposal();

  assert.equal(fixture.codexCalls.length, 2);
  assert.equal(fixture.schemaWrites.length, 2);
  assert.notEqual(fixture.schemaWrites[0].file, fixture.schemaWrites[1].file);
  assert.notEqual(fixture.codexCalls[0].options.outputFile, fixture.codexCalls[1].options.outputFile);
});

for (const scenario of [
  { name: "malformed", output: "not-json", code: /JSON|응답/i },
  { name: "injected", output: { version: 1, type: "autoEditCandidateSelection", analysisHash: "replace", requestHash: "replace", rankedCandidateIds: [], operations: [{ action: "remove" }] }, code: /Unknown property|알 수/i },
  { name: "unknown ID", output: { version: 1, type: "autoEditCandidateSelection", analysisHash: "replace", requestHash: "replace", rankedCandidateIds: ["cand-invented"] }, code: /unknown|supplied|후보/i }
]) {
  test(`Given a ${scenario.name} Codex response, When validation runs, Then it fails closed without host mutation`, async () => {
    const fixture = createFixture({ codexRun({ prompt }) {
      const request = JSON.parse(prompt.slice(prompt.indexOf("{"))).selectionRequest;
      const output = clone(scenario.output);
      if (output && typeof output === "object") { output.analysisHash = request.analysisHash; output.requestHash = request.requestHash; }
      return { stdout: typeof output === "string" ? output : JSON.stringify(output) };
    } });
    await scan(fixture);
    fixture.elements.autoEditInstructionInput.value = "반복 구간을 줄여 줘";
    await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });
    await fixture.api.generateAutoEditProposal();
    assert.equal(fixture.state.autoEditProposal, null);
    assert.equal(fixture.elements.applyAutoEditProposalButton.disabled, true);
    assert.match(fixture.elements.autoEditStatus.textContent, /\[validation\]/);
    assert.match(fixture.elements.autoEditStatus.textContent, scenario.code);
    assert.equal(fixture.safeApplyCalls.length, 0);
  });
}

test("Given missing Codex for free-form direction, When planning starts, Then the actionable planning error keeps apply disabled", async () => {
  const fixture = createFixture({ codexAvailable: false });
  await scan(fixture);
  fixture.elements.autoEditInstructionInput.value = "강조 장면만 남겨 줘";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });
  await fixture.api.generateAutoEditProposal();
  assert.match(fixture.elements.autoEditStatus.textContent, /\[planning\].*(Codex|프리셋)/);
  assert.equal(fixture.elements.applyAutoEditProposalButton.disabled, true);
});

test("Given a changed active snapshot, When proposal validation runs, Then analysis and proposal are invalidated", async () => {
  const changed = snapshotFixture({ sequence: { key: "seq-other", id: "sequence-2", name: "다른 시퀀스", frameRate: 25, duration: 15 }, snapshotFingerprint: "host-snapshot-2" });
  const fixture = createFixture({ snapshots: [snapshotFixture(), changed] });
  await scan(fixture);
  await fixture.api.generateAutoEditProposal();
  assert.equal(fixture.state.autoEditAnalysis, null);
  assert.equal(fixture.state.autoEditProposal, null);
  assert.match(fixture.elements.autoEditStatus.textContent, /\[validation\].*변경/);
  assert.equal(fixture.safeApplyCalls.length, 0);
});

test("Given a pending Codex run, When cancelled and its result arrives late, Then cancel wins and apply never enables", async () => {
  const late = deferred();
  const fixture = createFixture({ codexRun() { return late.promise; } });
  await scan(fixture);
  fixture.elements.autoEditInstructionInput.value = "빠르게 줄여 줘";
  await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });
  const running = fixture.api.generateAutoEditProposal();
  await new Promise((resolve) => setImmediate(resolve));
  await fixture.elements.cancelAutoEditAnalysisButton.emit("click");
  const request = JSON.parse(fixture.codexCalls[0].prompt.slice(fixture.codexCalls[0].prompt.indexOf("{"))).selectionRequest;
  late.resolve({ stdout: JSON.stringify({ version: 1, type: "autoEditCandidateSelection", analysisHash: request.analysisHash, requestHash: request.requestHash, rankedCandidateIds: [request.candidates.find((candidate) => candidate.kind === "remove").candidateId] }) });
  await running;
  assert.equal(fixture.state.autoEditProposal, null);
  assert.equal(fixture.state.autoEditBusy, false);
  assert.equal(fixture.elements.applyAutoEditProposalButton.disabled, true);
  assert.equal(fixture.cancelCalls.length, 1);
});

test("Given timeout, empty, or missing-active failures, When the controller stops, Then exact stage and original error remain visible", async (t) => {
  await t.test("timeout", async () => {
    const fixture = createFixture({ codexRun() { throw new Error("fixture timeout truth"); } });
    await scan(fixture);
    fixture.elements.autoEditInstructionInput.value = "정리해 줘";
    await fixture.elements.autoEditInstructionInput.emit("input", { isComposing: false });
    await fixture.api.generateAutoEditProposal();
    assert.match(fixture.elements.autoEditStatus.textContent, /\[planning\].*fixture timeout truth/);
  });
  await t.test("empty", async () => {
    const fixture = createFixture({ snapshot: emptySnapshot(), capabilities: [] });
    await scan(fixture);
    assert.equal(fixture.state.autoEditAnalysis, null);
    assert.match(fixture.elements.autoEditStatus.textContent, /\[analysis\].*클립/);
  });
  await t.test("missing active", async () => {
    const fixture = createFixture({ snapshots: [{ ok: false, stage: "snapshot.sequence", code: "NO_ACTIVE_SEQUENCE", reason: "fixture has no active sequence", error: "fixture has no active sequence" }] });
    await scan(fixture);
    assert.match(fixture.elements.autoEditStatus.textContent, /\[snapshot\].*fixture has no active sequence/);
  });
});

test("Given duplicate scan clicks and an IME composition, When events race, Then scan is single-flight and composition invalidates only at commit", async () => {
  const pendingSnapshot = deferred();
  const fixture = createFixture({ snapshots: [pendingSnapshot.promise] });
  const first = fixture.api.scanAutoEditSequence();
  const duplicate = fixture.api.scanAutoEditSequence();
  assert.equal(fixture.hostCalls.filter((call) => call.name === "getTimelineInventory").length, 1);
  pendingSnapshot.resolve(snapshotFixture());
  await Promise.all([first, duplicate]);
  await fixture.api.generateAutoEditProposal();
  const proposal = fixture.state.autoEditProposal;
  await fixture.elements.autoEditInstructionInput.emit("compositionstart", { data: "ㅎ" });
  fixture.elements.autoEditInstructionInput.value = "한";
  await fixture.elements.autoEditInstructionInput.emit("input", { data: "한", isComposing: true });
  assert.equal(fixture.state.autoEditProposal, proposal);
  await fixture.elements.autoEditInstructionInput.emit("compositionend", { data: "한글" });
  assert.equal(fixture.state.autoEditProposal, null);
  assert.equal(fixture.elements.autoEditInstructionCount.textContent, "1 / 300");
});

test("Given a ready proposal, When structural preflight fails, Then the exact host stage is visible and success is not reported", async () => {
  const fixture = createFixture({
    transactionBeginResult: {
      ok: false,
      stage: "transaction.preflight.track",
      code: "AUTO_EDIT_TRACK_LOCKED",
      reason: "fixture track is locked",
      error: "fixture track is locked"
    }
  });
  await scan(fixture);
  await fixture.api.generateAutoEditProposal();
  await fixture.api.applyAutoEditProposal();

  assert.match(fixture.elements.autoEditStatus.textContent, /\[apply\].*transaction\.preflight\.track.*AUTO_EDIT_TRACK_LOCKED.*fixture track is locked/);
  assert.equal(fixture.state.autoEditLastResult, null);
  assert.equal(fixture.state.autoEditProposal.status, "ready");
  assert.equal(fixture.safeApplyCalls.length, 0);
});

test("Given a serialized proposal clone, When apply starts, Then the runtime planner receipt rejects it before host authorization", async () => {
  const fixture = createFixture();
  await scan(fixture);
  await fixture.api.generateAutoEditProposal();
  fixture.state.autoEditProposal = clone(fixture.state.autoEditProposal);
  await fixture.api.applyAutoEditProposal();

  assert.equal(fixture.hostCalls.some((call) => call.name === "authorizeAutoEditTransaction"), false);
  assert.equal(fixture.state.autoEditLastResult, null);
  assert.match(fixture.elements.autoEditStatus.textContent, /Proposal does not match the current analysis/);
});

test("Given a validated structural plan, When apply runs, Then the panel starts the host transaction instead of review markers", async () => {
  const fixture = createFixture();
  await scan(fixture);
  await fixture.api.generateAutoEditProposal();
  await fixture.api.applyAutoEditProposal();

  const mutationCalls = fixture.hostCalls.filter((call) => call.name !== "getTimelineInventory");
  assert.deepEqual(mutationCalls.map((call) => call.name), [
    "authorizeAutoEditTransaction",
    "beginAutoEditTransaction",
    "applyAutoEditBatch",
    "inspectAutoEditTransaction",
    "finalizeAutoEditTransaction"
  ]);
  assert.equal(fixture.safeApplyCalls.length, 0);
  assert.equal(fixture.state.autoEditLastResult.structuralApplied, true);
  assert.equal(fixture.state.autoEditLastResult.actualDuration, 13);
  assert.equal(fixture.state.autoEditLastResult.actualRemovedDuration, 2);
  assert.equal(fixture.state.autoEditAppliedProposalHash, fixture.state.autoEditProposalHash);
  assert.equal(fixture.elements.autoEditAppliedDuration.textContent, "13.0");
  assert.equal(fixture.elements.autoEditAppliedDurationMetric.textContent, "13.0");
  assert.match(fixture.elements.autoEditActionList.children[0].textContent, /3\.0 – 5\.0/);

  const appliedCallCount = mutationCalls.length;
  await fixture.api.applyAutoEditProposal();
  assert.equal(fixture.hostCalls.filter((call) => call.name !== "getTimelineInventory").length, appliedCallCount);
  assert.match(fixture.elements.autoEditStatus.textContent, /이미 작업 시퀀스에 적용/);
  assert.equal(fixture.elements.applyAutoEditProposalButton.disabled, true);
});

test("Given a failed batch cleanup, When the host requests cleanup retry, Then the exact retry endpoint runs and success is not reported", async () => {
  const fixture = createFixture({
    transactionBatchResult: {
      ok: false,
      stage: "transaction.cleanup",
      code: "AUTO_EDIT_CLEANUP_FAILED",
      reason: "fixture staging delete failed",
      error: "fixture staging delete failed",
      rollback: { attempted: true, ok: false },
      nextAction: "retry-cleanup"
    }
  });
  await scan(fixture);
  await fixture.api.generateAutoEditProposal();
  await fixture.api.applyAutoEditProposal();

  assert.deepEqual(
    fixture.hostCalls.filter((call) => call.name !== "getTimelineInventory").map((call) => call.name),
    ["authorizeAutoEditTransaction", "beginAutoEditTransaction", "applyAutoEditBatch", "retryAutoEditCleanup"]
  );
  assert.match(fixture.elements.autoEditStatus.textContent, /\[apply\].*transaction\.cleanup.*AUTO_EDIT_CLEANUP_FAILED.*fixture staging delete failed/);
  assert.equal(fixture.state.autoEditLastResult, null);
  assert.equal(fixture.state.autoEditAppliedProposalHash, "");
});
