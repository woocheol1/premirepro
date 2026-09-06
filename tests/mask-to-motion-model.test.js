const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../client/mask-to-motion-model.js");

const FRAME_TICKS = 8467200000;

test("Given tracked mask centers, When converted from the first sample, Then pixel Motion Position keys preserve the first-frame placement", function () {
  const result = model.buildPositionKeyframes({
    samples: [
      { ticks: 0, points: [[0.2, 0.5]] },
      { ticks: FRAME_TICKS, points: [[0.3, 0.6]] }
    ],
    referenceMode: "first",
    clipStartTicks: 100,
    basePosition: [320, 180],
    frameSize: [640, 360]
  });

  assert.deepEqual(result, {
    referenceTicks: 0,
    keyframes: [
      { ticks: 100, value: [320, 180] },
      { ticks: FRAME_TICKS + 100, value: [384, 216] }
    ]
  });
});

test("Given a playhead reference, When converted, Then the nearest mask sample is anchored to the current Motion Position", function () {
  const result = model.buildPositionKeyframes({
    samples: [
      { ticks: 0, points: [[0.2, 0.5]] },
      { ticks: FRAME_TICKS, points: [[0.3, 0.6]] },
      { ticks: FRAME_TICKS * 2, points: [[0.4, 0.7]] }
    ],
    referenceMode: "playhead",
    referenceTicks: FRAME_TICKS + 10,
    clipStartTicks: 0,
    basePosition: [400, 200],
    frameSize: [640, 360]
  });

  assert.equal(result.referenceTicks, FRAME_TICKS);
  assert.deepEqual(result.keyframes, [
    { ticks: 0, value: [336, 164] },
    { ticks: FRAME_TICKS, value: [400, 200] },
    { ticks: FRAME_TICKS * 2, value: [464, 236] }
  ]);
});

test("Given unsorted duplicate samples, When converted, Then timeline keys are ordered and the last sample at a tick wins", function () {
  const result = model.buildPositionKeyframes({
    samples: [
      { ticks: FRAME_TICKS, points: [[0.3, 0.5]] },
      { ticks: 0, points: [[0.2, 0.5]] },
      { ticks: FRAME_TICKS, points: [[0.4, 0.5]] }
    ],
    referenceMode: "first",
    clipStartTicks: 0,
    basePosition: [320, 180],
    frameSize: [640, 360]
  });

  assert.deepEqual(result.keyframes, [
    { ticks: 0, value: [320, 180] },
    { ticks: FRAME_TICKS, value: [448, 180] }
  ]);
});

test("Given a normalized Motion property, When converted, Then normalized mask deltas are preserved", function () {
  const result = model.buildPositionKeyframes({
    samples: [
      { ticks: 0, points: [[0.2, 0.5]] },
      { ticks: FRAME_TICKS, points: [[0.3, 0.6]] }
    ],
    referenceMode: "first",
    coordinateSpace: "normalized",
    clipStartTicks: 0,
    basePosition: [0.5, 0.5],
    frameSize: [640, 360]
  });

  assert.deepEqual(result.keyframes, [
    { ticks: 0, value: [0.5, 0.5] },
    { ticks: FRAME_TICKS, value: [0.6, 0.6] }
  ]);
});

test("Given invalid conversion boundaries, When converted, Then MASK_CONVERSION_INVALID is returned", function () {
  assert.throws(
    function () {
      model.buildPositionKeyframes({ samples: [], basePosition: [320, 180], frameSize: [640, 360] });
    },
    function (error) { return error && error.code === "MASK_CONVERSION_INVALID"; }
  );
});

test("Given similarity tracking, When all applied items are enabled, Then Position Scale and Rotation tracks share the mask timeline", function () {
  const result = model.buildMotionTracks({
    samples: [
      { ticks: 0, center: [0.2, 0.5], scale: [1, 1], rotation: 0, corners: [] },
      { ticks: FRAME_TICKS, center: [0.3, 0.6], scale: [1.21, 1.21], rotation: 30, corners: [] }
    ],
    referenceMode: "first",
    clipStartTicks: 100,
    frameSize: [640, 360],
    coordinateSpace: "pixels",
    baseValues: { position: [320, 180], scale: 100, rotation: 5 },
    appliedItems: { position: true, scale: true, rotation: true }
  });

  assert.equal(result.referenceTicks, 0);
  assert.deepEqual(result.tracks.position, [
    { ticks: 100, value: [320, 180] },
    { ticks: FRAME_TICKS + 100, value: [384, 216] }
  ]);
  assert.deepEqual(result.tracks.scale, [
    { ticks: 100, value: 100 },
    { ticks: FRAME_TICKS + 100, value: 121 }
  ]);
  assert.deepEqual(result.tracks.rotation, [
    { ticks: 100, value: 5 },
    { ticks: FRAME_TICKS + 100, value: 35 }
  ]);
});

test("Given reverse stabilization, When similarity motion is inverted, Then translation rotation and scale use the inverse transform", function () {
  const result = model.buildMotionTracks({
    samples: [
      { ticks: 0, center: [0.2, 0.5], scale: [1, 1], rotation: 0, corners: [] },
      { ticks: FRAME_TICKS, center: [0.3, 0.5], scale: [2, 2], rotation: 90, corners: [] }
    ],
    referenceMode: "first",
    reverse: true,
    clipStartTicks: 0,
    frameSize: [100, 100],
    coordinateSpace: "pixels",
    baseValues: { position: [50, 50], scale: 100, rotation: 0 },
    appliedItems: { position: true, scale: true, rotation: true }
  });

  assert.deepEqual(result.tracks.position[1], { ticks: FRAME_TICKS, value: [50, 55] });
  assert.deepEqual(result.tracks.scale[1], { ticks: FRAME_TICKS, value: 50 });
  assert.deepEqual(result.tracks.rotation[1], { ticks: FRAME_TICKS, value: -90 });
});

test("Given perspective corners, When converted to Corner Pin, Then the reference-aligned target corners follow the homography", function () {
  const reference = [[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8]];
  const current = [[0.1, 0.3], [0.9, 0.2], [0.7, 0.9], [0.2, 0.7]];
  const result = model.buildMotionTracks({
    samples: [
      { ticks: 0, center: [0.5, 0.5], scale: [1, 1], rotation: 0, corners: reference },
      { ticks: FRAME_TICKS, center: [0.475, 0.525], scale: [1, 1], rotation: 0, corners: current }
    ],
    referenceMode: "first",
    clipStartTicks: 0,
    frameSize: [1000, 1000],
    coordinateSpace: "pixels",
    baseValues: { corners: reference.map(function (point) { return [point[0] * 1000, point[1] * 1000]; }) },
    appliedItems: { cornerPin: true }
  });

  assert.deepEqual(result.tracks.cornerPin[0].value, [[200, 200], [800, 200], [800, 800], [200, 800]]);
  assert.deepEqual(result.tracks.cornerPin[1].value, [[100, 300], [900, 200], [700, 900], [200, 700]]);
});

test("Given a selected subset, When motion tracks are built, Then only requested properties are emitted", function () {
  const result = model.buildMotionTracks({
    samples: [{ ticks: 0, center: [0.5, 0.5], scale: [1, 1], rotation: 0, corners: [] }],
    clipStartTicks: 0,
    frameSize: [640, 360],
    baseValues: { position: [320, 180], scale: 100, rotation: 0 },
    appliedItems: { scale: true }
  });

  assert.deepEqual(Object.keys(result.tracks), ["scale"]);
});

test("Given only constant converted values, When motion is checked, Then the false-success track is rejected", function () {
  const tracks = {
    position: [
      { ticks: 0, value: [120, 180] },
      { ticks: FRAME_TICKS, value: [120, 180] }
    ],
    scale: [
      { ticks: 0, value: 20 },
      { ticks: FRAME_TICKS, value: 20 }
    ]
  };

  assert.equal(model.motionTracksVary(tracks), false);
  tracks.position[1].value = [220, 180];
  assert.equal(model.motionTracksVary(tracks), true);
});
