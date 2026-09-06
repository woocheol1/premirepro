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

function replaceCollection(target, items) {
  Object.keys(target).forEach((key) => {
    if (/^\d+$/.test(key)) {
      delete target[key];
    }
  });
  items.forEach((item, index) => { target[index] = item; });
  target.numItems = items.length;
}

function timelineClip(name, mediaPath, start, end, options) {
  const config = options || {};
  const item = {
    name,
    start: { seconds: start },
    end: { seconds: end },
    inPoint: { seconds: 0 },
    outPoint: { seconds: end - start },
    projectItem: {
      getMediaPath() { return mediaPath || ""; },
      isMulticamClip() { return !!config.nativeMulticam; }
    }
  };
  let disabled = !!config.disabled;
  Object.defineProperty(item, "disabled", {
    configurable: true,
    enumerable: true,
    get() { return disabled; },
    set(value) {
      if (config.rejectDisabledValue !== undefined && !!value === !!config.rejectDisabledValue) {
        throw new Error(config.rejectMessage || "disabled assignment rejected");
      }
      disabled = !!value;
    }
  });
  return item;
}

function cloneTimelineClip(source, start, end) {
  return timelineClip(source.name, source.projectItem.getMediaPath(), start, end, {
    disabled: source.disabled,
    nativeMulticam: source.projectItem.isMulticamClip()
  });
}

function timecodeSeconds(timecode, fps) {
  const parts = String(timecode).split(":").map(Number);
  return (parts[0] * 3600) + (parts[1] * 60) + parts[2] + (parts[3] / fps);
}

function splitTrackAt(track, seconds) {
  const clips = [];
  let split = false;
  for (let index = 0; index < track.clips.numItems; index += 1) {
    const item = track.clips[index];
    const start = item.start.seconds;
    const end = item.end.seconds;
    if (!split && start < seconds && end > seconds) {
      clips.push(cloneTimelineClip(item, start, seconds));
      clips.push(cloneTimelineClip(item, seconds, end));
      split = true;
    } else {
      clips.push(item);
    }
  }
  if (split) {
    replaceCollection(track.clips, clips);
  }
}

function cameraCutFixture(options) {
  const config = options || {};
  const boundaries = config.existingBoundary ? [0, 5, 10] : [0, 10];
  const makeTrack = (name, mediaPath, clipOptions) => {
    const items = [];
    for (let index = 0; index < boundaries.length - 1; index += 1) {
      items.push(timelineClip(name, mediaPath, boundaries[index], boundaries[index + 1],
        typeof clipOptions === "function" ? clipOptions(index) : clipOptions));
    }
    return { name, clips: collection(items) };
  };
  const videoTracks = [
    makeTrack("V1 host", "D:/video/host.mp4", config.videoOneOptions),
    makeTrack("V2 guest", "D:/video/guest.mp4", config.videoTwoOptions)
  ];
  const audioTracks = [
    makeTrack("A1 host", "D:/audio/host.wav"),
    makeTrack("A2 guest", "D:/audio/guest.wav")
  ];
  if (config.lockedVideoTrackIndex !== undefined) {
    videoTracks[config.lockedVideoTrackIndex].isLocked = () => true;
  }
  if (config.lockedAudioTrackIndex !== undefined) {
    audioTracks[config.lockedAudioTrackIndex].isLocked = () => true;
  }
  const sequence = {
    name: "Speaker camera cuts",
    sequenceID: "speaker-camera-cuts",
    timebase: String(254016000000 / 25),
    zeroPoint: { seconds: 0 },
    end: { seconds: 10 },
    projectItem: config.sequenceNativeMulticam ? { isMulticamClip() { return true; } } : null,
    videoTracks: collection(videoTracks, "numTracks"),
    audioTracks: collection(audioTracks, "numTracks")
  };
  const razorCalls = [];
  const qeTrack = (track, mediaType, trackIndex) => ({
    get numItems() { return track.clips.numItems; },
    razor(timecode) {
      const seconds = timecodeSeconds(timecode, 25);
      razorCalls.push({ mediaType, trackIndex, seconds });
      splitTrackAt(track, seconds);
    }
  });
  const qeSequence = {
    getVideoTrackAt(index) { return qeTrack(videoTracks[index], "video", index); },
    getAudioTrackAt(index) { return qeTrack(audioTracks[index], "audio", index); }
  };
  const sandbox = {
    app: { enableQE() {}, project: { activeSequence: sequence } },
    qe: { project: { getActiveSequence() { return qeSequence; } } },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: function TimeMock() {}
  };
  vm.runInNewContext(fs.readFileSync(hostPath, "utf8"), sandbox, { filename: hostPath });
  return { sandbox, videoTracks, audioTracks, razorCalls };
}

function cameraCutPayload(editPolicy) {
  return {
    sequenceKey: "id:speaker-camera-cuts",
    range: { mode: "full", start: 0, end: 10 },
    editPolicy: editPolicy || "videoOnly",
    speakerMappings: [
      { speakerId: "host", speakerLabel: "Host", videoTrackIndex: 0, audioTrackIndex: 0 },
      { speakerId: "guest", speakerLabel: "Guest", videoTrackIndex: 1, audioTrackIndex: 1 }
    ],
    reviewedSegments: [
      { id: "host-shot", start: 0, end: 5, speakerId: "host", checked: true },
      { id: "guest-shot", start: 5, end: 10, speakerId: "guest", checked: true }
    ]
  };
}

test("speaker camera cuts prepare an adjacent shared boundary only once", () => {
  const fixture = cameraCutFixture();
  const outcome = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(cameraCutPayload("videoOnly"))));

  assert.equal(outcome.ok, true, outcome.error);
  assert.equal(outcome.data.appliedSegments, 2);
  assert.equal(outcome.data.failedSegments, 0);
  assert.equal(outcome.data.uniqueBoundaries, 1);
  assert.equal(outcome.data.razorCuts, 2);
  assert.deepEqual(fixture.razorCalls.map((call) => `${call.mediaType}:${call.trackIndex}:${call.seconds}`), [
    "video:0:5",
    "video:1:5"
  ]);
  assert.deepEqual([fixture.videoTracks[0].clips[0].disabled, fixture.videoTracks[0].clips[1].disabled], [false, true]);
  assert.deepEqual([fixture.videoTracks[1].clips[0].disabled, fixture.videoTracks[1].clips[1].disabled], [true, false]);
  assert.deepEqual([fixture.audioTracks[0].clips[0].disabled, fixture.audioTracks[1].clips[0].disabled], [false, false]);
});

test("speaker camera cuts accept an existing edit and switch mapped audio when requested", () => {
  const fixture = cameraCutFixture({ existingBoundary: true });
  const outcome = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(cameraCutPayload("switchVideoAndAudio"))));

  assert.equal(outcome.ok, true, outcome.error);
  assert.equal(outcome.data.appliedSegments, 2);
  assert.equal(outcome.data.failedSegments, 0);
  assert.equal(outcome.data.uniqueBoundaries, 1);
  assert.equal(outcome.data.razorCuts, 0);
  assert.equal(outcome.data.existingBoundaries, 4);
  assert.deepEqual(fixture.razorCalls, []);
  assert.deepEqual([fixture.audioTracks[0].clips[0].disabled, fixture.audioTracks[0].clips[1].disabled], [false, true]);
  assert.deepEqual([fixture.audioTracks[1].clips[0].disabled, fixture.audioTracks[1].clips[1].disabled], [true, false]);
});

test("speaker camera cuts pass detectable native multicam through at its current angle", () => {
  const fixture = cameraCutFixture({ sequenceNativeMulticam: true });
  const listed = JSON.parse(fixture.sandbox.PremiereAgent.listMulticamSequence("{}"));
  const analyzed = JSON.parse(fixture.sandbox.PremiereAgent.analyzeMulticamSpeakers(JSON.stringify(cameraCutPayload("videoOnly"))));
  const applied = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(cameraCutPayload("videoOnly"))));

  assert.equal(listed.ok, true, listed.error);
  assert.equal(listed.data.nativeMulticam.detected, true);
  assert.equal(analyzed.ok, true, analyzed.error);
  assert.equal(analyzed.data.nativeMulticamPassthrough, true);
  assert.match(analyzed.data.warnings.join(" "), /current angle/i);
  assert.equal(applied.ok, true, applied.error);
  assert.equal(applied.data.nativeMulticamPassthrough, true);
  assert.equal(applied.data.appliedSegments, 2);
});

test("speaker camera cuts restore clip visibility when application fails", () => {
  const fixture = cameraCutFixture({
    existingBoundary: true,
    videoOneOptions(index) {
      return index === 1 ? { rejectDisabledValue: true, rejectMessage: "forced visibility failure" } : {};
    }
  });
  const before = fixture.videoTracks.map((track) => [track.clips[0].disabled, track.clips[1].disabled]);
  const outcome = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(cameraCutPayload("videoOnly"))));

  assert.equal(outcome.ok, false);
  assert.match(outcome.error, /forced visibility failure/);
  assert.deepEqual(fixture.videoTracks.map((track) => [track.clips[0].disabled, track.clips[1].disabled]), before);
  assert.equal(fixture.razorCalls.length, 0);
});


test("speaker camera cuts resolve overlaps by confidence before timeline mutation", () => {
  // Given
  const fixture = cameraCutFixture();
  const payload = cameraCutPayload("videoOnly");
  payload.reviewedSegments = [
    { id: "host-overlap", start: 0, end: 6, speakerId: "host", confidence: 0.7, checked: true },
    { id: "guest-overlap", start: 5, end: 10, speakerId: "guest", confidence: 0.9, checked: true }
  ];

  // When
  const outcome = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(payload)));

  // Then
  assert.equal(outcome.ok, true, outcome.error);
  assert.equal(outcome.data.reviewedSegments, 2);
  assert.equal(outcome.data.executionSegments, 2);
  assert.equal(outcome.data.resolvedConflictIntervals, 1);
  assert.equal(outcome.data.resolutionPolicy, "confidenceThenContinuity");
  assert.deepEqual(outcome.data.results.map((item) => [item.start, item.end, item.speakerId]), [
    [0, 5, "host"],
    [5, 10, "guest"]
  ]);
});

test("speaker camera cuts keep the current camera when overlap confidence ties", () => {
  // Given
  const fixture = cameraCutFixture();
  const payload = cameraCutPayload("videoOnly");
  payload.reviewedSegments = [
    { id: "host-tie", start: 0, end: 6, speakerId: "host", confidence: 0.8, checked: true },
    { id: "guest-tie", start: 5, end: 10, speakerId: "guest", confidence: 0.8, checked: true }
  ];

  // When
  const outcome = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(payload)));

  // Then
  assert.equal(outcome.ok, true, outcome.error);
  assert.deepEqual(outcome.data.results.map((item) => [item.start, item.end, item.speakerId]), [
    [0, 6, "host"],
    [6, 10, "guest"]
  ]);
});

test("speaker camera cuts support speakers sharing one camera track", () => {
  // Given
  const fixture = cameraCutFixture();
  const payload = cameraCutPayload("videoOnly");
  payload.speakerMappings[1].videoTrackIndex = 0;

  // When
  const outcome = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(payload)));

  // Then
  assert.equal(outcome.ok, true, outcome.error);
  assert.equal(outcome.data.appliedSegments, 2);
  assert.deepEqual(Array.from({ length: fixture.videoTracks[0].clips.numItems }, (_, index) => fixture.videoTracks[0].clips[index].disabled), [false, false]);
  assert.equal(fixture.videoTracks[1].clips.numItems, 1);
  assert.equal(fixture.videoTracks[1].clips[0].disabled, false);
});

test("speaker camera cuts stop before the first razor when a mapped track is locked", () => {
  // Given
  const fixture = cameraCutFixture({ lockedVideoTrackIndex: 1 });
  const before = fixture.videoTracks.map((track) => track.clips[0].disabled);

  // When
  const outcome = JSON.parse(fixture.sandbox.PremiereAgent.applyMulticamCutPlan(JSON.stringify(cameraCutPayload("videoOnly"))));

  // Then
  assert.equal(outcome.ok, false);
  assert.match(outcome.error, /locked.*V2|V2.*locked/i);
  assert.equal(fixture.razorCalls.length, 0);
  assert.deepEqual(fixture.videoTracks.map((track) => track.clips[0].disabled), before);
});
