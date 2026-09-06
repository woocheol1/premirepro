const test = require("node:test");
const assert = require("node:assert/strict");

const multicamModel = require("../client/multicam-model.js");

test("multicam model keeps speaker labels separate from track mappings", () => {
  const context = {
    sequenceKey: "id:seq-1",
    sequenceID: "seq-1",
    sequenceName: "Interview",
    sequenceEnd: 120,
    videoTracks: { count: 3 },
    audioTracks: { count: 3 }
  };
  const mappings = multicamModel.normalizeSpeakerMappings([
    { speakerId: "host", speakerLabel: "진행자", videoTrackIndex: 0, audioTrackIndex: 1 },
    { speakerLabel: "게스트", videoTrackIndex: "V2", audioTrackIndex: "A3" }
  ], context);

  assert.deepEqual(mappings, [
    { speakerId: "host", speakerLabel: "진행자", videoTrackIndex: 0, audioTrackIndex: 1, enabled: true },
    { speakerId: "speaker-2", speakerLabel: "게스트", videoTrackIndex: 1, audioTrackIndex: 2, enabled: true }
  ]);
});

test("multicam analyze payload records review-first workflow and GPU-only diarization requirements", () => {
  const payload = multicamModel.buildAnalyzePayload({
    context: {
      sequenceKey: "id:seq-2",
      sequenceName: "Podcast",
      sequenceEnd: 300,
      videoTracks: { count: 2 },
      audioTracks: { count: 2 }
    },
    rangeMode: "inOut",
    sourceMode: "diarization",
    speakerMappings: [
      { speakerLabel: "화자 1", videoTrackIndex: 0, audioTrackIndex: 0 }
    ]
  });

  assert.equal(payload.type, "analyzeMulticamSpeakers");
  assert.equal(payload.sequenceKey, "id:seq-2");
  assert.equal(payload.applyImmediately, false);
  assert.equal(payload.reviewRequired, true);
  assert.equal(payload.gpuOnly, true);
  assert.equal(payload.sourceMode, "diarization");
  assert.equal(payload.requireDiarization, true);
  assert.equal(payload.speakerMappings[0].speakerLabel, "화자 1");
  assert.deepEqual(payload.range, { mode: "inOut" });
});

test("multicam analyze payload preserves host-resolved range modes", () => {
  // Given
  const context = {
    sequenceKey: "id:range-seq",
    sequenceEnd: 120,
    videoTracks: { count: 1 },
    audioTracks: { count: 1 }
  };
  const speakerMappings = [{ videoTrackIndex: 0, audioTrackIndex: 0 }];

  // When
  const full = multicamModel.buildAnalyzePayload({ context, rangeMode: "full", speakerMappings });
  const inOut = multicamModel.buildAnalyzePayload({ context, rangeMode: "inOut", speakerMappings });
  const selection = multicamModel.buildAnalyzePayload({ context, rangeMode: "selection", speakerMappings });

  // Then
  assert.deepEqual(full.range, { mode: "full", start: 0, end: 120 });
  assert.deepEqual(inOut.range, { mode: "inOut" });
  assert.deepEqual(selection.range, { mode: "selection" });
});

test("multicam refresh reconciles speaker mappings by active sequence and audio tracks", () => {
  const previousContext = {
    sequenceKey: "id:seq-1",
    sequenceName: "Interview",
    sequenceEnd: 120,
    videoTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] },
    audioTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] }
  };
  const refreshedSameSequence = {
    sequenceKey: "id:seq-1",
    sequenceName: "Interview",
    sequenceEnd: 120,
    videoTracks: { count: 3, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }] },
    audioTracks: { count: 3, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }] }
  };
  const refreshedOtherSequence = {
    sequenceKey: "id:seq-2",
    sequenceName: "Second timeline",
    sequenceEnd: 90,
    videoTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] },
    audioTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] }
  };
  const existing = [
    { speakerId: "host", speakerLabel: "Host", videoTrackIndex: 0, audioTrackIndex: 0 },
    { speakerId: "guest", speakerLabel: "Guest", videoTrackIndex: 1, audioTrackIndex: 1 }
  ];

  const preserved = multicamModel.reconcileSpeakerMappingsForContext(existing, previousContext, refreshedSameSequence);
  assert.deepEqual(preserved.slice(0, 2), [
    { speakerId: "host", speakerLabel: "Host", videoTrackIndex: 0, audioTrackIndex: 0, enabled: true },
    { speakerId: "guest", speakerLabel: "Guest", videoTrackIndex: 1, audioTrackIndex: 1, enabled: true }
  ]);
  assert.equal(preserved.length, 2);

  const reset = multicamModel.reconcileSpeakerMappingsForContext(existing, previousContext, refreshedOtherSequence);
  assert.equal(reset.length, 2);
  assert.notEqual(reset[0].speakerId, "host");
  assert.equal(reset[0].audioTrackIndex, 0);
  assert.equal(reset[1].audioTrackIndex, 1);
});

test("multicam mappings are capped to usable audio video track pairs", () => {
  const context = {
    sequenceKey: "id:seq-usable-pairs",
    sequenceName: "Two camera timeline",
    sequenceEnd: 90,
    videoTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] },
    audioTracks: { count: 3, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }] }
  };

  const mappings = multicamModel.reconcileSpeakerMappingsForContext([], null, context);

  assert.equal(mappings.length, 2);
  assert.deepEqual(mappings.map((mapping) => [mapping.videoTrackIndex, mapping.audioTrackIndex]), [
    [0, 0],
    [1, 1]
  ]);
});

test("multicam recognition shows only two default speakers until another is added", () => {
  const context = {
    sequenceKey: "id:seq-five-tracks",
    sequenceName: "Five camera timeline",
    sequenceEnd: 90,
    videoTracks: { count: 5, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }, { index: 3 }, { index: 4 }] },
    audioTracks: { count: 5, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }, { index: 3 }, { index: 4 }] }
  };

  const defaults = multicamModel.reconcileSpeakerMappingsForContext([], null, context);
  const added = multicamModel.nextSpeakerMappingForContext(defaults, context);

  assert.equal(defaults.length, 2);
  assert.deepEqual(defaults.map((mapping) => [mapping.videoTrackIndex, mapping.audioTrackIndex]), [[0, 0], [1, 1]]);
  assert.deepEqual(added, {
    speakerId: "speaker-3",
    speakerLabel: "\uD654\uC790 3",
    videoTrackIndex: 2,
    audioTrackIndex: 2,
    enabled: true
  });
});

test("multicam refresh drops stale mappings outside current sequence tracks", () => {
  const previousContext = {
    sequenceKey: "id:seq-stale",
    sequenceName: "Old timeline",
    sequenceEnd: 90,
    videoTracks: { count: 3, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }] },
    audioTracks: { count: 3, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }] }
  };
  const refreshedContext = {
    sequenceKey: "id:seq-stale",
    sequenceName: "Current timeline",
    sequenceEnd: 90,
    videoTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] },
    audioTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] }
  };
  const existing = [
    { speakerId: "speaker-1", speakerLabel: "Speaker 1", videoTrackIndex: 0, audioTrackIndex: 0 },
    { speakerId: "speaker-2", speakerLabel: "Speaker 2", videoTrackIndex: 1, audioTrackIndex: 1 },
    { speakerId: "speaker-3", speakerLabel: "Speaker 3", videoTrackIndex: 2, audioTrackIndex: 2 }
  ];

  const mappings = multicamModel.reconcileSpeakerMappingsForContext(existing, previousContext, refreshedContext);

  assert.equal(mappings.length, 2);
  assert.deepEqual(mappings.map((mapping) => mapping.speakerId), ["speaker-1", "speaker-2"]);
  assert.deepEqual(mappings.map((mapping) => [mapping.videoTrackIndex, mapping.audioTrackIndex]), [
    [0, 0],
    [1, 1]
  ]);
});

test("multicam next speaker mapping uses the next available matching track number", () => {
  const context = {
    sequenceKey: "id:seq-next",
    sequenceName: "Two camera timeline",
    sequenceEnd: 90,
    videoTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] },
    audioTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] }
  };
  const existing = [
    { speakerId: "speaker-1", speakerLabel: "Speaker 1", videoTrackIndex: 0, audioTrackIndex: 0 }
  ];

  const next = multicamModel.nextSpeakerMappingForContext(existing, context);

  assert.deepEqual(next, {
    speakerId: "speaker-2",
    speakerLabel: "\uD654\uC790 2",
    videoTrackIndex: 1,
    audioTrackIndex: 1,
    enabled: true
  });
  assert.equal(multicamModel.nextSpeakerMappingForContext(existing.concat([next]), context), null);
});

test("multicam analyze payload includes only visible valid mappings", () => {
  const context = {
    sequenceKey: "id:seq-payload",
    sequenceName: "Payload timeline",
    sequenceEnd: 90,
    videoTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] },
    audioTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] }
  };

  const payload = multicamModel.buildAnalyzePayload({
    context,
    sourceMode: "separateAudio",
    speakerMappings: [
      { speakerId: "speaker-1", speakerLabel: "Speaker 1", videoTrackIndex: 0, audioTrackIndex: 0 },
      { speakerId: "speaker-2", speakerLabel: "Speaker 2", videoTrackIndex: 1, audioTrackIndex: 1 },
      { speakerId: "speaker-3", speakerLabel: "Speaker 3", videoTrackIndex: 2, audioTrackIndex: 2 }
    ]
  });

  assert.equal(payload.speakerMappings.length, 2);
  assert.deepEqual(payload.speakerMappings.map((mapping) => mapping.speakerId), ["speaker-1", "speaker-2"]);
});

test("multicam apply payload rejects stale sequence targets before timeline mutation", () => {
  assert.throws(() => {
    multicamModel.buildApplyPayload({
      context: { sequenceKey: "id:new-seq" },
      analysis: { sequenceKey: "id:old-seq" },
      segments: [
        { id: "seg-1", checked: true, speakerId: "speaker-1", speakerLabel: "화자 1", start: 1, end: 3, videoTrackIndex: 0, audioTrackIndex: 0 }
      ]
    });
  }, /Active sequence changed/);
});

test("multicam apply payload carries the resolved analysis range and video-only policy", () => {
  // Given
  const context = {
    sequenceKey: "id:apply-range",
    sequenceEnd: 120,
    videoTracks: { count: 1 },
    audioTracks: { count: 1 }
  };

  // When
  const payload = multicamModel.buildApplyPayload({
    context,
    analysis: {
      sequenceKey: "id:apply-range",
      range: { mode: "selection", start: 20, end: 40 },
      analysisMethod: "relativeTrackLoudness",
      audioAnalysis: { dominanceMarginDb: 4, minShotSeconds: 1.2 }
    },
    speakerMappings: [{ speakerId: "speaker-1", videoTrackIndex: 0, audioTrackIndex: 0 }],
    segments: [{ id: "seg-1", start: 21, end: 24, speakerId: "speaker-1" }]
  });

  // Then
  assert.equal(payload.editPolicy, "videoOnly");
  assert.deepEqual(payload.range, { mode: "selection", start: 20, end: 40 });
  assert.equal(payload.analysisMeta.analysisMethod, "relativeTrackLoudness");
  assert.deepEqual(payload.analysisMeta.audioAnalysis, { dominanceMarginDb: 4, minShotSeconds: 1.2 });
});

test("multicam seek payload targets the clicked segment start time", () => {
  const payload = multicamModel.buildSeekPayload({
    id: "seg-7",
    start: 12.345,
    end: 15,
    speakerLabel: "게스트"
  });

  assert.deepEqual(payload, {
    time: 12.345,
    source: "multicam",
    segmentId: "seg-7"
  });
});


test("multicam mappings allow speakers to share a camera with unique microphones", () => {
  // Given
  const context = {
    sequenceKey: "id:shared-camera",
    videoTracks: { count: 1, tracks: [{ index: 0 }] },
    audioTracks: { count: 3, tracks: [{ index: 0 }, { index: 1 }, { index: 2 }] }
  };
  const mappings = [
    { speakerId: "host", speakerLabel: "Host", videoTrackIndex: 0, audioTrackIndex: 0 },
    { speakerId: "guest", speakerLabel: "Guest", videoTrackIndex: 0, audioTrackIndex: 1 }
  ];

  // When
  const normalized = multicamModel.normalizeSpeakerMappings(mappings, context);

  // Then
  assert.equal(multicamModel.speakerMappingCapacity(context), 3);
  assert.deepEqual(normalized.map((mapping) => [mapping.videoTrackIndex, mapping.audioTrackIndex]), [[0, 0], [0, 1]]);
});

test("multicam mappings report duplicate microphone conflicts without dropping rows", () => {
  // Given
  const context = {
    sequenceKey: "id:duplicate-microphone",
    videoTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] },
    audioTracks: { count: 2, tracks: [{ index: 0 }, { index: 1 }] }
  };
  const mappings = [
    { speakerId: "host", speakerLabel: "Host", videoTrackIndex: 0, audioTrackIndex: 0 },
    { speakerId: "guest", speakerLabel: "Guest", videoTrackIndex: 1, audioTrackIndex: 0 }
  ];

  // When
  const normalized = multicamModel.normalizeSpeakerMappings(mappings, context);
  const conflicts = multicamModel.speakerMappingConflicts(normalized);

  // Then
  assert.equal(normalized.length, 2);
  assert.deepEqual(conflicts, [{
    type: "duplicateAudioTrack",
    audioTrackIndex: 0,
    speakerIds: ["host", "guest"]
  }]);
});
