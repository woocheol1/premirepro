"use strict";

const path = require("node:path");
const model = require(path.resolve(__dirname, "../../../../client/auto-edit-model.js"));

function occurrence(name, node, item, discriminator, start, end, link) {
  return {
    name,
    clipNodeId: node,
    projectItemNodeId: item,
    occurrenceDiscriminator: discriminator,
    timelineStart: start,
    timelineEnd: end,
    sourceIn: 0,
    sourceOut: end - start,
    speed: 1,
    offline: false,
    linkGroupId: link
  };
}

const fixture = {
  schemaVersion: 1,
  activeSequenceOnly: true,
  sequence: { key: "id:manual-linked-sequence", frameRate: 24, duration: 12 },
  tracks: {
    video: [
      { index: 0, name: "V1", locked: false, clips: [
        occurrence("Main", "v-main", "item-main", "main-1", 0, 5, "link-main"),
        occurrence("Second", "v-second", "item-second", "second-1", 7, 10, "link-second")
      ] },
      { index: 1, name: "V2", locked: false, clips: [
        occurrence("Overlay", "v-overlay", "item-overlay", "overlay-1", 10, 12, "link-overlay")
      ] }
    ],
    audio: [
      { index: 0, name: "A1", locked: false, clips: [
        occurrence("Main audio", "a-main", "item-main", "main-1", 0, 5, "link-main"),
        occurrence("Second audio", "a-second", "item-second", "second-1", 7, 10, "link-second")
      ] },
      { index: 1, name: "A2", locked: false, clips: [
        occurrence("Overlay audio", "a-overlay", "item-overlay", "overlay-1", 10, 12, "link-overlay")
      ] }
    ]
  },
  signals: [
    { id: "quiet-main", type: "silence", start: 2, end: 3, confidence: 0.94 },
    { id: "scene-main", type: "mediaScene", time: 4, confidence: 0.88 },
    { id: "visual-main", type: "visual", start: 0, end: 5, labels: ["face"], confidence: 0.7 }
  ]
};

const result = model.analyze(fixture);
console.log("SEQUENCE_HASH " + result.sequenceHash);
for (const candidate of result.candidates) {
  console.log("CANDIDATE " + candidate.id + "|" + candidate.kind + "|" + candidate.reason);
}

const malformed = JSON.parse(JSON.stringify(fixture));
malformed.tracks.video[0].clips[0].occurrenceDiscriminator = "";
try {
  model.analyze(malformed);
  console.error("TYPED_FAILURE_MISSING");
  process.exitCode = 18;
} catch (error) {
  console.error("TYPED_FAILURE " + error.name + " " + error.code);
  process.exitCode = error.name === "TFAutoEditModelError" && error.code === "AUTO_EDIT_INVALID_CLIP" ? 17 : 19;
}
