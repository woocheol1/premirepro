"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const model = require(path.resolve(__dirname, "../../../../client/auto-edit-model.js"));
const planner = require(path.resolve(__dirname, "../../../../client/auto-edit-planner.js"));

function clip(name, item, take, start, end, link, mediaType) {
  return {
    name: name + (mediaType === "audio" ? " audio" : ""),
    clipNodeId: mediaType + "-" + take,
    projectItemNodeId: item,
    occurrenceDiscriminator: take,
    timelineStart: start,
    timelineEnd: end,
    sourceIn: 0,
    sourceOut: end - start,
    speed: 1,
    offline: false,
    linkGroupId: link
  };
}

function fixture() {
  const groups = [
    ["Opening", "item-opening", "opening-1", 0, 4, "link-opening"],
    ["Middle", "item-middle", "middle-1", 5, 9, "link-middle"],
    ["Ending", "item-ending", "ending-1", 10, 14, "link-ending"]
  ];
  return {
    version: 1,
    sequence: { key: "id:manual-planning", frameRate: 24, duration: 15 },
    tracks: {
      video: [{ index: 0, locked: false, clips: groups.map((group) => clip(...group, "video")) }],
      audio: [{ index: 0, locked: false, clips: groups.map((group) => clip(...group, "audio")) }]
    },
    signals: [
      { id: "quiet-natural", type: "silence", start: 1.5, end: 2.5, confidence: 0.95 },
      { id: "quiet-fast", type: "silence", start: 6, end: 6.6, confidence: 0.78 },
      { id: "quiet-highlight", type: "silence", start: 11, end: 12.2, confidence: 0.62 },
      { id: "visual-opening", type: "visual", start: 0, end: 4, confidence: 0.9, labels: ["face"] }
    ]
  };
}

const analysis = model.analyze(fixture());
const before = JSON.stringify(analysis);
const presetLabels = ["자연스럽게", "빠른 전개", "핵심만"];
const presets = presetLabels.map((label) => {
  const first = planner.createProposal(analysis, label);
  const second = planner.createProposal(analysis, label);
  assert.equal(first.status, "ready");
  assert.equal(first.confirmationEnabled, true);
  assert.equal(first.proposalHash, second.proposalHash);
  assert.equal(first.simulation.hash, second.simulation.hash);
  assert.equal(first.simulation.duration.beforeFrames - first.simulation.duration.removedFrames, first.simulation.duration.afterFrames);
  assert.equal(first.plan.operations.every((operation) => operation.targetOccurrenceKeys.length === 2), true);
  assert.equal(first.plan.operations.every((operation) => Number.isInteger(operation.range.startFrame) && Number.isInteger(operation.range.endFrame)), true);
  assert.equal(first.plan.operations.every((operation, index) => index === 0 || first.plan.operations[index - 1].sortFrame <= operation.sortFrame), true);
  assert.deepEqual(first.simulation.applyOperationIds, first.plan.operations.slice().reverse().map((operation) => operation.id));
  return {
    label,
    presetId: first.direction.presetId,
    operations: first.plan.operations.length,
    removedFrames: first.simulation.duration.removedFrames,
    afterFrames: first.simulation.duration.afterFrames,
    exactDuration: first.simulation.duration.beforeFrames - first.simulation.duration.removedFrames === first.simulation.duration.afterFrames,
    linkedTargetsComplete: first.plan.operations.every((operation) => operation.targetOccurrenceKeys.length === 2),
    frameSnapped: first.plan.operations.every((operation) => Number.isInteger(operation.range.startFrame) && Number.isInteger(operation.range.endFrame)),
    chronologicalAndBackToFront: true,
    proposalHash: first.proposalHash,
    simulationHash: first.simulation.hash
  };
});
assert.deepEqual(presets.map((item) => item.operations), [1, 2, 3]);
assert.equal(presets[0].afterFrames > presets[1].afterFrames, true);
assert.equal(presets[1].afterFrames > presets[2].afterFrames, true);

const koreanDirection = "대사 없이 리듬감 있게, 핵심 장면은 유지";
const prepared = planner.prepareSelection(analysis, koreanDirection, true);
const safeId = analysis.candidates.find((candidate) => candidate.kind === "remove" && candidate.range.endFrame - candidate.range.startFrame === 24).id;
const selection = planner.parseSelectionResponse({
  version: 1,
  type: "autoEditCandidateSelection",
  analysisHash: prepared.request.analysisHash,
  requestHash: prepared.request.requestHash,
  rankedCandidateIds: [safeId]
}, prepared.request, analysis);
const freeForm = planner.createProposal(analysis, koreanDirection, selection);
assert.equal(freeForm.status, "ready");
assert.equal(freeForm.direction.kind, "freeForm");
assert.deepEqual(freeForm.selectedCandidateIds, [safeId]);

const unavailable = planner.prepareSelection(analysis, koreanDirection, false);
assert.equal(unavailable.status, "unavailable");
assert.equal(unavailable.code, "AUTO_EDIT_CODEX_UNAVAILABLE");

const shortId = analysis.candidates.find((candidate) => candidate.kind === "remove" && candidate.range.endFrame - candidate.range.startFrame < 20).id;
const unsafe = planner.reselect(analysis, planner.createProposal(analysis, "자연스럽게"), [shortId]);
assert.equal(unsafe.status, "invalid");
assert.equal(unsafe.stage, "simulation");
assert.equal(unsafe.confirmationEnabled, false);
assert.equal(unsafe.simulation.valid, false);
assert.equal(unsafe.simulation.errors[0].code, "AUTO_EDIT_TOO_SHORT_CUT");
assert.equal(JSON.stringify(analysis), before);

console.log(JSON.stringify({
  scenario: "manual-node-happy-and-failure",
  presets,
  koreanFreeForm: {
    direction: freeForm.direction.text,
    selectedCandidateIds: freeForm.selectedCandidateIds,
    proposalHash: freeForm.proposalHash,
    simulationHash: freeForm.simulation.hash
  },
  unavailable: { status: unavailable.status, code: unavailable.code, action: unavailable.action },
  failure: {
    status: unsafe.status,
    stage: unsafe.stage,
    code: unsafe.simulation.errors[0].code,
    confirmationEnabled: unsafe.confirmationEnabled,
    inputUnchanged: JSON.stringify(analysis) === before,
    simulationHash: unsafe.simulation.hash
  }
}, null, 2));
