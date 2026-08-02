"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const modelPath = path.resolve(__dirname, "../../../../client/auto-edit-model.js");
const plannerPath = path.resolve(__dirname, "../../../../client/auto-edit-planner.js");
const commonModel = require(modelPath);
const commonPlanner = require(plannerPath);
const sandbox = { window: {}, globalThis: {} };
vm.runInNewContext("Number.isInteger = undefined;", sandbox);
vm.runInNewContext(fs.readFileSync(modelPath, "utf8"), sandbox, { filename: modelPath });
vm.runInNewContext(fs.readFileSync(plannerPath, "utf8"), sandbox, { filename: plannerPath });

const browserModel = sandbox.window.TFAutoEditModel;
const browserPlanner = sandbox.window.TFAutoEditPlanner;
assert.deepEqual(Object.keys(browserModel).sort(), Object.keys(commonModel).sort());
assert.deepEqual(Object.keys(browserPlanner).sort(), Object.keys(commonPlanner).sort());
assert.deepEqual(JSON.parse(JSON.stringify(browserPlanner.PRESETS)), JSON.parse(JSON.stringify(commonPlanner.PRESETS)));
assert.deepEqual(
  JSON.parse(JSON.stringify(browserPlanner.normalizeDirection("빠른   전개"))),
  JSON.parse(JSON.stringify(commonPlanner.normalizeDirection("빠른   전개")))
);
assert.equal(browserModel.stableHash({ surface: "equal" }), commonModel.stableHash({ surface: "equal" }));
const es5Analysis = browserModel.analyze({
  version: 1,
  sequence: { key: "id:es5-browser", frameRate: 24, duration: 5 },
  tracks: {
    video: [{ index: 0, locked: false, clips: [{ name: "ES5", clipNodeId: "es5-video", projectItemNodeId: "es5-item", occurrenceDiscriminator: "take-1", timelineStart: 0, timelineEnd: 4, sourceIn: 0, sourceOut: 4, speed: 1, offline: false, linkGroupId: "" }] }],
    audio: []
  },
  signals: [{ id: "quiet", type: "silence", start: 1.5, end: 2.5, confidence: 1 }]
});
const es5Proposal = browserPlanner.createProposal(es5Analysis, "자연스럽게");
assert.equal(es5Proposal.status, "ready");
assert.equal(es5Proposal.confirmationEnabled, true);

console.log(JSON.stringify({
  scenario: "browser-commonjs-parity",
  modelSurfaceEqual: true,
  plannerSurfaceEqual: true,
  presetsEqual: true,
  koreanNormalizationEqual: true,
  stableHashEqual: true,
  numberIsIntegerAbsent: vm.runInNewContext("typeof Number.isInteger === 'undefined'", sandbox),
  es5PresetConfirmable: true,
  plannerKeys: Object.keys(commonPlanner).sort()
}, null, 2));
