"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");

const hostPath = path.resolve(__dirname, "..", "host", "preset-built-in-effects.jsx");

function collection(items, countName = "numItems") {
  const result = { [countName]: items.length, getItemAt(index) { return items[index]; } };
  items.forEach((item, index) => { result[index] = item; });
  return result;
}

function indexedStringCollection(items) {
  const result = { length: items.length };
  items.forEach((item, index) => { result[index] = item; });
  return result;
}

function loadHost({ sequence = null, qeProject, fileContents = {} }) {
  function FileFake(value) {
    this.fsName = String(value || "");
    this.encoding = "UTF-8";
    this.exists = Object.prototype.hasOwnProperty.call(
      fileContents,
      this.fsName.replace(/\\/g, "/"),
    );
  }
  FileFake.prototype.open = function open() { return this.exists; };
  FileFake.prototype.read = function read() {
    return fileContents[this.fsName.replace(/\\/g, "/")] || "";
  };
  FileFake.prototype.close = function close() {};

  const sandbox = {
    app: { project: { activeSequence: sequence }, enableQE() {}, properties: { getProperty() { return null; } } },
    qe: { project: qeProject },
    File: FileFake,
    Folder: { appPackage: { fsName: "C:/Premiere" } },
    $: { locale: "ko_KR" },
  };
  vm.runInNewContext(fs.readFileSync(hostPath, "utf8"), sandbox, { filename: hostPath });
  return sandbox.TFAgentPremiereBuiltInEffects;
}

test("Given QE video and audio catalogs, When built-ins are listed, Then every runtime row is returned with stable media identity", () => {
  const host = loadHost({
    qeProject: {
      getVideoEffectList() {
        return collection([
          { name: "Gaussian Blur", category: "Blur", matchName: "ADBE Gaussian Blur 2" },
          { name: "Crop", category: "Transform", matchName: "ADBE Crop" },
        ]);
      },
      getAudioEffectList() {
        return collection([{ name: "Studio Reverb", category: "Reverb", matchName: "ADBE Studio Reverb" }]);
      },
    },
  });

  const result = JSON.parse(host.run(JSON.stringify({ type: "list" })));

  assert.equal(result.status, "confirmed");
  assert.deepEqual(result.items.map((item) => [item.name, item.mediaType]), [
    ["Gaussian Blur", "video"],
    ["Crop", "video"],
    ["Studio Reverb", "audio"],
  ]);
  assert.ok(result.items.every((item) => item.itemType === "effect" && item.hostRef));
});

test("Given Premiere returns indexed effect-name strings, When built-ins are listed, Then every video and audio row remains searchable", () => {
  const host = loadHost({
    qeProject: {
      getVideoEffectList() {
        return indexedStringCollection(["구부리기", "가우시안 흐림", "변형"]);
      },
      getAudioEffectList() {
        return indexedStringCollection(["자동 클릭 제거", "스튜디오 반향"]);
      },
    },
  });

  const result = JSON.parse(host.run(JSON.stringify({ type: "list" })));

  assert.equal(result.status, "confirmed", result.message);
  assert.deepEqual(result.items.map((item) => [item.name, item.mediaType]), [
    ["구부리기", "video"],
    ["가우시안 흐림", "video"],
    ["변형", "video"],
    ["자동 클릭 제거", "audio"],
    ["스튜디오 반향", "audio"],
  ]);
  assert.ok(result.items.every((item) => item.applySupported));
});

test("Given installed Premiere plugin metadata, When a localized built-in is listed, Then its complete hierarchy path is returned", () => {
  const categoryKey = "$$$/MediaCore/FiltersAndEffects/Category/Generate";
  const pluginCache = JSON.stringify({
    AEVideoPlugins: {
      AEModules: [{
        Effects: [{
          PiPLString: JSON.stringify({
            mCategory: categoryKey + "=Generate",
            mMatchName: "AE.ADBE 4ColorGradient",
          }),
        }],
      }],
    },
  });
  const host = loadHost({
    fileContents: {
      "C:/Premiere/txt/KnownPluginCache.txt": pluginCache,
      "C:/Premiere/Dictionaries/ko_KR/zdictionary_PPRO_ko_KR.dat": '"' + categoryKey + '=생성"',
    },
    qeProject: {
      getVideoEffectList(_kind, matchNames) {
        return indexedStringCollection([
          matchNames ? "AE.ADBE 4ColorGradient" : "4색 그레이디언트",
        ]);
      },
      getAudioEffectList() { return indexedStringCollection([]); },
      getVideoTransitionList() { return indexedStringCollection([]); },
      getAudioTransitionList() { return indexedStringCollection([]); },
    },
  });

  const result = JSON.parse(host.run(JSON.stringify({ type: "list" })));

  assert.deepEqual(result.items[0].categoryPath, ["비디오 효과", "생성"]);
});

test("Given Premiere exposes legacy and modern Transform aliases with one localized name, When listed, Then only the modern effect remains", () => {
  const host = loadHost({
    qeProject: {
      getVideoEffectList(_kind, matchNames) {
        return indexedStringCollection(matchNames
          ? ["AE.ADBE Geometry", "AE.ADBE Geometry2"]
          : ["변형", "변형"]);
      },
      getAudioEffectList() { return indexedStringCollection([]); },
    },
  });

  const result = JSON.parse(host.run(JSON.stringify({ type: "list" })));
  const transforms = result.items.filter((item) => item.name === "변형");

  assert.equal(transforms.length, 1);
  assert.equal(transforms[0].matchName, "AE.ADBE Geometry2");
  assert.equal(transforms[0].applySupported, true);
});

test("Given duplicate runtime names without stable match names, When built-ins are listed, Then every row remains visible but apply is disabled", () => {
  const host = loadHost({
    qeProject: {
      getVideoEffectList() {
        return collection([
          { name: "Localized Blur", category: "Blur" },
          { name: "Localized Blur", category: "Blur" },
        ]);
      },
      getAudioEffectList() { return collection([]); },
    },
  });
  const result = JSON.parse(host.run(JSON.stringify({ type: "list" })));
  assert.equal(result.items.length, 2);
  assert.ok(result.items.every((item) => item.applySupported === false));
});

function createApplyFixture(options) {
  const videoComponents = collection([]);
  const audioComponents = collection([]);
  const resolvedVideoEffect = { name: "Crop", category: "Transform", matchName: "ADBE Crop" };
  const videoEffect = options.stringCatalog ? "Crop" : resolvedVideoEffect;
  const otherEffect = { name: "Gaussian Blur", category: "Blur", matchName: "ADBE Gaussian Blur 2" };
  const audioEffect = { name: "Studio Reverb", category: "Reverb", matchName: "ADBE Studio Reverb" };
  const resolvedVideoTransition = { name: "Cross Dissolve", category: "Dissolve", matchName: "ADBE Cross Dissolve" };
  const resolvedAudioTransition = { name: "Constant Power", category: "Crossfade", matchName: "ADBE Constant Power" };
  const time = (ticks) => ({ ticks: String(ticks) });
  const video = { nodeId: "video-1", start: time(0), end: time(100), components: videoComponents };
  const secondVideo = { nodeId: "video-2", start: time(200), end: time(300), components: collection([]) };
  const audio = { nodeId: "audio-1", mediaType: "Audio", start: time(0), end: time(100), components: audioComponents };
  const selectedByName = { video, secondVideo, audio };
  const selectedItems = options.selected.map((name) => {
    const selected = selectedByName[name];
    return options.wrapSelection
      ? { nodeId: "wrapper-" + name, start: selected.start, end: selected.end }
      : selected;
  });
  const videoClips = options.itemOnlyCollections
    ? { numItems: 2, item(index) { return [video, secondVideo][index]; } }
    : collection([video, secondVideo]);
  const audioClips = options.itemOnlyCollections
    ? { numItems: 1, item(index) { return [audio][index]; } }
    : collection([audio]);
  const videoTracks = options.trackAccessOnly
    ? { numTracks: 1, getTrackAt() { return { clips: videoClips }; } }
    : collection([{ clips: videoClips }], "numTracks");
  const audioTracks = options.trackAccessOnly
    ? { numTracks: 1, getTrackAt() { return { clips: audioClips }; } }
    : collection([{ clips: audioClips }], "numTracks");
  const sequence = {
    getSelection() { return collection(selectedItems); },
    videoTracks,
    audioTracks,
  };
  let applyCalls = 0;
  let transitionCalls = 0;
  let transitionArgs = null;
  let videoCatalogCalls = 0;
  let lastVideoLookupArgs = null;
  let lastAudioLookupArgs = null;
  let lastAudioTransitionLookupArgs = null;

  function appendComponent(components, effect) {
    components[components.numItems] = {
      matchName: typeof effect === "string" ? "" : effect.matchName,
      displayName: typeof effect === "string" ? effect : effect.name,
    };
    components.numItems += 1;
  }

  const qeVideo = {
    type: "Clip", start: time(0), end: time(100),
    addVideoEffect(effect) {
      if (typeof effect === "string") { throw new Error("Illegal Parameter type"); }
      applyCalls += 1;
      appendComponent(videoComponents, effect);
      return true;
    },
    addTransition(effect, atStart, duration) {
      if (typeof effect === "string") { throw new Error("Illegal Parameter type"); }
      transitionCalls += 1;
      transitionArgs = { effect, atStart, duration };
      return true;
    },
  };
  const qeSecondVideo = {
    type: "Clip", start: time(200), end: time(300),
    addVideoEffect() { applyCalls += 1; return true; },
  };
  const qeAudio = {
    type: "Clip", start: time(0), end: time(100),
    addAudioEffect(effect) { applyCalls += 1; appendComponent(audioComponents, effect); return true; },
    addTransition(effect, atStart, duration) {
      if (!effect || typeof effect === "string") { throw new Error("Illegal Parameter type"); }
      transitionCalls += 1;
      transitionArgs = { effect, atStart, duration };
      return true;
    },
  };
  const qeProject = {
    getVideoEffectList(_kind, matchNames) {
      if (!matchNames) { videoCatalogCalls += 1; }
      if (options.stringCatalog && matchNames) {
        return indexedStringCollection(["ADBE Crop"]);
      }
      return options.reorderCatalogAfterList && videoCatalogCalls > 1
        ? collection([otherEffect, videoEffect])
        : collection([videoEffect]);
    },
    getAudioEffectList() { return collection([audioEffect]); },
    getVideoTransitionList(_kind, matchNames) {
      if (!options.includeTransitions) { return indexedStringCollection([]); }
      return indexedStringCollection([matchNames ? "ADBE Cross Dissolve" : "Cross Dissolve"]);
    },
    getAudioTransitionList(_kind, matchNames) {
      if (!options.includeAudioTransitions) { return indexedStringCollection([]); }
      return indexedStringCollection([
        matchNames ? resolvedAudioTransition.matchName : resolvedAudioTransition.name,
      ]);
    },
    getVideoEffectByName(name, matchName) {
      lastVideoLookupArgs = { name, matchName };
      if ((matchName && name === "ADBE Crop") || (!matchName && name === "Crop")) {
        return resolvedVideoEffect;
      }
      if ((matchName && name === otherEffect.matchName) || (!matchName && name === otherEffect.name)) {
        return otherEffect;
      }
      return null;
    },
    getAudioEffectByName(name) {
      lastAudioLookupArgs = { name, argumentCount: arguments.length };
      if (options.strictAudioLookup && arguments.length !== 1) {
        throw new Error("Illegal Parameter type");
      }
      return options.strictAudioLookup && name !== audioEffect.name ? null : audioEffect;
    },
    getVideoTransitionByName(name, matchName) {
      if ((matchName && name === resolvedVideoTransition.matchName) ||
          (!matchName && name === resolvedVideoTransition.name)) {
        return resolvedVideoTransition;
      }
      return null;
    },
    getAudioTransitionByName(name, matchName) {
      lastAudioTransitionLookupArgs = { name, matchName, argumentCount: arguments.length };
      if (arguments.length !== 2 || matchName !== true) {
        throw new Error("Illegal Parameter type");
      }
      return name === resolvedAudioTransition.matchName ? resolvedAudioTransition : null;
    },
    getActiveSequence() {
      return {
        getVideoTrackAt() { return collection([qeVideo, qeSecondVideo]); },
        getAudioTrackAt() { return collection([qeAudio]); },
      };
    },
  };
  const host = loadHost({ sequence, qeProject });
  const listed = JSON.parse(host.run(JSON.stringify({ type: "list" })));
  return {
    host,
    videoComponents,
    audioComponents,
    videoEffectRow: listed.items.find((item) => item.mediaType === "video" && item.itemType === "effect"),
    audioEffectRow: listed.items.find((item) => item.mediaType === "audio" && item.itemType === "effect"),
    videoTransitionRow: listed.items.find((item) => item.mediaType === "video" && item.itemType === "transition"),
    audioTransitionRow: listed.items.find((item) => item.mediaType === "audio" && item.itemType === "transition"),
    totalApplyCalls() { return applyCalls; },
    totalTransitionCalls() { return transitionCalls; },
    lastTransitionArgs() { return transitionArgs; },
    lastVideoLookup() { return lastVideoLookupArgs; },
    lastAudioLookup() { return lastAudioLookupArgs; },
    lastAudioTransitionLookup() { return lastAudioTransitionLookupArgs; },
  };
}

test("Given one selected video with linked audio, When a video effect is applied, Then only the video component chain changes", () => {
  const fixture = createApplyFixture({ selected: ["video", "audio"] });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.videoEffectRow })));
  assert.equal(result.status, "confirmed");
  assert.equal(result.applied, 1);
  assert.equal(fixture.videoComponents.numItems, 1);
  assert.equal(fixture.audioComponents.numItems, 0);
});

test("Given an indexed string catalog row, When its video effect is applied, Then the selected clip receives that named component", () => {
  const fixture = createApplyFixture({ selected: ["video"], stringCatalog: true });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.videoEffectRow })));
  assert.equal(result.status, "confirmed", result.message);
  assert.equal(result.effectName, "Crop");
  assert.deepEqual(fixture.lastVideoLookup(), { name: "ADBE Crop", matchName: true });
  assert.equal(fixture.videoComponents.numItems, 1);
});

test("Given a video transition name row, When applied, Then QE receives a resolved transition object at the selected clip edit", () => {
  const fixture = createApplyFixture({
    selected: ["video"],
    stringCatalog: true,
    includeTransitions: true,
  });

  assert.equal(fixture.videoTransitionRow.itemType, "transition");
  assert.deepEqual(fixture.videoTransitionRow.categoryPath, ["비디오 전환"]);

  const result = JSON.parse(fixture.host.run(JSON.stringify({
    type: "apply",
    effect: fixture.videoTransitionRow,
  })));

  assert.equal(result.status, "confirmed", result.message);
  assert.equal(fixture.totalTransitionCalls(), 1);
  assert.equal(fixture.lastTransitionArgs().effect.name, "Cross Dissolve");
  assert.equal(fixture.lastTransitionArgs().atStart, false);
  assert.match(fixture.lastTransitionArgs().duration, /^\d\d:\d\d:\d\d:\d\d$/);
});

test("Given an audio transition row, When applied, Then stable lookup and QE transition arguments keep their native types", () => {
  const fixture = createApplyFixture({ selected: ["audio"], includeAudioTransitions: true });

  const result = JSON.parse(fixture.host.run(JSON.stringify({
    type: "apply",
    effect: fixture.audioTransitionRow,
  })));

  assert.equal(result.status, "confirmed", result.message);
  assert.deepEqual(fixture.lastAudioTransitionLookup(), {
    name: "ADBE Constant Power",
    matchName: true,
    argumentCount: 2,
  });
  assert.equal(fixture.lastTransitionArgs().effect.name, "Constant Power");
  assert.equal(fixture.lastTransitionArgs().atStart, false);
  assert.match(fixture.lastTransitionArgs().duration, /^\d\d:\d\d:\d\d:\d\d$/);
});

test("Given one selected audio clip with linked video, When an audio effect is applied, Then only the audio component chain changes", () => {
  const fixture = createApplyFixture({ selected: ["audio", "video"] });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.audioEffectRow })));
  assert.equal(result.status, "confirmed");
  assert.equal(result.applied, 1);
  assert.equal(fixture.audioComponents.numItems, 1);
  assert.equal(fixture.videoComponents.numItems, 0);
});

test("Given Premiere audio lookup accepts one display-name argument, When an audio effect is applied, Then no match-name flag is passed", () => {
  const fixture = createApplyFixture({ selected: ["audio"], strictAudioLookup: true });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.audioEffectRow })));

  assert.equal(result.status, "confirmed", result.message);
  assert.deepEqual(fixture.lastAudioLookup(), { name: "Studio Reverb", argumentCount: 1 });
});

test("Given public tracks expose getTrackAt and clips expose item, When a video effect is applied, Then the selected clip resolves", () => {
  const fixture = createApplyFixture({
    selected: ["video"],
    trackAccessOnly: true,
    itemOnlyCollections: true,
  });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.videoEffectRow })));
  assert.equal(result.status, "confirmed", result.message);
  assert.equal(fixture.videoComponents.numItems, 1);
});

test("Given Premiere wraps a selected clip with another node id, When times match uniquely, Then the video effect is applied", () => {
  const fixture = createApplyFixture({ selected: ["video"], wrapSelection: true });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.videoEffectRow })));
  assert.equal(result.status, "confirmed", result.message);
  assert.equal(fixture.videoComponents.numItems, 1);
});

test("Given no selected audio clip, When an audio effect is requested, Then the selection error is Korean", () => {
  const fixture = createApplyFixture({ selected: [] });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.audioEffectRow })));

  assert.equal(result.status, "invalid_selection");
  assert.equal(result.message, "오디오 효과/전환을 적용하려면 타임라인에서 오디오 클립 하나만 선택하세요.");
  assert.equal(fixture.totalApplyCalls(), 0);
});

test("Given two selected video clips, When a video effect is requested, Then no clip is mutated", () => {
  const fixture = createApplyFixture({ selected: ["video", "secondVideo"] });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.videoEffectRow })));
  assert.equal(result.status, "invalid_selection");
  assert.equal(fixture.totalApplyCalls(), 0);
});

test("Given a reordered QE catalog, When an indexed effect identity is stale, Then a different effect is never applied", () => {
  const fixture = createApplyFixture({ selected: ["video"], reorderCatalogAfterList: true });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.videoEffectRow })));
  assert.equal(result.status, "stale_effect_identity");
  assert.equal(fixture.totalApplyCalls(), 0);
});
