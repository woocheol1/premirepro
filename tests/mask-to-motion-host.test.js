const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const hostSource = fs.readFileSync(path.join(root, "host", "index.jsx"), "utf8");
const TICKS_PER_SECOND = 254016000000;

function TimeMock() {
  this.seconds = 0;
  this._ticks = "0";
}

Object.defineProperty(TimeMock.prototype, "ticks", {
  get() { return this._ticks; },
  set(value) {
    this._ticks = String(value);
    this.seconds = Number(value) / TICKS_PER_SECOND;
  }
});

function createHost() {
  const written = [];
  const removed = [];
  const interpolated = [];
  const keys = [{ seconds: 0.5 }, { seconds: 1.5 }, { seconds: 5 }];
  const position = {
    displayName: "Position",
    name: "Position",
    matchName: "ADBE Position",
    getValue() { return [320, 180]; },
    getValueAtTime(time) { return time.seconds <= 1 ? [320, 180] : [330, 190]; },
    isTimeVarying() { return true; },
    setTimeVarying() {},
    getKeys() { return keys.slice(); },
    removeKey(time) {
      removed.push(time.seconds);
      const index = keys.findIndex((key) => key.seconds === time.seconds);
      if (index >= 0) keys.splice(index, 1);
    },
    addKey(time) {
      if (!keys.some((key) => key.seconds === time.seconds)) keys.push({ seconds: time.seconds });
    },
    setValueAtKey(time, value) { written.push({ seconds: time.seconds, value: Array.from(value) }); },
    setInterpolationTypeAtKey(time, interpolation) { interpolated.push({ seconds: time.seconds, interpolation }); }
  };
  const motion = {
    displayName: "Motion",
    name: "Motion",
    matchName: "ADBE Motion",
    properties: [position]
  };
  const clip = {
    name: "moving-square.mp4",
    mediaType: "Video",
    start: { seconds: 1 },
    end: { seconds: 4 },
    projectItem: { nodeId: "master-fixture" },
    components: [motion],
    isSelected() { return true; }
  };
  const sequence = {
    name: "Mask Motion Sequence",
    sequenceID: "sequence-fixture",
    videoTracks: [{ clips: [clip] }],
    audioTracks: [],
    getSelection() { return [clip]; },
    getPlayerPosition() { return { seconds: 2 }; },
    getSettings() {
      return { videoFrameWidth: 640, videoFrameHeight: 360, videoFrameRate: { seconds: 1 / 30 } };
    }
  };
  const sandbox = {
    app: { project: { activeSequence: sequence, path: "C:\\Projects\\mask-motion.prproj" } },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: TimeMock
  };
  vm.runInNewContext(hostSource, sandbox);
  return { agent: sandbox.PremiereAgent, written, removed, interpolated };
}

test("Mask To Motion host exposes inspect and apply bridge methods", function () {
  assert.match(hostSource, /function inspectMaskToMotionTarget\(/);
  assert.match(hostSource, /function applyMaskToMotionPosition\(/);
  assert.match(hostSource, /inspectMaskToMotionTarget:\s*function/);
  assert.match(hostSource, /applyMaskToMotionPosition:\s*function/);
});

test("Given a selected clip, When inspected, Then the saved project link and intrinsic Motion position are returned", function () {
  const host = createHost();
  const response = JSON.parse(host.agent.inspectMaskToMotionTarget());

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(response.data, {
    type: "inspectMaskToMotionTarget",
    clipName: "moving-square.mp4",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "master-fixture",
    clipStartTicks: TICKS_PER_SECOND,
    clipEndTicks: TICKS_PER_SECOND * 4,
    playheadTicks: TICKS_PER_SECOND * 2,
    projectPath: "C:\\Projects\\mask-motion.prproj",
    sequenceName: "Mask Motion Sequence",
    sequenceID: "sequence-fixture",
    frameWidth: 640,
    frameHeight: 360,
    positionSpace: "pixels",
    positionAtStart: [320, 180],
    positionAtPlayhead: [330, 190]
  });
});

test("Given extracted keys, When applied, Then intrinsic Motion Position is keyed and outside keys are preserved", function () {
  const host = createHost();
  const response = JSON.parse(host.agent.applyMaskToMotionPosition(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "master-fixture",
    keyframes: [
      { ticks: TICKS_PER_SECOND, value: [320, 180] },
      { ticks: TICKS_PER_SECOND * 2, value: [384, 216] }
    ]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.keyframeCount, 2);
  assert.equal(response.data.removedKeyframeCount, 1);
  assert.equal(response.data.preservedKeyframeCount, 2);
  assert.deepEqual(host.removed, [1.5]);
  assert.deepEqual(host.written, [
    { seconds: 1, value: [320, 180] },
    { seconds: 2, value: [384, 216] }
  ]);
  assert.deepEqual(host.interpolated, [
    { seconds: 1, interpolation: 0 },
    { seconds: 2, interpolation: 0 }
  ]);
});
