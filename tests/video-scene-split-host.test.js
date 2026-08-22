const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function loadHost() {
  let sourceIn = 5;
  let sourceOut = 15;
  const placements = [];
  const projectItem = {
    name: "source.mp4",
    nodeId: "project-item-1",
    getMediaPath() { return "C:\\media\\source.mp4"; },
    getInPoint() { return { seconds: sourceIn }; },
    getOutPoint() { return { seconds: sourceOut }; },
    setInPoint(value) { sourceIn = Number(value && value.seconds !== undefined ? value.seconds : value); },
    setOutPoint(value) { sourceOut = Number(value && value.seconds !== undefined ? value.seconds : value); }
  };
  const occupiedClip = { start: { seconds: 0 }, end: { seconds: 60 } };
  const videoTracks = [{ clips: [occupiedClip] }, { clips: [] }];
  const audioTracks = [{ clips: [occupiedClip] }, { clips: [] }];
  const sequence = {
    name: "Main",
    sequenceID: "sequence-1",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 60 },
    videoTracks,
    audioTracks,
    getPlayerPosition() { return { seconds: 10 }; },
    insertClip(item, time, videoTrackIndex, audioTrackIndex) {
      placements.push({
        item,
        time: Number(time.seconds),
        sourceIn,
        sourceOut,
        videoTrackIndex,
        audioTrackIndex
      });
      return true;
    }
  };
  const rootItem = { children: [projectItem] };
  const sandbox = {
    app: {
      enableQE() {},
      project: { activeSequence: sequence, rootItem }
    },
    Time: function Time() { this.seconds = 0; this.ticks = "0"; },
    File: function File() {},
    Folder: function Folder() {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8"), sandbox, {
    filename: "host/index.jsx"
  });
  return { sandbox, placements, sourceMarks: () => ({ sourceIn, sourceOut }) };
}

test("scene split insertion applies one source range at the playhead and restores source marks", () => {
  // Given
  const host = loadHost();

  // When
  const result = JSON.parse(host.sandbox.PremiereAgent.insertSceneSplitSegments(JSON.stringify({
    path: "C:/media/source.mp4",
    segments: [{ id: "segment-30-60", startSeconds: 1, endSeconds: 2 }]
  })));

  // Then
  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.deepEqual(host.placements.map((placement) => [placement.time, placement.sourceIn, placement.sourceOut]), [[10, 1, 2]]);
  assert.deepEqual(host.sourceMarks(), { sourceIn: 5, sourceOut: 15 });
});

test("scene split insertion sorts ranges and places them continuously", () => {
  // Given
  const host = loadHost();

  // When
  const result = JSON.parse(host.sandbox.PremiereAgent.insertSceneSplitSegments(JSON.stringify({
    path: "C:/media/source.mp4",
    segments: [
      { id: "late", startSeconds: 4, endSeconds: 6 },
      { id: "early", startSeconds: 1, endSeconds: 2.5 }
    ]
  })));

  // Then
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(host.placements.map((placement) => [placement.time, placement.sourceIn, placement.sourceOut]), [
    [10, 1, 2.5],
    [11.5, 4, 6]
  ]);
  assert.deepEqual(Array.from(result.data.results, (receipt) => receipt.id), ["early", "late"]);
});

test("scene split insertion uses empty video and audio tracks like Library", () => {
  // Given
  const host = loadHost();

  // When
  const result = JSON.parse(host.sandbox.PremiereAgent.insertSceneSplitSegments(JSON.stringify({
    path: "C:/media/source.mp4",
    segments: [
      { id: "first", startSeconds: 0, endSeconds: 2 },
      { id: "second", startSeconds: 2, endSeconds: 4 }
    ]
  })));

  // Then
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(host.placements.map((placement) => [placement.videoTrackIndex, placement.audioTrackIndex]), [
    [1, 1],
    [1, 1]
  ]);
  assert.equal(result.data.videoTrackIndex, 1);
  assert.equal(result.data.audioTrackIndex, 1);
});
