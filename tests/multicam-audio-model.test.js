const test = require("node:test");
const assert = require("node:assert/strict");

const audioModel = require("../client/multicam-audio-model.js");

function frame(start, rmsDb, voiceActive = true) {
  return {
    start,
    end: start + 0.1,
    rmsDb,
    voiceActive
  };
}

test("multicam audio ranking selects the strongest noise-normalized microphone", () => {
  // Given
  const analyses = [
    {
      speakerId: "host",
      speakerLabel: "진행자",
      videoTrackIndex: 0,
      audioTrackIndex: 0,
      frames: [frame(0, -25, false), frame(0.1, -20), frame(0.2, -20), frame(0.3, -20)]
    },
    {
      speakerId: "guest",
      speakerLabel: "게스트",
      videoTrackIndex: 1,
      audioTrackIndex: 1,
      frames: [frame(0, -55, false), frame(0.1, -35), frame(0.2, -35), frame(0.3, -35)]
    }
  ];

  // When
  const result = audioModel.buildSpeakerSegments(analyses, {
    dominanceMarginDb: 3,
    minSnrDb: 6,
    switchHoldSeconds: 0.1,
    minShotSeconds: 0.1
  });

  // Then
  assert.equal(result.segments.length, 1);
  assert.equal(result.segments[0].speakerId, "guest");
  assert.ok(result.segments[0].snrDb > 10);
});

test("multicam audio ranking ignores louder frames rejected by voice activity", () => {
  // Given
  const analyses = [
    {
      speakerId: "host",
      videoTrackIndex: 0,
      audioTrackIndex: 0,
      frames: [frame(0, -60, false), frame(0.1, -12, false), frame(0.2, -12, false)]
    },
    {
      speakerId: "guest",
      videoTrackIndex: 1,
      audioTrackIndex: 1,
      frames: [frame(0, -60, false), frame(0.1, -30), frame(0.2, -30)]
    }
  ];

  // When
  const result = audioModel.buildSpeakerSegments(analyses, {
    dominanceMarginDb: 3,
    minSnrDb: 6,
    switchHoldSeconds: 0.1,
    minShotSeconds: 0.1
  });

  // Then
  assert.equal(result.segments.length, 1);
  assert.equal(result.segments[0].speakerId, "guest");
});

test("multicam audio ranking suppresses a camera switch shorter than the minimum shot", () => {
  // Given
  const hostFrames = [frame(0, -60, false)];
  const guestFrames = [frame(0, -60, false)];
  for (let index = 1; index <= 30; index += 1) {
    const start = index / 10;
    const guestBurst = start >= 1 && start < 1.3;
    hostFrames.push(frame(start, guestBurst ? -38 : -20));
    guestFrames.push(frame(start, guestBurst ? -18 : -42));
  }

  // When
  const result = audioModel.buildSpeakerSegments([
    { speakerId: "host", videoTrackIndex: 0, audioTrackIndex: 0, frames: hostFrames },
    { speakerId: "guest", videoTrackIndex: 1, audioTrackIndex: 1, frames: guestFrames }
  ], {
    dominanceMarginDb: 3,
    minSnrDb: 6,
    switchHoldSeconds: 0.2,
    minShotSeconds: 0.8
  });

  // Then
  assert.deepEqual(result.segments.map((segment) => segment.speakerId), ["host"]);
});

test("multicam RMS parser preserves frame timestamps and finite decibels", () => {
  // Given
  const stderr = [
    "frame:0 pts:0 pts_time:0",
    "lavfi.astats.Overall.RMS_level=-inf",
    "frame:1 pts:1600 pts_time:0.1",
    "lavfi.astats.Overall.RMS_level=-21.75"
  ].join("\n");

  // When
  const frames = audioModel.parseRmsFrames(stderr, 0.1);

  // Then
  assert.deepEqual(frames, [
    { start: 0, end: 0.1, rmsDb: -120 },
    { start: 0.1, end: 0.2, rmsDb: -21.75 }
  ]);
});
