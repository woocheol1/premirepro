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
  let saveCount = 0;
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
    app: { project: {
      activeSequence: sequence,
      path: "C:\\Projects\\mask-motion.prproj",
      save() { saveCount += 1; return true; }
    } },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: TimeMock
  };
  vm.runInNewContext(hostSource, sandbox);
  return {
    agent: sandbox.PremiereAgent,
    written,
    removed,
    interpolated,
    get saveCount() { return saveCount; }
  };
}

function createFullHost(options = {}) {
  const writes = {};
  const keys = {};
  const keyInputKinds = {};
  const selectionWrites = [];
  function property(name, value) {
    writes[name] = [];
    keys[name] = [];
    keyInputKinds[name] = [];
    let timeVarying = false;
    return {
      displayName: name,
      name,
      matchName: "ADBE " + name,
      getValue() { return value; },
      getValueAtTime() { return value; },
      areKeyframesSupported() { return true; },
      isTimeVarying() { return timeVarying; },
      setTimeVarying(nextValue) {
        timeVarying = Boolean(nextValue);
        return options.timeVaryingResult === undefined ? 0 : options.timeVaryingResult;
      },
      getKeys() { return keys[name].map((seconds) => ({ seconds })); },
      removeKey(time) {
        const seconds = typeof time === "number" ? time : time.seconds;
        const index = keys[name].indexOf(seconds);
        if (index >= 0) keys[name].splice(index, 1);
        return 0;
      },
      addKey(time) {
        const isNumericSeconds = typeof time === "number";
        const seconds = isNumericSeconds ? time : time.seconds;
        keyInputKinds[name].push(isNumericSeconds ? "seconds" : "time");
        if (options.rejectTimeObjectKeys && !isNumericSeconds) throw new Error("Unknown error");
        if (!options.dropAddedKeys && !keys[name].includes(seconds)) keys[name].push(seconds);
        return 0;
      },
      setValueAtKey(time, nextValue) {
        const seconds = typeof time === "number" ? time : time.seconds;
        writes[name].push({ seconds, value: Array.isArray(nextValue) ? Array.from(nextValue) : nextValue });
        return 0;
      },
      setInterpolationTypeAtKey() { return 0; }
    };
  }
  const motion = {
    displayName: "Motion",
    name: "Motion",
    matchName: "ADBE Motion",
    properties: [property("Position", options.motionPosition || [320, 180]), property("Scale", 100), property("Rotation", 5)]
  };
  const transformProperties = options.realTransformProperties
    ? [
        property("Transform Position", [0.5, 0.5]),
        property("Transform Scale Height", 100),
        property("Transform Scale Width", 100),
        property("Transform Rotation", 5),
        property("Shutter Angle", 180)
      ]
    : [property("Transform Position", [320, 180]), property("Transform Scale", 100), property("Transform Rotation", 5), property("Shutter Angle", 180)];
  const transform = {
    displayName: "Transform",
    name: "Transform",
    matchName: "AE.ADBE Geometry",
    properties: transformProperties
  };
  const cornerPin = {
    displayName: "Corner Pin",
    name: "Corner Pin",
    matchName: "ADBE Corner Pin",
    properties: [
      property("Upper Left", [0, 0]),
      property("Upper Right", [640, 0]),
      property("Lower Right", [640, 360]),
      property("Lower Left", [0, 360])
    ]
  };
  const components = [motion];
  if (options.transform !== false) components.push(transform);
  if (options.cornerPin !== false) components.push(cornerPin);
  const clip = {
    name: options.targetName || "target-graphic",
    mediaType: "Video",
    start: { seconds: options.targetStart === undefined ? 1 : options.targetStart },
    end: { seconds: options.targetEnd === undefined ? 4 : options.targetEnd },
    inPoint: { seconds: options.targetInPoint === undefined ? 0 : options.targetInPoint },
    projectItem: { nodeId: "target-fixture" },
    components,
    isSelected() { return true; },
    setSelected(selected, updateUI) {
      selectionWrites.push({ selected, updateUI });
      return 0;
    }
  };
  const underPlayheadClip = {
    name: "unselected-under-playhead",
    mediaType: "Video",
    start: { seconds: 1 },
    end: { seconds: 4 },
    projectItem: { nodeId: "fallback-fixture" },
    components: [motion],
    isSelected() { return false; }
  };
  const sequence = {
    name: options.sequenceName || "Mask Motion Sequence",
    sequenceID: options.sequenceID || "sequence-fixture",
    videoTracks: options.includeUnderPlayhead ? [{ clips: [clip] }, { clips: [underPlayheadClip] }] : [{ clips: [clip] }],
    audioTracks: [],
    getSelection() { return [clip]; },
    getPlayerPosition() { return { seconds: options.playheadSeconds === undefined ? 2 : options.playheadSeconds }; },
    getSettings() {
      return { videoFrameWidth: 640, videoFrameHeight: 360, videoFrameRate: { seconds: 1 / 30 } };
    }
  };
  const staleClip = {
    name: "stale-sequence-clip",
    mediaType: "Video",
    start: { seconds: 1 },
    end: { seconds: 4 },
    projectItem: { nodeId: "stale-fixture" },
    components,
    isSelected() { return true; }
  };
  const staleSequence = {
    name: "Previous Sequence",
    sequenceID: "previous-sequence",
    videoTracks: [{ clips: [staleClip] }],
    audioTracks: [],
    getSelection() { return [staleClip]; },
    getPlayerPosition() { return { seconds: 2 }; },
    getSettings() {
      return { videoFrameWidth: 640, videoFrameHeight: 360, videoFrameRate: { seconds: 1 / 30 } };
    }
  };
  const activeSequence = options.focusedTimelineMismatch ? staleSequence : sequence;
  const qeClip = {
    type: "Clip",
    start: clip.start,
    end: clip.end,
    addVideoEffect() {
      if (!components.includes(transform)) components.push(transform);
      return true;
    }
  };
  const qeSequence = {
    sequenceID: sequence.sequenceID,
    name: sequence.name,
    numVideoTracks: 1,
    getVideoTrackAt() {
      return {
        numItems: 1,
        getItemAt() { return qeClip; }
      };
    }
  };
  const sandbox = {
    app: {
      enableQE() {},
      project: {
        activeSequence,
        sequences: options.focusedTimelineMismatch ? [staleSequence, sequence] : [sequence],
        path: "C:\\Projects\\mask-motion.prproj"
      }
    },
    qe: {
      project: {
        getActiveSequence() {
          return qeSequence;
        },
        getVideoEffectByName(name) {
          return /transform|변형|トランスフォーム/i.test(String(name)) ? { name } : null;
        }
      }
    },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: TimeMock
  };
  vm.runInNewContext(hostSource, sandbox);
  return { agent: sandbox.PremiereAgent, writes, keys, keyInputKinds, selectionWrites };
}

test("Mask To Motion host exposes inspect and apply bridge methods", function () {
  assert.match(hostSource, /function inspectMaskToMotionTarget\(/);
  assert.match(hostSource, /function applyMaskToMotionPosition\(/);
  assert.match(hostSource, /inspectMaskToMotionTarget:\s*function/);
  assert.match(hostSource, /applyMaskToMotionPosition:\s*function/);
  assert.match(hostSource, /function applyMaskToMotion\(/);
  assert.match(hostSource, /applyMaskToMotion:\s*function/);
  assert.match(hostSource, /function setMaskToMotionTargetSelection\(/);
  assert.match(hostSource, /setMaskToMotionTargetSelection:\s*function/);
  assert.match(hostSource, /function saveMaskToMotionProject\(/);
  assert.match(hostSource, /saveMaskToMotionProject:\s*function/);
});

test("Given a saved Premiere project, When Mask To Motion confirms import, Then the host saves before returning the project path", function () {
  const host = createHost();
  const response = JSON.parse(host.agent.saveMaskToMotionProject());

  assert.equal(response.ok, true, response.error);
  assert.equal(host.saveCount, 1);
  assert.deepEqual(response.data, {
    type: "saveMaskToMotionProject",
    projectPath: "C:\\Projects\\mask-motion.prproj"
  });
});

test("Given a selected clip, When inspected, Then the saved project link and intrinsic Motion position are returned", function () {
  const host = createHost();
  const response = JSON.parse(host.agent.inspectMaskToMotionTarget());

  assert.equal(response.ok, true, response.error);
  assert.deepEqual({
    type: response.data.type,
    clipName: response.data.clipName,
    trackIndex: response.data.trackIndex,
    clipIndex: response.data.clipIndex,
    nodeId: response.data.nodeId,
    clipStartTicks: response.data.clipStartTicks,
    clipEndTicks: response.data.clipEndTicks,
    playheadTicks: response.data.playheadTicks,
    projectPath: response.data.projectPath,
    sequenceName: response.data.sequenceName,
    sequenceID: response.data.sequenceID,
    frameWidth: response.data.frameWidth,
    frameHeight: response.data.frameHeight,
    positionSpace: response.data.positionSpace,
    positionAtStart: response.data.positionAtStart,
    positionAtPlayhead: response.data.positionAtPlayhead
  }, {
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

test("Given a separately selected target, When inspected, Then Motion Transform and Corner Pin base values are returned", function () {
  const host = createFullHost();
  const response = JSON.parse(host.agent.inspectMaskToMotionTarget());

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(response.data.motion, {
    positionSpace: "pixels",
    positionAtStart: [320, 180],
    positionAtPlayhead: [320, 180],
    scaleAtStart: 100,
    scaleAtPlayhead: 100,
    rotationAtStart: 5,
    rotationAtPlayhead: 5
  });
  assert.equal(response.data.transform.available, true);
  assert.deepEqual(response.data.transform.positionAtStart, [320, 180]);
  assert.equal(response.data.cornerPin.available, true);
  assert.deepEqual(response.data.cornerPin.cornersAtStart, [[0, 0], [640, 0], [640, 360], [0, 360]]);
});

test("Given one selected target outside the playhead, When inspected, Then selection wins over an unselected clip under the playhead", function () {
  const host = createFullHost({
    targetName: "selected-distant-target",
    targetStart: 10,
    targetEnd: 13,
    playheadSeconds: 2,
    includeUnderPlayhead: true
  });
  const response = JSON.parse(host.agent.inspectMaskToMotionTarget());

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.clipName, "selected-distant-target");
  assert.equal(response.data.trackIndex, 0);
  assert.equal(response.data.nodeId, "target-fixture");
});

test("Given an imported source locator, When stabilization inspects it, Then explicit track and clip indexes override current selection", function () {
  const host = createFullHost({ includeUnderPlayhead: true });
  const response = JSON.parse(host.agent.inspectMaskToMotionTarget(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 1,
    clipIndex: 0,
    nodeId: "fallback-fixture"
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.clipName, "unselected-under-playhead");
  assert.equal(response.data.trackIndex, 1);
  assert.equal(response.data.clipIndex, 0);
  assert.equal(response.data.nodeId, "fallback-fixture");
});

test("Given an imported source, When layer attachment targets are listed, Then overlapping non-source video clips are returned", function () {
  const host = createFullHost({ includeUnderPlayhead: true });
  const response = JSON.parse(host.agent.listMaskToMotionLayerTargets(JSON.stringify({
    sequenceID: "sequence-fixture",
    sourceTrackIndex: 0,
    sourceClipIndex: 0,
    sourceNodeId: "target-fixture",
    rangeStartTicks: TICKS_PER_SECOND,
    rangeEndTicks: TICKS_PER_SECOND * 4
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(response.data.targets.map((target) => ({
    clipName: target.clipName,
    trackIndex: target.trackIndex,
    clipIndex: target.clipIndex,
    nodeId: target.nodeId
  })), [{
    clipName: "unselected-under-playhead",
    trackIndex: 1,
    clipIndex: 0,
    nodeId: "fallback-fixture"
  }]);
});

test("Given a newly focused timeline while project.activeSequence is stale, Mask To Motion inspects and writes the selected clip in the focused sequence", function () {
  const host = createFullHost({
    focusedTimelineMismatch: true,
    sequenceName: "Newly Focused Sequence",
    sequenceID: "newly-focused-sequence"
  });
  const inspected = JSON.parse(host.agent.inspectMaskToMotionTarget());

  assert.equal(inspected.ok, true, inspected.error);
  assert.equal(inspected.data.sequenceID, "newly-focused-sequence");
  assert.equal(inspected.data.sequenceName, "Newly Focused Sequence");
  assert.equal(inspected.data.clipName, "target-graphic");

  const applied = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "newly-focused-sequence",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "motion",
    tracks: {
      position: [
        { ticks: TICKS_PER_SECOND, value: [320, 180] },
        { ticks: TICKS_PER_SECOND * 2, value: [360, 200] }
      ]
    }
  })));

  assert.equal(applied.ok, true, applied.error);
  assert.equal(applied.data.clipName, "target-graphic");
  assert.equal(host.writes.Position.length, 2);
});

test("Given no Transform effect and an offset intrinsic Motion, When inspected, Then a future Transform starts at frame center", function () {
  const host = createFullHost({ transform: false, motionPosition: [100, 80] });
  const response = JSON.parse(host.agent.inspectMaskToMotionTarget());

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(response.data.motion.positionAtStart, [100, 80]);
  assert.deepEqual(response.data.transform, {
    available: false,
    positionSpace: "pixels",
    positionAtStart: [320, 180],
    positionAtPlayhead: [320, 180],
    scaleAtStart: 100,
    scaleAtPlayhead: 100,
    rotationAtStart: 0,
    rotationAtPlayhead: 0
  });
});

test("Given source motion from another clip, When Motion output is applied, Then the selected target receives Position Scale and Rotation", function () {
  const host = createFullHost();
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sourceNodeId: "source-fixture",
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "motion",
    tracks: {
      position: [{ ticks: TICKS_PER_SECOND, value: [320, 180] }, { ticks: TICKS_PER_SECOND * 2, value: [384, 216] }],
      scale: [{ ticks: TICKS_PER_SECOND, value: 100 }, { ticks: TICKS_PER_SECOND * 2, value: 121 }],
      rotation: [{ ticks: TICKS_PER_SECOND, value: 5 }, { ticks: TICKS_PER_SECOND * 2, value: 35 }]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.outputMode, "motion");
  assert.deepEqual(host.writes.Position, [{ seconds: 0, value: [320, 180] }, { seconds: 1, value: [384, 216] }]);
  assert.deepEqual(host.writes.Scale, [{ seconds: 0, value: 100 }, { seconds: 1, value: 121 }]);
  assert.deepEqual(host.writes.Rotation, [{ seconds: 0, value: 5 }, { seconds: 1, value: 35 }]);
});

test("Given Premiere rejects Time objects for Motion keys, When motion is applied, Then numeric-second inputs persist every key before success", function () {
  const host = createFullHost({ rejectTimeObjectKeys: true });
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "motion",
    tracks: {
      position: [{ ticks: TICKS_PER_SECOND, value: [320, 180] }, { ticks: TICKS_PER_SECOND * 2, value: [384, 216] }]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(host.keys.Position, [0, 1]);
  assert.deepEqual(host.keyInputKinds.Position, ["seconds", "seconds"]);
  assert.equal(response.data.keyframeCount, 2);
});

test("Given a target with a nonzero media In Point, When Motion keys are applied, Then component times start at the target In Point", function () {
  const host = createFullHost({ targetStart: 1, targetInPoint: 100 });
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "motion",
    tracks: {
      position: [{ ticks: TICKS_PER_SECOND, value: [320, 180] }, { ticks: TICKS_PER_SECOND * 2, value: [384, 216] }]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(host.keys.Position, [100, 101]);
  assert.deepEqual(host.writes.Position, [
    { seconds: 100, value: [320, 180] },
    { seconds: 101, value: [384, 216] }
  ]);
});

test("Given Premiere accepts writes but persists no Motion keys, When motion is applied, Then the host rejects false success", function () {
  const host = createFullHost({ dropAddedKeys: true });
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "motion",
    tracks: {
      position: [{ ticks: TICKS_PER_SECOND, value: [320, 180] }, { ticks: TICKS_PER_SECOND * 2, value: [384, 216] }]
    }
  })));

  assert.equal(response.ok, false);
  assert.match(response.error, /키프레임/);
  assert.deepEqual(host.keys.Position, []);
});

test("Given Premiere returns true after enabling Motion keyframes, When motion is applied, Then the enabled state is accepted", function () {
  const host = createFullHost({ timeVaryingResult: true });
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "motion",
    tracks: {
      position: [{ ticks: TICKS_PER_SECOND, value: [320, 180] }, { ticks: TICKS_PER_SECOND * 2, value: [384, 216] }]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(host.keys.Position, [0, 1]);
});

test("Given persisted Motion keys, When conversion finishes, Then selection refresh is left to a separate host transaction", function () {
  const host = createFullHost();
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "motion",
    tracks: {
      position: [{ ticks: TICKS_PER_SECOND, value: [320, 180] }, { ticks: TICKS_PER_SECOND * 2, value: [384, 216] }]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(host.selectionWrites, []);
});

test("Given a converted target, When separate selection transactions run, Then Premiere receives an observable deselect and reselect", function () {
  const host = createFullHost();
  const target = {
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture"
  };
  const deselected = JSON.parse(host.agent.setMaskToMotionTargetSelection(JSON.stringify({ ...target, selected: false })));
  const reselected = JSON.parse(host.agent.setMaskToMotionTargetSelection(JSON.stringify({ ...target, selected: true })));

  assert.equal(deselected.ok, true, deselected.error);
  assert.equal(reselected.ok, true, reselected.error);
  assert.deepEqual(host.selectionWrites, [
    { selected: 0, updateUI: 1 },
    { selected: 1, updateUI: 1 }
  ]);
});

test("Given Transform output, When applied, Then Transform properties receive the selected tracks", function () {
  const host = createFullHost();
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "transform",
    tracks: {
      position: [{ ticks: TICKS_PER_SECOND, value: [300, 170] }],
      scale: [{ ticks: TICKS_PER_SECOND, value: 90 }],
      rotation: [{ ticks: TICKS_PER_SECOND, value: -10 }]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.outputMode, "transform");
  assert.deepEqual(host.writes["Transform Position"], [{ seconds: 0, value: [300, 170] }]);
  assert.deepEqual(host.writes["Transform Scale"], [{ seconds: 0, value: 90 }]);
  assert.deepEqual(host.writes["Transform Rotation"], [{ seconds: 0, value: -10 }]);
});

test("Given a target without Transform, When Transform inspection is requested, Then the effect exists before its normalized snapshot is returned", function () {
  const host = createFullHost({ transform: false, realTransformProperties: true });
  const response = JSON.parse(host.agent.inspectMaskToMotionTarget(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    ensureTransform: true
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.transform.available, true);
  assert.equal(response.data.transform.added, true);
  assert.equal(response.data.transform.positionSpace, "normalized");
  assert.deepEqual(response.data.transform.positionAtStart, [0.5, 0.5]);
});

test("Given Premiere Transform has separate height and width scale parameters, When scale motion is applied, Then both axes receive identical keys", function () {
  const host = createFullHost({ realTransformProperties: true });
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "transform",
    tracks: {
      scale: [
        { ticks: TICKS_PER_SECOND, value: 90 },
        { ticks: TICKS_PER_SECOND * 2, value: 110 }
      ]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(host.writes["Transform Scale Height"], [{ seconds: 0, value: 90 }, { seconds: 1, value: 110 }]);
  assert.deepEqual(host.writes["Transform Scale Width"], [{ seconds: 0, value: 90 }, { seconds: 1, value: 110 }]);
});

test("Given perspective output, When applied, Then four Corner Pin properties receive their own tracks", function () {
  const host = createFullHost();
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "cornerPin",
    tracks: {
      cornerPin: [{ ticks: TICKS_PER_SECOND, value: [[10, 20], [620, 10], [610, 350], [20, 340]] }]
    }
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(host.writes["Upper Left"], [{ seconds: 0, value: [10, 20] }]);
  assert.deepEqual(host.writes["Upper Right"], [{ seconds: 0, value: [620, 10] }]);
  assert.deepEqual(host.writes["Lower Right"], [{ seconds: 0, value: [610, 350] }]);
  assert.deepEqual(host.writes["Lower Left"], [{ seconds: 0, value: [20, 340] }]);
});

test("Given no Corner Pin effect, When perspective output is requested, Then a clear effect warning is returned", function () {
  const host = createFullHost({ cornerPin: false });
  const response = JSON.parse(host.agent.applyMaskToMotion(JSON.stringify({
    sequenceID: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0,
    nodeId: "target-fixture",
    outputMode: "cornerPin",
    tracks: { cornerPin: [{ ticks: TICKS_PER_SECOND, value: [[0, 0], [640, 0], [640, 360], [0, 360]] }] }
  })));

  assert.equal(response.ok, false);
  assert.match(response.error, /Corner Pin/);
});
