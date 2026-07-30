const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");
const read = (filePath) => fs.readFileSync(path.join(repoRoot, filePath), "utf8");

function createStaleDomHost(options = {}) {
  const ticksPerSecond = 254016000000;
  const razorCalls = [];
  let qeItemCount = 1;
  let playerTicks = String(5 * ticksPerSecond);
  function qeTimecode(seconds) {
    const totalFrames = Math.max(0, Math.round(Number(seconds || 0) * 30));
    const frame = totalFrames % 30;
    const totalSeconds = Math.floor(totalFrames / 30);
    const second = totalSeconds % 60;
    const totalMinutes = Math.floor(totalSeconds / 60);
    const minute = totalMinutes % 60;
    const hour = Math.floor(totalMinutes / 60);
    return [hour, minute, second, frame].map((value) => String(value).padStart(2, "0")).join(":");
  }
  const audioTrack = {
    clips: [{
      name: "Interview",
      start: { seconds: 0 },
      end: { seconds: 10 },
      remove() {
        throw new Error("stale DOM clip must not be removed");
      }
    }]
  };
  const videoTrack = { clips: [] };
  const sequence = {
    name: "Sequence 1",
    sequenceID: "sequence-1",
    timebase: 30,
    getSettings() {
      return {
        videoFrameRate: { seconds: 1 / 60 },
        videoDisplayFormat: options.frameDisplay ? 109 : 108
      };
    },
    getPlayerPosition() {
      return {
        ticks: playerTicks,
        seconds: Number(playerTicks) / ticksPerSecond
      };
    },
    setPlayerPosition(ticks) {
      playerTicks = String(ticks);
    },
    audioTracks: [audioTrack],
    videoTracks: [videoTrack]
  };
  const qeTrack = {
    get numItems() {
      return qeItemCount;
    },
    razor(timecode, firstFlag, secondFlag) {
      const argumentCount = arguments.length;
      razorCalls.push({ timecode, firstFlag, secondFlag, argumentCount });
      if (argumentCount === 1) {
        qeItemCount += 1;
      }
    }
  };
  const qeSequence = {
    numAudioTracks: 1,
    numVideoTracks: 1,
    get CTI() {
      return {
        timecode: qeTimecode(Number(playerTicks) / ticksPerSecond)
      };
    },
    getAudioTrackAt() {
      return qeTrack;
    },
    getVideoTrackAt() {
      return qeTrack;
    }
  };
  const sandbox = {
    app: {
      enableQE() {},
      project: { activeSequence: sequence }
    },
    qe: {
      project: {
        getActiveSequence() {
          return qeSequence;
        }
      }
    },
    Time: function Time() {
      let seconds = 0;
      let ticks = "0";
      Object.defineProperty(this, "seconds", {
        get() {
          return seconds;
        },
        set(value) {
          seconds = Number(value || 0);
          ticks = String(Math.round(seconds * ticksPerSecond));
        }
      });
      Object.defineProperty(this, "ticks", {
        get() {
          return ticks;
        },
        set(value) {
          ticks = String(value);
          seconds = Number(ticks) / ticksPerSecond;
        }
      });
      this.getFormatted = function getFormatted() {
        return options.frameDisplay ? String(Math.round(Number(this.ticks) * 60 / ticksPerSecond)) : "";
      };
    },
    File: function File() {},
    Folder: function Folder() {}
  };
  vm.runInNewContext(read("host/index.jsx"), sandbox, { filename: "host/index.jsx" });
  return { sandbox, razorCalls, audioTrack, videoTrack, sequence };
}

test("sequence silence clip list does not auto-check a clip Premiere did not select", () => {
  const { sandbox, audioTrack } = createStaleDomHost();
  audioTrack.clips.push({
    name: "Second interview",
    start: { seconds: 15 },
    end: { seconds: 25 }
  });

  const response = JSON.parse(sandbox.PremiereAgent.listSilenceTargets(JSON.stringify({
    scope: "selectedOrFirst"
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.targets.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(response.data.defaultTargetIds)), []);
});

test("silence removal requests a second host pass when QE cuts are not visible in the regular DOM yet", () => {
  const { sandbox, razorCalls } = createStaleDomHost();
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 10
    }],
    ranges: [{
      start: 2,
      end: 3,
      targetId: "target-1"
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(razorCalls.length, 2);
  assert.equal(response.data.removedRanges, 0);
  assert.equal(response.data.razoredRanges, 1);
  assert.equal(response.data.domRefreshMisses, 1);
  assert.equal(response.data.needsDomRefreshRetry, true);
});

test("Premiere 25.6 QE razor uses the one-argument contract and verifies a real split", () => {
  const { sandbox, razorCalls } = createStaleDomHost();
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 10
    }],
    ranges: [{
      start: 2,
      end: 3,
      targetId: "target-1"
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(razorCalls.length, 2);
  assert.deepEqual(razorCalls.map((call) => call.argumentCount), [1, 1]);
  assert.equal(response.data.razoredRanges, 1);
});

test("Frames display mode never sends a numeric frame count to Premiere QE razor", () => {
  const { sandbox, razorCalls } = createStaleDomHost({ frameDisplay: true });
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 10
    }],
    ranges: [{
      start: 2,
      end: 3,
      targetId: "target-1"
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(razorCalls.map((call) => call.timecode), ["00:00:03:00", "00:00:02:00"]);
});

test("60 fps silence cuts use QE CTI timecodes and restore the original playhead", () => {
  const { sandbox, razorCalls, sequence } = createStaleDomHost({ frameDisplay: true });
  const originalTicks = sequence.getPlayerPosition().ticks;
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 500
    }],
    ranges: [{
      start: 233.933644923958,
      end: 235.016979700251,
      targetId: "target-1"
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(
    razorCalls.map((call) => call.timecode),
    ["00:03:55:01", "00:03:53:28"],
    "QE razor must receive the timecodes reported by QE at the requested sequence ticks"
  );
  assert.equal(sequence.getPlayerPosition().ticks, originalTicks, "silence removal must restore the user's playhead");
});

test("silence removal deletes the split segment on the second host pass", () => {
  const { sandbox, audioTrack } = createStaleDomHost();
  const payload = {
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 10
    }],
    ranges: [{
      start: 2,
      end: 3,
      targetId: "target-1"
    }]
  };
  const first = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify(payload)));
  const removed = [];
  const before = { name: "before", start: { seconds: 0 }, end: { seconds: 2 } };
  const silence = {
    name: "silence",
    start: { seconds: 2 },
    end: { seconds: 3 },
    remove(ripple, alignToVideo) {
      removed.push({ ripple, alignToVideo });
      audioTrack.clips.splice(audioTrack.clips.indexOf(this), 1);
    }
  };
  const after = { name: "after", start: { seconds: 3 }, end: { seconds: 10 } };

  assert.equal(first.data.needsDomRefreshRetry, true);
  audioTrack.clips = [before, silence, after];
  const second = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify(payload)));

  assert.equal(second.ok, true, second.error);
  assert.equal(second.data.removedRanges, 1);
  assert.equal(second.data.gapFixes, 1);
  assert.deepEqual(removed, [{ ripple: 1, alignToVideo: 1 }]);
  assert.deepEqual(audioTrack.clips.map((clip) => clip.name), ["before", "after"]);
});

test("silence removal retries only ranges still hidden after a partial DOM refresh", () => {
  const { sandbox, audioTrack } = createStaleDomHost();
  const removed = [];
  audioTrack.clips = [{
    name: "visible-silence",
    start: { seconds: 4 },
    end: { seconds: 5 },
    remove() {
      removed.push(this.name);
      audioTrack.clips.splice(audioTrack.clips.indexOf(this), 1);
    }
  }];
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 10
    }],
    ranges: [{
      id: "visible",
      start: 4,
      end: 5,
      targetId: "target-1"
    }, {
      id: "still-hidden",
      start: 2,
      end: 3,
      targetId: "target-1"
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 1);
  assert.equal(response.data.domRefreshMisses, 1);
  assert.equal(response.data.needsDomRefreshRetry, true);
  assert.deepEqual(
    JSON.parse(JSON.stringify(response.data.domRefreshRetryRanges)),
    [{
      start: 2,
      end: 3,
      id: "still-hidden",
      sourceClip: "",
      sourceClips: [],
      targetId: "target-1",
      targetIds: [],
      touchesTimelineStart: false,
      touchesTimelineEnd: false
    }]
  );
  assert.deepEqual(removed, ["visible-silence"]);
});

test("linked audio and video removal ripples every affected track once per silence range", () => {
  const { sandbox, audioTrack, videoTrack } = createStaleDomHost();
  const removeCalls = [];
  function splitClip(mediaType, track) {
    return {
      name: mediaType + "-silence",
      start: { seconds: 2 },
      end: { seconds: 3 },
      remove(ripple) {
        removeCalls.push({ mediaType, ripple });
        track.clips.splice(track.clips.indexOf(this), 1);
      }
    };
  }
  audioTrack.clips = [splitClip("audio", audioTrack)];
  videoTrack.clips = [splitClip("video", videoTrack)];

  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      linkedVideoTrackIndices: [0],
      timelineStart: 0,
      timelineEnd: 10
    }],
    ranges: [{
      id: "linked",
      start: 2,
      end: 3,
      targetId: "target-1"
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 1);
  assert.equal(removeCalls.length, 2);
  assert.equal(removeCalls.filter((call) => call.ripple === 1).length, 2);
});

test("silence removal keeps linked tracks aligned across two clips and preserves their gap", () => {
  const { sandbox, audioTrack, videoTrack } = createStaleDomHost();
  function addSplitTarget(track, prefix, start, silenceStart, silenceEnd, end) {
    function clip(name, clipStart, clipEnd) {
      return {
        name,
        start: { seconds: clipStart },
        end: { seconds: clipEnd },
        remove(ripple) {
          const removedEnd = this.end.seconds;
          const duration = this.end.seconds - this.start.seconds;
          track.clips.splice(track.clips.indexOf(this), 1);
          if (ripple) {
            track.clips.forEach((later) => {
              if (later.start.seconds >= removedEnd - 0.0001) {
                later.start.seconds -= duration;
                later.end.seconds -= duration;
              }
            });
          }
        }
      };
    }
    track.clips.push(
      clip(prefix + "-before", start, silenceStart),
      clip(prefix + "-silence", silenceStart, silenceEnd),
      clip(prefix + "-after", silenceEnd, end)
    );
  }
  function byName(track, name) {
    return track.clips.find((clip) => clip.name === name);
  }

  audioTrack.clips = [];
  videoTrack.clips = [];
  [audioTrack, videoTrack].forEach((track, trackIndex) => {
    const media = trackIndex === 0 ? "a" : "v";
    addSplitTarget(track, media + "1", 0, 2, 3, 10);
    addSplitTarget(track, media + "2", 15, 17, 18, 25);
  });

  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      linkedVideoTrackIndices: [0],
      timelineStart: 0,
      timelineEnd: 10
    }, {
      id: "target-2",
      audioTrackIndex: 0,
      linkedVideoTrackIndices: [0],
      timelineStart: 15,
      timelineEnd: 25
    }],
    ranges: [{
      id: "first-silence",
      start: 2,
      end: 3,
      targetId: "target-1"
    }, {
      id: "second-silence",
      start: 17,
      end: 18,
      targetId: "target-2"
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 2);
  [audioTrack, videoTrack].forEach((track, trackIndex) => {
    const media = trackIndex === 0 ? "a" : "v";
    assert.equal(byName(track, media + "1-before").end.seconds, byName(track, media + "1-after").start.seconds);
    assert.equal(byName(track, media + "2-before").end.seconds, byName(track, media + "2-after").start.seconds);
    assert.equal(
      byName(track, media + "2-before").start.seconds - byName(track, media + "1-after").end.seconds,
      5
    );
  });
});

test("sequence silence removal keeps retrying only DOM-hidden ranges and rejects incomplete deletion", () => {
  const client = read("client/index.js");
  const apply = client.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);

  assert.ok(apply, "applySilenceRemoval is missing");
  assert.match(apply[1], /while \(remainingRanges\.length/);
  assert.match(apply[1], /applyPayload\.ranges = remainingRanges/);
  assert.match(apply[1], /passData\.domRefreshRetryRanges/);
  assert.match(client, /SILENCE_DOM_REFRESH_DELAY_MS\s*=\s*120/);
  assert.match(apply[1], /await delay\(SILENCE_DOM_REFRESH_DELAY_MS\)/);
  assert.match(apply[1], /stalledPasses < 3/);
  assert.match(apply[1], /Number\(result\.data\.removedRanges \|\| 0\) !== ranges\.length/);
});

function createDelayedMultiRangeHost() {
  const ticksPerSecond = 254016000000;
  const frameDuration = 1 / 60;
  let playerTicks = String(5 * ticksPerSecond);
  const pendingCuts = { audio: [], video: [] };
  const qeBoundaries = { audio: new Set(), video: new Set() };
  const razorEvents = [];
  const projectItems = {
    first: { nodeId: "project-item-1" },
    second: { nodeId: "project-item-2" }
  };

  function clipData(clip) {
    return {
      name: clip.name,
      projectItem: clip.projectItem,
      start: clip.start.seconds,
      end: clip.end.seconds,
      inPoint: clip.inPoint.seconds,
      outPoint: clip.outPoint.seconds
    };
  }

  function createTrack(mediaType) {
    const track = { clips: [] };
    function makeClip(data) {
      return {
        name: data.name,
        projectItem: data.projectItem,
        mediaType,
        start: { seconds: data.start },
        end: { seconds: data.end },
        inPoint: { seconds: data.inPoint },
        outPoint: { seconds: data.outPoint },
        remove(ripple) {
          const removedEnd = this.end.seconds;
          const duration = this.end.seconds - this.start.seconds;
          const index = track.clips.indexOf(this);
          assert.notEqual(index, -1, "removed clip must still belong to its public DOM track");
          track.clips.splice(index, 1);
          if (ripple) {
            track.clips.forEach((later) => {
              if (later.start.seconds >= removedEnd - 0.0001) {
                later.start.seconds -= duration;
                later.end.seconds -= duration;
              }
            });
          }
        }
      };
    }
    track.makeClip = makeClip;
    track.clips = [
      makeClip({
        name: "first-" + mediaType,
        projectItem: projectItems.first,
        start: 0,
        end: 45,
        inPoint: 0,
        outPoint: 45
      }),
      makeClip({
        name: "second-" + mediaType,
        projectItem: projectItems.second,
        start: 55,
        end: 100,
        inPoint: 0,
        outPoint: 45
      })
    ];
    return track;
  }

  const audioTrack = createTrack("Audio");
  const videoTrack = createTrack("Video");

  function boundaryKey(seconds) {
    return String(Math.round(Number(seconds) / frameDuration));
  }

  function secondsFromQeTimecode(timecode) {
    const parts = String(timecode).split(/[:;]/).map(Number);
    return ((parts[0] * 3600) + (parts[1] * 60) + parts[2]) + (parts[3] / 30);
  }

  function qeTimecode(seconds) {
    const totalFrames = Math.max(0, Math.round(Number(seconds || 0) * 30));
    const frame = totalFrames % 30;
    const totalSeconds = Math.floor(totalFrames / 30);
    const second = totalSeconds % 60;
    const totalMinutes = Math.floor(totalSeconds / 60);
    const minute = totalMinutes % 60;
    const hour = Math.floor(totalMinutes / 60);
    return [hour, minute, second, frame].map((value) => String(value).padStart(2, "0")).join(":");
  }

  function splitPublicTrack(track, cutSeconds) {
    const index = track.clips.findIndex((clip) =>
      cutSeconds > clip.start.seconds + 0.0001 &&
      cutSeconds < clip.end.seconds - 0.0001
    );
    if (index < 0) {
      return;
    }
    const original = clipData(track.clips[index]);
    const sourceCut = original.inPoint + (cutSeconds - original.start);
    track.clips.splice(
      index,
      1,
      track.makeClip({
        ...original,
        end: cutSeconds,
        outPoint: sourceCut
      }),
      track.makeClip({
        ...original,
        start: cutSeconds,
        inPoint: sourceCut
      })
    );
  }

  function flushPublicDom() {
    for (const mediaType of ["audio", "video"]) {
      const track = mediaType === "audio" ? audioTrack : videoTrack;
      const cuts = pendingCuts[mediaType].splice(0);
      cuts.sort((left, right) => left - right);
      cuts.forEach((cut) => splitPublicTrack(track, cut));
    }
  }

  function createQeTrack(mediaType) {
    return {
      get numItems() {
        return qeBoundaries[mediaType].size + 2;
      },
      razor(timecode) {
        const seconds = secondsFromQeTimecode(timecode);
        const key = boundaryKey(seconds);
        razorEvents.push({ mediaType, timecode, seconds, key, existed: qeBoundaries[mediaType].has(key) });
        if (!qeBoundaries[mediaType].has(key)) {
          qeBoundaries[mediaType].add(key);
          pendingCuts[mediaType].push(seconds);
        }
      }
    };
  }

  const qeAudioTrack = createQeTrack("audio");
  const qeVideoTrack = createQeTrack("video");
  const sequence = {
    name: "60 fps two-source sequence",
    sequenceID: "sequence-60fps",
    timebase: 4233600000,
    getSettings() {
      return {
        videoFrameRate: { seconds: frameDuration },
        videoDisplayFormat: 109
      };
    },
    getPlayerPosition() {
      return {
        ticks: playerTicks,
        seconds: Number(playerTicks) / ticksPerSecond
      };
    },
    setPlayerPosition(ticks) {
      playerTicks = String(ticks);
    },
    audioTracks: [audioTrack],
    videoTracks: [videoTrack]
  };
  const qeSequence = {
    numAudioTracks: 1,
    numVideoTracks: 1,
    get CTI() {
      return { timecode: qeTimecode(Number(playerTicks) / ticksPerSecond) };
    },
    getAudioTrackAt() {
      return qeAudioTrack;
    },
    getVideoTrackAt() {
      return qeVideoTrack;
    }
  };
  const sandbox = {
    app: {
      enableQE() {},
      project: { activeSequence: sequence }
    },
    qe: {
      project: {
        getActiveSequence() {
          return qeSequence;
        }
      }
    },
    Time: function Time() {
      let seconds = 0;
      let ticks = "0";
      Object.defineProperty(this, "seconds", {
        get() {
          return seconds;
        },
        set(value) {
          seconds = Number(value || 0);
          ticks = String(Math.round(seconds * ticksPerSecond));
        }
      });
      Object.defineProperty(this, "ticks", {
        get() {
          return ticks;
        },
        set(value) {
          ticks = String(value);
          seconds = Number(ticks) / ticksPerSecond;
        }
      });
    },
    File: function File() {},
    Folder: function Folder() {}
  };
  vm.runInNewContext(read("host/index.jsx"), sandbox, { filename: "host/index.jsx" });

  const targets = [{
    id: "target-first",
    sequenceKey: "id:sequence-60fps",
    audioTrackIndex: 0,
    linkedVideoTrackIndices: [0],
    sourceProjectItemNodeId: projectItems.first.nodeId,
    timelineStart: 0,
    timelineEnd: 45,
    sourceIn: 0,
    sourceOut: 45
  }, {
    id: "target-second",
    sequenceKey: "id:sequence-60fps",
    audioTrackIndex: 0,
    linkedVideoTrackIndices: [0],
    sourceProjectItemNodeId: projectItems.second.nodeId,
    timelineStart: 55,
    timelineEnd: 100,
    sourceIn: 0,
    sourceOut: 45
  }];
  const ranges = [];
  for (let index = 0; index < 18; index += 1) {
    const firstStart = 2 + (index * 2);
    const secondStart = 57 + (index * 2);
    ranges.push({
      id: "first-range-" + index,
      start: firstStart,
      end: firstStart + 0.5,
      targetId: "target-first",
      targetIds: ["target-first"]
    });
    ranges.push({
      id: "second-range-" + index,
      start: secondStart,
      end: secondStart + 0.5,
      targetId: "target-second",
      targetIds: ["target-second"]
    });
  }

  return {
    sandbox,
    targets,
    ranges,
    audioTrack,
    videoTrack,
    flushPublicDom,
    projectItems,
    razorEvents
  };
}

test("60 fps linked A/V removes dozens of delayed-DOM ranges across two source clips without losing the gap", () => {
  const host = createDelayedMultiRangeHost();
  let remainingRanges = host.ranges;
  let removedRanges = 0;
  let hostPasses = 0;
  const errors = [];

  while (remainingRanges.length && hostPasses <= host.ranges.length + 1) {
    const response = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      options: { ripple: true },
      sequenceKey: "id:sequence-60fps",
      targets: host.targets,
      ranges: remainingRanges,
      detectedRanges: host.ranges.length
    })));
    assert.equal(response.ok, true, response.error);
    if (hostPasses === 0) {
      assert.equal(response.data.razoredRanges, 1, JSON.stringify(host.razorEvents));
    }
    removedRanges += Number(response.data.removedRanges || 0);
    errors.push(...(response.data.errors || []));
    remainingRanges = response.data.needsDomRefreshRetry
      ? response.data.domRefreshRetryRanges
      : [];
    host.flushPublicDom();
    hostPasses += 1;
  }

  assert.equal(removedRanges, host.ranges.length, errors.join("\n"));
  assert.equal(remainingRanges.length, 0);
  assert.ok(hostPasses >= 30, "the harness must exercise repeated fresh DOM passes");

  function trackSignature(track) {
    return track.clips.map((clip) => [
      clip.projectItem.nodeId,
      clip.start.seconds,
      clip.end.seconds,
      clip.inPoint.seconds,
      clip.outPoint.seconds
    ]);
  }
  assert.deepEqual(trackSignature(host.audioTrack), trackSignature(host.videoTrack), "linked A/V must remain aligned");

  const firstAudio = host.audioTrack.clips.filter((clip) => clip.projectItem === host.projectItems.first);
  const secondAudio = host.audioTrack.clips.filter((clip) => clip.projectItem === host.projectItems.second);
  assert.equal(
    secondAudio[0].start.seconds - firstAudio.at(-1).end.seconds,
    10,
    "the original gap between the two selected source clips must be preserved"
  );

  for (const range of host.ranges) {
    const target = host.targets.find((candidate) => candidate.id === range.targetId);
    const projectItem = target.id === "target-first" ? host.projectItems.first : host.projectItems.second;
    const sourceMidpoint = target.sourceIn + (((range.start + range.end) / 2) - target.timelineStart);
    assert.equal(
      host.audioTrack.clips.some((clip) =>
        clip.projectItem === projectItem &&
        sourceMidpoint > clip.inPoint.seconds + 0.0001 &&
        sourceMidpoint < clip.outPoint.seconds - 0.0001
      ),
      false,
      range.id + " still exists in the post-apply audio track"
    );
  }
});
