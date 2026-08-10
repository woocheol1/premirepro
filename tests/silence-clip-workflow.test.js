const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function read(filePath) {
  return fs.readFileSync(path.join(repoRoot, filePath), "utf8");
}

function createSelectedClipHost() {
  const projectItem = {
    name: "Interview.mov",
    nodeId: "project-item-1",
    getMediaPath() {
      return "C:\\media\\Interview.mov";
    }
  };
  const videoClip = {
    name: "Interview",
    nodeId: "video-1",
    projectItem,
    start: { seconds: 12 },
    end: { seconds: 22 },
    isSelected() {
      return true;
    }
  };
  const audioClip = {
    name: "Interview",
    nodeId: "audio-1",
    projectItem,
    start: { seconds: 12 },
    end: { seconds: 22 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 10 },
    isSelected() {
      return true;
    }
  };
  const sequence = {
    name: "Main",
    sequenceID: "sequence-1",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 60 },
    videoTracks: [{ name: "Video 1", clips: [videoClip] }],
    audioTracks: [
      { name: "Audio 1", clips: [] },
      { name: "Audio 2", clips: [audioClip] }
    ]
  };
  const sandbox = {
    app: {
      enableQE() {},
      project: { activeSequence: sequence }
    },
    Time: function Time() {
      this.seconds = 0;
      this.ticks = "0";
    },
    File: function File() {},
    Folder: function Folder() {}
  };
  vm.runInNewContext(read("host/index.jsx"), sandbox, { filename: "host/index.jsx" });
  return { sandbox, audioClip };
}

function createAudioOnlySelectedClipHost() {
  const projectItem = {
    name: "Voice.wav",
    nodeId: "audio-project-item-1",
    getMediaPath() {
      return "C:\\media\\Voice.wav";
    }
  };
  const audioClip = {
    name: "Voice",
    nodeId: "audio-only-1",
    projectItem,
    start: { seconds: 3 },
    end: { seconds: 13 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 10 },
    isSelected() {
      return true;
    }
  };
  const sequence = {
    name: "Voice edit",
    sequenceID: "audio-sequence-1",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 30 },
    videoTracks: [{ name: "Video 1", clips: [] }],
    audioTracks: [{ name: "Audio 1", clips: [audioClip] }]
  };
  const sandbox = {
    app: {
      enableQE() {},
      project: { activeSequence: sequence }
    },
    Time: function Time() {
      this.seconds = 0;
      this.ticks = "0";
    },
    File: function File() {},
    Folder: function Folder() {}
  };
  vm.runInNewContext(read("host/index.jsx"), sandbox, { filename: "host/index.jsx" });
  return { sandbox };
}

test("silence tab omits the duplicate work-mode switch while retaining clip automation internals", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");

  for (const id of [
    "silenceClipGate",
    "confirmSilenceClipSelectionButton",
    "silenceClipSelectionSummary"
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} is missing`);
  }

  assert.doesNotMatch(html, /id="silenceWorkModeTitle"|id="silenceWorkModeDescription"|id="silenceSequenceModeButton"|id="silenceClipModeButton"/);
  assert.doesNotMatch(js, /on\(els\.silenceSequenceModeButton|on\(els\.silenceClipModeButton/);
  assert.match(js, /on\(els\.confirmSilenceClipSelectionButton,\s*"click",\s*confirmSilenceClipSelection\)/);
  assert.match(js, /hostJsonCall\("inspectSilenceClipSelection"/);
  assert.match(js, /hostJsonCall\("resolveSilenceClipSelection"/);
  assert.match(js, /hostJsonCall\("beginSilenceRemovalTransaction"/);
  assert.match(js, /applyPayload\.sequenceKey = String\(transactionResult\.data\.stagedSequenceKey/);
  assert.doesNotMatch(
    js.match(/async function applySilenceRemoval\(\) \{[\s\S]*?\n  function silenceRemovalPayload/)[0],
    /hostJsonCall\("applySilenceRangesToSelectedClip"/
  );
  assert.doesNotMatch(css, /\.silence-work-mode-switch|\.silence-work-mode-actions/);
  assert.match(css, /\.silence-command-dock/);
});

test("selected-clip silence automation stages edits in a temporary subsequence", () => {
  const host = read("host/index.jsx");

  assert.match(host, /function inspectSilenceClipSelection\(/);
  assert.match(host, /function resolveSilenceClipSelection\(/);
  assert.match(host, /function applySilenceRangesToSelectedClip\(/);
  assert.match(host, /\.createSubsequence\(false\)/);
  assert.match(host, /applySilenceRanges\(nestedPayload\)/);
  assert.match(host, /applySilenceRanges\(originalPayload\)/);
  assert.match(host, /\.deleteSequence\(temporarySequence\)/);
  assert.match(host, /inspectSilenceClipSelection:\s*function/);
  assert.match(host, /resolveSilenceClipSelection:\s*function/);
  assert.match(host, /applySilenceRangesToSelectedClip:\s*function/);
});

test("selected-clip host confirms one linked group and rejects stale selection", () => {
  const { sandbox, audioClip } = createSelectedClipHost();
  const inspected = JSON.parse(sandbox.PremiereAgent.inspectSilenceClipSelection("{}"));

  assert.equal(inspected.ok, true, inspected.error);
  assert.equal(inspected.data.selectedVideoCount, 1);
  assert.equal(inspected.data.selectedAudioCount, 1);
  assert.equal(inspected.data.targets.length, 1);
  assert.equal(inspected.data.targets[0].audioTrackIndex, 1);
  assert.equal(inspected.data.targets[0].workMode, "clip");
  assert.equal(inspected.data.targets[0].mediaPath, "");

  const resolved = JSON.parse(sandbox.PremiereAgent.resolveSilenceClipSelection(JSON.stringify({
    sequenceKey: inspected.data.sequenceKey,
    selectionKey: inspected.data.selectionKey
  })));
  assert.equal(resolved.ok, true, resolved.error);
  assert.equal(resolved.data.targets[0].mediaPath, "C:\\media\\Interview.mov");

  audioClip.start = { seconds: 13 };
  const stale = JSON.parse(sandbox.PremiereAgent.resolveSilenceClipSelection(JSON.stringify({
    sequenceKey: inspected.data.sequenceKey,
    selectionKey: inspected.data.selectionKey
  })));
  assert.equal(stale.ok, false);
  assert.match(stale.error, /selection changed/i);
});


test("selected-clip silence scan accepts one audio-only timeline clip", () => {
  const { sandbox } = createAudioOnlySelectedClipHost();
  const inspected = JSON.parse(sandbox.PremiereAgent.inspectSilenceClipSelection("{}"));

  assert.equal(inspected.ok, true, inspected.error);
  assert.equal(inspected.data.selectedVideoCount, 0);
  assert.equal(inspected.data.selectedAudioCount, 1);
  assert.equal(inspected.data.selectedClipName, "Voice");
  assert.equal(inspected.data.targets.length, 1);

  const resolved = JSON.parse(sandbox.PremiereAgent.resolveSilenceClipSelection(JSON.stringify({
    sequenceKey: inspected.data.sequenceKey,
    selectionKey: inspected.data.selectionKey
  })));
  assert.equal(resolved.ok, true, resolved.error);
  assert.equal(resolved.data.targets[0].mediaPath, "C:\\media\\Voice.wav");
});

test("silence removal refreshes the staging timeline after QE razor DOM misses", () => {
  const client = read("client/index.js");
  const host = read("host/index.jsx");
  const apply = client.match(/async function applySilenceRemoval\(\) \{([\s\S]*?)\n  function silenceRemovalPayload/);

  assert.ok(apply, "applySilenceRemoval is missing");
  assert.match(apply[1], /retryRanges\.length[\s\S]*?hostJsonCall\("refreshSilenceRemovalTransaction"/);
  assert.match(host, /function refreshSilenceRemovalTransaction\(/);
  assert.match(host, /openSilenceSequence\(transaction\.originalSequence\)[\s\S]*?openSilenceSequence\(stagedSequence\)/);
  assert.match(host, /refreshSilenceRemovalTransaction:\s*function/);
});
