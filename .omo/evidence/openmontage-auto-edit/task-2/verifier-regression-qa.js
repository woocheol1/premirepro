"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const model = require(path.resolve(__dirname, "../../../../client/auto-edit-model.js"));

function clip(item, discriminator, name) {
  return {
    name,
    clipNodeId: name,
    projectItemNodeId: item,
    occurrenceDiscriminator: discriminator,
    timelineStart: 0,
    timelineEnd: 1,
    sourceIn: 0,
    sourceOut: 1,
    speed: 1,
    linkGroupId: ""
  };
}

function raw(item, discriminator, signals) {
  return {
    version: 1,
    sequence: { key: "seq", frameRate: 24, duration: 1 },
    tracks: { video: [{ index: 0, clips: [clip(item, discriminator, discriminator)] }], audio: [] },
    signals: signals || []
  };
}

function expectCode(action, code) {
  try {
    action();
    assert.fail("Expected " + code);
  } catch (error) {
    assert.equal(error.name, "TFAutoEditModelError");
    assert.equal(error.code, code);
    return error.code;
  }
}

const collision = model.analyze({
  version: 1,
  sequence: { key: "seq", frameRate: 24, duration: 1 },
  tracks: {
    video: [
      { index: 0, clips: [clip("item", "multitrack-17ogj5e-1b28", "one")] },
      { index: 1, clips: [clip("item", "multitrack-1pk45tx-144d", "two")] }
    ],
    audio: []
  },
  signals: []
});
const keeps = collision.candidates.filter((candidate) => candidate.kind === "keep");
assert.equal(collision.snapshot.occurrences.length, 2);
assert.equal(keeps.length, 2);
assert.equal(new Set(keeps.map((candidate) => candidate.id)).size, 2);
console.log("COLLISION_OCCURRENCES " + collision.snapshot.occurrences.length);
console.log("COLLISION_KEEPS " + keeps.length);
console.log("COLLISION_IDS_UNIQUE true");

const current = model.normalizeSnapshot(raw("item", "take", []));
const foreign = model.normalizeSnapshot(raw("other", "other", [
  { id: "foreign", type: "silence", start: 0.25, end: 0.75, confidence: 1 }
]));
const features = model.deriveFeatures(foreign);
console.log("STALE_FEATURES_CODE " + expectCode(
  () => model.generateCandidates(current, features),
  "AUTO_EDIT_STALE_FEATURES"
));
const forged = JSON.parse(JSON.stringify(current));
forged.hash = "ae1-stale";
console.log("STALE_SNAPSHOT_CODE " + expectCode(
  () => model.deriveFeatures(forged),
  "AUTO_EDIT_INVALID_INPUT"
));

const malformedContainers = [
  [Object.assign(raw("item", "take"), { tracks: { video: "not-an-array", audio: [] } }), "AUTO_EDIT_INVALID_TRACK"],
  [Object.assign(raw("item", "take"), { tracks: { video: [], audio: 42 } }), "AUTO_EDIT_INVALID_TRACK"],
  [Object.assign(raw("item", "take"), { tracks: "not-an-object" }), "AUTO_EDIT_INVALID_TRACK"],
  [Object.assign(raw("item", "take"), { signals: "not-an-array" }), "AUTO_EDIT_INVALID_SIGNAL"]
];
console.log("MALFORMED_CONTAINER_CODES " + malformedContainers.map(([input, code]) => (
  expectCode(() => model.analyze(input), code)
)).join(","));

const badRates = [
  { numerator: 0, denominator: 0 },
  { numerator: 24, denominator: 0 },
  { numerator: 24, denominator: -1 },
  "0/0"
];
console.log("BAD_RATIONAL_SNAP_CODES " + badRates.map((rate) => (
  expectCode(() => model.snapToFrame(1, rate), "AUTO_EDIT_INVALID_FRAME_RATE")
)).join(","));
const badAnalyze = raw("item", "take");
badAnalyze.sequence.frameRate = { numerator: 0, denominator: 0 };
console.log("BAD_RATIONAL_ANALYZE_CODE " + expectCode(
  () => model.analyze(badAnalyze),
  "AUTO_EDIT_INVALID_FRAME_RATE"
));
console.log("VERIFIER_BLOCKERS_FIXED true");
