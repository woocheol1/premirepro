const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");

const repoRoot = path.resolve(__dirname, "..");
const codexAdapter = require("../client/codex-adapter.js");

function read(filePath) {
  return fs.readFileSync(path.join(repoRoot, filePath), "utf8");
}

function createFrameCaptureHostSandbox(options = {}) {
  const host = read("host/index.jsx");
  const files = new Map();
  const exportCalls = [];
  const removedFiles = [];
  const outputPath = options.outputPath || "C:\\Temp\\tf-frame-source.png";
  (options.existingFiles || []).forEach((filePath) => files.set(filePath, 128));
  const sequence = {
    name: "Harness Sequence",
    sequenceID: "seq-frame",
    timebase: 30,
    end: { seconds: 60 },
    zeroPoint: { seconds: 0 },
    getPlayerPosition() {
      return { seconds: 7.5, ticks: String(Math.round(7.5 * 254016000000)) };
    },
    getSettings() {
      return {
        videoFrameRate: { seconds: 1 / 30 },
        videoDisplayFormat: 104
      };
    }
  };

  function FileMock(filePath) {
    this.fsName = String(filePath || "");
    this.name = path.win32.basename(this.fsName);
    this.parent = {
      fsName: path.win32.dirname(this.fsName),
      exists: true,
      create() {
        return true;
      }
    };
  }

  Object.defineProperty(FileMock.prototype, "exists", {
    get() {
      return files.has(this.fsName);
    }
  });

  Object.defineProperty(FileMock.prototype, "length", {
    get() {
      return files.get(this.fsName) || 0;
    }
  });

  FileMock.prototype.remove = function () {
    removedFiles.push(this.fsName);
    return files.delete(this.fsName);
  };

  const qeSequence = {
    CTI: { timecode: "00:00:07:15" },
    exportFramePNG() {
      const args = Array.prototype.slice.call(arguments);
      exportCalls.push(args);
      if (options.throwOnOneArg && args.length < 2) {
        throw new Error("Not Enough Parameters");
      }
      if (options.doubleExtensionOutput && args.length === 2) {
        files.set(args[1] + ".png", 128);
        return true;
      }
      if (options.createExpectedOutput && args.length === 2) {
        files.set(args[1], 128);
        return true;
      }
      return false;
    }
  };

  const sandbox = {
    console,
    JSON,
    Math,
    Date,
    String,
    Number,
    Boolean,
    Object,
    Array,
    isNaN,
    parseInt,
    parseFloat,
    isFinite,
    app: {
      enableQE() {},
      project: {
        activeSequence: sequence
      }
    },
    qe: {
      project: {
        getActiveSequence() {
          return qeSequence;
        }
      }
    },
    Time: function Time() {
      this.seconds = 0;
      this.ticks = "0";
      this.getFormatted = function () {
        return "00:00:07:15";
      };
    },
    File: FileMock,
    Folder: function Folder() {}
  };

  vm.runInNewContext(host, sandbox);
  return { sandbox, files, exportCalls, removedFiles, outputPath };
}

function parsePremiereAgentResult(text) {
  const parsed = JSON.parse(text);
  if (!parsed.ok) {
    throw new Error(parsed.error || "PremiereAgent call failed");
  }
  return parsed.data;
}

function createSubtitleHostSandbox(options = {}) {
  const host = read("host/index.jsx");
  const files = new Set();
  const exportCalls = [];
  const inOutState = { inPoint: 0, outPoint: 60 };
  const nestedProjectItem = options.projectItem || {
    name: "Nested Timeline",
    nodeId: "project-nested-1",
    type: 4,
    getMediaPath() {
      return "";
    },
    isSequence() {
      return true;
    }
  };
  const selectedClip = Object.assign({
    name: "Nested Clip",
    mediaType: "Video",
    nodeId: "clip-nested-1",
    start: { seconds: 10 },
    end: { seconds: 22 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 12 },
    projectItem: nestedProjectItem
  }, options.selectedClip || {});
  const selectedItems = Object.prototype.hasOwnProperty.call(options, "selectedItems")
    ? options.selectedItems
    : [selectedClip];
  const audioClip = Object.assign({
    name: "Nested Audio",
    mediaType: "Audio",
    nodeId: "audio-nested-1",
    start: { seconds: 10 },
    end: { seconds: 22 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 12 },
    projectItem: {
      name: "nested-audio.wav",
      getMediaPath() {
        return "C:\\Fixture\\nested-audio.wav";
      },
      isSequence() {
        return false;
      }
    }
  }, options.audioClip || {});
  const captionItems = Object.prototype.hasOwnProperty.call(options, "captionItems")
    ? options.captionItems
    : [];
  const captionTracks = Object.prototype.hasOwnProperty.call(options, "captionTracks")
    ? options.captionTracks.map((track) => ({ name: track.name, items: track.items || [] }))
    : (captionItems.length ? [{ name: "Caption 1", items: captionItems }] : []);
  const sequence = {
    name: "Subtitle Harness Sequence",
    sequenceID: "seq-subtitle",
    timebase: 30,
    zeroPoint: { seconds: 0 },
    end: { seconds: 60 },
    getInPoint() {
      return inOutState.inPoint;
    },
    getOutPoint() {
      return inOutState.outPoint;
    },
    setInPoint(value) {
      inOutState.inPoint = Number(value);
    },
    setOutPoint(value) {
      inOutState.outPoint = Number(value);
    },
    exportAsMediaDirect(outputPath, presetPath, rangeMode) {
      exportCalls.push({ outputPath, presetPath, rangeMode, inPoint: inOutState.inPoint, outPoint: inOutState.outPoint });
      files.add(String(outputPath));
      return true;
    },
    getSelection() {
      return selectedItems;
    },
    videoTracks: {
      numTracks: 1,
      0: {
        name: "V1",
        clips: {
          numItems: 1,
          0: selectedClip
        }
      }
    },
    audioTracks: {
      numTracks: 1,
      0: {
        name: "A1",
        clips: {
          numItems: 1,
          0: audioClip
        }
      }
    },
    getCaptionTrackCount() {
      return captionTracks.length;
    },
    getCaptionTrack(index) {
      return captionTracks[index] || null;
    }
  };
  const sandbox = {
    console,
    JSON,
    Math,
    Date,
    String,
    Number,
    Boolean,
    Object,
    Array,
    isNaN,
    parseInt,
    parseFloat,
    isFinite,
    app: {
      project: {
        name: "Subtitle Harness Project",
        path: "C:\\Fixture\\subtitle-harness.prproj",
        rootItem: { children: { numItems: 0 } },
        activeSequence: sequence
      }
    },
    Time: function TimeMock() {},
    File: function FileMock(filePath) {
      this.fsName = String(filePath || "");
      this.exists = files.has(this.fsName);
    },
    Folder: function FolderMock(folderPath) {
      this.fsName = String(folderPath || "");
      this.exists = false;
    }
  };

  vm.runInNewContext(host, sandbox);
  return { sandbox, sequence, selectedClip, exportCalls, inOutState };
}

function createPremiereEffectHostSandbox(options = {}) {
  const host = read("host/index.jsx");
  const effectsHost = read("host/effects.jsx");
  const effectCalls = [];
  const myDocumentsPath = options.myDocumentsPath || "C:\\Fixture\\Documents";
  const userDataPath = options.userDataPath || "C:\\Fixture\\UserData";
  const appDataPath = options.appDataPath || "C:\\Fixture\\AppData";
  const folderTree = options.folderTree || {};
  const fileContents = new Map(Object.entries(options.fileContents || {}));
  const selected = [];
  const videoComponentState = {
    numItems: Number.isFinite(options.videoComponentCount) ? options.videoComponentCount : 0
  };
  const audioComponentState = {
    numItems: Number.isFinite(options.audioComponentCount) ? options.audioComponentCount : 0
  };
  const clip = {
    name: "Selected Clip",
    mediaType: "Video",
    nodeId: "clip-1",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: videoComponentState,
    isSelected() {
      return selected.length > 0;
    }
  };
  if (options.selected !== false) {
    selected.push(clip);
  }
  const audioClip = {
    name: "Selected Audio Clip",
    mediaType: "Audio",
    nodeId: "audio-clip-1",
    start: { seconds: 1 },
    end: { seconds: 5 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 4 },
    components: audioComponentState,
    isSelected() {
      return !!options.audioSelected;
    }
  };
  const videoTrack = {
    clips: {
      numItems: options.unresolvedVideoSelection ? 0 : 1,
      0: options.unresolvedVideoSelection ? null : clip
    }
  };
  const audioTrack = {
    name: "A1",
    clips: {
      numItems: options.audioSelected ? 1 : 0,
      0: audioClip
    }
  };
  const sequence = {
    name: "Harness Sequence",
    sequenceID: "seq-effects",
    getSelection() {
      return selected;
    },
    videoTracks: {
      numTracks: 1,
      0: videoTrack
    },
    audioTracks: {
      numTracks: options.audioSelected ? 1 : 0,
      0: audioTrack
    }
  };
  const qeClip = {
    name: "Selected Clip",
    type: "Clip",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: videoComponentState,
    addVideoEffect(effect) {
      effectCalls.push({ method: "addVideoEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        videoComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    },
    addEffect(effect) {
      effectCalls.push({ method: "addEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        videoComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    }
  };
  Object.assign(qeClip, options.qeClip || {});
  if (options.qeClipNoApplyMethods) {
    delete qeClip.addVideoEffect;
    delete qeClip.addEffect;
  }
  const qeVideoTrack = {
    numItems: 1,
    getItemAt(index) {
      return index === 0 ? qeClip : null;
    }
  };
  const qeAudioClip = {
    name: "Selected Audio Clip",
    type: "Clip",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: audioComponentState,
    addAudioEffect(effect) {
      effectCalls.push({ method: "addAudioEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        audioComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    },
    addEffect(effect) {
      effectCalls.push({ method: "addEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        audioComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    }
  };
  Object.assign(qeAudioClip, options.qeAudioClip || {});
  const qeAudioTrack = {
    numItems: options.audioSelected ? 1 : 0,
    getItemAt(index) {
      return index === 0 && options.audioSelected ? qeAudioClip : null;
    }
  };
  const qeSequence = {
    getVideoTrackAt(index) {
      return index === 0 ? qeVideoTrack : null;
    },
    getAudioTrackAt(index) {
      return index === 0 && options.audioSelected ? qeAudioTrack : null;
    }
  };
  const videoEffects = Object.prototype.hasOwnProperty.call(options, "videoEffects") ? options.videoEffects : {
    numItems: 2,
    0: { name: "Gaussian Blur", category: "Blur & Sharpen" },
    1: { name: "Directional Blur", category: "Blur & Sharpen" }
  };
  const audioEffects = Object.prototype.hasOwnProperty.call(options, "audioEffects") ? options.audioEffects : null;
  const presetEffects = Object.prototype.hasOwnProperty.call(options, "presetEffects") ? options.presetEffects : null;
  function FileMock(filePath) {
    this.fsName = String(filePath || "");
    this.fullName = this.fsName;
    this.name = path.win32.basename(this.fsName);
    this.encoding = "";
    this.parent = { fsName: path.win32.dirname(this.fsName) };
  }
  Object.defineProperty(FileMock.prototype, "exists", {
    get() {
      return /[\\\/]effects\.jsx$/i.test(this.fsName) || fileContents.has(this.fsName);
    }
  });
  Object.defineProperty(FileMock.prototype, "length", {
    get() {
      return (fileContents.get(this.fsName) || "").length;
    }
  });
  FileMock.prototype.open = function () {
    return this.exists;
  };
  FileMock.prototype.read = function () {
    return fileContents.get(this.fsName) || "";
  };
  FileMock.prototype.close = function () {};
  function FolderMock(folderPath) {
    this.fsName = String(folderPath || "");
    this.fullName = this.fsName;
    this.name = path.win32.basename(this.fsName);
  }
  Object.defineProperty(FolderMock.prototype, "exists", {
    get() {
      return Object.prototype.hasOwnProperty.call(folderTree, this.fsName);
    }
  });
  FolderMock.prototype.getFiles = function () {
    return (folderTree[this.fsName] || []).map((entry) => {
      const entryPath = typeof entry === "string" ? entry : entry.path;
      const entryType = typeof entry === "string" ? "" : entry.type;
      if (entryType === "folder" || Object.prototype.hasOwnProperty.call(folderTree, entryPath)) {
        return new FolderMock(entryPath);
      }
      return new FileMock(entryPath);
    });
  };
  FolderMock.myDocuments = new FolderMock(myDocumentsPath);
  FolderMock.userData = new FolderMock(userDataPath);
  FolderMock.appData = new FolderMock(appDataPath);
  const qeProject = {
    getActiveSequence() {
      return qeSequence;
    },
    getVideoEffectList() {
      if (options.videoEffectsError) {
        throw new Error(options.videoEffectsError);
      }
      return videoEffects;
    },
    getAudioEffectList() {
      if (options.audioEffectsError) {
        throw new Error(options.audioEffectsError);
      }
      return audioEffects;
    },
    getEffectPresetList() {
      if (options.presetEffectsError) {
        throw new Error(options.presetEffectsError);
      }
      return presetEffects;
    },
    getPresetList() {
      if (options.genericPresetError) {
        throw new Error(options.genericPresetError);
      }
      return options.genericPresetEffects || null;
    },
    getVideoEffectByName(name) {
      return { name: String(name || "") };
    },
    getAudioEffectByName(name) {
      return { name: String(name || "") };
    }
  };
  if (options.omitPresetListMethods) {
    delete qeProject.getEffectPresetList;
    delete qeProject.getPresetList;
  }
  Object.assign(qeProject, options.qeProject || {});
  const sandbox = {
    console,
    JSON,
    Math,
    Date,
    String,
    Number,
    Boolean,
    Object,
    Array,
    isNaN,
    parseInt,
    parseFloat,
    isFinite,
    app: {
      enableQE() {},
      getPProPrefPath: options.getPProPrefPath,
      getPProSystemPrefPath: options.getPProSystemPrefPath,
      project: {
        activeSequence: sequence
      }
    },
    qe: {
      project: qeProject
    },
    File: FileMock,
    Folder: FolderMock,
    Time: function TimeMock() {}
  };

  sandbox.$ = {
    fileName: path.resolve(__dirname, "..", "host", "index.jsx"),
    evalFile() {
      vm.runInNewContext(effectsHost, sandbox);
    }
  };
  vm.runInNewContext(host.replace("var PREMIERE_EFFECTS_ENABLED = false;", "var PREMIERE_EFFECTS_ENABLED = true;"), sandbox);
  return { sandbox, effectCalls };
}

test("auto edit tab uses an active-snapshot bounded planner and verified structural transaction apply", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const transactionJs = read("client/auto-edit-transaction.js");
  const css = read("client/styles.css");
  const host = read("host/index.jsx");
  const frameAiIndex = html.indexOf('id="frameAiToolButton"');
  const autoEditIndex = html.indexOf('id="autoEditToolButton"');
  const silenceIndex = html.indexOf('id="silenceToolButton"');
  const autoEditDetailEnd = html.indexOf('id="utilityDetail"', autoEditIndex);
  const autoEditMarkup = html.slice(html.indexOf('id="autoEditDetail"'), autoEditDetailEnd);
  const modelLoaderIndex = html.indexOf('src="./auto-edit-model.js"');
  const plannerLoaderIndex = html.indexOf('src="./auto-edit-planner.js"');
  const transactionLoaderIndex = html.indexOf('src="./auto-edit-transaction.js"');
  const controllerLoaderIndex = html.indexOf('src="./index.js"');
  const refreshSequencesMatch = js.match(/async function refreshAutoEditSequences\(options\) \{([\s\S]*?)\n  function autoEditReusableSignals/);
  const inventoryBridgeMatch = js.match(/async function readTimelineInventory\(\) \{([\s\S]*?)\n  \}\n\n  async function readAutoEditHostSnapshot/);
  const snapshotBridgeMatch = js.match(/async function readAutoEditHostSnapshot\(\) \{([\s\S]*?)\n  \}/);
  const scanMatch = js.match(/async function scanAutoEditSequence\(\) \{([\s\S]*?)\n  function buildAutoEditCodexPrompt/);
  const promptMatch = js.match(/function buildAutoEditCodexPrompt\(([\s\S]*?)\n  function autoEditCodexRootPath/);
  const generateMatch = js.match(/async function generateAutoEditProposal\(\) \{([\s\S]*?)\n  async function applyAutoEditProposal/);
  const applyMatch = js.match(/async function applyAutoEditProposal\(\) \{([\s\S]*?)\n  function renderAutoEditProposal/);
  const hostApplyMatch = host.match(/function applyAutoEditActions\(payload\) \{([\s\S]*?)\n  function applyAction\(/);

  assert.ok(autoEditIndex > frameAiIndex, "Auto Edit tab should follow Frame AI");
  assert.ok(autoEditIndex < silenceIndex, "Auto Edit tab should sit before silence removal");
  for (const id of [
    "autoEditToolButton",
    "autoEditDetail",
    "autoEditSequenceGate",
    "refreshAutoEditSequencesButton",
    "autoEditModeInput",
    "autoEditFastStrategyInput",
    "autoEditEssentialStrategyInput",
    "autoEditInstructionInput",
    "cancelAutoEditAnalysisButton",
    "scanAutoEditSequenceButton",
    "generateAutoEditProposalButton",
    "applyAutoEditProposalButton",
    "autoEditSequenceSummary",
    "autoEditProposalSummary",
    "autoEditActionList"
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'), id + " is missing");
    assert.match(js, new RegExp('"' + id + '"'), id + " is not cached");
  }
  assert.match(autoEditMarkup, /id="autoEditActiveSequenceName"/);
  assert.match(autoEditMarkup, /id="autoEditSequenceGate"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(autoEditMarkup, /id="refreshAutoEditSequencesButton"[^>]*aria-label="활성 시퀀스 새로고침"/);
  assert.doesNotMatch(autoEditMarkup, /id="autoEditSequenceSelect"|<select\b/);
  assert.doesNotMatch(html, /class="[^"]*auto-edit-status-block/);
  for (const removedStatusId of [
    "autoEditStateLabel",
    "autoEditSequenceName",
    "autoEditClipCount",
    "autoEditCaptionCount",
    "autoEditCodexStatus"
  ]) {
    assert.doesNotMatch(html, new RegExp('id="' + removedStatusId + '"'), removedStatusId + " should be removed from the auto edit UI");
  }
  assert.match(html, /id="autoEditToolButton"[\s\S]*<strong>자동 편집<\/strong>/);
  assert.ok(modelLoaderIndex >= 0 && plannerLoaderIndex > modelLoaderIndex && transactionLoaderIndex > plannerLoaderIndex && controllerLoaderIndex > transactionLoaderIndex);
  assert.match(js, /on\(els\.autoEditToolButton,\s*"click",\s*openAutoEditWorkflow\)/);
  assert.match(js, /function wireAutoEditEvents/);
  assert.match(js, /on\(els\.cancelAutoEditAnalysisButton,\s*"click",\s*cancelAutoEditAnalysis\)/);
  assert.match(js, /toggleToolButton\(els\.autoEditToolButton,\s*active === "autoEdit"\)/);
  assert.match(js, /toggleToolDetail\(els\.autoEditDetail,\s*active === "autoEdit"\)/);
  assert.match(js, /autoEditRunId:\s*0/);
  assert.match(js, /autoEditSnapshotHash:\s*""/);
  assert.match(js, /autoEditCandidateHash:\s*""/);
  assert.match(js, /autoEditRequestHash:\s*""/);
  assert.match(js, /autoEditProposalHash:\s*""/);
  assert.match(js, /autoEditSimulation:\s*null/);
  assert.match(js, /function renderAutoEditSequenceGate/);
  assert.ok(refreshSequencesMatch, "refreshAutoEditSequences is missing");
  assert.match(refreshSequencesMatch[1], /readAutoEditHostSnapshot\(\)/);
  assert.doesNotMatch(refreshSequencesMatch[1], /listProjectSequences|openProjectSequence|getContext|readSequenceCaptions/);
  assert.ok(inventoryBridgeMatch, "readTimelineInventory is missing");
  assert.match(inventoryBridgeMatch[1], /hostJsonCall\("getTimelineInventory",\s*\{\},\s*HOST_ACTION_TIMEOUT_MS\)/);
  assert.match(inventoryBridgeMatch[1], /parseHostResult\(raw\)/);
  assert.match(inventoryBridgeMatch[1], /timelineInventoryModel\.upsert/);
  assert.ok(snapshotBridgeMatch, "readAutoEditHostSnapshot is missing");
  assert.match(snapshotBridgeMatch[1], /readTimelineInventory\(\)/);
  assert.match(snapshotBridgeMatch[1], /timelineInventoryModel\.activeSnapshot/);
  assert.doesNotMatch(snapshotBridgeMatch[1], /getContext|readSequenceCaptions|applyAutoEditActions|applyActions/);
  assert.ok(scanMatch, "scanAutoEditSequence is missing");
  assert.match(scanMatch[1], /readAutoEditHostSnapshot\(\)/);
  assert.match(scanMatch[1], /autoEditAnalyzeSnapshot/);
  assert.match(scanMatch[1], /autoEditRunIsCurrent/);
  assert.doesNotMatch(scanMatch[1], /openProjectSequence|getContext|readSequenceCaptions|caption|transcript|subtitle/i);
  assert.ok(promptMatch, "buildAutoEditCodexPrompt is missing");
  assert.match(promptMatch[1], /selectionRequest/);
  assert.match(promptMatch[1], /candidate-selection/i);
  assert.doesNotMatch(promptMatch[1], /caption|transcript|subtitle|sourceRanges|destination|timelineStartFrame/i);
  assert.ok(generateMatch, "generateAutoEditProposal is missing");
  assert.match(generateMatch[1], /prepareSelection/);
  assert.match(generateMatch[1], /parseSelectionResponse/);
  assert.match(generateMatch[1], /createProposal/);
  assert.match(generateMatch[1], /autoEditCodexWorkspacePath\(\)/);
  assert.match(generateMatch[1], /autoEditCodexSchemaPath\(selectionRequest,\s*runFileId\)/);
  assert.match(generateMatch[1], /ignoreUserConfig:\s*true/);
  assert.match(generateMatch[1], /detectCodexRunner/);
  assert.match(generateMatch[1], /codexAdapter\.runCodexCli/);
  assert.match(generateMatch[1], /cancelToken/);
  assert.match(generateMatch[1], /onSoftTimeout/);
  assert.doesNotMatch(generateMatch[1], /hostJsonCall\("applyAutoEditActions"|hostJsonCall\("applyActions"/);
  assert.ok(applyMatch, "applyAutoEditProposal is missing");
  assert.match(applyMatch[1], /autoEditValidateLiveSnapshot/);
  assert.match(applyMatch[1], /autoEditTransaction\.apply/);
  assert.match(applyMatch[1], /snapshotFingerprint:\s*live\.raw\.snapshotFingerprint/);
  assert.doesNotMatch(applyMatch[1], /mapAutoEditCompatibilityActions|hostJsonCall\("applyAutoEditActions"|hostJsonCall\("applyActions"/);
  assert.match(transactionJs, /beginAutoEditTransaction/);
  assert.match(transactionJs, /applyAutoEditBatch/);
  assert.match(transactionJs, /inspectAutoEditTransaction/);
  assert.match(transactionJs, /finalizeAutoEditTransaction/);
  assert.match(transactionJs, /rollbackAutoEditTransaction/);
  assert.match(transactionJs, /structuralApplied:\s*true/);
  assert.match(transactionJs, /occurrences:\s*analysis\.snapshot\.occurrences/);
  assert.match(transactionJs, /plan:\s*plan/);
  assert.match(js, /자동 편집 \[" \+ stage \+ "\] 단계 실패/);
  for (const stage of ["snapshot", "analysis", "planning", "validation", "preview", "apply"]) {
    assert.match(js, new RegExp('"' + stage + '"'));
  }
  assert.doesNotMatch(js.slice(js.indexOf("function openAutoEditWorkflow"), js.indexOf("function setFrameAiThumbnailStatus")), /readSequenceCaptions|openProjectSequence|listProjectSequences|performSceneEditDetectionOnSelection/);
  assert.ok(hostApplyMatch, "applyAutoEditActions host function is missing");
  assert.match(hostApplyMatch[1], /sequenceKey/);
  assert.match(hostApplyMatch[1], /addSequenceMarker|setSequenceInOut|setWorkArea|selectClip/);
  assert.match(hostApplyMatch[1], /validateAutoEditActionForSequence/);
  assert.doesNotMatch(hostApplyMatch[1], /setClipDisabled|removeClip|moveClip/);
  assert.match(host, /function validateAutoEditActionForSequence/);
  assert.match(host, /applyAutoEditActions:\s*function/);
  for (const transactionMethod of ["authorizeAutoEditTransaction", "beginAutoEditTransaction", "applyAutoEditBatch", "inspectAutoEditTransaction", "finalizeAutoEditTransaction", "rollbackAutoEditTransaction"]) {
    assert.match(host, new RegExp(transactionMethod + ':\\s*function'));
  }
  assert.match(css, /\.auto-edit-workspace/);
  assert.match(css, /\.auto-edit-action-list/);
  assert.doesNotMatch(html, /ai-edit-model\.js/);
  assert.doesNotMatch(js, /TFAgentAiEditModel|aiEditModel|openAiEditWorkflow|generateAiEditPlan|applyAiEditPlan/);
  assert.doesNotMatch(js, /hostJsonCall\("analyzeAiEditSequence"/);
  assert.doesNotMatch(js, /hostJsonCall\("applyAiEditPlan"/);
  assert.doesNotMatch(js, /hostJsonCall\("prepareAiEditNestedSequence"/);
  assert.doesNotMatch(host, /analyzeAiEditSequence|prepareAiEditNestedSequence|applyAiEditPlan|AI_EDIT_ALLOWED_ACTIONS|AI_EDIT_MAX_ACTIONS/);
  assert.equal(fs.existsSync(path.join(repoRoot, "client", "ai-edit-model.js")), false);
  assert.equal(fs.existsSync(path.join(repoRoot, "client", "ai-edit-plan.schema.json")), false);
});

test("current frame AI image remains a first-class tool tab", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const frameAiIndex = html.indexOf('id="frameAiToolButton"');
  const silenceIndex = html.indexOf('id="silenceToolButton"');
  const frameAiDetailIndex = html.indexOf('id="frameAiDetail"');
  const framePanelIndex = html.indexOf('id="frameAiImagePanel"');

  assert.ok(frameAiIndex < silenceIndex, "Frame AI tab should be a first-class sidebar tool before silence removal");
  assert.ok(frameAiDetailIndex >= 0, "Frame AI detail screen is missing");
  assert.ok(framePanelIndex > frameAiDetailIndex, "Frame AI panel should live inside frameAiDetail");
  assert.match(html, /id="frameAiToolButton"[\s\S]*<strong>Frame AI<\/strong>/);
  assert.match(js, /"frameAiToolButton"/);
  assert.match(js, /"frameAiDetail"/);
  assert.match(js, /on\(els\.frameAiToolButton,\s*"click",\s*openFrameAiWorkflow\)/);
  assert.match(js, /toggleToolButton\(els\.frameAiToolButton,\s*active === "frameAi"\)/);
  assert.match(js, /toggleToolDetail\(els\.frameAiDetail,\s*active === "frameAi"\)/);
});

test("current frame AI image screen exposes simplified controls, previews, and state", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");

  for (const id of [
    "frameAiImagePanel",
    "captureFrameAiSourceButton",
    "generateFrameAiImageButton",
    "addFrameAiImageButton",
    "frameAiAutoAddCheck",
    "frameAiPromptInput",
    "frameAiSourcePreview",
    "frameAiGeneratedPreview",
    "frameAiSourcePreviewButton",
    "frameAiGeneratedPreviewButton",
    "frameAiStatus",
    "frameAiProgress",
    "frameAiProgressStage",
    "frameAiProgressText"
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} is missing`);
  }

  assert.doesNotMatch(html, /id="frameAiProgressSteps"/);
  assert.doesNotMatch(html, /data-frame-ai-stage=/);
  assert.doesNotMatch(html, /id="checkFrameAiOutputButton"/);
  assert.doesNotMatch(html, /id="frameAi(Source|Generated)Path"/);
  assert.doesNotMatch(html, /id="frameAiSequenceStatus"/);
  assert.doesNotMatch(html, /寃곌낵 ?뺤씤/);
  assert.doesNotMatch(html, />\s*[123]\s*imagegen2/);
  assert.match(html, /id="frameAiProgress" class="frame-ai-generation-progress"[^>]*hidden/);
  assert.match(html, /class="frame-ai-progress-track"/);
  assert.match(html, /class="frame-ai-prompt-command"[\s\S]*id="frameAiPromptInput"[\s\S]*id="generateFrameAiImageButton"/);
  assert.match(html, /class="[^"]*\bframe-ai-preview-zoom\b[^"]*"[^>]*disabled[^>]*hidden/);
  assert.match(html, /class="frame-ai-preview-shell is-empty"/);
  assert.match(html, /class="frame-ai-preview-empty"/);
  const actionRow = html.match(/<div class="action-row frame-ai-actions">([\s\S]*?)<\/div>/);
  assert.ok(actionRow, "Frame AI action row is missing");
  assert.match(actionRow[1], /id="captureFrameAiSourceButton"/);
  assert.match(actionRow[1], /id="addFrameAiImageButton"/);
  assert.doesNotMatch(actionRow[1], /id="generateFrameAiImageButton"/);
  assert.doesNotMatch(html, /id="frameAiAutoAddCheck"[^>]*checked/);
  assert.match(js, /function updateFrameAiPrimaryAction/);
  assert.match(js, /function openFrameAiImagePreview/);
  assert.match(js, /on\(els\.frameAiSourcePreviewButton,\s*"click"/);
  assert.match(js, /on\(els\.frameAiGeneratedPreviewButton,\s*"click"/);
  assert.match(js, /button\.setAttribute\("data-frame-ai-preview-path"/);
  assert.match(js, /pendingUnverified/);
  assert.doesNotMatch(js, /on\(els\.checkFrameAiOutputButton,\s*"click"/);
  assert.doesNotMatch(js, /setAttribute\("data-next-action"/);
  assert.match(js, /image\.hidden = true/);
  assert.match(js, /removeAttribute\("src"\)/);
  assert.match(html, /new image asset/i);
  assert.match(html, /not overwrite/i);
});

test("Frame AI accepts identity references, shows uncropped results, and dispatches concurrent variants", () => {
  const html = read("client/index.html");
  const css = read("client/styles.css");
  const js = read("client/index.js");
  const adapter = read("client/codex-adapter.js");

  for (const id of [
    "addFrameAiReferenceButton",
    "frameAiReferenceFileInput",
    "frameAiReferenceList",
    "frameAiConcurrentCheck",
    "frameAiGenerationCountInput",
    "frameAiGeneratedResults"
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} is missing`);
  }
  assert.match(html, /frameAiReferenceFileInput"[^>]*multiple/);
  assert.match(html, /frameAiConcurrentCheck"[^>]*type="checkbox"/);
  assert.doesNotMatch(html, /frameAiConcurrentCheck"[^>]*checked/);
  assert.match(html, /frameAiGenerationCountInput"[^>]*min="2"[^>]*max="3"[^>]*disabled/);
  assert.match(html, /frame-ai-generated-shell/);
  assert.match(css, /\.frame-ai-generated-shell[\s\S]*aspect-ratio:\s*auto/);
  assert.match(css, /\.frame-ai-generated-shell \.frame-ai-preview[\s\S]*height:\s*auto[\s\S]*object-fit:\s*contain/);
  assert.match(js, /function frameAiReferencePayload/);
  assert.match(js, /referenceImages:\s*frameAiReferencePayload\(\)/);
  assert.match(js, /async function generateFrameAiImageBatch/);
  assert.match(js, /settled = await Promise\.all\(tasks\)/);
  assert.match(js, /state\.frameAiGeneratedResults = results/);
  const countFunction = js.match(/function frameAiGenerationCount\(\) \{([\s\S]*?)\n  \}/);
  const availabilityFunction = js.match(/function refreshFrameAiActionAvailability\(\) \{([\s\S]*?)\n  \}/);
  assert.ok(countFunction, "frameAiGenerationCount is missing");
  assert.ok(availabilityFunction, "refreshFrameAiActionAvailability is missing");
  assert.doesNotMatch(countFunction[1], /isBusy|isGenerating/);
  assert.match(countFunction[1], /frameAiConcurrentCheck && els\.frameAiConcurrentCheck\.checked/);
  assert.match(countFunction[1], /Math\.max\(2, Math\.min\(3/);
  assert.match(availabilityFunction[1], /addFrameAiReferenceButton\.disabled = isBusy \|\| isGenerating/);
  assert.match(availabilityFunction[1], /frameAiConcurrentCheck\.disabled = isBusy \|\| isGenerating/);
  assert.match(availabilityFunction[1], /frameAiGenerationCountInput\.disabled = isBusy \|\| isGenerating \|\| !els\.frameAiConcurrentCheck \|\| !els\.frameAiConcurrentCheck\.checked/);
  assert.match(js, /generationCount = Math\.max\(2, Math\.min\(3/);
  assert.match(adapter, /Render each intended person exactly once/);
  assert.match(adapter, /Never clone, mirror, merge, or duplicate a person/);
  assert.match(adapter, /referenceImages = cleanReferenceImages/);
});

test("Frame AI generation direction leads the prompt without unrelated reference constraints", () => {
  const direction = "비 오는 거리 장면을 같은 구도로 유지하면서 따뜻한 일출 분위기로 강하게 바꿔줘";
  const builders = [
    codexAdapter.buildImagegenAppServerPrompt,
    codexAdapter.buildImagegen2Prompt
  ];

  builders.forEach((buildPrompt) => {
    const prompt = buildPrompt({
      sourceFramePath: "C:\\TFAgent\\frame-ai\\source\\frame.png",
      outputPath: "C:\\TFAgent\\frame-ai\\generated\\result.png",
      userRequest: direction
    });
    const payloadIndex = prompt.indexOf("Payload:");
    const instructionLines = prompt.slice(0, payloadIndex).split("\n").filter(Boolean);

    assert.match(prompt, /primary creative direction/i);
    assert.ok(prompt.indexOf(direction) < payloadIndex, "the direction must be explicit before the payload");
    assert.match(prompt, /source frame[^\n]*(?:visual base|edit target)/i);
    assert.doesNotMatch(prompt.slice(0, payloadIndex), /identity reference|thumbnail|typography/i);
    assert.ok(instructionLines.length <= 8, "a normal edit must not accumulate unrelated prompt constraints");
  });

  const promptWithReferences = codexAdapter.buildImagegenAppServerPrompt({
    sourceFramePath: "C:\\TFAgent\\frame-ai\\source\\frame.png",
    outputPath: "C:\\TFAgent\\frame-ai\\generated\\result.png",
    userRequest: direction,
    referenceImages: [
      { path: "C:\\TFAgent\\frame-ai\\reference\\mina.png", name: "mina", role: "identity reference" }
    ]
  });

  assert.match(promptWithReferences, /identity reference/i);
  assert.ok(
    promptWithReferences.indexOf(direction) < promptWithReferences.search(/identity reference/i),
    "the direction must remain ahead of optional reference guidance"
  );
});

test("Frame AI thumbnail request combines YouTube reference and latest subtitle insight", () => {
  const request = codexAdapter.buildThumbnailUserRequest({
    referenceUrl: "https://www.youtube.com/watch?v=abc123xyz00",
    referenceVideoId: "abc123xyz00",
    referenceThumbnailUrl: "https://i.ytimg.com/vi/abc123xyz00/maxresdefault.jpg",
    referenceThumbnailPath: "C:\\TFAgent\\frame-ai\\reference\\abc123xyz00.jpg",
    referenceThumbnailCandidates: [
      "https://i.ytimg.com/vi/abc123xyz00/maxresdefault.jpg",
      "https://i.ytimg.com/vi/abc123xyz00/hqdefault.jpg"
    ],
    userRequest: "강한 대비와 큰 인물 표정 중심",
    subtitleInsight: {
      recommendedTitles: ["프리미어 자동화 핵심"],
      descriptionSummary: "활성 시퀀스 자막에서 자동화와 작업 시간 절감을 설명합니다.",
      keywords: ["프리미어", "자동화"],
      keyPoints: ["초반 문제 제기", "후반 해결책"]
    }
  });
  const imagegenPrompt = codexAdapter.buildImagegen2Prompt({
    sourceFramePath: "C:\\TFAgent\\frame-ai\\source\\frame.png",
    outputPath: "C:\\TFAgent\\frame-ai\\generated\\thumb.png",
    userRequest: request,
    referenceThumbnailUrl: "https://i.ytimg.com/vi/abc123xyz00/maxresdefault.jpg",
    referenceThumbnailPath: "C:\\TFAgent\\frame-ai\\reference\\abc123xyz00.jpg"
  });

  assert.match(request, /thumbnail generation/i);
  assert.match(request, /https:\/\/www\.youtube\.com\/watch\?v=abc123xyz00/);
  assert.match(request, /https:\/\/i\.ytimg\.com\/vi\/abc123xyz00\/maxresdefault\.jpg/);
  assert.match(request, /C:\\TFAgent\\frame-ai\\reference\\abc123xyz00\.jpg/);
  assert.match(request, /reference thumbnail structure/i);
  assert.match(request, /composition/i);
  assert.match(request, /text placement/i);
  assert.match(request, /color contrast/i);
  assert.match(request, /Reference text style checklist/i);
  assert.match(request, /font shape/i);
  assert.match(request, /size hierarchy/i);
  assert.match(request, /color palette/i);
  assert.match(request, /stroke/i);
  assert.match(request, /shadow/i);
  assert.match(request, /exact position/i);
  assert.match(request, /Do not reuse or imitate the exact reference thumbnail wording/i);
  assert.match(request, /Replace the thumbnail text with content from the user request/i);
  assert.match(request, /floating text or callout blocks/i);
  assert.match(imagegenPrompt, /Analyze the reference text treatment as style only/i);
  assert.match(imagegenPrompt, /font shape/i);
  assert.match(imagegenPrompt, /Do not copy the exact words from the reference thumbnail/i);
  assert.match(imagegenPrompt, /Replace all thumbnail text with copy derived from payload\.userRequest/i);
  assert.match(request, /강한 대비와 큰 인물 표정 중심/);
  assert.match(request, /프리미어 자동화 핵심/);
  assert.match(request, /활성 시퀀스 자막/);
  assert.match(request, /초반 문제 제기/);
});

test("subtitle target discovery prioritizes selected nested timeline clips with metadata", () => {
  const { sandbox } = createSubtitleHostSandbox();
  const data = parsePremiereAgentResult(sandbox.PremiereAgent.listSubtitleRanges("{}"));
  const first = data.targets[0];

  assert.equal(first.mode, "selected");
  assert.equal(data.defaultTargetIds[0], first.id);
  assert.equal(first.timelineStart, 10);
  assert.equal(first.timelineEnd, 22);
  assert.equal(first.selectedClipName, "Nested Clip");
  assert.equal(first.sourceProjectItemName, "Nested Timeline");
  assert.equal(first.sourceKind, "nestedSequence");
  assert.equal(first.nestedSequence, true);
  assert.match(first.title, /Nested Clip/);
  assert.match(first.modeLabel, /선택/);
});

test("subtitle current-clip action immediately applies the selected range to sequence In Out", () => {
  const { sandbox, inOutState } = createSubtitleHostSandbox();
  const ranges = parsePremiereAgentResult(sandbox.PremiereAgent.listSubtitleRanges("{}"));

  const result = parsePremiereAgentResult(sandbox.PremiereAgent.setSubtitleSelectionInOut(JSON.stringify({
    sequenceKey: ranges.sequenceKey
  })));

  assert.equal(result.inPoint, 10);
  assert.equal(result.outPoint, 22);
  assert.equal(inOutState.inPoint, 10);
  assert.equal(inOutState.outPoint, 22);
});

test("subtitle selected-clip range spans multiple timeline selections and keeps the generated In Out", () => {
  const firstClip = {
    name: "Interview A",
    mediaType: "Video",
    start: { seconds: 4 },
    end: { seconds: 11 },
    projectItem: { name: "interview-a.mov", nodeId: "project-a", isSequence: () => false }
  };
  const secondClip = {
    name: "Interview B",
    mediaType: "Video",
    start: { seconds: 24 },
    end: { seconds: 31 },
    projectItem: { name: "interview-b.mov", nodeId: "project-b", isSequence: () => false }
  };
  const { sandbox, exportCalls, inOutState } = createSubtitleHostSandbox({
    selectedItems: [firstClip, secondClip]
  });
  const ranges = parsePremiereAgentResult(sandbox.PremiereAgent.listSubtitleRanges("{}"));
  const selected = ranges.targets.find((target) => target.mode === "selected");

  assert.equal(selected.timelineStart, 4);
  assert.equal(selected.timelineEnd, 31);
  assert.equal(selected.selectedItemCount, 2);
  assert.deepEqual(Array.from(selected.selectedClipNames), ["Interview A", "Interview B"]);
  assert.equal(selected.title, "현재 선택 클립 2개");

  parsePremiereAgentResult(sandbox.PremiereAgent.exportSubtitleTimelineAudio(JSON.stringify({
    target: selected,
    outputPath: "C:\\Fixture\\subtitle-selected-range.wav",
    presetPath: "C:\\Fixture\\audio.epr"
  })));

  assert.equal(exportCalls.length, 1);
  assert.equal(exportCalls[0].inPoint, 4);
  assert.equal(exportCalls[0].outPoint, 31);
  assert.equal(inOutState.inPoint, 4);
  assert.equal(inOutState.outPoint, 31);
});

test("subtitle full sequence stops at the last timeline audio clip instead of stale sequence end", () => {
  const { sandbox } = createSubtitleHostSandbox({ selectedItems: [] });

  const data = parsePremiereAgentResult(sandbox.PremiereAgent.listSubtitleRanges("{}"));
  const fullSequence = data.targets.find((target) => target.mode === "sequence");
  const resolved = parsePremiereAgentResult(sandbox.PremiereAgent.resolveSubtitleRange(JSON.stringify({ target: fullSequence })));

  assert.equal(fullSequence.timelineStart, 10);
  assert.equal(fullSequence.timelineEnd, 22);
  assert.equal(fullSequence.duration, 12);
  assert.equal(resolved.target.timelineEnd, 22);
  assert.equal(resolved.target.duration, 12);
});

test("subtitle full sequence export keeps Premiere In Out on the real clip bounds", () => {
  const { sandbox, exportCalls, inOutState } = createSubtitleHostSandbox({ selectedItems: [] });
  const ranges = parsePremiereAgentResult(sandbox.PremiereAgent.listSubtitleRanges("{}"));
  const fullSequence = ranges.targets.find((target) => target.mode === "sequence");

  parsePremiereAgentResult(sandbox.PremiereAgent.exportSubtitleTimelineAudio(JSON.stringify({
    target: fullSequence,
    outputPath: "C:\\Fixture\\subtitle-range.wav",
    presetPath: "C:\\Fixture\\audio.epr"
  })));

  assert.equal(exportCalls.length, 1);
  assert.equal(exportCalls[0].inPoint, 10);
  assert.equal(exportCalls[0].outPoint, 22);
  assert.equal(inOutState.inPoint, 10);
  assert.equal(inOutState.outPoint, 22);
});

test("sequence caption recognition reads only captions inside the selected subtitle target", () => {
  const { sandbox } = createSubtitleHostSandbox({
    captionItems: [
      { text: "before", start: { seconds: 1 }, end: { seconds: 3 } },
      { text: "inside", start: { seconds: 11 }, end: { seconds: 13 } },
      { text: "overlap", start: { seconds: 21 }, end: { seconds: 24 } },
      { text: "after", start: { seconds: 30 }, end: { seconds: 31 } }
    ]
  });
  const ranges = parsePremiereAgentResult(sandbox.PremiereAgent.listSubtitleRanges("{}"));
  const selected = ranges.targets[0];
  const data = parsePremiereAgentResult(sandbox.PremiereAgent.readSequenceCaptions(JSON.stringify({
    target: selected
  })));

  assert.equal(data.filteredByTarget, true);
  assert.equal(data.target.mode, "selected");
  assert.equal(data.target.timelineStart, 10);
  assert.equal(data.target.timelineEnd, 22);
  assert.deepEqual(data.captions.map((caption) => caption.text), ["inside", "overlap"]);
  assert.equal(data.captionCount, 2);
});

test("Given multiple caption tracks When captions are read Then tracks stay separate and flattened captions remain compatible", () => {
  // Given
  const { sandbox } = createSubtitleHostSandbox({
    captionTracks: [
      { name: "한국어", items: [{ text: "첫 자막", start: { seconds: 1 }, end: { seconds: 2 } }] },
      { name: "English", items: [{ text: "First caption", start: { seconds: 1 }, end: { seconds: 2 } }] }
    ]
  });

  // When
  const data = parsePremiereAgentResult(sandbox.PremiereAgent.readSequenceCaptions("{}"));

  // Then
  assert.equal(data.tracks.length, 2);
  assert.deepEqual(Array.from(data.tracks, (track) => track.name), ["한국어", "English"]);
  assert.deepEqual(
    Array.from(data.tracks, (track) => Array.from(track.captions, (caption) => caption.text)),
    [["첫 자막"], ["First caption"]]
  );
  assert.deepEqual(Array.from(data.captions, (caption) => caption.text), ["첫 자막", "First caption"]);
  assert.match(data.tracks[0].fingerprint, /^1:/);
});

test("Unified effect command palette stays isolated from the main panel UI", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");
  const manifest = read("CSXS/manifest.xml");
  const paletteHtml = read("client/premiere-preset-palette.html");
  const paletteJs = read("client/premiere-preset-palette.js");
  const paletteRuntime = read("client/premiere-preset-palette-runtime.js");
  const paletteHost = read("client/premiere-preset-palette-host.js");

  assert.doesNotMatch(html, /effectToolButton|effectPaletteHostOverlay|effect-palette\.html/);
  assert.doesNotMatch(js, /effectQuick|EffectQuick|EFFECT_QUICK_|TFAgentEffectPaletteBridge/);
  assert.doesNotMatch(css, /effect-palette-host|effect-detail|effect-tab-shell/);
  assert.match(manifest, /Extension Id="com\.dnal\.premiereagent\.effectPalette"/);
  assert.match(manifest, /<MainPath>\.\/client\/premiere-preset-palette\.html<\/MainPath>/);
  assert.match(manifest, /<AutoVisible>false<\/AutoVisible>/);
  for (const id of [
    "presetPaletteSearch", "presetPaletteList", "presetPaletteStatus",
    "presetPaletteTab-search", "presetPaletteTab-favorites", "presetPaletteTab-excluded"
  ]) {
    assert.match(paletteHtml, new RegExp(`id="${id}"`));
  }
  assert.match(paletteJs, /paletteRuntime\.apply/);
  assert.match(paletteRuntime, /createPersonalService/);
  assert.match(paletteHost, /preset-built-in-effects\.jsx/);
  assert.doesNotMatch(
    paletteJs + paletteRuntime + paletteHost,
    /listPremiereEffects|applyPremiereEffectToSelection|PremiereAgent\./
  );
});
test("Premiere effect quick palette has no FX button in the panel", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");

  assert.doesNotMatch(html, /id="effectPaletteButton"/);
  assert.doesNotMatch(html, /Alt\+Enter|ALT \+ ENTER/);
  assert.doesNotMatch(js, /"effectPaletteButton"/);
  assert.doesNotMatch(css, /\.effect-palette-trigger/);
});

test("settings is the fixed bottom control in the tool sidebar", () => {
  const html = read("client/index.html");
  const css = read("client/styles.css");
  const sidebarMatch = html.match(/<aside class="tool-sidebar"[\s\S]*?<\/aside>/);

  assert.doesNotMatch(html, /<header class="topbar">/);
  assert.ok(sidebarMatch, "tool sidebar is missing");
  assert.match(sidebarMatch[0], /<div class="tool-sidebar-scroll">/);
  assert.match(sidebarMatch[0], /id="settingsButton"[\s\S]*?tool-sidebar-settings-button/);
  assert.ok(sidebarMatch[0].indexOf('id="settingsButton"') > sidebarMatch[0].indexOf('id="pasteToolButton"'));
  assert.match(css, /\.tool-sidebar\s*\{[\s\S]*?grid-template-rows:\s*minmax\(0,\s*1fr\)\s+auto;/);
  assert.match(css, /\.tool-sidebar-scroll\s*\{[\s\S]*?overflow-y:\s*auto;/);
});

test("Disabled Effects registers no shortcuts or document-wide pointer listeners", () => {
  const js = read("client/index.js");
  const paletteHtml = read("client/effect-palette.html");
  const paletteJs = read("client/effect-palette.js");
  const overlayPs = read("client/effect-palette-overlay.ps1");
  const hostJsx = read("host/index.jsx");

  assert.doesNotMatch(js, /effectQuick|EffectQuick|EFFECT_QUICK_|rememberEffect/);
  assert.doesNotMatch(js, /on\(document,\s*"(?:keydown|mousemove|pointerdown)"[^\n]*Effect/);
  assert.doesNotMatch(paletteHtml, /Alt\+Enter|ALT \+ ENTER/);
  assert.doesNotMatch(paletteJs, /Alt\+Enter|premiereGlobalHotkey|panel activation/i);
  assert.doesNotMatch(overlayPs, /Alt\+Enter|ALT \+ ENTER/);
  assert.doesNotMatch(hostJsx, /Alt\+Enter|global hotkey/i);
});
test("Premiere effect palette has a dark first-paint shell before JavaScript or host data", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteCss = read("client/effect-palette.css");
  const criticalStyle = paletteHtml.match(/<style id="effectPaletteCriticalStyle">([\s\S]*?)<\/style>/);
  const htmlBodyCss = paletteCss.match(/html,\s*body\s*\{([\s\S]*?)\n\}/);

  assert.ok(criticalStyle, "palette HTML should include critical inline CSS for CEP cold first paint");
  assert.ok(htmlBodyCss, "external CSS should define the modeless document body");
  assert.ok(
    paletteHtml.indexOf('id="effectPaletteCriticalStyle"') < paletteHtml.indexOf('href="./effect-palette.css"'),
    "critical paint CSS must load before the external stylesheet"
  );
  assert.match(criticalStyle[1], /html,\s*body\s*\{[\s\S]*background:\s*#161718/i);
  assert.match(criticalStyle[1], /\.effect-palette-window\s*\{[\s\S]*background:\s*#161718/i);
  assert.match(criticalStyle[1], /\.palette-searchbar/);
  assert.doesNotMatch(htmlBodyCss[1], /background:\s*transparent/i, "external CSS should not make the modeless window transparent during cold load");
});

test("Premiere effect palette does not block first body paint on the CEP host bridge script", () => {
  const paletteHtml = read("client/effect-palette.html");
  const head = paletteHtml.match(/<head>([\s\S]*?)<\/head>/);

  assert.ok(head, "palette head is missing");
  assert.match(paletteHtml, /<script defer src="\.\/lib\/CSInterface\.js"><\/script>/);
  assert.match(paletteHtml, /<script defer src="\.\/effect-palette\.js"><\/script>/);
  assert.doesNotMatch(
    head[1],
    /<script(?![^>]*\bdefer\b)[^>]*\bsrc=/,
    "external scripts in the head must use defer so CEP can paint the body shell before host bridge loading completes"
  );
  assert.match(paletteHtml, /<body[^>]*bgcolor="#161718"/);
  assert.match(paletteHtml, /<body[^>]*style="[^"]*background:\s*#161718/);
  assert.match(paletteHtml, /<main[^>]*style="[^"]*background:\s*#161718/);
});

test("Standalone effect palette keeps its modeless size while the main panel never opens it", () => {
  const manifest = read("CSXS/manifest.xml");
  const panelJs = read("client/index.js");
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");
  const effectExtension = manifest.match(/<Extension Id="com\.dnal\.premiereagent\.effectPalette">([\s\S]*?)<\/Extension>/);

  assert.ok(effectExtension, "effect palette extension manifest block is missing");
  assert.match(effectExtension[1], /<Size>\s*<Width>520<\/Width>\s*<Height>640<\/Height>\s*<\/Size>/);
  assert.match(effectExtension[1], /<AutoVisible>false<\/AutoVisible>/);
  assert.match(paletteJs, /EFFECT_PALETTE_WINDOW_WIDTH = 520/);
  assert.match(paletteJs, /EFFECT_PALETTE_WINDOW_HEIGHT = 640/);
  assert.match(paletteCss, /min-width:\s*420px/);
  assert.match(paletteCss, /min-height:\s*500px/);
  assert.doesNotMatch(panelJs, /effect-palette\.html|requestOpenExtension|openEffectQuick/);
});
test("Disabled Effects has no panel popup or cold modeless fallback path", () => {
  const panelJs = read("client/index.js");
  const manifest = read("CSXS/manifest.xml");

  assert.doesNotMatch(panelJs, /TFAgentEffectPaletteBridge|openEffectQuickPalettePopup|requestOpenExtension|effect-palette\.html/);
  assert.match(manifest, /Extension Id="com\.dnal\.premiereagent\.effectPalette"[\s\S]*?<AutoVisible>false<\/AutoVisible>/);
});
test("Disabled Effects has no global hotkey auto-repeat runtime", () => {
  const panelJs = read("client/index.js");

  assert.doesNotMatch(panelJs, /EFFECT_QUICK_AUTO_REPEAT_DELAY_MS|scheduleEffectQuickAutoRepeat/);
  assert.doesNotMatch(panelJs, /premiereGlobalHotkeyAutoRepeat|effectQuick|EffectQuick|autoRepeat/);
});
test("Premiere effect quick palette does not include the Windows global hotkey helper", () => {
  const panelJs = read("client/index.js");

  assert.doesNotMatch(panelJs, /function effectQuickGlobalHotkeyScript/);
  assert.doesNotMatch(panelJs, /function handleEffectQuickGlobalHotkeyLine/);
  assert.doesNotMatch(panelJs, /function handleEffectQuickGlobalHotkeyOutput/);
  assert.doesNotMatch(panelJs, /function startEffectQuickGlobalHotkey/);
  assert.doesNotMatch(panelJs, /SetWindowsHookEx|GetAsyncKeyState|GetForegroundWindow|TF_AGENT_EFFECT_QUICK_HOTKEY/);
  assert.doesNotMatch(panelJs, /Adobe Premiere Pro[\s\S]*CEPHtmlEngine/);
});

test("Premiere effect quick palette removes hotkey diagnostics and panel activation logs", () => {
  const panelJs = read("client/index.js");
  const paletteJs = read("client/effect-palette.js");

  assert.doesNotMatch(panelJs, /EFFECT_QUICK_HOTKEY_DIAGNOSTICS_FILE_NAME/);
  assert.doesNotMatch(panelJs, /EFFECT_QUICK_HOTKEY_SCRIPT_FILE_NAME/);
  assert.doesNotMatch(panelJs, /function writeEffectQuickHotkeyDiagnostics/);
  assert.doesNotMatch(panelJs, /function effectQuickHotkeyScriptPath/);
  assert.doesNotMatch(panelJs, /panel-activation-|activationRequested|activationStatus|activationMethod|activationNote/);
  assert.doesNotMatch(paletteJs, /appendPanelActivationLog|패널 활성화|Alt\+Enter/);
});

test("Disabled Effects has no embedded palette activation plumbing", () => {
  const panelJs = read("client/index.js");
  const panelHtml = read("client/index.html");

  assert.doesNotMatch(panelJs, /openEffectQuickPaletteWindow|openEffectQuickEmbeddedPalette|requestEffectQuickPanelActivation/);
  assert.doesNotMatch(panelJs, /TFAgentEffectPaletteBridge|writeEffectQuickOpenRequest/);
  assert.doesNotMatch(panelHtml, /effectPaletteHostOverlay|effectPaletteFrame|effect-palette\.html/);
});
test("Premiere effect palette rows expose separate apply and compact accessible favorite buttons", () => {
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");

  assert.match(paletteJs, /function applyEffectAtIndex/);
  assert.match(paletteJs, /data-apply-index/);
  assert.match(paletteJs, /applyButton\.textContent = effectApplyButtonLabel\(item\)/);
  assert.doesNotMatch(paletteJs, /return "시도"/);
  assert.match(paletteJs, /if \(effectCanAttemptApply\(item\)\) \{[\s\S]*return "적용";/);
  assert.match(paletteJs, /favorite\.setAttribute\("aria-label", item\.favorite \? "해제" : "즐겨찾기"\)/);
  assert.match(paletteJs, /favorite\.textContent = item\.favorite \? "★" : "☆"/);
  assert.match(paletteJs, /event\.target\.closest\("\[data-apply-index\]"\)/);
  assert.match(paletteJs, /on\(els\.effectPaletteList,\s*"dblclick",\s*handleListDoubleClick\)/);
  assert.match(paletteJs, /function handleListDoubleClick/);
  assert.match(paletteJs, /handleListDoubleClick[\s\S]*applyEffectAtIndex\(index\)/);
  assert.match(paletteJs, /var row = document\.createElement\("div"\)/);
  assert.doesNotMatch(paletteJs, /var row = document\.createElement\("button"\)/);
  assert.doesNotMatch(
    paletteJs,
    /row = event\.target[\s\S]*?if \(!isNaN\(index\)\) \{\s*state\.selectedIndex = index;\s*renderEffectPalette\(\);\s*applySelectedEffect\(\);/,
    "row click should only select; apply button and Enter perform the action"
  );
  assert.match(paletteCss, /\.apply-effect-button/);
  assert.match(paletteCss, /\.effect-row\s*\{[\s\S]*grid-template-columns:\s*36px minmax\(0, 1fr\) auto auto/);
  assert.match(paletteCss, /\.favorite-toggle\s*\{[\s\S]*min-width:/);
});

test("Premiere effect palette supports multi-select batch apply controls", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");

  assert.match(paletteHtml, /id="effectPaletteApplySelectedButton"/);
  assert.match(paletteHtml, /id="effectPaletteClearSelectionButton"/);
  assert.match(paletteHtml, /id="effectPaletteSelectionStatus"/);
  assert.match(paletteHtml, /id="effectPaletteApplyLog"/);
  assert.match(paletteHtml, /aria-multiselectable="true"/);
  assert.match(paletteHtml, /Ctrl\+Enter/);
  assert.match(paletteJs, /selectedEffectIds:\s*\{\}/);
  assert.match(paletteJs, /function toggleEffectSelection/);
  assert.match(paletteJs, /function selectedEffectItems/);
  assert.match(paletteJs, /function applySelectedEffects/);
  assert.match(paletteJs, /function refreshTargetPreview/);
  assert.match(paletteJs, /function appendApplyLog/);
  assert.match(paletteJs, /data-select-index/);
  assert.match(paletteJs, /effectPaletteApplySelectedButton/);
  assert.match(paletteJs, /event\.ctrlKey \|\| event\.metaKey/);
  assert.match(paletteJs, /await applyEffectItem\(item\)/);
  assert.match(paletteCss, /\.palette-batch-actions/);
  assert.match(paletteCss, /\.palette-context/);
  assert.match(paletteCss, /\.palette-apply-log/);
  assert.match(paletteCss, /\.effect-row\.is-queued/);
  assert.match(paletteCss, /\.effect-select-toggle/);
});

test("Premiere effect palette preserves Korean IME composition in the search input", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteJs = read("client/effect-palette.js");

  assert.match(paletteHtml, /id="effectPaletteSearch" type="text" inputmode="search"/);
  assert.match(paletteJs, /searchComposing:\s*false/);
  assert.match(paletteJs, /compositionstart/);
  assert.match(paletteJs, /compositionend/);
  assert.match(paletteJs, /event\.isComposing/);
  assert.match(paletteJs, /event\.keyCode === 229/);
  assert.match(paletteJs, /function eventTargetIsSearchInput/);
  assert.match(paletteJs, /event\.key === " " && !eventTargetIsSearchInput\(event\)/);
});

test("Premiere effect palette uses the canonical TF Agent dark and orange tokens", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteCss = read("client/effect-palette.css");
  const overlayPs = read("client/effect-palette-overlay.ps1");

  assert.match(paletteHtml, /background:\s*#161718/i);
  assert.doesNotMatch(paletteHtml, /#111315/i);
  assert.match(paletteCss, /--bg:\s*#161718/i);
  assert.match(paletteCss, /--surface:\s*#1d2021/i);
  assert.match(paletteCss, /--text:\s*#f2f0ea/i);
  assert.match(paletteCss, /--accent:\s*#ffb03a/i);
  assert.match(paletteCss, /--accent-strong:\s*#f08d18/i);
  assert.doesNotMatch(paletteCss, /nth-child\(4n/i);
  assert.doesNotMatch(paletteCss, /linear-gradient/i);
  assert.match(paletteCss, /\.effect-row\.is-selected[\s\S]*background:\s*var\(--surface-3\)/i);
  assert.match(paletteCss, /\.effect-row\.is-selected[\s\S]*box-shadow:\s*inset 3px 0 0 var\(--accent\)/i);
  assert.match(paletteCss, /\.effect-row\[data-apply-supported="false"\][\s\S]*opacity:\s*0\.72/i);
  assert.match(overlayPs, /\$form\.BackColor = \[System\.Drawing\.Color\]::FromArgb\(17, 19, 21\)/);
  assert.match(overlayPs, /\$listView\.BackColor = \[System\.Drawing\.Color\]::FromArgb\(24, 27, 31\)/);
});

test("Premiere native effect overlay remains styled only as a packaged fallback", () => {
  const overlayPs = read("client/effect-palette-overlay.ps1");

  assert.match(overlayPs, /\$listView\.OwnerDraw = \$true/);
  assert.match(overlayPs, /\$listView\.Add_DrawColumnHeader/);
  assert.match(overlayPs, /\$listView\.Add_DrawSubItem/);
  assert.match(overlayPs, /\$listView\.HeaderStyle = "Nonclickable"/);
  assert.match(overlayPs, /Draw-Effect-Cell/);
  assert.match(overlayPs, /FromArgb\(24, 27, 31\)/);
  assert.match(overlayPs, /FromArgb\(35, 42, 48\)/);
  assert.match(overlayPs, /FromArgb\(124, 199, 255\)/);
});

test("Standalone effect palette keeps file-scanned presets manual and out of apply calls", () => {
  const paletteJs = read("client/effect-palette.js");
  const overlayPs = read("client/effect-palette-overlay.ps1");
  const panelJs = read("client/index.js");

  assert.match(paletteJs, /function effectCanApply/);
  assert.match(paletteJs, /function effectCanAttemptApply/);
  assert.match(paletteJs, /function effectApplyUnsupportedMessage/);
  assert.match(paletteJs, /applyButton\.disabled = !effectCanApply\(item\)/);
  assert.match(paletteJs, /if \(!effectCanApply\(state\.filtered\[index\]\)\)/);
  assert.match(overlayPs, /function Effect-Apply-Supported/);
  assert.match(overlayPs, /Preset-Unsupported-Message/);
  assert.doesNotMatch(panelJs, /applyPremiereEffectToSelection|applySupported:\s*false/);
});
test("Premiere preset apply failures keep status short and full Korean guidance in the apply log detail", () => {
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");

  assert.match(paletteJs, /return "프리셋 \\"" \+ name \+ "\\"은 현재 자동 적용할 수 없습니다\."/);
  assert.match(paletteJs, /현재 Premiere CEP\/QE 세션에서 직접 적용 메서드를 노출하지 않는 프리셋입니다/);
  assert.match(paletteJs, /QE preset apply\/addPreset 계열 메서드가 있으면 자동 적용을 시도/);
  assert.match(paletteJs, /수동 적용: Effects > Presets 패널에서/);
  assert.match(paletteJs, /호스트 진단/);
  assert.match(paletteJs, /setStatus\(summary, true\)/);
  assert.match(paletteJs, /appendApplyLog\(summary, true, detail\)/);
  assert.match(paletteJs, /appendApplyLog\(summary, true, applyFailureDetail\(item, error\)\)/);
  assert.match(paletteJs, /details\.open = !!entry\.isError/);
  assert.match(paletteJs, /detail\.className = "apply-log-detail"/);
  assert.doesNotMatch(paletteJs, /setStatus\(item\.name \+ " apply failed: " \+ userFacingApplyError/);
  assert.doesNotMatch(paletteJs, /Effects > Pr\.\.\./);
  assert.match(paletteCss, /\.palette-apply-log \.apply-log-detail[\s\S]*white-space:\s*pre-wrap/);
  assert.match(paletteCss, /\.palette-apply-log \.apply-log-detail[\s\S]*overflow-wrap:\s*anywhere/);
});

test("Disabled Effects starts no native action polling or overlay process", () => {
  const panelJs = read("client/index.js");

  assert.doesNotMatch(panelJs, /pollEffectQuickNativeAction|startEffectQuickNativeActionPolling/);
  assert.doesNotMatch(panelJs, /spawnEffectQuickNativeOverlay|clearEffectQuickNativeActionFile/);
  assert.doesNotMatch(panelJs, /setInterval\([^\n]*Effect|childProcess\.spawn[^\n]*effect/i);
});
test("Premiere effect palette close-after-apply checkbox controls whether apply closes the modal", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");

  assert.match(paletteHtml, /id="effectPaletteCloseAfterApply"/);
  assert.match(paletteHtml, /type="checkbox"[^>]*checked/);
  assert.match(paletteJs, /CLOSE_AFTER_APPLY_STORAGE_KEY/);
  assert.match(paletteJs, /closeAfterApply:\s*true/);
  assert.match(paletteJs, /state\.closeAfterApply = loadCloseAfterApplySetting\(\)/);
  assert.match(paletteJs, /saveCloseAfterApplySetting\(state\.closeAfterApply\)/);
  assert.match(paletteJs, /var shouldCloseAfterApply = state\.closeAfterApply/);
  assert.match(paletteJs, /if \(shouldCloseAfterApply && !appliedStatusIsError\) \{\s*setTimeout\(closeWindow, 120\);/);
  assert.match(paletteJs, /if \(shouldCloseAfterApply && failedItems < 1 && skippedTargets < 1\) \{\s*setTimeout\(closeWindow, 120\);/);
  assert.match(paletteJs, /if \(appliedStatus && !shouldCloseAfterApply\)/);
  assert.match(paletteCss, /\.close-after-apply/);
});

test("Premiere effect quick palette does not start a global hotkey on panel startup", () => {
  const js = read("client/index.js");
  const initMatch = js.match(/document\.addEventListener\("DOMContentLoaded", function \(\) \{([\s\S]*?)\n  \}\);/);

  assert.ok(initMatch, "DOMContentLoaded initialization block is missing");
  assert.equal(
    initMatch[1].indexOf("startEffectQuickGlobalHotkey();"),
    -1,
    "panel startup must not register the Windows global hotkey helper"
  );
  assert.doesNotMatch(js, /window\.addEventListener\("beforeunload", cleanupEffectQuickGlobalHotkey\)/);
});

test("Disabled Effects opens neither embedded HTML nor native overlay by default", () => {
  const panelJs = read("client/index.js");
  const panelHtml = read("client/index.html");
  const manifest = read("CSXS/manifest.xml");
  const overlayPs = read("client/effect-palette-overlay.ps1");

  assert.doesNotMatch(panelJs, /effectQuick|EffectQuick|EFFECT_QUICK_|openEffectWorkflow/);
  assert.doesNotMatch(panelHtml, /effectPaletteHostOverlay|effectPaletteFrame|effect-palette\.html/);
  assert.match(manifest, /Extension Id="com\.dnal\.premiereagent\.effectPalette"[\s\S]*?<AutoVisible>false<\/AutoVisible>/);
  assert.match(overlayPs, /Add-Type -AssemblyName System\.Windows\.Forms/);
});
test("Premiere effect quick palette does not prewarm cold CEP modeless on panel startup", () => {
  const panelJs = read("client/index.js");
  const initMatch = panelJs.match(/document\.addEventListener\("DOMContentLoaded", function \(\) \{([\s\S]*?)\n  \}\);/);

  assert.ok(initMatch, "DOMContentLoaded initialization block is missing");
  assert.equal(
    initMatch[1].indexOf("startEffectQuickGlobalHotkey();"),
    -1,
    "hotkey hook must not start on panel startup"
  );
  assert.equal(
    initMatch[1].indexOf("prewarmEffectQuickPaletteWindow();"),
    -1,
    "panel startup must not cold-open the CEP modeless palette"
  );
  assert.doesNotMatch(panelJs, /function prewarmEffectQuickPaletteWindow/);
});

test("Premiere effect palette close hides embedded UI or modeless fallback without destroying the renderer", () => {
  const paletteJs = read("client/effect-palette.js");
  const closeStart = paletteJs.indexOf("function closeWindow");
  const closeEnd = paletteJs.indexOf("function parseHostResult", closeStart);
  const closeFunction = closeStart >= 0 && closeEnd > closeStart ? paletteJs.slice(closeStart, closeEnd) : "";

  assert.ok(closeFunction, "effect palette close function is missing");
  assert.match(paletteJs, /function isEmbeddedPaletteWindow/);
  assert.match(paletteJs, /function isPopupPaletteWindow/);
  assert.match(closeFunction, /closeEmbeddedPalette/);
  assert.match(closeFunction, /if \(!isPopupPaletteWindow\(\)\) \{/);
  assert.match(closeFunction, /positionOffscreenForPrewarm\(\)/);
  assert.match(closeFunction, /return;/);
  assert.ok(
    closeFunction.indexOf("closeEmbeddedPalette") < closeFunction.indexOf("positionOffscreenForPrewarm();"),
    "embedded close should hide the parent overlay before the modeless offscreen fallback"
  );
  assert.ok(
    closeFunction.indexOf("positionOffscreenForPrewarm();") < closeFunction.indexOf("window.close();"),
    "modeless close should hide offscreen before the popup-only close path"
  );
});

test("Premiere effect host lists QE effects and applies one to selected timeline clips", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox();
  const listRaw = sandbox.PremiereAgent.listPremiereEffects("{}");
  const listResult = JSON.parse(listRaw);

  assert.equal(listResult.ok, true, listResult.error);
  assert.ok(Array.isArray(listResult.data.effects));
  assert.equal(listResult.data.effects[0].name, "Gaussian Blur");
  assert.equal(listResult.data.effects[0].category, "Blur & Sharpen");
  assert.equal(listResult.data.effects[0].itemType, "effect");
  assert.match(listResult.data.effects[0].matchText, /gaussian blur/i);
  assert.equal(listResult.data.capabilities.extensionRuntime, "CEP/ExtendScript");
  assert.equal(listResult.data.capabilities.effectApplyApi, "QE DOM addVideoEffect/addAudioEffect");
  assert.equal(listResult.data.capabilities.officialEffectApplyAvailableHere, false);
  assert.equal(listResult.data.capabilities.requiresUnsupportedQeDom, true);
  assert.ok(listResult.data.limitations.some((text) => /unsupported QE DOM/i.test(text)));

  const applyRaw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: listResult.data.effects[0]
  }));
  const applyResult = JSON.parse(applyRaw);

  assert.equal(applyResult.ok, true, applyResult.error);
  assert.equal(applyResult.data.applied, 1);
  assert.equal(applyResult.data.engine, "qe-dom");
  assert.equal(applyResult.data.effectName, "Gaussian Blur");
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0].method, "addVideoEffect");
});

test("Premiere effect host previews selected effect targets without applying", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox();
  const raw = sandbox.PremiereAgent.previewPremiereEffectTargets(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.type, "previewPremiereEffectTargets");
  assert.equal(result.data.effectName, "Gaussian Blur");
  assert.equal(result.data.effectType, "video");
  assert.equal(result.data.selectedCount, 1);
  assert.equal(result.data.targets[0].clipName, "Selected Clip");
  assert.equal(result.data.targets[0].mediaType, "video");
  assert.equal(result.data.engine, "selection-preview");
  assert.equal(effectCalls.length, 0);
});

test("Premiere effect host reports component diagnostics for successful video effect apply", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({ videoComponentCount: 2 });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);
  const applied = result.data && result.data.results && result.data.results[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(effectCalls.length, 1);
  assert.equal(applied.method, "qe.addVideoEffect");
  assert.equal(applied.qeItemIndex, 0);
  assert.equal(applied.matchedBy, "direct");
  assert.equal(applied.diagnostics.componentCountBefore, 2);
  assert.equal(applied.diagnostics.componentCountAfter, 3);
  assert.equal(applied.diagnostics.returnValue, true);
});

test("Premiere effect host resolves QE list effects by hostRef when localized name lookup fails", () => {
  const qeEffect = { name: "로컬라이즈 블러", category: "Blur & Sharpen", token: "qe-list-object" };
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    videoComponentCount: 1,
    videoEffects: {
      numItems: 1,
      0: qeEffect
    },
    qeProject: {
      getVideoEffectByName() {
        return null;
      }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const listedEffect = listResult.data.effects[0];
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: listedEffect
  }));
  const result = JSON.parse(raw);

  assert.equal(listResult.ok, true, listResult.error);
  assert.equal(listedEffect.hostRef, "qe.getVideoEffectList#0");
  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(result.data.results[0].diagnostics.resolvedMethod, "qe.getVideoEffectList#0");
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0].effect.token, "qe-list-object");
});

test("Premiere effect host scans QE video tracks when selected clip has no resolved track index", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    unresolvedVideoSelection: true,
    videoComponentCount: 1
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);
  const applied = result.data && result.data.results && result.data.results[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(effectCalls.length, 1);
  assert.equal(applied.method, "qe.addVideoEffect");
  assert.equal(applied.matchedBy, "sequence-scan");
  assert.equal(applied.qeItemIndex, 0);
});

test("Premiere effect host rejects QE no-op effect apply instead of reporting fake success", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    effectApplyReturnValue: false,
    effectApplyMutatesComponents: false,
    videoComponentCount: 2
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.equal(effectCalls.length, 1);
  assert.match(result.error, /did not add|no effect was added|returned false/i);
});

test("Premiere effect host applies audio effects through selected audio QE clips", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    selected: false,
    audioSelected: true,
    audioComponentCount: 1,
    audioEffects: {
      numItems: 1,
      0: { name: "Pitch Shifter", category: "Audio Effects", effectType: "audio" }
    }
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Pitch Shifter", category: "Audio Effects", effectType: "audio", itemType: "effect" }
  }));
  const result = JSON.parse(raw);
  const applied = result.data && result.data.results && result.data.results[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.effectType, "audio");
  assert.equal(result.data.applied, 1);
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0].method, "addAudioEffect");
  assert.equal(applied.method, "qe.addAudioEffect");
  assert.equal(applied.diagnostics.componentCountBefore, 1);
  assert.equal(applied.diagnostics.componentCountAfter, 2);
});

test("Premiere effect host distinguishes selected clip QE mapping failure from no selection", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    qeClip: { type: "Transition", name: "Not a clip" },
    qeClipNoApplyMethods: true
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.equal(effectCalls.length, 0);
  assert.doesNotMatch(result.error, /타임라인에서 클립을 선택|no selection/i);
  assert.match(result.error, /QE|mapped|Matching|clip/i);
});

test("Premiere effect host includes QE preset items with searchable preset metadata", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    presetEffects: {
      numItems: 2,
      0: { name: "Soft Glow", category: "Presets", effectType: "video" },
      1: { name: "Voice Clean", category: "Audio Presets", effectType: "audio" }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const softGlow = listResult.data.effects.find((effect) => effect.name === "Soft Glow");
  const voiceClean = listResult.data.effects.find((effect) => effect.name === "Voice Clean");

  assert.equal(listResult.ok, true, listResult.error);
  assert.ok(softGlow, "video preset should be included in the palette list");
  assert.ok(voiceClean, "audio preset should be included in the palette list");
  assert.equal(softGlow.itemType, "preset");
  assert.equal(voiceClean.itemType, "preset");
  assert.equal(softGlow.category, "Presets");
  assert.equal(voiceClean.effectType, "audio");
  assert.match(softGlow.id, /^preset:/);
  assert.match(softGlow.matchText, /preset/);
  assert.match(voiceClean.matchText, /audio presets/);
});

test("Premiere effect host reports unavailable runtime diagnostics for an empty effect listing", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: null,
    audioEffects: null,
    presetEffects: null,
    genericPresetError: "Preset API unavailable"
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const data = listResult.data;
  const videoSource = data.diagnostics.effectSources.find((source) => source.method === "qe.project.getVideoEffectList");
  const presetSource = data.diagnostics.presetSources.find((source) => source.method === "qe.project.getPresetList");

  assert.equal(listResult.ok, true, listResult.error);
  assert.deepEqual(data.effects, []);
  assert.equal(data.apiLimited, true);
  assert.equal(data.fallbackOnly, false);
  assert.equal(data.diagnostics.qeAvailable, true);
  assert.equal(data.diagnostics.fallbackUsed, false);
  assert.equal(videoSource.status, "empty");
  assert.equal(videoSource.added, 0);
  assert.equal(presetSource.status, "error");
  assert.match(presetSource.error, /Preset API unavailable/);
  assert.match(data.message, /unavailable|usable/i);
  assert.ok(data.limitations.some((text) => /unavailable|usable|runtime/i.test(text)));
  assert.equal(data.presetCount, 0);
});

test("Premiere effect host scans Documents Premiere profile and parses prfpset preset names", () => {
  const presetPath = "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const { sandbox } = createPremiereEffectHostSandbox({
    presetEffects: null,
    genericPresetEffects: null,
    myDocumentsPath: "C:\\Fixture\\Documents",
    folderTree: {
      "C:\\Fixture\\Documents": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe" }],
      "C:\\Fixture\\Documents\\Adobe": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-": [{ type: "file", path: presetPath }]
    },
    fileContents: {
      [presetPath]: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<PremiereData Version="3">',
        '<TreeItem ObjectID="5"><TreeItemBase Version="4"><Data ObjectRef="6"/><Name>Soft Glow Punch</Name></TreeItemBase></TreeItem>',
        '<FilterPresetItem ObjectID="6"><FilterPresets Version="1"><FilterPreset Index="0" ObjectRef="7"/></FilterPresets></FilterPresetItem>',
        '</PremiereData>'
      ].join("")
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const preset = listResult.data.effects.find((effect) => effect.name === "Soft Glow Punch");
  const documentsRoot = listResult.data.diagnostics.presetRoots.find((root) => root.source === "Folder.myDocuments");

  assert.equal(listResult.ok, true, listResult.error);
  assert.ok(preset, "preset name inside .prfpset should be listed as an individual preset row");
  assert.equal(preset.itemType, "preset");
  assert.equal(preset.applySupported, false);
  assert.equal(preset.presetPath, presetPath);
  assert.equal(preset.presetName, "Soft Glow Punch");
  assert.match(preset.id, /^preset:preset-file:/);
  assert.doesNotMatch(preset.id, /C:\\/);
  assert.match(preset.hostRef, /Effect Presets and Custom Items\.prfpset#tree:5/);
  assert.match(preset.matchText, /preset-file/);
  assert.equal(listResult.data.presetFileCount, 1);
  assert.equal(listResult.data.presetParsedCount, 1);
  assert.ok(documentsRoot, "Documents must be one of the preset scan roots");
});

test("Premiere effect host infers audio-only personal presets from prfpset component type", () => {
  const presetPath = "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const { sandbox } = createPremiereEffectHostSandbox({
    presetEffects: null,
    genericPresetEffects: null,
    folderTree: {
      "C:\\Fixture\\Documents": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe" }],
      "C:\\Fixture\\Documents\\Adobe": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-": [{ type: "file", path: presetPath }]
    },
    fileContents: {
      [presetPath]: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<PremiereData>',
        '<TreeItem ObjectID="8"><Data ObjectRef="6"/><Name>Voice Intro EQ</Name></TreeItem>',
        '<FilterPresetItem ObjectID="6"><FilterPresets Version="1"><FilterPreset Index="0" ObjectRef="7"/></FilterPresets></FilterPresetItem>',
        '<FilterPreset ObjectID="7"><FilterMatchName>3792d46f-5036-4be6-ab5a-177622246a5d</FilterMatchName><Component ObjectRef="9"/></FilterPreset>',
        '<AudioFilterComponent ObjectID="9"><AudioComponent><Component><DisplayName>Graphic Equalizer</DisplayName></Component></AudioComponent></AudioFilterComponent>',
        '</PremiereData>'
      ].join("")
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const preset = listResult.data.effects.find((effect) => effect.name === "Voice Intro EQ");

  assert.equal(listResult.ok, true, listResult.error);
  assert.ok(preset, "audio-only preset name inside .prfpset should be listed");
  assert.equal(preset.itemType, "preset");
  assert.equal(preset.effectType, "audio");
  assert.equal(preset.applySupported, false);
  assert.equal(preset.presetPath, presetPath);
  assert.match(preset.matchText, /audio/);
});

test("Premiere effect host reports clear preset apply limitation without fake effect success", () => {
  const presetPath = "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    fileContents: {
      [presetPath]: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<PremiereData>',
        '<FilterPresetItem ObjectID="6"><FilterPresets Version="1"><FilterPreset Index="0" ObjectRef="7"/></FilterPresets></FilterPresetItem>',
        '<TreeItem ObjectID="8"><Data ObjectRef="6"/><Name>Soft Glow</Name></TreeItem>',
        '</PremiereData>'
      ].join("")
    }
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "Soft Glow",
      category: "Presets",
      effectType: "video",
      itemType: "preset",
      presetPath,
      presetName: "Soft Glow",
      hostRef: presetPath + "#Soft Glow"
    }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.match(result.error, /preset/i);
  assert.match(result.error, /not exposed|unsupported|manual|unavailable/i);
  assert.match(result.error, /Preset source:/);
  assert.match(result.error, /preset file found: Effect Presets and Custom Items\.prfpset/);
  assert.match(result.error, /Available preset apply methods: none/);
  assert.match(result.error, /Checked owners: qe\.clip=present/);
  assert.match(result.error, /timeline\.clip=present/);
  assert.match(result.error, /qe\.sequence=present/);
  assert.match(result.error, /qe\.project=present/);
  assert.match(result.error, /Checked method names: applyPreset\/applyEffectPreset\/addPreset\/addEffectPreset/);
  assert.equal(effectCalls.length, 0);
});

test("Premiere effect host applies file-scanned personal presets through QE clip preset path methods", () => {
  const presetPath = "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const presetCalls = [];
  const { sandbox } = createPremiereEffectHostSandbox({
    qeClip: {
      applyPreset(value) {
        presetCalls.push({ method: "applyPreset", value });
        return true;
      }
    }
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "시니어롱폼_인트로음성변경",
      category: "Presets",
      effectType: "video",
      itemType: "preset",
      applySupported: false,
      presetPath,
      presetName: "시니어롱폼_인트로음성변경",
      hostRef: presetPath + "#시니어롱폼_인트로음성변경"
    }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.itemType, "preset");
  assert.equal(result.data.applied, 1);
  assert.equal(result.data.results[0].method, "qe.clip.applyPreset");
  assert.equal(presetCalls.length, 1);
  assert.equal(presetCalls[0].value, presetPath);
});

test("Premiere effect host imports personal preset files and applies the resolved QE preset object", () => {
  const presetPath = "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const presetObject = { name: "시니어롱폼_인트로음성변경", category: "Presets", effectType: "video" };
  const presetCalls = [];
  let imported = false;
  const { sandbox } = createPremiereEffectHostSandbox({
    qeProject: {
      importPreset(value) {
        imported = String(value && value.fsName ? value.fsName : value) === presetPath;
        return true;
      },
      getPresetList() {
        return imported ? { numItems: 1, 0: presetObject } : null;
      }
    },
    qeClip: {
      applyPreset(value) {
        presetCalls.push({ method: "applyPreset", value });
        return true;
      }
    }
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "시니어롱폼_인트로음성변경",
      category: "Presets",
      effectType: "video",
      itemType: "preset",
      applySupported: false,
      presetPath,
      presetName: "시니어롱폼_인트로음성변경",
      hostRef: presetPath + "#시니어롱폼_인트로음성변경"
    }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(result.data.results[0].method, "qe.clip.applyPreset");
  assert.equal(presetCalls.length, 1);
  assert.equal(presetCalls[0].value, presetObject);
});

test("Premiere effect host relocates stale preset hostRef paths by scanning the current computer", () => {
  const presetName = "시니어롱폼_인트로음성변경";
  const oldPresetPath = "C:\\Users\\OldEditor\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const currentPresetPath = "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const presetCalls = [];
  const { sandbox } = createPremiereEffectHostSandbox({
    presetEffects: null,
    genericPresetEffects: null,
    folderTree: {
      "C:\\Fixture\\Documents": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe" }],
      "C:\\Fixture\\Documents\\Adobe": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-": [{ type: "file", path: currentPresetPath }]
    },
    fileContents: {
      [currentPresetPath]: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<PremiereData>',
        '<FilterPresetItem ObjectID="6"><FilterPresets Version="1"><FilterPreset Index="0" ObjectRef="7"/></FilterPresets></FilterPresetItem>',
        '<TreeItem ObjectID="8"><Data ObjectRef="6"/><Name>' + presetName + '</Name></TreeItem>',
        '</PremiereData>'
      ].join("")
    },
    qeClip: {
      applyPreset(value) {
        presetCalls.push({ method: "applyPreset", value });
        return true;
      }
    }
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: presetName,
      category: "Presets",
      effectType: "video",
      itemType: "preset",
      applySupported: false,
      hostRef: oldPresetPath + "#" + presetName
    }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(presetCalls.length, 1);
  assert.equal(presetCalls[0].value, currentPresetPath);
});

test("Premiere effect host normalizes nested QE effect categories without fallback rows", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: {
      numItems: 2,
      0: {
        name: "Blur & Sharpen",
        children: {
          numItems: 2,
          0: { name: "Gaussian Blur", matchName: "ADBE Gaussian Blur" },
          1: { displayName: "Directional Blur", hostRef: "directional-blur" }
        }
      },
      1: {
        category: "Color Correction",
        effects: [
          { name: "Lumetri Color", matchName: "lumetri-color" }
        ]
      }
    },
    audioEffects: {
      numItems: 1,
      0: {
        name: "Audio Effects",
        items: [
          { name: "Pitch Shifter", matchName: "pitch-shifter" }
        ]
      }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const names = listResult.data.effects.map((effect) => effect.name);
  const gaussian = listResult.data.effects.find((effect) => effect.name === "Gaussian Blur");
  const directional = listResult.data.effects.find((effect) => effect.name === "Directional Blur");
  const lumetri = listResult.data.effects.find((effect) => effect.name === "Lumetri Color");
  const pitch = listResult.data.effects.find((effect) => effect.name === "Pitch Shifter");

  assert.equal(listResult.ok, true, listResult.error);
  assert.deepEqual(names, ["Gaussian Blur", "Directional Blur", "Lumetri Color", "Pitch Shifter"]);
  assert.equal(listResult.data.apiLimited, false);
  assert.equal(gaussian.category, "Blur & Sharpen");
  assert.equal(directional.category, "Blur & Sharpen");
  assert.equal(lumetri.category, "Color Correction");
  assert.equal(pitch.effectType, "audio");
  assert.doesNotMatch(names.join("\n"), /known-effects|Effect 1/);
});

test("Premiere effect host parses newline QE effect lists as effect paths", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: [
      "Blur & Sharpen/Gaussian Blur\nBlur & Sharpen/Fast Blur (Gaussian)",
      "Color Correction > Lumetri Color"
    ],
    audioEffects: "Audio Effects/Pitch Shifter"
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const names = listResult.data.effects.map((effect) => effect.name);
  const categories = Object.fromEntries(listResult.data.effects.map((effect) => [effect.name, effect.category]));

  assert.equal(listResult.ok, true, listResult.error);
  assert.deepEqual(names, ["Gaussian Blur", "Fast Blur (Gaussian)", "Lumetri Color", "Pitch Shifter"]);
  assert.equal(categories["Gaussian Blur"], "Blur & Sharpen");
  assert.equal(categories["Lumetri Color"], "Color Correction");
  assert.equal(categories["Pitch Shifter"], "Audio Effects");
  assert.equal(listResult.data.apiLimited, false);
});

test("Premiere effect host reads QE effect collections through accessor methods", () => {
  const items = [
    { name: "Gaussian Blur", category: "Blur & Sharpen" },
    { name: "Lumetri Color", category: "Color Correction" }
  ];
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: {
      numItems: items.length,
      getItemAt(index) {
        return items[index] || null;
      }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));

  assert.equal(listResult.ok, true, listResult.error);
  assert.deepEqual(listResult.data.effects.map((effect) => effect.name), ["Gaussian Blur", "Lumetri Color"]);
  assert.equal(listResult.data.apiLimited, false);
});

test("Premiere effect host reports a clear no-selection message without fake apply success", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({ selected: false });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video" }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.ok(result.error.includes("타임라인에서 클립을 선택한 뒤 효과를 적용하세요."));
  assert.equal(effectCalls.length, 0);
});

test("current frame AI image flow captures playhead frame through host and calls imagegen2 with safe payload", () => {
  const js = read("client/index.js");
  const adapter = read("client/codex-adapter.js");
  const captureMatch = js.match(/async function captureFrameAiSourceImage\(\) \{([\s\S]*?)\n  async function generateFrameAiImage\(\)/);
  const generateMatch = js.match(/async function generateFrameAiImage\(\) \{([\s\S]*?)\n  async function addFrameAiImageToTimeline\([^)]*\)/);

  assert.ok(captureMatch, "captureFrameAiSourceImage handler is missing");
  assert.match(captureMatch[1], /uniqueFrameAiSourcePath\(\)/);
  assert.match(captureMatch[1], /hostJsonCall\("captureCurrentFrameImage"/);
  assert.match(captureMatch[1], /verifyExistingFrameAiFile\(sourceFramePath\)/);

  assert.ok(generateMatch, "generateFrameAiImage handler is missing");
  assert.match(adapter, /function buildImagegen2Prompt/);
  assert.match(adapter, /function buildImagegenAppServerPrompt/);
  assert.match(adapter, /function runCodexImagegenAppServer/);
  assert.match(adapter, /app-server/);
  assert.match(adapter, /imageGeneration/);
  assert.match(adapter, /imagegen2/);
  for (const field of ["sourceFramePath", "userRequest", "sequenceName", "playheadTime", "outputPath"]) {
    assert.match(adapter, new RegExp(field), `${field} must be included in the imagegen2 prompt`);
    assert.match(generateMatch[1], new RegExp(field), `${field} must be included in the imagegen2 client flow`);
  }
  assert.match(generateMatch[1], /codexAdapter\.runCodexImagegenAppServer/);
  assert.match(generateMatch[1], /codexAdapter\.buildImagegen2Prompt/);
  assert.match(generateMatch[1], /codexAdapter\.runCodexCli/);
  assert.ok(
    generateMatch[1].indexOf("runCodexImagegenAppServer") < generateMatch[1].indexOf("buildImagegen2Prompt"),
    "Frame AI must try app-server imageGeneration before legacy exec fallback"
  );
  assert.match(generateMatch[1], /uniqueFrameAiOutputPath\(\)/);
});

test("current frame capture accepts Premiere QE double-png export output", () => {
  const outputPath = "C:\\Temp\\tf-frame-source.png";
  const { sandbox, exportCalls, removedFiles } = createFrameCaptureHostSandbox({
    outputPath,
    existingFiles: [outputPath + ".png"],
    doubleExtensionOutput: true,
    throwOnOneArg: true
  });
  const raw = sandbox.PremiereAgent.captureCurrentFrameImage(JSON.stringify({ outputPath }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.sourceFramePath, outputPath + ".png");
  assert.deepEqual(exportCalls.map((args) => args.length), [2]);
  assert.equal(exportCalls[0][0], "00:00:07:15");
  assert.equal(exportCalls[0][1], outputPath);
  assert.deepEqual(removedFiles, [outputPath + ".png"]);
});

test("current frame capture reports two-parameter QE export failure without invalid path-only retry", () => {
  const { sandbox, exportCalls, outputPath } = createFrameCaptureHostSandbox({
    throwOnOneArg: true
  });
  const raw = sandbox.PremiereAgent.captureCurrentFrameImage(JSON.stringify({ outputPath }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.match(result.error, /timecode\/path returned false/);
  assert.doesNotMatch(result.error, /Not Enough Parameters/);
  assert.deepEqual(exportCalls.map((args) => args.length), [2]);
});

test("current frame AI image auto-checks long imagegen2 output and can auto-add when complete", () => {
  const js = read("client/index.js");

  assert.match(js, /FRAME_AI_OUTPUT_POLL_INTERVAL_MS/);
  assert.match(js, /FRAME_AI_OUTPUT_STABLE_DELAY_MS/);
  assert.match(js, /function frameAiAutoAddEnabled/);
  assert.match(js, /function startFrameAiOutputPolling/);
  assert.match(js, /async function checkFrameAiOutputCompletion/);
  assert.match(js, /async function verifyFrameAiOutputFileReady/);
  assert.doesNotMatch(js, /on\(els\.checkFrameAiOutputButton,\s*"click",\s*checkFrameAiOutputCompletion\)/);
  assert.match(js, /state\.frameAiPendingOutput\s*=/);
  assert.match(js, /startFrameAiOutputPolling\(\)/);
  assert.match(js, /checkFrameAiOutputCompletion\(\{\s*silent:\s*true/);
  assert.match(js, /await addFrameAiImageToTimeline\(\{\s*automatic:\s*true\s*\}\)/);
  assert.match(js, /state\.frameAiAutoAddedOutputPath/);
  assert.match(js, /function frameAiOutputAlreadyAutoAdded/);
});

test("current frame AI image output is verified before success", () => {
  const js = read("client/index.js");

  assert.match(js, /function verifyFrameAiImagegen2Output/);
  assert.match(js, /function verifyExistingFrameAiFile/);
  assert.match(js, /node\.fs\.existsSync\(outputPath\)/);
  assert.match(js, /node\.fs\.statSync\(outputPath\)/);
  assert.match(js, /stat\.size <= 0/);
  assert.match(js, /outputPath === sourceFramePath/);
  assert.match(js, /isPathInsideDirectory\(outputPath,\s*frameAiGeneratedDir\(\)\)/);
  assert.match(js, /setFrameAiStage\("failed"/);
  assert.doesNotMatch(js, /copyFileSync\([^)]*frameAiGenerated|placeholder|fake success/i);
});

test("current frame AI image timeline add uses generated output path at playhead without replace or overwrite", () => {
  const js = read("client/index.js");
  const host = read("host/index.jsx");
  const addMatch = js.match(/async function addFrameAiImageToTimeline\([^)]*\) \{([\s\S]*?)\n  function setFrameAiBusy/);
  const hostAddMatch = host.match(/function addFrameAiImageToTimeline\(jsonString\) \{([\s\S]*?)\n  function ttsAssetPayload/);

  assert.ok(addMatch, "addFrameAiImageToTimeline client handler is missing");
  assert.match(addMatch[1], /hostJsonCall\("addFrameAiImageToTimeline"/);
  assert.match(addMatch[1], /path:\s*state\.frameAiGenerated\.outputPath/);
  assert.match(addMatch[1], /time:\s*state\.frameAiSource\.playheadTime/);
  assert.match(addMatch[1], /mode:\s*"insert"/);
  assert.match(addMatch[1], /preferEmptyVideoTrack:\s*true/);
  assert.match(addMatch[1], /opts\.automatic && frameAiOutputAlreadyAutoAdded/);
  assert.doesNotMatch(addMatch[1], /frameAiOutputAlreadyAdded/);
  assert.doesNotMatch(addMatch[1], /mode:\s*"overwrite"|replaceClip|overwriteClip/);

  assert.match(host, /function captureCurrentFrameImage\(payload\)/);
  assert.match(host, /exportFramePNG/);
  assert.match(host, /file\.exists/);
  assert.match(host, /file\.length/);
  assert.match(host, /captureCurrentFrameImage:\s*function/);
  assert.ok(hostAddMatch, "addFrameAiImageToTimeline host helper is missing");
  assert.match(hostAddMatch[1], /payload\.mode\s*=\s*"insert"/);
  assert.match(hostAddMatch[1], /addLibraryAssetToTimeline\(stringify\(payload\)\)/);
  assert.doesNotMatch(hostAddMatch[1], /overwriteClip|replaceClip|replace/);
  assert.match(host, /addFrameAiImageToTimeline:\s*function/);
});

test("generic Codex chat or bridge UI is not restored for AI edit", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");

  assert.doesNotMatch(html, /chatView|messages|promptInput|sendButton|bridgeStatus|conversationSelect/);
  assert.doesNotMatch(js, /function connectBridge|EventSource|\/api\/runs|\/api\/conversations/);
});

test("Given timeline-aware tools, When the panel loads, Then one shared inventory model supplies Auto Edit before feature-specific content analysis", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const modelScriptIndex = html.indexOf('src="./timeline-inventory-model.js"');
  const controllerScriptIndex = html.indexOf('src="./index.js"');

  assert.ok(modelScriptIndex >= 0, "shared timeline inventory model script is missing");
  assert.ok(modelScriptIndex < controllerScriptIndex, "timeline inventory model must load before the panel controller");
  assert.match(js, /var timelineInventoryModel = window\.TFAgentTimelineInventoryModel/);
  assert.match(js, /hostJsonCall\("getTimelineInventory"/);
  assert.match(js, /timelineInventoryModel\.activeSnapshot/);
  assert.match(js, /timelineInventoryModel\.invalidateActive/);
});

test("Codex adapter keeps actionable failure details", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const message = adapter.failureMessage(
    new Error("exit 1"),
    "error: invalid_json_schema: additionalProperties must be false",
    ""
  );

  assert.match(message, /Codex CLI/);
  assert.match(message, /invalid_json_schema/);
  assert.match(message, /additionalProperties/);
});

test("Codex adapter discovers CLI by env, config override, PATH, install dir, then common locations", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const envPath = "C:\\Tools With Space\\codex-env.cmd";
  const pathPath = "C:\\Program Files\\Codex\\codex.cmd";
  const installDir = "E:\\Portable Codex\\bin";
  const installDirPath = path.win32.join(installDir, "codex.exe");
  const appDataPath = "C:\\Users\\Fixture\\AppData\\Roaming\\npm\\codex.cmd";
  const configPath = "D:\\Portable Tools\\codex.cmd";
  const settingsPath = "C:\\Users\\Fixture\\AppData\\Roaming\\TFAgent\\settings.json";

  function runner(options = {}) {
    const existing = new Set(options.existing || []);
    return adapter.findCodexRunner({
      process: {
        platform: "win32",
        env: {
          CODEX_BIN: options.envValue || "",
          CODEX_INSTALL_DIR: installDir,
          APPDATA: "C:\\Users\\Fixture\\AppData\\Roaming",
          LOCALAPPDATA: "C:\\Users\\Fixture\\AppData\\Local"
        }
      },
      path: path.win32,
      fs: {
        existsSync(filePath) {
          return existing.has(filePath);
        },
        readFileSync(filePath, encoding) {
          assert.equal(encoding, "utf8");
          assert.equal(filePath, settingsPath);
          return JSON.stringify({ codexPath: configPath });
        }
      },
      firstCommandPath() {
        return options.pathValue || "";
      }
    });
  }

  assert.equal(runner({
    envValue: envPath,
    pathValue: pathPath,
    existing: [envPath, pathPath, installDirPath, appDataPath, settingsPath, configPath]
  }).command, envPath);

  assert.equal(runner({
    pathValue: pathPath,
    existing: [pathPath, installDirPath, appDataPath, settingsPath, configPath]
  }).command, configPath);

  assert.equal(runner({
    pathValue: pathPath,
    existing: [pathPath, installDirPath, appDataPath]
  }).command, pathPath);

  assert.equal(runner({
    existing: [installDirPath, appDataPath]
  }).command, installDirPath);

  assert.equal(runner({
    existing: [appDataPath]
  }).command, appDataPath);

  assert.equal(runner({
    existing: [settingsPath, configPath]
  }).command, configPath);

  assert.equal(runner({
    pathValue: "C:\\Users\\Fixture\\AppData\\Roaming\\npm\\codex",
    existing: ["C:\\Users\\Fixture\\AppData\\Roaming\\npm\\codex.cmd"]
  }).command, "C:\\Users\\Fixture\\AppData\\Roaming\\npm\\codex.cmd");
});

test("Codex adapter discovers macOS CLI by env, config override, PATH, standalone, npm, then Homebrew", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const envPath = "/Applications/Codex Env/codex";
  const pathPath = "/usr/bin/codex";
  const installDirPath = "/Users/fixture/.codex-bin/codex";
  const npmPrefixPath = "/Users/fixture/.npm-prefix/bin/codex";
  const npmGlobalPath = "/Users/fixture/.npm-global/bin/codex";
  const standalonePath = "/Users/fixture/.local/bin/codex";
  const homebrewPath = "/opt/homebrew/bin/codex";
  const configPath = "/Applications/Codex Tools/codex";
  const settingsPath = "/Users/fixture/.config/TFAgent/settings.json";

  function runner(options = {}) {
    const existing = new Set(options.existing || []);
    return adapter.findCodexRunner({
      process: {
        env: {
          CODEX_BIN: options.envValue || "",
          CODEX_INSTALL_DIR: "/Users/fixture/.codex-bin",
          HOME: "/Users/fixture",
          XDG_CONFIG_HOME: "/Users/fixture/.config",
          npm_config_prefix: "/Users/fixture/.npm-prefix"
        }
      },
      path: path.posix,
      fs: {
        existsSync(filePath) {
          return existing.has(filePath);
        },
        readFileSync(filePath, encoding) {
          assert.equal(encoding, "utf8");
          assert.equal(filePath, settingsPath);
          return JSON.stringify({ codexPath: configPath });
        }
      },
      firstCommandPath() {
        return options.pathValue || "";
      }
    });
  }

  assert.equal(runner({
    envValue: envPath,
    pathValue: pathPath,
    existing: [envPath, pathPath, installDirPath, npmPrefixPath, standalonePath, homebrewPath, settingsPath, configPath]
  }).command, envPath);

  assert.equal(runner({
    pathValue: pathPath,
    existing: [pathPath, installDirPath, npmPrefixPath, standalonePath, homebrewPath, settingsPath, configPath]
  }).command, configPath);

  assert.equal(runner({
    pathValue: pathPath,
    existing: [pathPath, installDirPath, npmPrefixPath, standalonePath, homebrewPath]
  }).command, pathPath);

  assert.equal(runner({
    existing: [installDirPath, npmPrefixPath, standalonePath, homebrewPath]
  }).command, installDirPath);

  assert.equal(runner({
    existing: [npmPrefixPath, npmGlobalPath, standalonePath, homebrewPath]
  }).command, npmPrefixPath);

  assert.equal(runner({
    existing: [npmGlobalPath, standalonePath, homebrewPath]
  }).command, npmGlobalPath);

  assert.equal(runner({
    existing: [standalonePath, homebrewPath]
  }).command, standalonePath);

  assert.equal(runner({
    existing: [homebrewPath]
  }).command, homebrewPath);

  assert.equal(runner({
    existing: [settingsPath, configPath]
  }).command, configPath);
});

test("Codex adapter rejects non-Codex CODEX_BIN at runtime", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const badPath = "C:\\Windows\\System32\\cmd.exe";
  const runner = adapter.findCodexRunner({
    process: {
      platform: "win32",
      env: { CODEX_BIN: badPath }
    },
    path: path.win32,
    fs: {
      existsSync(filePath) {
        return filePath === badPath;
      },
      readFileSync() {
        return "{}";
      }
    },
    childProcess: {
      spawnSync(command, args) {
        assert.deepEqual(args, ["--version"]);
        if (command === badPath) {
          return { status: 0, stdout: "Microsoft Windows [Version 10.0]", stderr: "" };
        }
        return { status: 1, stdout: "", stderr: "not found" };
      }
    },
    firstCommandPath() {
      return "";
    }
  });

  assert.equal(runner, null);
});

test("Given an installed and authenticated Codex CLI, When connection status is checked, Then it reports connected without exposing login output", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = () => {};

  const resultPromise = adapter.checkCodexConnection({ command: "codex", label: "codex" }, {
    process: { platform: "darwin", env: {} },
    childProcess: {
      spawn(command, args) {
        assert.equal(command, "codex");
        assert.deepEqual(args, ["login", "status"]);
        process.nextTick(() => {
          child.stdout.emit("data", "Logged in using ChatGPT as private@example.com");
          child.emit("close", 0);
        });
        return child;
      }
    },
    connectionTimeoutMs: 1000
  });

  assert.deepEqual(await resultPromise, { status: "connected" });
});

test("Given an installed but signed-out Codex CLI, When connection status is checked, Then it reports login required", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = () => {};

  const resultPromise = adapter.checkCodexConnection({ command: "codex", label: "codex" }, {
    process: { platform: "darwin", env: {} },
    childProcess: {
      spawn() {
        process.nextTick(() => {
          child.stderr.emit("data", "Not logged in");
          child.emit("close", 1);
        });
        return child;
      }
    },
    connectionTimeoutMs: 1000
  });

  assert.deepEqual(await resultPromise, { status: "login-required" });
});

test("Codex adapter pins exec and app-server calls to Terra medium", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));

  assert.equal(adapter.CODEX_MODEL, "gpt-5.6-terra");
  assert.equal(adapter.CODEX_REASONING_EFFORT, "medium");
  assert.deepEqual(adapter.buildCodexExecArgs({}).slice(0, 6), [
    "exec",
    "--model",
    "gpt-5.6-terra",
    "--config",
    "model_reasoning_effort=medium",
    "--skip-git-repo-check"
  ]);
  assert.deepEqual(adapter.buildCodexAppServerArgs().slice(0, 5), [
    "--config",
    "model=gpt-5.6-terra",
    "--config",
    "model_reasoning_effort=medium",
    "app-server"
  ]);
});

test("Codex adapter grants explicit additional directories without duplicates", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const args = adapter.buildCodexExecArgs({
    cwd: "C:\\Users\\Tester\\AppData\\Local\\TFAgent",
    additionalDirectories: [
      "C:\\Users\\Tester\\AppData\\Roaming\\Adobe\\CEP\\extensions\\com.dnal.premiereagent\\client",
      "C:\\Source",
      "C:\\Source"
    ]
  });

  assert.deepEqual(args.filter((value, index) => value === "--add-dir" || args[index - 1] === "--add-dir"), [
    "--add-dir",
    "C:\\Users\\Tester\\AppData\\Roaming\\Adobe\\CEP\\extensions\\com.dnal.premiereagent\\client",
    "--add-dir",
    "C:\\Source"
  ]);
});

test("Frame AI imagegen keeps slow machines alive past the soft timeout while polling output", () => {
  const js = read("client/index.js");
  const generateMatch = js.match(/async function generateFrameAiImage\(\) \{([\s\S]*?)\n  async function addFrameAiImageToTimeline\([^)]*\)/);

  assert.ok(generateMatch, "generateFrameAiImage handler is missing");
  assert.match(js, /FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS/);
  assert.match(js, /FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS/);
  assert.match(generateMatch[1], /softTimeoutMs:\s*FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS/);
  assert.match(generateMatch[1], /timeoutMs:\s*FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS/);
  assert.match(generateMatch[1], /onSoftTimeout:\s*function/);
  assert.ok(generateMatch[1].includes("output 파일 완성 여부를 계속 확인"));
  assert.match(generateMatch[1], /startFrameAiOutputPolling\(\)/);
});

test("Codex adapter soft timeout reports progress without killing a slow process", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => {
    child.killed = true;
    return true;
  };
  let softTimeouts = 0;
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn() {
        return child;
      }
    },
    fs: {
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  const run = adapter.runCodexCli(
    { command: "codex" },
    "prompt",
    {
      outputFile: "pending.json",
      softTimeoutMs: 5,
      timeoutMs: 50,
      onSoftTimeout() {
        softTimeouts += 1;
      }
    },
    deps
  );

  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(softTimeouts, 1);
  assert.equal(child.killed, undefined);
  child.stdout.emit("data", "{\"ok\":true}");
  child.emit("close", 0);

  const result = await run;
  assert.equal(result.stdout, "{\"ok\":true}");
  assert.equal(result.softTimedOut, true);
  assert.equal(child.killed, undefined);
});

test("Codex adapter recovers a completed output file when the CLI process times out", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  let outputExists = false;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => {
    child.killed = true;
  };
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn() {
        setTimeout(() => { outputExists = true; }, 1);
        return child;
      }
    },
    fs: {
      existsSync(filePath) {
        return filePath === "done.json" && outputExists;
      },
      statSync(filePath) {
        assert.equal(filePath, "done.json");
        return { size: 17 };
      },
      readFileSync(filePath, encoding) {
        assert.equal(filePath, "done.json");
        assert.equal(encoding, "utf8");
        return "{\"ok\":true}";
      },
      unlinkSync(filePath) {
        assert.equal(filePath, "done.json");
        outputExists = false;
      }
    }
  };

  const result = await adapter.runCodexCli(
    { command: "codex" },
    "prompt",
    { outputFile: "done.json", timeoutMs: 5 },
    deps
  );

  assert.equal(result.stdout, "{\"ok\":true}");
  assert.equal(result.outputRecoveredAfterTimeout, true);
  assert.equal(child.killed, true);
});

test("Codex adapter rejects a timeout instead of recovering an output file left by an earlier run", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  let outputExists = true;
  let outputRemoved = false;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => { child.killed = true; };
  const deps = {
    process: { platform: "win32" },
    childProcess: { spawn() { return child; } },
    fs: {
      existsSync(filePath) {
        assert.equal(filePath, "stale.json");
        return outputExists;
      },
      statSync() { return { size: 21 }; },
      readFileSync() { return "{\"requestHash\":\"old\"}"; },
      unlinkSync(filePath) {
        assert.equal(filePath, "stale.json");
        outputExists = false;
        outputRemoved = true;
      }
    }
  };

  await assert.rejects(
    adapter.runCodexCli(
      { command: "codex" },
      "prompt",
      { outputFile: "stale.json", timeoutMs: 5 },
      deps
    ),
    /실행 시간이 초과/
  );

  assert.equal(outputRemoved, true);
  assert.equal(child.killed, true);
});

test("Codex adapter preserves complete stdout for parser input", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  const longStdout = "a".repeat(2 * 1024 * 1024 + 17) + "{\"ok\":true}";
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn() {
        return child;
      }
    },
    fs: {
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  const run = adapter.runCodexCli(
    { command: "codex" },
    "prompt",
    { timeoutMs: 500 },
    deps
  );

  child.stdout.emit("data", longStdout);
  child.emit("close", 0);

  const result = await run;
  assert.equal(result.stdout.length, longStdout.length);
  assert.ok(result.stdout.startsWith("a".repeat(32)));
  assert.ok(result.stdout.endsWith("{\"ok\":true}"));
});

test("Codex adapter terminates the Windows process tree when a batch runner times out", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.pid = 1234;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => {
    child.killed = true;
  };
  let taskkill = null;
  let wrapperContent = "";
  const deps = {
    process: { platform: "win32", env: { TEMP: "C:\\Temp" } },
    path: path.win32,
    childProcess: {
      spawn(command, args) {
        assert.equal(command, "cmd.exe");
        assert.match(args.join(" "), /run\.cmd/);
        return child;
      },
      spawnSync(command, args, options) {
        taskkill = { command, args, options };
        return { status: 0 };
      }
    },
    fs: {
      mkdtempSync(prefix) {
        assert.equal(prefix, "C:\\Temp\\tf-agent-codex-");
        return "C:\\Temp\\tf-agent-codex-abc";
      },
      writeFileSync(filePath, content, encoding) {
        assert.equal(filePath, "C:\\Temp\\tf-agent-codex-abc\\run.cmd");
        assert.equal(encoding, "utf8");
        wrapperContent = content;
      },
      unlinkSync() {},
      rmdirSync() {},
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  await assert.rejects(adapter.runCodexCli(
    { command: "C:\\Tools\\codex.bat" },
    "prompt",
    { outputFile: "pending.json", timeoutMs: 5 },
    deps
  ));

  assert.equal(child.killed, true);
  assert.match(wrapperContent, /call "C:\\Tools\\codex\.bat" "exec"/);
  assert.equal(taskkill.command, "taskkill.exe");
  assert.deepEqual(taskkill.args, ["/pid", "1234", "/t", "/f"]);
  assert.equal(taskkill.options.windowsHide, true);
});

test("Codex adapter rejects injectable Windows batch runner values", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  let spawned = false;
  const deps = {
    process: { platform: "win32", env: { TEMP: "C:\\Temp" } },
    path: path.win32,
    childProcess: {
      spawn() {
        spawned = true;
        throw new Error("should not spawn");
      }
    },
    fs: {
      mkdtempSync() {
        return "C:\\Temp\\tf-agent-codex-abc";
      },
      writeFileSync() {
        throw new Error("should not write wrapper for unsafe command");
      }
    }
  };

  await assert.rejects(adapter.runCodexCli(
    { command: "codex.cmd\" & echo PWNED & \"x.cmd" },
    "prompt",
    { timeoutMs: 500 },
    deps
  ), /Unsafe Codex CLI command path|Codex CLI/);

  assert.equal(spawned, false);
});

test("Codex adapter runs a Windows PowerShell shim through powershell.exe", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  let spawned = null;
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn(command, args, options) {
        spawned = { command, args, options };
        setImmediate(() => child.emit("close", 0));
        return child;
      }
    },
    fs: {
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  const result = await adapter.runCodexCli(
    { command: "C:\\Tools\\codex.ps1" },
    "prompt",
    { timeoutMs: 500 },
    deps
  );

  assert.equal(result.code, 0);
  assert.equal(spawned.command, "powershell.exe");
  assert.deepEqual(spawned.args.slice(0, 5), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "C:\\Tools\\codex.ps1"]);
  assert.ok(spawned.args.includes("exec"));
  assert.equal(spawned.options.windowsHide, true);
});

test("Codex adapter cancelRun terminates the Windows process tree", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.pid = 5678;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => {
    child.killed = true;
  };
  const taskkillCalls = [];
  let wrapperContent = "";
  const cancelToken = {};
  const deps = {
    process: { platform: "win32", env: { TEMP: "C:\\Temp" } },
    path: path.win32,
    childProcess: {
      spawn() {
        return child;
      },
      spawnSync(command, args, options) {
        taskkillCalls.push({ command, args, options });
        return { status: 0 };
      }
    },
    fs: {
      mkdtempSync() {
        return "C:\\Temp\\tf-agent-codex-cancel";
      },
      writeFileSync(filePath, content) {
        wrapperContent = content;
      },
      unlinkSync() {},
      rmdirSync() {},
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  const run = adapter.runCodexCli(
    { command: "C:\\Tools\\codex.cmd" },
    "prompt",
    { cancelToken, timeoutMs: 500 },
    deps
  );

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(adapter.cancelRun(cancelToken), true);
  child.emit("close", 1);
  await assert.rejects(run);

  assert.equal(child.killed, true);
  assert.match(wrapperContent, /call "C:\\Tools\\codex\.cmd"/);
  assert.equal(taskkillCalls.length, 1);
  assert.deepEqual(taskkillCalls[0].args, ["/pid", "5678", "/t", "/f"]);
  assert.equal(cancelToken.child, null);
});

test("Codex adapter cancelRun reports failure when the process cannot be killed", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.pid = 6789;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => {
    throw new Error("kill failed");
  };
  const cancelToken = {};
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn() {
        return child;
      },
      spawnSync() {
        throw new Error("taskkill failed");
      }
    },
    fs: {
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  const run = adapter.runCodexCli(
    { command: "codex" },
    "prompt",
    { cancelToken, timeoutMs: 500 },
    deps
  );

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(adapter.cancelRun(cancelToken), false);
  assert.equal(cancelToken.child, child);
  child.emit("close", 1);
  await assert.rejects(run);
});

test("Codex adapter cancelRun rejects nonzero taskkill and a false direct kill", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.pid = 6790;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => false;
  const cancelToken = {};
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn() { return child; },
      spawnSync() { return { status: 128 }; }
    },
    fs: {
      existsSync() { return false; },
      readFileSync() { return ""; }
    }
  };

  const run = adapter.runCodexCli(
    { command: "codex" },
    "prompt",
    { cancelToken, timeoutMs: 500 },
    deps
  );

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(adapter.cancelRun(cancelToken), false);
  assert.equal(cancelToken.child, child);
  child.emit("close", 1);
  await assert.rejects(run);
});

test("Codex adapter redacts secret-like values from failure details", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const message = adapter.failureMessage(
    new Error("exit 1"),
    "OPENAI_API_KEY=secret-value CODEX_API_KEY=codex-secret access_token=refresh-secret Authorization: Bearer bearer-secret-value",
    ""
  );

  assert.match(message, /Codex CLI/);
  assert.match(message, /OPENAI_API_KEY=\[REDACTED\]/);
  assert.match(message, /CODEX_API_KEY=\[REDACTED\]/);
  assert.match(message, /access_token=\[REDACTED\]/);
  assert.match(message, /Authorization: Bearer \[REDACTED\]/i);
  assert.doesNotMatch(message, /secret-value/);
  assert.doesNotMatch(message, /codex-secret/);
  assert.doesNotMatch(message, /refresh-secret/);
  assert.doesNotMatch(message, /bearer-secret-value/);
});

test("Codex adapter redacts secret-like values from progress callbacks", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  const seen = [];
  const deps = {
    process: { platform: "linux" },
    childProcess: {
      spawn() {
        return child;
      }
    },
    fs: {
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  const run = adapter.runCodexCli(
    { command: "codex" },
    "prompt",
    {
      timeoutMs: 500,
      onStderr(chunk) {
        seen.push(chunk);
      }
    },
    deps
  );

  child.stderr.emit("data", "CODEX_API_KEY=fake-secret-value Authorization: Bearer bearer-secret-value");
  child.emit("close", 1);
  await assert.rejects(run);

  assert.match(seen.join(""), /CODEX_API_KEY=\[REDACTED\]/);
  assert.match(seen.join(""), /Authorization: Bearer \[REDACTED\]/i);
  assert.doesNotMatch(seen.join(""), /fake-secret-value/);
  assert.doesNotMatch(seen.join(""), /bearer-secret-value/);
});

function createAppServerAdapterHarness() {
  const child = new EventEmitter();
  const files = new Map();
  const writes = [];
  let spawnCall = null;
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = {
    write(value) {
      writes.push(JSON.parse(String(value).trim()));
    }
  };
  child.kill = () => {
    child.killed = true;
  };
  const deps = {
    process: {
      platform: "linux",
      env: { HOME: "/home/fixture" }
    },
    path: path.posix,
    Buffer,
    childProcess: {
      spawn(command, args) {
        spawnCall = { command, args };
        return child;
      }
    },
    fs: {
      existsSync(filePath) {
        return files.has(filePath);
      },
      statSync(filePath) {
        const value = files.get(filePath);
        return { size: Buffer.isBuffer(value) ? value.length : Buffer.byteLength(String(value || "")) };
      },
      writeFileSync(filePath, value) {
        files.set(filePath, Buffer.isBuffer(value) ? value : Buffer.from(String(value)));
      },
      readFileSync(filePath, encoding) {
        assert.equal(encoding, "utf8");
        return String(files.get(filePath) || "");
      },
      mkdirSync() {},
      copyFileSync(source, target) {
        files.set(target, files.get(source));
      }
    }
  };
  return {
    child,
    deps,
    files,
    writes,
    get spawnCall() {
      return spawnCall;
    }
  };
}

function emitAppServerMessage(child, message) {
  child.stdout.emit("data", JSON.stringify(message) + "\n");
}

test("Codex app-server imageGeneration decodes base64 result into managed output path", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const harness = createAppServerAdapterHarness();
  const outputPath = "/tmp/tf-agent/frame-ai/generated/out.png";
  const sourceFramePath = "/tmp/tf-agent/frame-ai/source/source.png";
  const run = adapter.runCodexImagegenAppServer(
    { command: "codex" },
    {
      sourceFramePath,
      userRequest: "make a thumbnail",
      outputPath,
      outputDirectory: "/tmp/tf-agent/frame-ai/generated",
      referenceImages: [
        { path: "/tmp/tf-agent/frame-ai/reference/mina.png", name: "mina", role: "identity reference" },
        { path: "/tmp/tf-agent/frame-ai/reference/jun.png", name: "jun", role: "identity reference" }
      ],
      referenceThumbnailPath: "/tmp/tf-agent/frame-ai/reference/style.jpg"
    },
    { cwd: "/tmp/tf-agent", outputPath, outputDirectory: "/tmp/tf-agent/frame-ai/generated", timeoutMs: 500 },
    harness.deps
  );

  assert.deepEqual(harness.spawnCall.args, [
    "--config",
    "model=gpt-5.6-terra",
    "--config",
    "model_reasoning_effort=medium",
    "app-server",
    "--stdio",
    "--enable",
    "image_generation"
  ]);
  assert.equal(harness.writes[0].method, "initialize");
  emitAppServerMessage(harness.child, { id: 1, result: { userAgent: "codex-test" } });
  assert.equal(harness.writes[1].method, "initialized");
  assert.equal(harness.writes[2].method, "thread/start");
  emitAppServerMessage(harness.child, { id: 2, result: { thread: { id: "thread-1" } } });
  assert.equal(harness.writes[3].method, "turn/start");
  assert.deepEqual(harness.writes[3].params.input[0], { type: "localImage", path: sourceFramePath });
  assert.deepEqual(harness.writes[3].params.input.slice(1, 4), [
    { type: "localImage", path: "/tmp/tf-agent/frame-ai/reference/mina.png" },
    { type: "localImage", path: "/tmp/tf-agent/frame-ai/reference/jun.png" },
    { type: "localImage", path: "/tmp/tf-agent/frame-ai/reference/style.jpg" }
  ]);
  assert.match(harness.writes[3].params.input[4].text, /built-in image_generation capability/);
  assert.match(harness.writes[3].params.input[4].text, /Render each intended person exactly once/);
  emitAppServerMessage(harness.child, {
    method: "item/completed",
    params: {
      item: {
        type: "imageGeneration",
        id: "img-1",
        status: "completed",
        revisedPrompt: null,
        result: Buffer.from("png-bytes").toString("base64")
      },
      threadId: "thread-1",
      turnId: "turn-1",
      completedAtMs: 1
    }
  });

  const result = await run;
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.outputPath, outputPath);
  assert.equal(String(harness.files.get(outputPath)), "png-bytes");
});

test("Codex app-server imageGeneration accepts safe savedPath and rejects unsafe savedPath", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const safeHarness = createAppServerAdapterHarness();
  const safePath = "/tmp/tf-agent/frame-ai/generated/server.png";
  safeHarness.files.set(safePath, Buffer.from("safe"));
  const safeRun = adapter.runCodexImagegenAppServer(
    { command: "codex" },
    {
      sourceFramePath: "/tmp/tf-agent/frame-ai/source/source.png",
      userRequest: "make a thumbnail",
      outputPath: "/tmp/tf-agent/frame-ai/generated/out.png",
      outputDirectory: "/tmp/tf-agent/frame-ai/generated"
    },
    { cwd: "/tmp/tf-agent", timeoutMs: 500 },
    safeHarness.deps
  );
  emitAppServerMessage(safeHarness.child, { id: 1, result: {} });
  emitAppServerMessage(safeHarness.child, { id: 2, result: { thread: { id: "thread-1" } } });
  emitAppServerMessage(safeHarness.child, {
    method: "item/completed",
    params: { item: { type: "imageGeneration", id: "img-1", status: "completed", revisedPrompt: null, result: "", savedPath: safePath }, threadId: "thread-1", turnId: "turn-1", completedAtMs: 1 }
  });
  assert.equal(JSON.parse((await safeRun).stdout).outputPath, safePath);

  const unsafeHarness = createAppServerAdapterHarness();
  unsafeHarness.files.set("/etc/passwd", Buffer.from("unsafe"));
  const unsafeRun = adapter.runCodexImagegenAppServer(
    { command: "codex" },
    {
      sourceFramePath: "/tmp/tf-agent/frame-ai/source/source.png",
      userRequest: "make a thumbnail",
      outputPath: "/tmp/tf-agent/frame-ai/generated/out.png",
      outputDirectory: "/tmp/tf-agent/frame-ai/generated"
    },
    { cwd: "/tmp/tf-agent", timeoutMs: 500 },
    unsafeHarness.deps
  );
  emitAppServerMessage(unsafeHarness.child, { id: 1, result: {} });
  emitAppServerMessage(unsafeHarness.child, { id: 2, result: { thread: { id: "thread-1" } } });
  emitAppServerMessage(unsafeHarness.child, {
    method: "item/completed",
    params: { item: { type: "imageGeneration", id: "img-1", status: "completed", revisedPrompt: null, result: "", savedPath: "/etc/passwd" }, threadId: "thread-1", turnId: "turn-1", completedAtMs: 1 }
  });
  await assert.rejects(unsafeRun, /outside allowed roots/);
});
