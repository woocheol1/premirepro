"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const model = require(path.resolve(__dirname, "../../../../client/auto-edit-model.js"));
const hostReceipt = require(path.resolve(__dirname, "../task-4/manual-host-snapshot.json"));

const snapshot = model.normalizeSnapshot(hostReceipt.multiTrack.response.data);
const empty = model.normalizeSnapshot(hostReceipt.empty.response.data);
const linkIds = snapshot.occurrences.map((item) => item.linkGroupId);

assert.equal(snapshot.tracks.video[0].clips.length, 1);
assert.equal(snapshot.tracks.audio[0].clips.length, 1);
assert.equal(linkIds[0], linkIds[1]);
assert.equal(empty.occurrences.length, 0);
assert.equal(Object.prototype.hasOwnProperty.call(snapshot, "captionTracks"), false);

console.log("HOST_BOUNDARY_SCHEMA " + snapshot.version);
console.log("NORMALIZED_VIDEO_CLIPS " + snapshot.tracks.video[0].clips.length);
console.log("NORMALIZED_AUDIO_CLIPS " + snapshot.tracks.audio[0].clips.length);
console.log("LINK_GROUPS " + linkIds.join(","));
console.log("EMPTY_OCCURRENCES " + empty.occurrences.length);
console.log("CAPTION_METADATA_CONSUMED false");
