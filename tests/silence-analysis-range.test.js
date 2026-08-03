const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function createHost(options) {
  const settings = options || {};
  const projectItem = {
    name: "Narration.wav",
    nodeId: "project-item-1",
    getMediaPath() {
      return "C:\\media\\Narration.wav";
    }
  };
  const audioClip = {
    name: "Narration",
    nodeId: "audio-1",
    projectItem,
    start: { seconds: 0 },
    end: { seconds: 30 },
    inPoint: { seconds: 10 },
    outPoint: { seconds: 40 },
    isSelected() {
      return false;
    }
  };
  const selectedClip = {
    name: "Selected clip",
    nodeId: "selected-video-1",
    mediaType: "Video",
    projectItem,
    start: { seconds: 12 },
    end: { seconds: 18 },
    inPoint: { seconds: 22 },
    outPoint: { seconds: 28 }
  };
  const linkedSelectedAudio = {
    name: "Selected clip",
    nodeId: "selected-audio-1",
    mediaType: "Audio",
    projectItem,
    start: { seconds: 12 },
    end: { seconds: 18 },
    inPoint: { seconds: 22 },
    outPoint: { seconds: 28 }
  };
  const secondProjectItem = {
    name: "Second camera.mp4",
    nodeId: "project-item-2"
  };
  const secondSelectedClip = {
    name: "Second selected clip",
    nodeId: "selected-video-2",
    mediaType: "Video",
    projectItem: secondProjectItem,
    start: { seconds: 22 },
    end: { seconds: 28 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 6 }
  };
  const secondLinkedSelectedAudio = {
    name: "Second selected clip",
    nodeId: "selected-audio-2",
    mediaType: "Audio",
    projectItem: secondProjectItem,
    start: { seconds: 22 },
    end: { seconds: 28 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 6 }
  };
  if (settings.premiereSelectionMetadataVariant) {
    selectedClip.mediaType = undefined;
    linkedSelectedAudio.mediaType = undefined;
    selectedClip.projectItem = { name: "Camera A.mp4", nodeId: "video-project-item" };
    linkedSelectedAudio.projectItem = { name: "Camera A.mp4", nodeId: "audio-project-item" };
  }
  let inPoint = 5;
  let outPoint = 15;
  const sequence = {
    name: "Main",
    sequenceID: "sequence-1",
    timebase: "1001",
    zeroPoint: { seconds: 0 },
    end: { seconds: 30 },
    videoTracks: settings.premiereSelectionMetadataVariant || settings.multipleLinkedSelection ? [{
      clips: settings.multipleLinkedSelection ? [selectedClip, secondSelectedClip] : [selectedClip]
    }] : [],
    audioTracks: [{
      name: "Audio 1",
      clips: settings.multipleLinkedSelection ?
        [audioClip, linkedSelectedAudio, secondLinkedSelectedAudio] :
        (settings.premiereSelectionMetadataVariant ? [audioClip, linkedSelectedAudio] : [audioClip])
    }],
    getSelection() {
      if (settings.multipleLinkedSelection) {
        return [selectedClip, linkedSelectedAudio, secondSelectedClip, secondLinkedSelectedAudio];
      }
      return settings.linkedSelection ? [selectedClip, linkedSelectedAudio] : [selectedClip];
    },
    getInPoint() {
      return inPoint;
    },
    getOutPoint() {
      return outPoint;
    },
    setInPoint(value) {
      inPoint = Number(value);
    },
    setOutPoint(value) {
      outPoint = Number(value);
    }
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
  vm.runInNewContext(fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8"), sandbox, {
    filename: "host/index.jsx"
  });
  return {
    sandbox,
    setInOut(start, end) {
      inPoint = start;
      outPoint = end;
    },
    getInOut() {
      return { start: inPoint, end: outPoint };
    }
  };
}

test("silence target listing follows the subtitle tab selected, In/Out, and full range order", () => {
  const { sandbox } = createHost();
  const result = JSON.parse(sandbox.PremiereAgent.listSilenceTargets("{}"));

  assert.equal(result.ok, true, result.error);
  assert.deepEqual(Array.from(result.data.analysisRanges, (range) => range.mode), [
    "selected",
    "inout",
    "sequence"
  ]);
  assert.equal(result.data.analysisRanges[0].timelineStart, 12);
  assert.equal(result.data.analysisRanges[0].timelineEnd, 18);
  assert.deepEqual(Array.from(result.data.defaultAnalysisRangeIds), [result.data.analysisRanges[0].id]);
});

test("linked video and audio selection is reported as one current clip", () => {
  const { sandbox } = createHost({ linkedSelection: true });
  const result = JSON.parse(sandbox.PremiereAgent.listSilenceTargets("{}"));
  const selected = result.data.analysisRanges[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(selected.timelineStart, 12);
  assert.equal(selected.timelineEnd, 18);
  assert.equal(selected.selectedItemCount, 1, "linked video/audio TrackItems must count as one timeline clip");
  assert.doesNotMatch(selected.title, /2개/);
});

test("subtitle range counts a linked Premiere selection as one clip when TrackItem metadata differs", () => {
  const { sandbox } = createHost({
    linkedSelection: true,
    premiereSelectionMetadataVariant: true
  });
  const result = JSON.parse(sandbox.PremiereAgent.listSubtitleRanges("{}"));
  const selected = result.data.targets[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(selected.mode, "selected");
  assert.equal(selected.selectedItemCount, 1);
  assert.doesNotMatch(selected.title, /2개/);
});

test("subtitle selected range exposes every logical selected clip for the clip list", () => {
  const { sandbox } = createHost({ multipleLinkedSelection: true });
  const result = JSON.parse(sandbox.PremiereAgent.listSubtitleRanges("{}"));
  const selected = result.data.targets[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(selected.selectedItemCount, 2);
  assert.deepEqual(Array.from(selected.selectedClips, (clip) => ({
    name: clip.fileName,
    start: clip.timelineStart,
    end: clip.timelineEnd
  })), [
    { name: "Narration.wav", start: 12, end: 18 },
    { name: "Second camera.mp4", start: 22, end: 28 }
  ]);
});

test("silence target resolution re-reads In/Out and crops FFmpeg source bounds exactly", () => {
  const { sandbox, setInOut } = createHost();
  const listed = JSON.parse(sandbox.PremiereAgent.listSilenceTargets("{}"));
  const inOutRange = Array.from(listed.data.analysisRanges).find((range) => range.mode === "inout");
  setInOut(8, 12);

  const resolved = JSON.parse(sandbox.PremiereAgent.resolveSilenceTargets(JSON.stringify({
    sequenceKey: listed.data.sequenceKey,
    options: {
      scope: "selectedOrFirst",
      analysisRange: inOutRange
    },
    targets: listed.data.targets,
    targetIds: Array.from(listed.data.targets, (target) => target.id)
  })));

  assert.equal(resolved.ok, true, resolved.error);
  assert.equal(resolved.data.analysisRange.timelineStart, 8);
  assert.equal(resolved.data.analysisRange.timelineEnd, 12);
  assert.equal(resolved.data.targets.length, 1);
  assert.equal(resolved.data.targets[0].timelineStart, 8);
  assert.equal(resolved.data.targets[0].timelineEnd, 12);
  assert.equal(resolved.data.targets[0].sourceIn, 18);
  assert.equal(resolved.data.targets[0].sourceOut, 22);
});

test("selected silence range writes the live selection to sequence In/Out before A1 resolution", () => {
  const { sandbox, getInOut } = createHost();
  const listed = JSON.parse(sandbox.PremiereAgent.listSilenceTargets("{}"));

  assert.deepEqual(getInOut(), { start: 5, end: 15 });
  const applied = JSON.parse(sandbox.PremiereAgent.setSilenceSelectionInOut(JSON.stringify({
    sequenceKey: listed.data.sequenceKey
  })));

  assert.equal(applied.ok, true, applied.error);
  assert.equal(applied.data.analysisRange.mode, "selected");
  assert.equal(applied.data.analysisRange.timelineStart, 12);
  assert.equal(applied.data.analysisRange.timelineEnd, 18);
  assert.deepEqual(getInOut(), { start: 12, end: 18 });

  const resolved = JSON.parse(sandbox.PremiereAgent.resolveSilenceTargets(JSON.stringify({
    sequenceKey: listed.data.sequenceKey,
    options: {
      scope: "selectedOrFirst",
      analysisRange: applied.data.analysisRange
    },
    targets: listed.data.targets,
    targetIds: Array.from(listed.data.targets, (target) => target.id)
  })));

  assert.equal(resolved.ok, true, resolved.error);
  assert.equal(resolved.data.targets.length, 1);
  assert.equal(resolved.data.targets[0].timelineStart, 12);
  assert.equal(resolved.data.targets[0].timelineEnd, 18);
  assert.equal(resolved.data.targets[0].sourceIn, 22);
  assert.equal(resolved.data.targets[0].sourceOut, 28);
});

test("silence panel keeps live range rows without duplicate refresh choices", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const client = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /id="silenceAnalysisRangePanel"/);
  assert.doesNotMatch(html, /id="silenceRefreshGate"|id="refreshSilenceGateButton"/);
  assert.doesNotMatch(html, /id="silenceWorkModeTitle"|id="silenceWorkModeDescription"|id="silenceSequenceModeButton"|id="silenceClipModeButton"/);
  assert.doesNotMatch(html, /id="selectSilenceCurrentClipButton"/);
  assert.doesNotMatch(html, /id="selectSilenceFullRangeButton"/);
  assert.doesNotMatch(html, /id="refreshSilenceTargetsButton"|타임라인 구간 새로고침/);
  assert.doesNotMatch(html, /id="silenceAnalysisRangeHint"/);
  assert.doesNotMatch(html, /현재 선택 클립 범위는 선택된 모든 클립을 포함하는 인\/아웃을 사용합니다/);
  assert.match(html, /class="section-heading subtitle-source-heading silence-analysis-range-heading"/);
  assert.match(html, /class="subtitle-source-actions silence-analysis-range-actions"/);
  assert.match(html, /id="silenceAnalysisRangeList"/);
  assert.match(html, /id="silenceAnalysisRangeSummary"/);
  assert.ok(
    html.indexOf('id="silenceAnalysisRangeList"') < html.indexOf('id="silenceTargetList"'),
    "range choices must appear above the included A1 clip list in the left column"
  );
  assert.match(client, /function renderSilenceAnalysisRanges\(\)/);
  assert.match(client, /displayRanges\s*=\s*\[selectedRange\s*\|\|\s*\{[\s\S]*?title:\s*"현재 선택 클립"/);
  assert.match(client, /radio\.addEventListener\("click", function \(\) \{[\s\S]*?selectSilenceCurrentClipRange\(\)/);
  assert.match(client, /radio\.addEventListener\("change", function \(\) \{[\s\S]*?selectSilenceAnalysisRange\(this\.value\)/);
  assert.match(client, /async function selectSilenceCurrentClipRange\(\)/);
  assert.match(client, /hostJsonCall\("setSilenceSelectionInOut"/);
  assert.doesNotMatch(client, /selectSilenceCurrentClipButton/);
  assert.doesNotMatch(client, /selectSilenceFullRange/);
  assert.match(client, /silenceUiModel\.silenceTargetsForRange\(resolved, analysisRange\)/);
  assert.match(client, /analysisRange:\s*analysisRange/);
  assert.match(css, /\.silence-analysis-range-panel\s*\{/);
  assert.match(css, /\.subtitle-source-heading\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\) auto/);
  assert.match(css, /\.subtitle-source-actions\s*\{[\s\S]*?display:\s*flex/);
  assert.match(css, /\.silence-analysis-range-row\s*\{/);
});
