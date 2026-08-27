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
