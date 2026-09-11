const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");
const read = (filePath) => fs.readFileSync(path.join(repoRoot, filePath), "utf8");

function createStaleDomHost(options = {}) {
  const ticksPerSecond = 254016000000;
  const timecodeRate = Number(options.timecodeRate || 60);
  const timelineEnd = Number(options.timelineEnd || 10);
  const razorCalls = [];
  const playerPositionWrites = [];
  const qeRemoved = [];
  const observedCtiTimecodes = new Set();
  let qeItemCount = 1;
  const qeItems = [];
  let playerTicks = String(5 * ticksPerSecond);
  function qeTimecode(seconds) {
    const totalFrames = Math.max(0, Math.round(Number(seconds || 0) * timecodeRate));
    const frame = totalFrames % timecodeRate;
    const totalSeconds = Math.floor(totalFrames / timecodeRate);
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
      end: { seconds: timelineEnd },
      remove() {
        throw new Error("stale DOM clip must not be removed");
      }
    }]
  };
  const videoTrack = { clips: [] };
  const sequence = {
    name: options.sequenceName || "Sequence 1",
    sequenceID: "sequence-1",
    zeroPoint: { seconds: Number(options.zeroPointSeconds || 0) },
    timebase: options.sequenceTimebase || 30,
    getSettings() {
      return {
        videoFrameRate: { seconds: Number(options.frameDurationSeconds || (1 / 60)) },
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
      playerPositionWrites.push(String(ticks));
      playerTicks = String(ticks);
    },
    audioTracks: [audioTrack],
    videoTracks: [videoTrack]
  };
  function makeQeItem(start, end) {
    const item = {
      type: options.qeItemType || "Clip",
      start: { seconds: start },
      end: { seconds: end },
      remove(ripple, alignToVideo) {
        const index = qeItems.indexOf(item);
        qeRemoved.push({ start, end, ripple, alignToVideo });
        if (index >= 0) {
          qeItems.splice(index, 1);
        }
      }
    };
    return item;
  }
  qeItems.push(makeQeItem(0, timelineEnd));
  const qeTrack = {
    get numItems() {
      return options.qeRemove ? qeItems.length : qeItemCount;
    },
    getItemAt(index) {
      return options.qeRemove ? qeItems[index] || null : null;
    },
    razor(timecode, firstFlag, secondFlag) {
      const argumentCount = arguments.length;
      razorCalls.push({ timecode, firstFlag, secondFlag, argumentCount });
      if (options.qeRazorNoop) {
        return;
      }
      if (options.qeRequiresCtiTimecode && !observedCtiTimecodes.has(timecode)) {
        return;
      }
      if (argumentCount === 1) {
        if (options.qeRemove) {
          const parts = timecode.split(/[:;]/);
          const seconds = Number(parts[3]) / timecodeRate +
            Number(parts[2]) +
            (Number(parts[1]) * 60) +
            (Number(parts[0]) * 3600) - Number(options.zeroPointSeconds || 0);
          const index = qeItems.findIndex((item) => item.start.seconds < seconds && item.end.seconds > seconds);
          if (index >= 0) {
            const item = qeItems[index];
            qeItems.splice(index, 1, makeQeItem(item.start.seconds, seconds), makeQeItem(seconds, item.end.seconds));
          }
        } else {
          qeItemCount += 1;
        }
      }
    }
  };
  const qeSequence = {
    numAudioTracks: 1,
    numVideoTracks: 1,
    get CTI() {
      const timecode = qeTimecode((Number(playerTicks) / ticksPerSecond) + Number(options.zeroPointSeconds || 0));
      observedCtiTimecodes.add(timecode);
      return {
        timecode
      };
    },
    getAudioTrackAt() {
      return qeTrack;
    },
    getVideoTrackAt() {
      return qeTrack;
    }
  };
  if (options.qeSequenceName !== undefined) {
    qeSequence.name = String(options.qeSequenceName);
  }
  if (options.qeSequenceId !== undefined) {
    qeSequence.sequenceID = String(options.qeSequenceId);
  }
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
        if (options.formattedTimecode) {
          return qeTimecode(seconds).replace(/:/g, ";");
        }
        return options.frameDisplay ? String(Math.round(Number(this.ticks) * 60 / ticksPerSecond)) : "";
      };
    },
    File: function File() {},
    Folder: function Folder() {}
  };
  vm.runInNewContext(read("host/index.jsx"), sandbox, { filename: "host/index.jsx" });
  return { sandbox, razorCalls, playerPositionWrites, qeRemoved, audioTrack, videoTrack, sequence };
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

test("silence removal offsets QE razor timecode by the sequence zero point", () => {
  const { sandbox, qeRemoved } = createStaleDomHost({
    qeRemove: true,
    qeItemType: "Audio",
    zeroPointSeconds: 10 / 60
  });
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
  assert.equal(response.data.removedRanges, 1, JSON.stringify(response.data));
  assert.equal(response.data.qeFallbackRanges, 1);
  assert.equal(qeRemoved.length, 1);
  assert.ok(Math.abs(qeRemoved[0].start - 2) < 0.0001);
  assert.ok(Math.abs(qeRemoved[0].end - 3) < 0.0001);
  assert.equal(qeRemoved[0].ripple, 1);
  assert.equal(qeRemoved[0].alignToVideo, 1);
  assert.equal(response.data.needsDomRefreshRetry, false);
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

test("tail silence tolerates the existing clip end while razoring the missing start boundary", () => {
  const { sandbox, razorCalls } = createStaleDomHost({ qeRemove: true });
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 10
    }],
    ranges: [{
      start: 8,
      end: 10,
      targetId: "target-1",
      touchesTimelineEnd: true
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.deepEqual(razorCalls.map((call) => call.timecode), ["00:00:10:00", "00:00:08:00"]);
  assert.equal(response.data.razoredRanges, 1);
  assert.equal(response.data.removedRanges, 1);
});

test("analysis-range edge silence still razors inside a longer timeline clip", () => {
  const { sandbox, razorCalls, qeRemoved } = createStaleDomHost({ qeRemove: true });
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      timelineStart: 2,
      timelineEnd: 3
    }],
    ranges: [{
      start: 2,
      end: 3,
      targetId: "target-1",
      touchesTimelineStart: true,
      touchesTimelineEnd: true
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 1, JSON.stringify(response.data));
  assert.deepEqual(razorCalls.map((call) => call.timecode), ["00:00:03:00", "00:00:02:00"]);
  assert.equal(qeRemoved.length, 1);
  assert.ok(Math.abs(qeRemoved[0].start - 2) < 0.0001);
  assert.ok(Math.abs(qeRemoved[0].end - 3) < 0.0001);
});

test("reported 29.97 fps In Out scan removes all five silences from the longer source clip", () => {
  const frameDuration = 8463178080 / 254016000000;
  const { sandbox, qeRemoved } = createStaleDomHost({
    qeRemove: true,
    formattedTimecode: true,
    frameDurationSeconds: frameDuration,
    sequenceTimebase: 8463178080,
    timecodeRate: 30,
    timelineEnd: 87.9248825
  });
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "a0-c0-s0-e87925",
      audioTrackIndex: 0,
      timelineStart: 17.658253968254,
      timelineEnd: 37.8153514739229
    }],
    ranges: [{
      start: 36.241920968254,
      end: 37.8153514739229,
      targetId: "a0-c0-s0-e87925",
      touchesTimelineEnd: true
    }, {
      start: 33.132357968254,
      end: 34.88331696825401,
      targetId: "a0-c0-s0-e87925"
    }, {
      start: 29.232878968254003,
      end: 29.613045968254003,
      targetId: "a0-c0-s0-e87925"
    }, {
      start: 25.092649968254,
      end: 25.267795968254003,
      targetId: "a0-c0-s0-e87925"
    }, {
      start: 17.658253968254,
      end: 19.939211968254,
      targetId: "a0-c0-s0-e87925",
      touchesTimelineStart: true
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 5, JSON.stringify(response.data));
  assert.equal(response.data.domRefreshMisses, 0);
  assert.equal(response.data.needsDomRefreshRetry, false);
  assert.equal(qeRemoved.length, 5);
});

test("silence removal does not report a QE razor range when Premiere creates no split", () => {
  const { sandbox } = createStaleDomHost({ qeRazorNoop: true });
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
  assert.equal(response.data.razoredRanges, 0);
  assert.equal(response.data.domRefreshMisses, 1);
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

test("QE razor uses the live QE CTI display timecode", () => {
  const { sandbox, razorCalls } = createStaleDomHost({ formattedTimecode: true });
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

test("silence removal refuses to razor when QE is focused on another sequence", () => {
  const { sandbox, razorCalls } = createStaleDomHost({ qeSequenceName: "Another sequence" });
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
  assert.equal(response.data.failedRanges.length, 1);
  assert.match(response.data.errors.join(" / "), /QE active sequence/i);
  assert.equal(razorCalls.length, 0);
});

test("fractional frame-rate silence removal uses QE CTI without Premiere DOM formatting", () => {
  const { sandbox, razorCalls } = createStaleDomHost({
    frameDurationSeconds: 1001 / 24000,
    sequenceTimebase: (1001 / 24000) * 254016000000
  });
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
  assert.equal(response.data.failedRanges.length, 0, JSON.stringify(response.data));
  assert.equal(response.data.errors.length, 0, JSON.stringify(response.data));
  assert.equal(response.data.razoredRanges, 1, JSON.stringify(response.data));
  assert.equal(razorCalls.length, 2);
});

test("60 fps silence cuts probe QE timecodes and restore the timeline playhead", () => {
  const { sandbox, razorCalls, playerPositionWrites, sequence } = createStaleDomHost({ frameDisplay: true });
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
    ["00:03:55:01", "00:03:53:57"],
    "QE razor must receive inward-rounded sequence-frame timecodes without consuming preserved audio"
  );
  assert.equal(playerPositionWrites.length, 4, "each QE timecode probe must seek and then restore the staging playhead");
  assert.equal(sequence.getPlayerPosition().ticks, originalTicks, "silence removal must restore the user's playhead");
});

test("reported 60 fps In Out tail silence uses the live QE CTI timecode and restores the playhead", () => {
  const frameDuration = 0.01666668886606;
  const { sandbox, razorCalls, playerPositionWrites, qeRemoved, sequence } = createStaleDomHost({
    qeRemove: true,
    qeRequiresCtiTimecode: true,
    formattedTimecode: true,
    frameDurationSeconds: frameDuration,
    sequenceTimebase: 4233605639,
    timecodeRate: 60,
    timelineEnd: 500.584014892578
  });
  const originalTicks = sequence.getPlayerPosition().ticks;
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "a0-c0-s0-e500584",
      audioTrackIndex: 0,
      timelineStart: 137.100182612174,
      timelineEnd: 349.483798832322
    }],
    ranges: [{
      start: 341.080411612174,
      end: 349.483798832322,
      targetId: "a0-c0-s0-e500584",
      touchesTimelineEnd: true
    }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 1, JSON.stringify(response.data));
  assert.equal(response.data.razoredRanges, 1, JSON.stringify(response.data));
  assert.equal(response.data.needsDomRefreshRetry, false, JSON.stringify(response.data));
  assert.equal(qeRemoved.length, 1);
  assert.ok(playerPositionWrites.length >= 2, "QE CTI timecode probing must seek and restore the staging playhead");
  assert.equal(sequence.getPlayerPosition().ticks, originalTicks, "QE CTI probing must restore the user's playhead");
  assert.deepEqual(razorCalls.map((call) => call.argumentCount), [1, 1]);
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

test("silence removal relinks every surviving audio and video segment after QE razor cuts", () => {
  const { sandbox, audioTrack, videoTrack, sequence } = createStaleDomHost();
  const projectItem = { nodeId: "linked-source" };
  const linkCalls = [];
  function segment(mediaType, track, name, start, end) {
    return {
      name,
      mediaType,
      projectItem,
      start: { seconds: start },
      end: { seconds: end },
      selected: false,
      setSelected(value) {
        this.selected = !!value;
      },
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
  audioTrack.clips = [
    segment("Audio", audioTrack, "audio-before", 0, 2),
    segment("Audio", audioTrack, "audio-silence", 2, 3),
    segment("Audio", audioTrack, "audio-after", 3, 10)
  ];
  videoTrack.clips = [
    segment("Video", videoTrack, "video-before", 0, 2),
    segment("Video", videoTrack, "video-silence", 2, 3),
    segment("Video", videoTrack, "video-after", 3, 10)
  ];
  sequence.getSelection = () => [...audioTrack.clips, ...videoTrack.clips].filter((clip) => clip.selected);
  sequence.linkSelection = () => {
    linkCalls.push(sequence.getSelection().map((clip) => clip.name).sort());
    return true;
  };

  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{
      id: "target-1",
      audioTrackIndex: 0,
      linkedVideoTrackIndices: [0],
      sourceProjectItemNodeId: projectItem.nodeId,
      clipName: "Interview",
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
  assert.deepEqual(linkCalls, [
    ["audio-before", "video-before"],
    ["audio-after", "video-after"]
  ], "every surviving frame-aligned A/V pair must be linked again");
});

test("sequence silence removal keeps retrying only DOM-hidden ranges and rejects incomplete deletion", () => {
  const client = read("client/index.js");
  const apply = client.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);

  assert.ok(apply, "applySilenceRemoval is missing");
  assert.match(apply[1], /while \(remainingRanges\.length/);
  assert.match(apply[1], /batchRanges = remainingRanges\.slice\(0, SILENCE_APPLY_BATCH_SIZE\)/);
  assert.match(apply[1], /applyPayload\.ranges = batchRanges/);
  assert.match(apply[1], /passData\.domRefreshRetryRanges/);
  assert.match(client, /SILENCE_DOM_REFRESH_DELAY_MS\s*=\s*1000/);
  assert.match(
    apply[1],
    /applyPayload\.sequenceKey = String\(transactionResult\.data\.stagedSequenceKey \|\| ""\);[\s\S]*?if \(identityReady\) \{\s*await delay\(SILENCE_DOM_REFRESH_DELAY_MS\);/,
    "the first QE call must wait for a ready staging sequence to become active"
  );
  assert.match(apply[1], /hostJsonCall\("refreshSilenceRemovalTransaction"/);
  assert.match(
    apply[1],
    /무음 컷 이후 Premiere 타임라인을 새로고치지 못했습니다\."\);\s*\}\s*await delay\(SILENCE_DOM_REFRESH_DELAY_MS\);/,
    "a retry must wait after reopening the staging sequence before calling QE again"
  );
  assert.match(apply[1], /stalledPasses < 3/);
  assert.match(apply[1], /Number\(result\.data\.removedRanges \|\| 0\) !== ranges\.length/);
});

function createDelayedMultiRangeHost(options = {}) {
  const ticksPerSecond = 254016000000;
  const frameDuration = 0.01666668886606;
  const timecodeRate = 60;
  let playerTicks = String(5 * ticksPerSecond);
  let pendingCuts = { audio: [], video: [] };
  let qeBoundaries = { audio: new Set(), video: new Set() };
  const razorEvents = [];
  const undoStack = [{ sentinel: true }];
  let sentinelUndoAttempted = false;
  let removeAttempts = 0;
  let audioTrack;
  let videoTrack;
  const projectItems = {
    first: { nodeId: "project-item-1" },
    second: { nodeId: "project-item-2" },
    unselected: { nodeId: "project-item-unselected" }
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
          removeAttempts += 1;
          if (Number(options.failOnRemoveAttempt || 0) === removeAttempts) {
            throw new Error("injected linked " + mediaType + " remove failure");
          }
          pushUndoSnapshot();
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
      }),
      makeClip({
        name: "unselected-" + mediaType,
        projectItem: projectItems.unselected,
        start: 110,
        end: 120,
        inPoint: 0,
        outPoint: 10
      })
    ];
    return track;
  }

  audioTrack = createTrack("Audio");
  videoTrack = createTrack("Video");
  const originalModel = {
    audioTrack,
    videoTrack,
    pendingCuts,
    qeBoundaries
  };

  function timelineState(model) {
    const current = model || {
      audioTrack,
      videoTrack,
      pendingCuts,
      qeBoundaries
    };
    return {
      audio: current.audioTrack.clips.map(clipData),
      video: current.videoTrack.clips.map(clipData),
      audioBoundaries: [...current.qeBoundaries.audio],
      videoBoundaries: [...current.qeBoundaries.video],
      pendingAudio: [...current.pendingCuts.audio],
      pendingVideo: [...current.pendingCuts.video]
    };
  }

  function restoreTimelineState(snapshot) {
    audioTrack.clips = snapshot.audio.map((clip) => audioTrack.makeClip(clip));
    videoTrack.clips = snapshot.video.map((clip) => videoTrack.makeClip(clip));
    qeBoundaries.audio = new Set(snapshot.audioBoundaries);
    qeBoundaries.video = new Set(snapshot.videoBoundaries);
    pendingCuts.audio = [...snapshot.pendingAudio];
    pendingCuts.video = [...snapshot.pendingVideo];
  }

  function pushUndoSnapshot() {
    undoStack.push(timelineState());
  }

  function boundaryKey(seconds) {
    return String(Math.round(Number(seconds) / frameDuration));
  }

  function secondsFromQeTimecode(timecode) {
    const parts = String(timecode).split(/[:;]/).map(Number);
    return ((parts[0] * 3600) + (parts[1] * 60) + parts[2]) + (parts[3] / timecodeRate);
  }

  function qeTimecode(seconds) {
    const totalFrames = options.qeBoundaryFloors
      ? Math.max(0, Math.floor((Number(seconds || 0) / frameDuration) - 0.000001))
      : Math.max(0, Math.round(Number(seconds || 0) * timecodeRate));
    const frame = totalFrames % timecodeRate;
    const totalSeconds = Math.floor(totalFrames / timecodeRate);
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
        outPoint: options.staleSourceBoundsAfterRazor ? original.outPoint : sourceCut
      }),
      track.makeClip({
        ...original,
        start: cutSeconds,
        inPoint: options.staleSourceBoundsAfterRazor ? original.inPoint : sourceCut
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
          pushUndoSnapshot();
          qeBoundaries[mediaType].add(key);
          pendingCuts[mediaType].push(seconds);
        }
      }
    };
  }

  function cloneTrack(sourceTrack, mediaType) {
    const cloned = createTrack(mediaType);
    cloned.clips = sourceTrack.clips.map((clip) => cloned.makeClip(clipData(clip)));
    return cloned;
  }

  let cloneCount = 0;
  let pendingStagedSequence = null;
  const closedSequenceIds = [];
  let project;
  function activateSequence(sequence) {
    const model = sequence._qaModel;
    audioTrack = model.audioTrack;
    videoTrack = model.videoTrack;
    pendingCuts = model.pendingCuts;
    qeBoundaries = model.qeBoundaries;
    project.activeSequence = sequence;
  }

  function makeSequence(name, sequenceID, model) {
    const sequence = {
      name,
      sequenceID,
      projectItem: {
        nodeId: model === originalModel
          ? "sequence-project-item-original"
          : "sequence-project-item-stage-" + cloneCount
      },
      timebase: 4233600000,
      zeroPoint: {
        seconds: sequenceID.includes("-stage-")
          ? Number(options.stagedZeroPointSeconds || 0)
          : Number(options.originalZeroPointSeconds || 0)
      },
      _qaModel: model,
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
      audioTracks: [model.audioTrack],
      videoTracks: [model.videoTrack],
      clone() {
        cloneCount += 1;
        const stagedModel = {
          audioTrack: cloneTrack(this.audioTracks[0], "Audio"),
          videoTrack: cloneTrack(this.videoTracks[0], "Video"),
          pendingCuts: { audio: [], video: [] },
          qeBoundaries: { audio: new Set(), video: new Set() }
        };
        const staged = makeSequence(
          this.name + " Copy",
          options.delayedCloneIdentity ? this.sequenceID : "sequence-60fps-stage-" + cloneCount,
          stagedModel
        );
        pendingStagedSequence = staged;
        project.sequences.push(staged);
        activateSequence(staged);
        return true;
      },
      close() {
        closedSequenceIds.push(this.sequenceID);
      }
    };
    model.sequence = sequence;
    return sequence;
  }

  const sequence = makeSequence(
    "60 fps two-source sequence",
    "sequence-60fps",
    originalModel
  );
  project = {
    activeSequence: sequence,
    sequences: [sequence],
    openSequence(sequenceID) {
      const found = this.sequences.find((candidate) => candidate.sequenceID === sequenceID);
      if (!found) {
        throw new Error("sequence not found: " + sequenceID);
      }
      activateSequence(found);
      flushPublicDom();
    },
    deleteSequence(sequenceToDelete) {
      const index = this.sequences.indexOf(sequenceToDelete);
      if (index < 0) {
        return false;
      }
      this.sequences.splice(index, 1);
      if (this.activeSequence === sequenceToDelete) {
        activateSequence(this.sequences[0]);
      }
      return true;
    }
  };

  const qeAudioTrack = createQeTrack("audio");
  const qeVideoTrack = createQeTrack("video");
  const qeSequence = {
    numAudioTracks: 1,
    numVideoTracks: 1,
    get CTI() {
      return {
        timecode: qeTimecode(
          (Number(playerTicks) / ticksPerSecond) + Number(project.activeSequence.zeroPoint.seconds || 0)
        )
      };
    },
    getAudioTrackAt() {
      return qeAudioTrack;
    },
    getVideoTrackAt() {
      return qeVideoTrack;
    }
  };
  const sandbox = {
    __silenceTimelineSnapshotCalls: 0,
    app: {
      enableQE() {},
      findMenuCommandId() {
        return 1;
      },
      executeCommand() {
        const snapshot = undoStack.pop();
        if (!snapshot || snapshot.sentinel) {
          sentinelUndoAttempted = true;
          throw new Error("user undo sentinel must not be consumed");
        }
        restoreTimelineState(snapshot);
      },
      project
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
  let hostSource = read("host/index.jsx");
  if (options.countSilenceTimelineSnapshots) {
    const snapshotNeedle = "function silenceTimelineSnapshot(sequence) {";
    assert.ok(hostSource.includes(snapshotNeedle));
    hostSource = hostSource.replace(
      snapshotNeedle,
      snapshotNeedle + " __silenceTimelineSnapshotCalls += 1;"
    );
  }
  vm.runInNewContext(hostSource, sandbox, { filename: "host/index.jsx" });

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
      end: secondStart + (index >= 13 ? frameDuration * 2 : 0.5),
      targetId: "target-second",
      targetIds: ["target-second"]
    });
  }

  return {
    sandbox,
    targets,
    ranges,
    get audioTrack() {
      return audioTrack;
    },
    get videoTrack() {
      return videoTrack;
    },
    flushPublicDom,
    projectItems,
    project,
    razorEvents,
    timelineState,
    originalTimelineState() {
      return timelineState(originalModel);
    },
    resetSilenceTimelineSnapshotCalls() {
      sandbox.__silenceTimelineSnapshotCalls = 0;
    },
    silenceTimelineSnapshotCalls() {
      return sandbox.__silenceTimelineSnapshotCalls;
    },
    undoStack,
    sentinelUndoAttempted() {
      return sentinelUndoAttempted;
    },
    settleCloneIdentity() {
      if (pendingStagedSequence) {
        pendingStagedSequence.sequenceID = "sequence-60fps-stage-" + cloneCount;
      }
    },
    closedSequenceIds() {
      return closedSequenceIds.slice();
    },
    qeBoundaryCount() {
      return qeBoundaries.audio.size + qeBoundaries.video.size +
        pendingCuts.audio.length + pendingCuts.video.length;
    }
  };
}

test("60 fps linked A/V removes dozens of delayed-DOM ranges across two source clips without losing the gap", () => {
  const host = createDelayedMultiRangeHost();
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: host.targets,
    ranges: host.ranges,
    detectedRanges: host.ranges.length
  };
  host.sandbox.JSON = undefined;
  const originalBaseline = JSON.stringify(host.originalTimelineState());
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));
  assert.equal(begun.ok, true, begun.error);
  assert.equal(host.project.sequences.length, 2);
  assert.equal(JSON.stringify(host.originalTimelineState()), originalBaseline);
  payload.transactionId = begun.data.transactionId;
  payload.sequenceKey = begun.data.stagedSequenceKey;
  let remainingRanges = host.ranges;
  let removedRanges = 0;
  let hostPasses = 0;
  const errors = [];

  while (remainingRanges.length && hostPasses <= host.ranges.length + 1) {
    const response = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      ...payload,
      ranges: remainingRanges
    })));
    assert.equal(response.ok, true, response.error);
    if (hostPasses === 0) {
      assert.equal(response.data.removedRanges, 0);
      assert.equal(response.data.razoredRanges, host.ranges.length, JSON.stringify(host.razorEvents));
      assert.equal(response.data.domRefreshRetryRanges.length, host.ranges.length);
    }
    removedRanges += Number(response.data.removedRanges || 0);
    errors.push(...(response.data.errors || []));
    remainingRanges = response.data.needsDomRefreshRetry
      ? response.data.domRefreshRetryRanges
      : [];
    if (remainingRanges.length) {
      const refreshed = JSON.parse(host.sandbox.PremiereAgent.refreshSilenceRemovalTransaction(JSON.stringify({
        transactionId: begun.data.transactionId
      })));
      assert.equal(refreshed.ok, true, refreshed.error);
      assert.equal(refreshed.data.refreshed, true);
    }
    hostPasses += 1;
  }

  assert.equal(removedRanges, host.ranges.length, errors.join("\n"));
  assert.equal(remainingRanges.length, 0);
  assert.equal(hostPasses, 2, "one pass must cut every range and the next fresh-DOM pass must remove them");
  const committed = JSON.parse(host.sandbox.PremiereAgent.commitSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(committed.ok, true, committed.error);
  assert.equal(committed.data.committed, true, JSON.stringify(committed.data.verification));
  assert.equal(committed.data.verification.remainingRanges, 0);
  assert.deepEqual(committed.data.verification.alignmentIssues, []);
  assert.equal(committed.data.finalSnapshot, null);
  assert.equal(committed.data.preservedOriginalSnapshot.audioTracks[0].clips.length, 3);
  assert.equal(JSON.stringify(host.originalTimelineState()), originalBaseline);
  assert.match(host.project.sequences[0].name, /\[TF silence original\]$/);
  assert.equal(host.project.activeSequence.name, "60 fps two-source sequence");
  assert.deepEqual(host.closedSequenceIds(), ["sequence-60fps"], "the preserved backup must not remain open as a second timeline tab");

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
  const unselectedAudio = host.audioTrack.clips.filter((clip) => clip.projectItem === host.projectItems.unselected);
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
  assert.equal(unselectedAudio.length, 1, "an unchecked source clip must not be cut");
  assert.equal(unselectedAudio[0].inPoint.seconds, 0);
  assert.equal(unselectedAudio[0].outPoint.seconds, 10);
});

test("silence transaction uses the original zero point when a Premiere clone reports zero-point drift", () => {
  const host = createDelayedMultiRangeHost({
    stagedZeroPointSeconds: 182.50023447043003
  });
  const range = host.ranges[0];
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: [host.targets[0]],
    ranges: [range],
    detectedRanges: 1
  };
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));
  assert.equal(begun.ok, true, begun.error);
  payload.transactionId = begun.data.transactionId;
  payload.sequenceKey = begun.data.stagedSequenceKey;

  const first = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify(payload)));
  assert.equal(first.ok, true, first.error);
  assert.equal(first.data.needsDomRefreshRetry, true);
  const refreshed = JSON.parse(host.sandbox.PremiereAgent.refreshSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(refreshed.ok, true, refreshed.error);
  const second = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    ...payload,
    ranges: first.data.domRefreshRetryRanges
  })));

  assert.equal(second.ok, true, second.error);
  assert.equal(second.data.removedRanges, 1, JSON.stringify({
    razorEvents: host.razorEvents,
    data: second.data
  }));
  assert.equal(second.data.needsDomRefreshRetry, false);
});

test("silence transaction waits for a cloned sequence to receive its distinct Premiere identity", () => {
  const host = createDelayedMultiRangeHost({ delayedCloneIdentity: true });
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: [host.targets[0]],
    ranges: [host.ranges[0]],
    detectedRanges: 1
  };
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));

  assert.equal(begun.ok, true, begun.error);
  assert.equal(begun.data.identityReady, false);
  assert.equal(begun.data.stagedSequenceKey, begun.data.originalSequenceKey);
  const prematureApply = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    ...payload,
    transactionId: begun.data.transactionId,
    sequenceKey: begun.data.stagedSequenceKey
  })));
  assert.equal(prematureApply.ok, false);
  assert.match(prematureApply.error, /identity is not ready/i);
  host.settleCloneIdentity();
  const inspected = JSON.parse(host.sandbox.PremiereAgent.inspectSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));

  assert.equal(inspected.ok, true, inspected.error);
  assert.equal(inspected.data.identityReady, true);
  assert.notEqual(inspected.data.stagedSequenceKey, begun.data.originalSequenceKey);
  assert.equal(host.project.sequences.length, 2);
});

test("silence sequence picker hides generated staging and backup sequences", () => {
  const host = createDelayedMultiRangeHost();
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify({
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: [host.targets[0]],
    ranges: [host.ranges[0]],
    detectedRanges: 1
  })));
  assert.equal(begun.ok, true, begun.error);

  const listed = JSON.parse(host.sandbox.PremiereAgent.listProjectSequences(JSON.stringify({ workflow: "silence" })));
  assert.equal(listed.ok, true, listed.error);
  assert.deepEqual(listed.data.sequences.map((sequence) => sequence.sequenceID), ["sequence-60fps"]);
});

test("a new silence run deletes orphan staging and commit keeps only the latest backup", () => {
  // Given: a previous panel session left one staging sequence and one older backup.
  const host = createDelayedMultiRangeHost();
  host.project.sequences.push({
    name: "TF Silence staging silence-1000-1",
    sequenceID: "orphan-staging",
    projectItem: { nodeId: "orphan-staging-item" },
    close() {}
  });
  host.project.sequences.push({
    name: "60 fps two-source sequence [TF silence original]",
    sequenceID: "older-backup",
    projectItem: { nodeId: "older-backup-item" },
    close() {}
  });
  const range = host.ranges[0];
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: [host.targets[0]],
    ranges: [range],
    detectedRanges: 1
  };

  // When: a fresh transaction begins and its one range is committed.
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));
  assert.equal(begun.ok, true, begun.error);
  assert.equal(host.project.sequences.some((sequence) => sequence.sequenceID === "orphan-staging"), false);
  payload.transactionId = begun.data.transactionId;
  payload.sequenceKey = begun.data.stagedSequenceKey;
  let remaining = [range];
  for (let pass = 0; pass < 3 && remaining.length; pass += 1) {
    const applied = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      ...payload,
      ranges: remaining
    })));
    assert.equal(applied.ok, true, applied.error);
    host.flushPublicDom();
    remaining = applied.data.needsDomRefreshRetry ? applied.data.domRefreshRetryRanges : [];
  }
  assert.equal(remaining.length, 0);
  const committed = JSON.parse(host.sandbox.PremiereAgent.commitSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));

  // Then: only the current result and one latest original backup remain.
  assert.equal(committed.ok, true, committed.error);
  assert.equal(committed.data.committed, true, JSON.stringify(committed.data.verification));
  const names = host.project.sequences.map((sequence) => sequence.name);
  assert.equal(names.filter((name) => / \[TF silence original\]$/.test(name)).length, 1);
  assert.equal(names.filter((name) => /^TF Silence staging silence-\d+-\d+/.test(name)).length, 0);
  assert.equal(host.project.sequences.length, 2);
});

test("silence removal refuses to clone a generated work sequence again", () => {
  const host = createDelayedMultiRangeHost();
  const first = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify({
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: [host.targets[0]],
    ranges: [host.ranges[0]],
    detectedRanges: 1
  })));
  assert.equal(first.ok, true, first.error);

  const second = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify({
    options: { ripple: true },
    sequenceKey: first.data.stagedSequenceKey,
    targets: [host.targets[0]],
    ranges: [host.ranges[0]],
    detectedRanges: 1
  })));
  assert.equal(second.ok, false);
  assert.match(second.error, /generated silence|original sequence/i);
});

test("silence rollback deletes an unresolved staging clone without deleting the original sequence", () => {
  const host = createDelayedMultiRangeHost({ delayedCloneIdentity: true });
  const original = host.project.sequences[0];
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: [host.targets[0]],
    ranges: [host.ranges[0]],
    detectedRanges: 1
  };
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));

  assert.equal(begun.ok, true, begun.error);
  assert.equal(begun.data.identityReady, false);
  const rolledBack = JSON.parse(host.sandbox.PremiereAgent.rollbackSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));

  assert.equal(rolledBack.ok, true, rolledBack.error);
  assert.equal(rolledBack.data.originalUnchanged, true);
  assert.deepEqual(host.project.sequences, [original]);
  assert.equal(host.project.activeSequence, original);
});

test("silence failure can retain the staging clone for user review without touching the original", () => {
  const host = createDelayedMultiRangeHost();
  const original = host.project.sequences[0];
  const originalBaseline = JSON.stringify(host.originalTimelineState());
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify({
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: host.targets,
    ranges: host.ranges,
    detectedRanges: host.ranges.length
  })));
  assert.equal(begun.ok, true, begun.error);

  const retained = JSON.parse(host.sandbox.PremiereAgent.retainSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(retained.ok, true, retained.error);
  assert.equal(retained.data.retained, true);
  assert.equal(retained.data.originalUnchanged, true);
  assert.equal(JSON.stringify(host.originalTimelineState()), originalBaseline);
  assert.equal(host.project.sequences.length, 2);
  assert.equal(host.project.sequences[0], original);
  assert.notEqual(host.project.activeSequence, original);
  assert.match(host.project.activeSequence.name, /\[TF silence review\]$/);

  const rollbackAfterRetention = JSON.parse(host.sandbox.PremiereAgent.rollbackSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(rollbackAfterRetention.ok, false, "retaining must release the completed transaction bookkeeping");
});

test("60 fps QE boundary flooring does not leave one-frame source tails after dozens of linked A/V removals", () => {
  const host = createDelayedMultiRangeHost({ qeBoundaryFloors: true });
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: host.targets,
    ranges: host.ranges,
    detectedRanges: host.ranges.length
  };
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));
  assert.equal(begun.ok, true, begun.error);
  payload.transactionId = begun.data.transactionId;
  payload.sequenceKey = begun.data.stagedSequenceKey;

  let remainingRanges = host.ranges;
  let removedRanges = 0;
  let passes = 0;
  while (remainingRanges.length && passes <= host.ranges.length + 1) {
    const response = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      ...payload,
      ranges: remainingRanges
    })));
    assert.equal(response.ok, true, response.error);
    removedRanges += Number(response.data.removedRanges || 0);
    remainingRanges = response.data.needsDomRefreshRetry
      ? response.data.domRefreshRetryRanges
      : [];
    host.flushPublicDom();
    passes += 1;
  }

  assert.equal(removedRanges, host.ranges.length);
  const committed = JSON.parse(host.sandbox.PremiereAgent.commitSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(committed.ok, true, committed.error);
  assert.equal(committed.data.committed, true, JSON.stringify(committed.data.verification));
  assert.equal(committed.data.verification.remainingRanges, 0);
});

test("commit keeps completed removals when Premiere reports stale QE source bounds", () => {
  const host = createDelayedMultiRangeHost({ staleSourceBoundsAfterRazor: true });
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: host.targets,
    ranges: host.ranges,
    detectedRanges: host.ranges.length
  };
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));
  assert.equal(begun.ok, true, begun.error);
  payload.transactionId = begun.data.transactionId;
  payload.sequenceKey = begun.data.stagedSequenceKey;

  let remainingRanges = host.ranges;
  let removedRanges = 0;
  let passes = 0;
  while (remainingRanges.length && passes <= host.ranges.length + 1) {
    const response = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      ...payload,
      ranges: remainingRanges
    })));
    assert.equal(response.ok, true, response.error);
    removedRanges += Number(response.data.removedRanges || 0);
    remainingRanges = response.data.needsDomRefreshRetry
      ? response.data.domRefreshRetryRanges
      : [];
    host.flushPublicDom();
    passes += 1;
  }

  assert.equal(removedRanges, host.ranges.length);
  const committed = JSON.parse(host.sandbox.PremiereAgent.commitSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(committed.ok, true, committed.error);
  assert.equal(
    committed.data.committed,
    true,
    "completed removals must not roll back because QE leaves stale source bounds: " +
      JSON.stringify(committed.data.verification)
  );
  assert.equal(committed.data.verification.remainingRanges, 0);
});

test("successful silence commit skips post-removal timeline verification scans", () => {
  const host = createDelayedMultiRangeHost({ countSilenceTimelineSnapshots: true });
  const range = host.ranges[0];
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: host.targets,
    ranges: [range],
    detectedRanges: 1
  };
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));
  assert.equal(begun.ok, true, begun.error);
  payload.transactionId = begun.data.transactionId;
  payload.sequenceKey = begun.data.stagedSequenceKey;

  let remainingRanges = [range];
  let passes = 0;
  while (remainingRanges.length && passes < 3) {
    const response = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      ...payload,
      ranges: remainingRanges
    })));
    assert.equal(response.ok, true, response.error);
    host.flushPublicDom();
    remainingRanges = response.data.needsDomRefreshRetry
      ? response.data.domRefreshRetryRanges
      : [];
    passes += 1;
  }
  assert.equal(remainingRanges.length, 0);

  host.resetSilenceTimelineSnapshotCalls();
  const committed = JSON.parse(host.sandbox.PremiereAgent.commitSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(committed.ok, true, committed.error);
  assert.equal(committed.data.committed, true, JSON.stringify(committed.data.verification));
  assert.equal(
    host.silenceTimelineSnapshotCalls(),
    0,
    "completed range bookkeeping should commit without another full timeline verification scan"
  );
});

test("commit still rejects a silence transaction whose requested ranges were not applied", () => {
  const host = createDelayedMultiRangeHost({ staleSourceBoundsAfterRazor: true });
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify({
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: host.targets,
    ranges: host.ranges,
    detectedRanges: host.ranges.length
  })));
  assert.equal(begun.ok, true, begun.error);

  const committed = JSON.parse(host.sandbox.PremiereAgent.commitSilenceRemovalTransaction(JSON.stringify({
    transactionId: begun.data.transactionId
  })));
  assert.equal(committed.ok, true, committed.error);
  assert.equal(committed.data.committed, false);
  assert.equal(committed.data.verification.remainingRanges, host.ranges.length);
  assert.ok(committed.data.verification.remainingDetails.every((detail) => detail.reason === "not-applied"));
});

test("a linked-track remove failure rolls the whole silence transaction back without consuming prior user undo", () => {
  const host = createDelayedMultiRangeHost({ failOnRemoveAttempt: 12 });
  const payload = {
    options: { ripple: true },
    sequenceKey: "id:sequence-60fps",
    targets: host.targets,
    ranges: host.ranges,
    detectedRanges: host.ranges.length
  };
  const baseline = JSON.stringify(host.timelineState());
  const begun = JSON.parse(host.sandbox.PremiereAgent.beginSilenceRemovalTransaction(JSON.stringify(payload)));
  assert.equal(begun.ok, true, begun.error);
  const transactionId = begun.data.transactionId;
  payload.transactionId = transactionId;
  payload.sequenceKey = begun.data.stagedSequenceKey;
  let remainingRanges = host.ranges;
  let failed = null;
  let passes = 0;

  while (remainingRanges.length && passes <= host.ranges.length + 1) {
    const response = JSON.parse(host.sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      ...payload,
      ranges: remainingRanges
    })));
    assert.equal(response.ok, true, response.error);
    host.flushPublicDom();
    if (response.data.failedRanges && response.data.failedRanges.length) {
      failed = response.data;
      break;
    }
    remainingRanges = response.data.needsDomRefreshRetry
      ? response.data.domRefreshRetryRanges
      : [];
    passes += 1;
  }

  assert.ok(failed, "the injected linked-track remove error must be terminal");
  assert.match(failed.errors.join("\n"), /injected linked Audio remove failure/);
  assert.notEqual(JSON.stringify(host.timelineState()), baseline, "the injected failure must occur after partial edits");

  assert.equal(
    JSON.stringify(host.originalTimelineState()),
    baseline,
    "partial staging edits must never touch the original sequence"
  );
  const finalized = JSON.parse(host.sandbox.PremiereAgent.rollbackSilenceRemovalTransaction(JSON.stringify({
    transactionId
  })));
  assert.equal(finalized.ok, true, finalized.error);
  assert.equal(finalized.data.rollbackVerified, true);
  assert.equal(JSON.stringify(host.timelineState()), baseline);
  assert.equal(host.qeBoundaryCount(), 0, "rollback must not leave cut-only QE boundaries");
  assert.equal(host.project.sequences.length, 1);
  assert.equal(host.project.activeSequence.sequenceID, "sequence-60fps");
  assert.equal(host.undoStack[0].sentinel, true, "the pre-existing user undo sentinel must remain");
  assert.equal(host.sentinelUndoAttempted(), false);
});

test("client silence coordinator begins a transaction, verifies the real tracks, and rolls failures back", () => {
  const client = read("client/index.js");
  const apply = client.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);
  const rollback = client.match(/async function rollbackSilenceRemoval\(transactionId\) \{([\s\S]*?)\n  async function applySilenceRemoval/);

  assert.ok(apply, "applySilenceRemoval is missing");
  assert.ok(rollback, "rollbackSilenceRemoval is missing");
  assert.match(apply[1], /beginSilenceRemovalTransaction/);
  assert.match(apply[1], /applyPayload\.transactionId = transactionId/);
  assert.match(apply[1], /applyPayload\.sequenceKey = String\(transactionResult\.data\.stagedSequenceKey/);
  assert.match(apply[1], /identityAttempt < 3 && !identityReady/);
  assert.match(apply[1], /inspectSilenceRemovalTransaction/);
  assert.match(apply[1], /transactionInspection\.data\.identityReady/);
  assert.match(apply[1], /applyPayload\.sequenceKey === String\(transactionResult\.data\.originalSequenceKey/);
  assert.match(apply[1], /commitSilenceRemovalTransaction/);
  assert.match(apply[1], /verification\.remainingRanges/);
  assert.match(apply[1], /await rollbackSilenceRemoval\(transactionId\)/);
  assert.match(apply[1], /rollbackVerified/);
  assert.match(rollback[1], /rollbackSilenceRemovalTransaction/);
  assert.doesNotMatch(rollback[1], /undoLastAction|expectedFingerprint/);
  assert.match(apply[1], /실패한 무음 작업 시퀀스를 삭제/);
});

test("client automatically deletes a failed silence staging sequence", () => {
  const client = read("client/index.js");
  const resolution = client.match(/async function resolveSilenceRemovalFailure\(transactionId, primaryError\) \{([\s\S]*?)\r?\n  \}/);
  const apply = client.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);

  assert.ok(resolution, "resolveSilenceRemovalFailure is missing");
  assert.ok(apply, "applySilenceRemoval is missing");
  assert.doesNotMatch(resolution[1], /window\.confirm|retainSilenceRemovalTransaction/);
  assert.match(resolution[1], /rollbackSilenceRemoval\(transactionId\)/);
  assert.match(apply[1], /await resolveSilenceRemovalFailure\(transactionId, primaryError\)/);
});

test("client finalizes completed silence removal without reopening the timeline for verification", () => {
  const client = read("client/index.js");
  const apply = client.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);
  assert.ok(apply, "applySilenceRemoval is missing");
  const finalization = apply[1].match(
    /state\.silenceApplyFinalizing = true;([\s\S]*?)hostJsonCall\("commitSilenceRemovalTransaction"/
  );
  assert.ok(finalization, "silence finalization block is missing");
  assert.doesNotMatch(finalization[1], /refreshSilenceRemovalTransaction/);
  assert.doesNotMatch(finalization[1], /실제 트랙을 최종 검증/);
});

test("silence failure resolution always returns to the untouched original", async () => {
  const client = read("client/index.js");
  const match = client.match(/(async function resolveSilenceRemovalFailure\(transactionId, primaryError\) \{[\s\S]*?\r?\n  \})\r?\n\r?\n  async function applySilenceRemoval/);
  assert.ok(match, "resolveSilenceRemovalFailure is missing");

  const calls = [];
  const sandbox = {
    async rollbackSilenceRemoval(transactionId) {
      calls.push(["rollback", transactionId]);
      return { rollbackVerified: true };
    }
  };
  vm.runInNewContext(match[1], sandbox, { filename: "client/index.js" });

  const result = await sandbox.resolveSilenceRemovalFailure("transaction-1", "verification failed");
  assert.equal(result.mode, "rollback");
  assert.deepEqual(calls, [["rollback", "transaction-1"]]);
});

test("client silence coordinator keeps the committed sequence and completion result visible", () => {
  const client = read("client/index.js");
  const apply = client.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);
  const refresh = client.match(/async function refreshSilenceTargets\(options\) \{([\s\S]*?)\n  function renderSilenceTargets/);
  const renderOptions = client.match(/function renderSilenceSequenceOptions\(\) \{([\s\S]*?)\n  function renderSilenceRefreshGate/);

  assert.ok(apply, "applySilenceRemoval is missing");
  assert.ok(refresh, "refreshSilenceTargets is missing");
  assert.ok(renderOptions, "renderSilenceSequenceOptions is missing");
  assert.doesNotMatch(
    apply[1],
    /clearSilenceTargetsForSequenceChange\(\{ keepSelectedSequence: true \}\)/,
    "successful removal must not reset the workflow to the sequence-selection gate"
  );
  assert.match(apply[1], /transactionResult\.data\.activeSequenceKey/);
  assert.match(apply[1], /setSilenceSelectedSequence\(committedSequence\)/);
  assert.match(apply[1], /await refreshSilenceSequences\(\{ silent: true \}\)/);
  assert.match(apply[1], /await refreshSilenceTargets\(\{ committedRefresh: true, silent: true \}\)/);
  assert.match(refresh[1], /settings\.committedRefresh/);
  assert.match(
    renderOptions[1],
    /if \(!select\.value && list\.length && !state\.silenceSequenceListBusy\)/,
    "a stale sequence list must not replace the committed active sequence while refresh is loading"
  );
});

for (const fps of [24, 30, 60]) {
  test("silence cuts stay inside preserved speech padding at " + fps + " fps", () => {
    // Given: both deletion edges fall between frames, outside the nearest-frame midpoint.
    const { sandbox, qeRemoved } = createStaleDomHost({ qeRemove: true, timecodeRate: fps, frameDurationSeconds: 1 / fps });
    const start = 2 + 0.2 / fps;
    const end = 3 + 0.8 / fps;
    // When: the production host razors and removes the candidate.
    const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
      options: { ripple: true },
      targets: [{ id: "target-1", audioTrackIndex: 0, timelineStart: 0, timelineEnd: 10 }],
      ranges: [{ start, end, targetId: "target-1" }]
    })));
    // Then: frame quantization never expands the deletion into either preserved edge.
    assert.equal(response.ok, true, response.error);
    assert.equal(response.data.removedRanges, 1);
    assert.equal(qeRemoved.length, 1);
    assert.ok(qeRemoved[0].start >= start - 1e-7, "cut start must not eat the preceding word padding");
    assert.ok(qeRemoved[0].end <= end + 1e-7, "cut end must not eat the next word lead-in");
  });
}

test("silence removal preserves a short following clip outside the deletion range", () => {
  // Given: the surviving word onset is a two-frame fragment at 60 fps.
  const { sandbox, qeRemoved } = createStaleDomHost({ qeRemove: true, timelineEnd: 3 + 2 / 60 });
  // When: silence immediately before that fragment is removed.
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{ id: "target-1", audioTrackIndex: 0, timelineStart: 0, timelineEnd: 3 + 2 / 60 }],
    ranges: [{ start: 2, end: 3, targetId: "target-1" }]
  })));
  // Then: the 40 ms matching tolerance must never select the following fragment for deletion.
  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 1);
  assert.equal(qeRemoved.length, 1, "the adjacent speech fragment must survive");
  assert.equal(qeRemoved[0].end, 3);
});

test("regular DOM deletion preserves the adjacent short speech fragment", () => {
  // Given: Premiere exposes the split silent clip and a 20 ms following speech fragment.
  const { sandbox, audioTrack } = createStaleDomHost();
  const removed = [];
  audioTrack.clips = [
    { name: "silence", start: { seconds: 2 }, end: { seconds: 3 }, remove() { removed.push("silence"); } },
    { name: "speech", start: { seconds: 3 }, end: { seconds: 3.02 }, remove() { removed.push("speech"); } }
  ];
  // When: the existing cut is removed through the regular DOM path.
  const response = JSON.parse(sandbox.PremiereAgent.applySilenceRanges(JSON.stringify({
    options: { ripple: true },
    targets: [{ id: "target-1", audioTrackIndex: 0, timelineStart: 0, timelineEnd: 10 }],
    ranges: [{ start: 2, end: 3, targetId: "target-1" }]
  })));
  // Then: only the silent segment is selected for deletion.
  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.removedRanges, 1);
  assert.deepEqual(removed, ["silence"]);
});
