"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const hostPath = path.resolve(__dirname, "..", "host", "index.jsx");
const hostSource = fs.readFileSync(hostPath, "utf8");
const effectsPath = path.resolve(__dirname, "..", "host", "effects.jsx");
const effectsSource = fs.readFileSync(effectsPath, "utf8");

function collection(items, property = "numItems") {
  const result = { [property]: items.length };
  items.forEach((item, index) => {
    result[index] = item;
  });
  return result;
}

function loadHost({ project = {}, qeProject, FileMock, FolderMock } = {}) {
  function DefaultFileMock(filePath) {
    this.fsName = String(filePath || "");
    this.parent = { fsName: path.dirname(this.fsName) };
    this.exists = true;
  }
  const sandbox = {
    app: {
      project,
      enableQE() {}
    },
    File: FileMock || DefaultFileMock,
    Folder: FolderMock || function DefaultFolderMock() {},
    Time: function TimeMock() {}
  };
  if (qeProject) {
    sandbox.qe = { project: qeProject };
  }
  sandbox.$ = {
    fileName: hostPath,
    evalFile() {
      vm.runInNewContext(effectsSource, sandbox, { filename: effectsPath });
    }
  };
  vm.runInNewContext(hostSource.replace("var PREMIERE_EFFECTS_ENABLED = false;", "var PREMIERE_EFFECTS_ENABLED = true;"), sandbox, { filename: hostPath });
  return sandbox;
}

test("Given nested bins in the live preset XML format, When presets are scanned, Then every item keeps its exact Premiere folder path and tree identity", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PremiereData Version="3">
  <BinTreeItem ObjectID="2"><Items><Item Index="0" ObjectRef="3"/></Items><TreeItemBase><Name>Root</Name></TreeItemBase></BinTreeItem>
  <BinTreeItem ObjectID="3"><Items><Item Index="0" ObjectRef="5"/></Items><TreeItemBase><Name>Presets</Name></TreeItemBase></BinTreeItem>
  <BinTreeItem ObjectID="5"><Items><Item Index="0" ObjectRef="7"/></Items><TreeItemBase><Name>01.메인</Name></TreeItemBase></BinTreeItem>
  <BinTreeItem ObjectID="7"><Items><Item Index="0" ObjectRef="9"/></Items><TreeItemBase><Name>Essential Motion 3.0</Name></TreeItemBase></BinTreeItem>
  <TreeItem ObjectID="9"><TreeItemBase><Name>01_Zoom In</Name><Data ObjectRef="10"/></TreeItemBase></TreeItem>
  <FilterPresetItem ObjectID="10"><FilterPreset ObjectRef="11"/></FilterPresetItem>
  <FilterPreset ObjectID="11"><Component ObjectRef="12"/></FilterPreset>
  <VideoFilterComponent ObjectID="12"/>
</PremiereData>`;
  const presetFile = {
    name: "Effect Presets and Custom Items.prfpset",
    fsName: "C:\\Users\\PC\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-PC\\Effect Presets and Custom Items.prfpset",
    exists: true,
    open() { return true; },
    read() { return xml; },
    close() {}
  };
  const presetRoot = {
    name: "Profile-PC",
    fsName: "C:\\Users\\PC\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-PC",
    exists: true,
    getFiles() { return [presetFile]; }
  };
  function FolderMock() {}
  FolderMock.myDocuments = presetRoot;
  const qeProject = {
    getVideoEffectList() { return collection([]); },
    getAudioEffectList() { return collection([]); },
    getPresetList() {
      return collection([{ name: "QE catalog placeholder", matchName: "qe.preset.placeholder" }]);
    }
  };

  const result = listResponse(loadHost({ qeProject, FolderMock }));
  const preset = result.data.effects.find((item) => item.name === "01_Zoom In");

  assert.ok(preset, result.error || "nested preset was not scanned");
  assert.deepEqual(preset.categoryPath, ["01.메인", "Essential Motion 3.0"]);
  assert.equal(preset.category, "Essential Motion 3.0");
  assert.match(preset.id, /tree:9$/);
  assert.ok(result.data.effects.some((item) => item.name === "QE catalog placeholder"));
});

test("Given same-named presets in different Premiere folders, When presets are scanned, Then tree identity keeps both rows distinct", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PremiereData Version="3">
  <BinTreeItem ObjectID="2"><Items><Item Index="0" ObjectRef="3"/></Items><TreeItemBase><Name>Root</Name></TreeItemBase></BinTreeItem>
  <BinTreeItem ObjectID="3"><Items><Item Index="0" ObjectRef="5"/><Item Index="1" ObjectRef="6"/></Items><TreeItemBase><Name>Presets</Name></TreeItemBase></BinTreeItem>
  <BinTreeItem ObjectID="5"><Items><Item Index="0" ObjectRef="9"/></Items><TreeItemBase><Name>Folder A</Name></TreeItemBase></BinTreeItem>
  <BinTreeItem ObjectID="6"><Items><Item Index="0" ObjectRef="10"/></Items><TreeItemBase><Name>Folder B</Name></TreeItemBase></BinTreeItem>
  <TreeItem ObjectID="9"><TreeItemBase><Name>Zoom</Name><Data ObjectRef="20"/></TreeItemBase></TreeItem>
  <TreeItem ObjectID="10"><TreeItemBase><Name>Zoom</Name><Data ObjectRef="21"/></TreeItemBase></TreeItem>
  <FilterPresetItem ObjectID="20"><FilterPreset ObjectRef="30"/></FilterPresetItem>
  <FilterPresetItem ObjectID="21"><FilterPreset ObjectRef="31"/></FilterPresetItem>
  <FilterPreset ObjectID="30"><Component ObjectRef="40"/></FilterPreset>
  <FilterPreset ObjectID="31"><Component ObjectRef="41"/></FilterPreset>
  <VideoFilterComponent ObjectID="40"/>
  <VideoFilterComponent ObjectID="41"/>
</PremiereData>`;
  const presetFile = {
    name: "Effect Presets and Custom Items.prfpset",
    fsName: "C:\\Presets\\Effect Presets and Custom Items.prfpset",
    exists: true,
    open() { return true; },
    read() { return xml; },
    close() {}
  };
  const presetRoot = {
    name: "Profile-PC",
    fsName: "C:\\Presets",
    exists: true,
    getFiles() { return [presetFile]; }
  };
  function FolderMock() {}
  FolderMock.myDocuments = presetRoot;
  const qeProject = {
    getVideoEffectList() { return collection([]); },
    getAudioEffectList() { return collection([]); }
  };

  const result = listResponse(loadHost({ qeProject, FolderMock }));
  const presets = result.data.effects.filter((item) => item.name === "Zoom");

  assert.equal(presets.length, 2);
  assert.deepEqual(presets.map((item) => item.categoryPath), [["Folder A"], ["Folder B"]]);
  assert.notEqual(presets[0].hostRef, presets[1].hostRef);
});

function listResponse(sandbox) {
  return JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
}

test("Given production startup, When the disabled Effects API is called, Then the split module is not evaluated", () => {
  let evalCount = 0;
  const sandbox = {
    app: { project: {} },
    File: function FileMock() {},
    Folder: function FolderMock() {},
    Time: function TimeMock() {},
    $: {
      fileName: hostPath,
      evalFile() {
        evalCount += 1;
      }
    }
  };
  vm.runInNewContext(hostSource, sandbox, { filename: hostPath });

  const result = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));

  assert.equal(result.ok, false);
  assert.match(result.error, /Effects feature is disabled/);
  assert.equal(evalCount, 0);
});

test("Given the runtime-only host catalog contract, When the host source is inspected, Then no static known-effects fallback symbols or labels remain", () => {
  assert.doesNotMatch(hostSource, /function\s+knownPremiereEffects\s*\(/);
  assert.doesNotMatch(hostSource, /function\s+collectKnownPremiereEffects\s*\(/);
  assert.doesNotMatch(hostSource, /known-effects-fallback/);
  assert.doesNotMatch(hostSource, /common verified effects are shown/);
});

test("Given runtime QE video and audio lists, When Premiere effects are listed, Then only runtime rows retain stable host identity and media type", () => {
  const qeProject = {
    getVideoEffectList() {
      return collection([
        { name: "Runtime Video", category: "Runtime", matchName: "ADBE.Runtime.Video" },
        { name: "Generated Video", category: "Runtime" }
      ]);
    },
    getAudioEffectList() {
      return collection([
        { name: "Runtime Audio", category: "Runtime", matchName: "ADBE.Runtime.Audio" }
      ]);
    }
  };

  const sandbox = loadHost({ qeProject });

  const result = listResponse(sandbox);

  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data.effects.map((effect) => ({
    name: effect.name,
    effectType: effect.effectType,
    hostRef: effect.hostRef
  })), [
    { name: "Runtime Video", effectType: "video", hostRef: "ADBE.Runtime.Video" },
    { name: "Generated Video", effectType: "video", hostRef: "qe.getVideoEffectList#1" },
    { name: "Runtime Audio", effectType: "audio", hostRef: "ADBE.Runtime.Audio" }
  ]);
  assert.equal(result.data.apiLimited, false);
  assert.equal(result.data.fallbackOnly, false);
});

test("Given runtime effects with duplicate localized labels, When Premiere effects are listed, Then distinct stable host identities remain separate rows", () => {
  const qeProject = {
    getVideoEffectList() {
      return collection([
        { name: "Localized Duplicate", category: "Runtime", matchName: "ADBE.Runtime.Duplicate.One" },
        { name: "Localized Duplicate", category: "Runtime", hostRef: "qe.runtime.duplicate.two" }
      ]);
    },
    getAudioEffectList() {
      return collection([]);
    }
  };

  const result = listResponse(loadHost({ qeProject }));

  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data.effects.map((effect) => effect.hostRef), [
    "ADBE.Runtime.Duplicate.One",
    "qe.runtime.duplicate.two"
  ]);
  assert.deepEqual(result.data.effects.map((effect) => effect.effectType), ["video", "video"]);
});

test("Given duplicate runtime rows without intrinsic identity, When Premiere effects are listed, Then ambiguous rows cannot be auto-applied", () => {
  const qeProject = {
    getVideoEffectList() {
      return collection([
        { name: "Ambiguous Duplicate", category: "Runtime" },
        { name: "Ambiguous Duplicate", category: "Runtime" }
      ]);
    },
    getAudioEffectList() { return collection([]); }
  };

  const result = listResponse(loadHost({ qeProject }));

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.effects.length, 2);
  assert.deepEqual(result.data.effects.map((effect) => effect.applySupported), [false, false]);
  assert.ok(result.data.effects.every((effect) => /stable identity/i.test(effect.applyLimitation)));
});

test("Given empty QE effect and preset scans, When Premiere effects are listed, Then the host returns no invented catalog rows and reports runtime unavailability", () => {
  const qeProject = {
    getVideoEffectList() {
      return collection([]);
    },
    getAudioEffectList() {
      return collection([]);
    },
    getEffectPresetList() {
      return null;
    },
    getPresetList() {
      return null;
    },
    getVideoEffectPresetList() {
      return null;
    },
    getAudioEffectPresetList() {
      return null;
    }
  };

  const sandbox = loadHost({ qeProject });

  const result = listResponse(sandbox);

  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data.effects, []);
  assert.equal(result.data.count, 0);
  assert.equal(result.data.fallbackOnly, false);
  assert.equal(result.data.diagnostics.fallbackUsed, false);
  assert.equal(result.data.diagnostics.qeAvailable, true);
  assert.ok(result.data.diagnostics.effectSources.every((source) => source.added === 0));
  assert.match(result.data.message, /unavailable/i);
  assert.ok(result.data.limitations.some((text) => /runtime|usable|unavailable/i.test(text)));
  assert.doesNotMatch(JSON.stringify(result.data.effects), /Crop|Lumetri Color/);
});

test("Given a listed effect with an index hostRef, When the selected clip receives the unchanged runtime row, Then hostRef resolution precedes name lookup", () => {
  const effectObject = { name: "Internal Runtime Effect", category: "Runtime" };
  const componentState = collection([]);
  const effectCalls = [];
  const selectedClip = {
    name: "Selected Clip",
    mediaType: "Video",
    nodeId: "clip-1",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: componentState,
    isSelected() {
      return true;
    }
  };
  selectedClip.addVideoEffect = function addVideoEffect(effect) {
    effectCalls.push(effect);
    componentState.numItems += 1;
    return true;
  };
  const sequence = {
    name: "Runtime Effect Sequence",
    videoTracks: collection([{ clips: collection([selectedClip]) }], "numTracks"),
    audioTracks: collection([], "numTracks")
  };
  const fallbackCalls = [];
  const qeProject = {
    getVideoEffectList() {
      return collection([effectObject]);
    },
    getAudioEffectList() {
      return collection([]);
    },
    getActiveSequence() {
      return {
        getVideoTrackAt(index) {
          return index === 0 ? {
            numItems: 1,
            getItemAt(itemIndex) {
              return itemIndex === 0 ? Object.assign({ type: "Clip", start: { seconds: 1 }, end: { seconds: 5 } }, selectedClip) : null;
            }
          } : null;
        }
      };
    },
    getVideoEffectByName(name) {
      fallbackCalls.push(name);
      return null;
    }
  };

  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });

  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "Internal Runtime Effect",
      category: "Runtime",
      effectType: "video",
      itemType: "effect",
      hostRef: "qe.getVideoEffectList#0"
    }
  })));

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(result.data.results[0].diagnostics.resolvedMethod, "qe.getVideoEffectList#0");
  assert.equal(fallbackCalls.length, 0);
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0], effectObject);
});

test("Given duplicate localized names with distinct matchNames, When the second effect is applied, Then the matching runtime object is used", () => {
  const firstEffect = { name: "Localized Duplicate", matchName: "ADBE.Duplicate.One" };
  const secondEffect = { name: "Localized Duplicate", matchName: "ADBE.Duplicate.Two" };
  const componentState = collection([]);
  const effectCalls = [];
  const fallbackCalls = [];
  const selectedClip = {
    name: "Selected Clip",
    mediaType: "Video",
    nodeId: "clip-duplicate",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: componentState,
    isSelected() { return true; },
    addVideoEffect(effect) {
      effectCalls.push(effect);
      componentState.numItems += 1;
      return true;
    }
  };
  const sequence = {
    name: "Duplicate Effect Sequence",
    videoTracks: collection([{ clips: collection([selectedClip]) }], "numTracks"),
    audioTracks: collection([], "numTracks")
  };
  const qeProject = {
    getVideoEffectList() { return collection([firstEffect, secondEffect]); },
    getAudioEffectList() { return collection([]); },
    getActiveSequence() {
      return {
        getVideoTrackAt(index) {
          return index === 0 ? {
            numItems: 1,
            getItemAt(itemIndex) {
              return itemIndex === 0 ? Object.assign({ type: "Clip" }, selectedClip) : null;
            }
          } : null;
        }
      };
    },
    getVideoEffectByName(name) {
      fallbackCalls.push(name);
      return firstEffect;
    }
  };
  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });

  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "Localized Duplicate",
      effectType: "video",
      itemType: "effect",
      hostRef: "ADBE.Duplicate.Two"
    }
  })));

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(result.data.results[0].diagnostics.resolvedMethod, "getVideoEffectList[hostRef=ADBE.Duplicate.Two]");
  assert.deepEqual(effectCalls, [secondEffect]);
  assert.equal(fallbackCalls.length, 0);
});

test("Given a stale stable hostRef and duplicate localized names, When apply is requested, Then name fallback cannot apply a different effect", () => {
  const firstEffect = { name: "Localized Duplicate", matchName: "ADBE.Duplicate.One" };
  const secondEffect = { name: "Localized Duplicate", matchName: "ADBE.Duplicate.Two" };
  const fallbackCalls = [];
  const selectedClip = {
    name: "Selected Clip",
    mediaType: "Video",
    nodeId: "clip-stale-ref",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: collection([]),
    isSelected() { return true; }
  };
  const sequence = {
    name: "Stale Effect Reference Sequence",
    videoTracks: collection([{ clips: collection([selectedClip]) }], "numTracks"),
    audioTracks: collection([], "numTracks")
  };
  const qeProject = {
    getVideoEffectList() { return collection([firstEffect, secondEffect]); },
    getAudioEffectList() { return collection([]); },
    getVideoEffectByName(name) {
      fallbackCalls.push(name);
      return firstEffect;
    }
  };
  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });

  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "Localized Duplicate",
      effectType: "video",
      itemType: "effect",
      hostRef: "ADBE.Duplicate.Missing"
    }
  })));

  assert.equal(result.ok, false);
  assert.equal(fallbackCalls.length, 0);
});

test("Given an index-backed video catalog that reorders after listing, When apply is requested, Then the changed effect is never applied", () => {
  const listedEffect = { name: "Listed Video Effect", category: "Runtime" };
  const changedEffect = { name: "Changed Video Effect", category: "Runtime" };
  const componentState = collection([]);
  const appliedEffects = [];
  let listCalls = 0;
  const selectedClip = {
    name: "Selected Video",
    mediaType: "Video",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: componentState,
    isSelected() { return true; }
  };
  const qeClip = {
    type: "Clip",
    name: "Selected Video",
    start: { seconds: 1 },
    end: { seconds: 5 },
    addVideoEffect(effect) {
      appliedEffects.push(effect);
      componentState.numItems += 1;
      return true;
    }
  };
  const sequence = {
    videoTracks: collection([{ clips: collection([selectedClip]) }], "numTracks"),
    audioTracks: collection([], "numTracks")
  };
  const qeProject = {
    getVideoEffectList() {
      listCalls += 1;
      return collection([listCalls === 1 ? listedEffect : changedEffect]);
    },
    getAudioEffectList() { return collection([]); },
    getActiveSequence() {
      return { getVideoTrackAt() { return { numItems: 1, getItemAt() { return qeClip; } }; } };
    }
  };
  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });
  const row = listResponse(sandbox).data.effects[0];
  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({ effect: row })));

  assert.equal(row.hostRef, "qe.getVideoEffectList#0");
  assert.equal(result.ok, false);
  assert.deepEqual(appliedEffects, []);
});

test("Given an index-backed audio catalog that reorders after listing, When apply is requested, Then the changed effect is never applied", () => {
  const listedEffect = { name: "Listed Audio Effect", category: "Runtime" };
  const changedEffect = { name: "Changed Audio Effect", category: "Runtime" };
  const componentState = collection([]);
  const appliedEffects = [];
  let listCalls = 0;
  const selectedClip = {
    name: "Selected Audio",
    mediaType: "Audio",
    start: { seconds: 1 },
    end: { seconds: 5 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 4 },
    components: componentState,
    isSelected() { return true; }
  };
  const qeClip = {
    type: "Clip",
    name: "Selected Audio",
    start: { seconds: 1 },
    end: { seconds: 5 },
    setSpeed() {},
    addAudioEffect(effect) {
      appliedEffects.push(effect);
      componentState.numItems += 1;
      return true;
    }
  };
  const sequence = {
    videoTracks: collection([], "numTracks"),
    audioTracks: collection([{ name: "A1", clips: collection([selectedClip]) }], "numTracks")
  };
  const qeProject = {
    getVideoEffectList() { return collection([]); },
    getAudioEffectList() {
      listCalls += 1;
      return collection([listCalls === 1 ? listedEffect : changedEffect]);
    },
    getActiveSequence() {
      return { getAudioTrackAt() { return { numItems: 1, getItemAt() { return qeClip; } }; } };
    }
  };
  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });
  const row = listResponse(sandbox).data.effects[0];
  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({ effect: row })));

  assert.equal(row.hostRef, "qe.getAudioEffectList#0");
  assert.equal(result.ok, false);
  assert.deepEqual(appliedEffects, []);
});

test("Given a selected video clip and an overlapping or untimed QE clip, When apply is requested, Then the different clip is never mutated", () => {
  const effectObject = { name: "Runtime Crop", matchName: "ADBE.Runtime.Crop" };
  const selectedClip = {
    name: "Selected Clip",
    mediaType: "Video",
    nodeId: "selected-video",
    start: { seconds: 10 },
    end: { seconds: 20 },
    components: collection([]),
    isSelected() { return true; }
  };
  let wrongClipApplyCalls = 0;
  const wrongQeClip = {
    type: "Clip",
    name: "Different Video Clip",
    start: { seconds: 5 },
    end: { seconds: 15 },
    addVideoEffect() { wrongClipApplyCalls += 1; return true; }
  };
  const sequence = {
    name: "Divergent Video Index Sequence",
    videoTracks: collection([{ clips: collection([selectedClip]) }], "numTracks"),
    audioTracks: collection([], "numTracks")
  };
  const qeProject = {
    getVideoEffectList() { return collection([effectObject]); },
    getAudioEffectList() { return collection([]); },
    getActiveSequence() {
      return {
        numVideoTracks: 1,
        getVideoTrackAt(index) {
          return index === 0 ? { numItems: 1, getItemAt() { return wrongQeClip; } } : null;
        }
      };
    }
  };
  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });

  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Runtime Crop", effectType: "video", itemType: "effect", hostRef: "ADBE.Runtime.Crop" }
  })));

  assert.equal(result.ok, false);
  assert.equal(wrongClipApplyCalls, 0);

  delete wrongQeClip.start;
  delete wrongQeClip.end;
  const missingTimingResult = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Runtime Crop", effectType: "video", itemType: "effect", hostRef: "ADBE.Runtime.Crop" }
  })));
  assert.equal(missingTimingResult.ok, false);
  assert.equal(wrongClipApplyCalls, 0);
});

test("Given a selected audio clip and an overlapping or untimed QE clip, When apply is requested, Then the different clip is never mutated", () => {
  const effectObject = { name: "Runtime Audio Effect", matchName: "ADBE.Runtime.AudioEffect" };
  const selectedClip = {
    name: "Selected Audio",
    mediaType: "Audio",
    nodeId: "selected-audio",
    start: { seconds: 10 },
    end: { seconds: 20 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 10 },
    components: collection([]),
    isSelected() { return true; }
  };
  let wrongClipApplyCalls = 0;
  const wrongQeClip = {
    type: "Clip",
    name: "Different Audio Clip",
    start: { seconds: 5 },
    end: { seconds: 15 },
    setSpeed() {},
    addAudioEffect() { wrongClipApplyCalls += 1; return true; }
  };
  const sequence = {
    name: "Divergent Audio Index Sequence",
    videoTracks: collection([], "numTracks"),
    audioTracks: collection([{ name: "A1", clips: collection([selectedClip]) }], "numTracks")
  };
  const qeProject = {
    getVideoEffectList() { return collection([]); },
    getAudioEffectList() { return collection([effectObject]); },
    getActiveSequence() {
      return {
        getAudioTrackAt(index) {
          return index === 0 ? { numItems: 1, getItemAt() { return wrongQeClip; } } : null;
        }
      };
    }
  };
  const sandbox = loadHost({ project: { activeSequence: sequence }, qeProject });

  const result = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Runtime Audio Effect", effectType: "audio", itemType: "effect", hostRef: "ADBE.Runtime.AudioEffect" }
  })));

  assert.equal(result.ok, false);
  assert.equal(wrongClipApplyCalls, 0);

  delete wrongQeClip.start;
  delete wrongQeClip.end;
  const missingTimingResult = JSON.parse(sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Runtime Audio Effect", effectType: "audio", itemType: "effect", hostRef: "ADBE.Runtime.AudioEffect" }
  })));
  assert.equal(missingTimingResult.ok, false);
  assert.equal(wrongClipApplyCalls, 0);
});
