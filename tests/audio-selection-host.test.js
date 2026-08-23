const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function createHost(options = {}) {
  const projectItem = {
    name: options.nested ? "Nested interview" : "Interview.mov",
    nodeId: "project-item-1",
    isSequence() {
      return !!options.nested;
    },
    getMediaPath() {
      return options.nested ? "" : "C:\\media\\Interview.mov";
    }
  };
  const videoProjectItem = options.separateProjectItems ? {
    name: "Interview.mov",
    nodeId: "project-item-video-2",
    isSequence() {
      return false;
    },
    getMediaPath() {
      return "C:\\media\\Interview.mov";
    }
  } : projectItem;
  const audioClip = {
    name: "Interview",
    nodeId: "audio-1",
    mediaType: "Audio",
    projectItem,
    start: { seconds: options.audioStart ?? 12 },
    end: { seconds: options.audioEnd ?? 22 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 10 },
    components: [],
    getSpeed() {
      return 1;
    },
    isSelected() {
      return false;
    }
  };
  const videoClip = options.nested || options.selectVideo ? {
    name: "Interview",
    nodeId: "video-1",
    mediaType: "Video",
    projectItem: videoProjectItem,
    start: { seconds: 12 },
    end: { seconds: 22 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 10 },
    components: [],
    isSelected() {
      return !!options.videoTrackSelected;
    }
  } : null;
  const sequence = {
    name: options.stalePublicActive ? "Opened nested timeline" : "Main",
    sequenceID: "sequence-1",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 60 },
    videoTracks: videoClip ? [{ name: "Video 1", clips: [videoClip] }] : [],
    audioTracks: options.noAudioTrack ? [] : [{ name: "Audio 1", clips: [audioClip] }],
    getSelection() {
      return options.selectionApiEmpty ? [] : [videoClip || audioClip];
    }
  };
  const stagingSequence = {
    name: "TF Silence staging silence-fixture-1",
    sequenceID: "sequence-staging",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 60 },
    videoTracks: [],
    audioTracks: [],
    getSelection() {
      return [];
    }
  };
  let activeSequence = options.stalePublicActive ? stagingSequence : sequence;
  let sequences = options.stalePublicActive ? [stagingSequence, sequence] : [sequence];
  if (options.realNestedProject) {
    const nestedProjectItem = {
      name: "Nested interview",
      nodeId: "nested-sequence-project-item",
      isSequence() {
        return true;
      },
      getMediaPath() {
        return "";
      }
    };
    const nestedTrackItem = {
      name: "Nested interview",
      nodeId: "outer-nested-video",
      mediaType: "Video",
      projectItem: nestedProjectItem,
      start: { seconds: 12 },
      end: { seconds: 22 },
      inPoint: { seconds: 0 },
      outPoint: { seconds: 10 },
      isSelected() {
        return true;
      }
    };
    const parentSequence = {
      name: "Main",
      sequenceID: "sequence-parent",
      timebase: "1001",
      zeroPoint: { seconds: 0 },
      end: { seconds: 60 },
      videoTracks: [{ name: "Video 1", clips: [nestedTrackItem] }],
      audioTracks: [],
      getSelection() {
        return [nestedTrackItem];
      }
    };
    sequence.name = "Nested interview";
    sequence.sequenceID = "sequence-child";
    sequence.projectItem = nestedProjectItem;
    activeSequence = parentSequence;
    sequences = [parentSequence, sequence];
  }
  const sandbox = {
    app: {
      enableQE() {},
      project: {
        activeSequence,
        sequences,
        openSequence(sequenceID) {
          const found = this.sequences.find((candidate) => candidate.sequenceID === sequenceID);
          if (!found) {
            return false;
          }
          this.activeSequence = found;
          return true;
        }
      }
    },
    qe: options.stalePublicActive ? {
      project: {
        getActiveSequence() {
          return { name: sequence.name, guid: sequence.sequenceID };
        }
      }
    } : undefined,
    Time: function Time() {
      this.seconds = 0;
      this.ticks = "0";
    },
    File: function File() {},
    Folder: function Folder() {}
  };
  vm.runInNewContext(fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8"), sandbox, {
    filename: "host/index.jsx"
  });
  return sandbox;
}

test("audio utility resolves the active sequence's live selection before applying", () => {
  const sandbox = createHost();
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1);
  assert.equal(response.data.results[0].clips[0].clipName, "Interview");
  assert.equal(response.data.results[0].clips[0].audioTrackIndex, 0);
});

test("audio utility applies only to the selected clip when adjacent clips share the same source", () => {
  const sandbox = createHost({ selectVideo: true });
  const sequence = sandbox.app.project.activeSequence;
  const selectedClip = sequence.audioTracks[0].clips[0];
  const selectedVideoClip = sequence.videoTracks[0].clips[0];
  const beforeClip = Object.assign({}, selectedClip, {
    nodeId: "audio-before",
    start: { seconds: 2 },
    end: { seconds: 12 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 10 },
    components: []
  });
  const afterClip = Object.assign({}, selectedClip, {
    nodeId: "audio-after",
    start: { seconds: 22 },
    end: { seconds: 32 },
    inPoint: { seconds: 20 },
    outPoint: { seconds: 30 },
    components: []
  });
  sequence.audioTracks[0].clips = [beforeClip, selectedClip, afterClip];
  sequence.getSelection = () => [selectedVideoClip, selectedClip];

  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [
      { type: "inspectSelectedAudioClips" },
      { type: "applyAudioSpeedPitch", speedPercent: 140, pitchRatio: 0.71 }
    ]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1);
  assert.equal(response.data.results[0].clips[0].clipIndex, 1);
  assert.equal(response.data.results[1].selectedCount, 1);
});

test("audio utility follows the focused nested timeline when the public active sequence is stale staging", () => {
  const sandbox = createHost({ selectVideo: true, stalePublicActive: true });
  const listed = JSON.parse(sandbox.PremiereAgent.listProjectSequences(JSON.stringify({
    preferTimelineFocus: true
  })));
  const inspected = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(listed.ok, true, listed.error);
  assert.equal(listed.data.activeSequence.sequenceID, "sequence-1", "Audio must expose the QE-focused nested timeline, not TF Silence staging");
  assert.equal(inspected.ok, true, inspected.error);
  assert.equal(inspected.data.results[0].selectedCount, 1, "Audio must inspect selection inside the QE-focused nested timeline");
});

test("audio utility recognizes a selected nested sequence through its linked audio track", () => {
  const sandbox = createHost({ nested: true });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1);
  assert.equal(response.data.results[0].clips[0].clipName, "Interview");
  assert.equal(response.data.results[0].clips[0].audioTrackIndex, 0);
});

test("audio utility resolves the selected clip inside a nested sequence from the parent nested TrackItem", () => {
  const sandbox = createHost({ realNestedProject: true, selectVideo: true });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(
    response.data.results[0].selectedCount,
    1,
    "a selected inner clip must be resolved through parent TrackItem.projectItem -> child Sequence.projectItem"
  );
  assert.equal(response.data.results[0].clips[0].clipName, "Interview");
  assert.equal(response.data.results[0].clips[0].audioTrackIndex, 0);

  const applied = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "applyAudioSpeedPitch", speedPercent: 140, pitchRatio: 0.71 }]
  })));
  assert.equal(applied.ok, true, applied.error);
  assert.equal(applied.data.results[0].selectedCount, 1, "apply must keep the resolved inner selection");
  assert.equal(sandbox.app.project.activeSequence.sequenceID, "sequence-child", "apply must activate the child sequence before using QE");
});

test("audio utility recognizes linked audio when a video clip is selected inside an opened nested sequence", () => {
  const sandbox = createHost({ selectVideo: true });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1, "selected inner video must resolve its linked audio clip");
  assert.equal(response.data.results[0].clips[0].audioTrackIndex, 0);
});

test("audio utility recognizes a selected nested sequence when linked audio bounds differ by one frame", () => {
  const sandbox = createHost({ nested: true, audioStart: 12.04, audioEnd: 21.96 });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1, "one-frame nested A/V rounding must not look like no clip selection");
  assert.equal(response.data.results[0].clips[0].audioTrackIndex, 0);
});

test("audio utility follows the selected inner clip range when linked audio has a split edit", () => {
  const sandbox = createHost({ selectVideo: true, audioStart: 12.25, audioEnd: 21.75 });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1, "selected inner video range must resolve its overlapping source audio");
  assert.equal(response.data.results[0].clips[0].audioTrackIndex, 0);
});

test("audio utility follows Silence Removal media matching when nested linked items expose different IDs", () => {
  const sandbox = createHost({ selectVideo: true, separateProjectItems: true, audioStart: 12.25, audioEnd: 21.75 });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [
      { type: "inspectSelectedAudioClips" },
      { type: "applyAudioSpeedPitch", speedPercent: 140, pitchRatio: 0.71 }
    ]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1, "same-media nested V/A items must match even when Premiere exposes different project item IDs");
  assert.equal(response.data.results[0].clips[0].audioTrackIndex, 0);
  assert.equal(response.data.failed, 0, "apply must reach the selected nested audio target instead of returning a no-selection error");
  assert.equal(response.data.results[1].selectedCount, 1);
});

test("audio utility follows the selected TrackItem fallback when nested getSelection is empty", () => {
  const sandbox = createHost({
    selectVideo: true,
    separateProjectItems: true,
    selectionApiEmpty: true,
    videoTrackSelected: true
  });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [
      { type: "inspectSelectedAudioClips" },
      { type: "applyAudioSpeedPitch", speedPercent: 140, pitchRatio: 0.71 }
    ]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 1, "selected nested TrackItem must be resolved when Premiere getSelection() is empty");
  assert.equal(response.data.failed, 0, "apply must not return a no-selection error for the selected nested TrackItem");
  assert.equal(response.data.results[1].selectedCount, 1);
});

test("audio utility reports a nested selection when its outer audio track is unavailable", () => {
  const sandbox = createHost({ nested: true, noAudioTrack: true });
  const response = JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({
    actions: [{ type: "inspectSelectedAudioClips" }]
  })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.results[0].selectedCount, 0);
  assert.equal(response.data.results[0].nestedSelection, true);
  assert.match(response.data.results[0].selectionMessage, /중첩 클립.*연결된 오디오/);
});
