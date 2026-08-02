"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const hostPath = path.resolve(__dirname, "..", "host", "index.jsx");

function collection(items, property) {
  const result = { [property || "numItems"]: items.length };
  items.forEach((item, index) => { result[index] = item; });
  return result;
}

function audioClip(name, mediaPath, start, end) {
  return {
    name,
    start: { seconds: start },
    end: { seconds: end },
    inPoint: { seconds: 0 },
    outPoint: { seconds: end - start },
    projectItem: {
      getMediaPath() { return mediaPath; }
    }
  };
}

function hostForSequence(sequence) {
  const sandbox = {
    app: { project: { activeSequence: sequence } },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: function TimeMock() {}
  };
  vm.runInNewContext(fs.readFileSync(hostPath, "utf8"), sandbox, { filename: hostPath });
  return sandbox;
}

test("multicam sequence recognition excludes empty and fileless audio track lanes", () => {
  const sequence = {
    name: "Multicam interview",
    sequenceID: "multicam-audio-filter",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 24 },
    videoTracks: collection([{ name: "V1", clips: collection([]) }, { name: "V2", clips: collection([]) }], "numTracks"),
    audioTracks: collection([
      { name: "A1 empty", clips: collection([]) },
      { name: "A2 host mic", clips: collection([audioClip("host.wav", "D:/audio/host.wav", 0, 24)]) },
      { name: "A3 nested sequence", clips: collection([audioClip("nested", "", 0, 24)]) },
      { name: "A4 guest mic", clips: collection([audioClip("guest.wav", "D:/audio/guest.wav", 2, 22)]) }
    ], "numTracks")
  };
  const sandbox = hostForSequence(sequence);
  const listed = JSON.parse(sandbox.PremiereAgent.listMulticamSequence("{}"));
  const invalidMapping = JSON.parse(sandbox.PremiereAgent.analyzeMulticamSpeakers(JSON.stringify({
    sequenceKey: "id:multicam-audio-filter",
    speakerMappings: [{ speakerId: "empty", speakerLabel: "빈 트랙", videoTrackIndex: 0, audioTrackIndex: 0 }],
    range: { mode: "full", start: 0, end: 24 }
  })));

  assert.equal(listed.ok, true, listed.error);
  assert.deepEqual(listed.data.audioTracks.tracks.map((track) => track.index), [1, 3]);
  assert.equal(listed.data.audioTracks.count, 2);
  assert.equal(listed.data.audioTracks.ignoredTrackCount, 2);
  assert.equal(invalidMapping.ok, false);
  assert.match(invalidMapping.error, /placed file audio clip/i);
});

test("multicam mapping validation supports ExtendScript arrays without indexOf", () => {
  const sequence = {
    name: "Legacy multicam interview",
    sequenceID: "multicam-legacy-array",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 24 },
    videoTracks: collection([{ name: "V1", clips: collection([]) }], "numTracks"),
    audioTracks: collection([
      { name: "A1 empty", clips: collection([]) },
      { name: "A2 host mic", clips: collection([audioClip("host.wav", "D:/audio/host.wav", 0, 24)]) }
    ], "numTracks")
  };
  const sandbox = hostForSequence(sequence);
  vm.runInNewContext("Array.prototype.indexOf = undefined;", sandbox);
  const outcome = JSON.parse(sandbox.PremiereAgent.analyzeMulticamSpeakers(JSON.stringify({
    sequenceKey: "id:multicam-legacy-array",
    speakerMappings: [{ speakerId: "host", speakerLabel: "Host", videoTrackIndex: 0, audioTrackIndex: 1 }],
    range: { mode: "full", start: 0, end: 24 }
  })));

  assert.equal(outcome.ok, true, outcome.error);
});
