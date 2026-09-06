# Premiere Effect Search Palette Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the `Ctrl+Space` palette with search-only access to all runtime built-in video/audio effects, plus persistent Search, Favorites, and Excluded tabs, while preserving verified personal-preset application.

**Architecture:** Keep the palette's isolated CEP bootstrap. Add one standalone ExtendScript module for built-in QE catalog/apply, one browser host-transport module for CEP evalScript calls, one runtime module that merges personal and built-in sources and routes apply, and one local-storage module for favorite/excluded identities. Keep filtering and tab selection pure in the existing model so the DOM controller remains focused and below the repository's file-size ceiling.

**Tech Stack:** Adobe CEP 12, ExtendScript/QE DOM, CommonJS-compatible browser modules, CEF Web Worker, vanilla HTML/CSS/JavaScript, Node.js `node:test` + `vm` host harnesses.

---

## File Structure

- Create `host/preset-built-in-effects.jsx`: standalone QE built-in catalog, exact-media selection, stable re-resolution, effect application, and component verification.
- Create `client/premiere-preset-palette-store.js`: localStorage parsing and persistence for favorite/excluded identity sets.
- Create `client/premiere-preset-palette-host.js`: CEP evalScript construction and JSON transport for the standalone built-in host.
- Create `client/premiere-preset-palette-runtime.js`: lazy source loading, unified item normalization, and apply routing.
- Modify `client/premiere-preset-palette-model.js`: pure unified identities, search text, tab filtering, and bounded selection helpers.
- Modify `client/premiere-preset-palette.js`: UI event/controller logic only; consume model, store, and runtime.
- Modify `client/premiere-preset-palette.html`: three-tab accessible shell and new module order.
- Modify `client/premiere-preset-palette.css`: token-backed tabs, two badges, favorite/exclude/restore controls, and empty states.
- Create `tests/premiere-built-in-effects-host.test.js`: VM coverage for list/apply identity and target safety.
- Modify `tests/premiere-preset-command-palette.test.js`: model, persistence, source merge, routing, HTML, IME, and isolation contracts.
- Modify `tests/premiere-preset-engine.test.js`: preserve linked-selection regression and module load order.
- Modify `tests/ai-edit-panel.test.js`: update only the command-palette isolation assertions that name the old personal-only UI.

### Task 1: Unified palette model and persistent visibility state

**Files:**
- Modify: `client/premiere-preset-palette-model.js:13-43`
- Create: `client/premiere-preset-palette-store.js`
- Modify: `tests/premiere-preset-command-palette.test.js:16-29`

- [ ] **Step 1: Write failing model tests for search-only rendering and tab precedence**

Replace the personal-only model test with explicit unified items and add the exclusion precedence case:

```js
test("unified palette search renders only matching non-excluded effects and presets", () => {
  const model = require("../client/premiere-preset-palette-model");
  const items = [
    model.normalizeItem({ id: "video.blur", name: "가우시안 흐림", categoryPath: ["비디오 효과", "흐림"], mediaType: "video", itemType: "effect" }),
    model.normalizeItem({ id: "audio.reverb", name: "스튜디오 리버브", categoryPath: ["오디오 효과", "리버브"], mediaType: "audio", itemType: "effect" }),
    model.normalizeItem({ presetPath: "C:/Presets/user.prfpset", treeId: "tree-7", name: "스무스 이동", categoryPath: ["개인 프리셋"], mediaType: "video", itemType: "preset" }),
  ];

  assert.deepEqual(model.visibleItems(items, { tab: "search", query: "", favorites: {}, exclusions: {} }), []);
  assert.deepEqual(
    model.visibleItems(items, { tab: "search", query: "효과 흐림", favorites: {}, exclusions: {} }).map((item) => item.name),
    ["가우시안 흐림"],
  );
  assert.deepEqual(
    model.visibleItems(items, { tab: "search", query: "audio", favorites: {}, exclusions: {} }).map((item) => item.name),
    ["스튜디오 리버브"],
  );
});

test("exclusion overrides favorites until the item is restored", () => {
  const model = require("../client/premiere-preset-palette-model");
  const item = model.normalizeItem({ id: "video.crop", name: "Crop", mediaType: "video", itemType: "effect" });
  const favorites = { [item.identityKey]: true };
  const exclusions = { [item.identityKey]: true };

  assert.deepEqual(model.visibleItems([item], { tab: "favorites", query: "", favorites, exclusions }), []);
  assert.deepEqual(model.visibleItems([item], { tab: "excluded", query: "", favorites, exclusions }), [item]);
  assert.deepEqual(model.visibleItems([item], { tab: "search", query: "crop", favorites, exclusions }), []);
});
```

- [ ] **Step 2: Run the model tests and verify the expected red state**

Run:

```bash
node --test --test-name-pattern="unified palette|exclusion overrides" tests/premiere-preset-command-palette.test.js
```

Expected: FAIL because `normalizeItem` and `visibleItems` are not exported.

- [ ] **Step 3: Implement stable identity, unified search text, and tab filtering**

Add these pure functions to `premiere-preset-palette-model.js` and export them with `moveSelection` and `categoryLabel`:

```js
function normalizePath(value) {
  return String(value || "").replace(/\\/g, "/").toLocaleLowerCase();
}

function identityFor(item) {
  var mediaType = normalize(item && item.mediaType) === "audio" ? "audio" : "video";
  var itemType = normalize(item && item.itemType) === "preset" ? "preset" : "effect";
  var hostRef = normalize(item && (item.hostRef || item.id || item.matchName));
  var presetPath = normalizePath(item && item.presetPath);
  var treeId = normalize(item && item.treeId);
  if (itemType === "preset" && presetPath && treeId) {
    return "preset:" + presetPath + "#tree:" + treeId;
  }
  return itemType + ":" + mediaType + ":" + hostRef;
}

function normalizeItem(item) {
  var normalized = {
    id: String(item && item.id || ""),
    hostRef: String(item && (item.hostRef || item.matchName) || ""),
    treeId: String(item && item.treeId || ""),
    presetPath: String(item && item.presetPath || ""),
    name: String(item && item.name || ""),
    categoryPath: Array.isArray(item && item.categoryPath) ? item.categoryPath.slice(0) : [],
    mediaType: normalize(item && item.mediaType) === "audio" ? "audio" : "video",
    itemType: normalize(item && item.itemType) === "preset" ? "preset" : "effect",
    applySupported: !(item && item.applySupported === false),
  };
  normalized.identityKey = identityFor(normalized);
  normalized.matchText = normalize([
    normalized.name,
    normalized.categoryPath.join(" "),
    normalized.mediaType,
    normalized.itemType,
  ].join(" "));
  return normalized;
}

function visibleItems(items, options) {
  var tab = String(options && options.tab || "search");
  var query = normalize(options && options.query);
  var favorites = options && options.favorites || {};
  var exclusions = options && options.exclusions || {};
  if (tab === "search" && !query) { return []; }
  return (items || []).filter(function (item) {
    var excluded = !!exclusions[item.identityKey];
    if (tab === "excluded" && !excluded) { return false; }
    if (tab === "favorites" && (excluded || !favorites[item.identityKey])) { return false; }
    if (tab === "search" && excluded) { return false; }
    return !query || item.matchText.indexOf(query) >= 0;
  });
}
```

- [ ] **Step 4: Write failing storage tests**

Add a memory storage fake and verify malformed data, toggle, and preserved favorite-on-exclude semantics:

```js
test("palette store persists stable favorites and exclusions without deleting favorite state", () => {
  const storeModule = require("../client/premiere-preset-palette-store");
  const values = new Map([["premiereAgent.effectFavorites", "not-json"]]);
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, value); },
  };
  const store = storeModule.create(storage);

  assert.deepEqual(store.favorites(), {});
  store.toggleFavorite("effect:video:id:crop");
  store.exclude("effect:video:id:crop");
  assert.equal(store.favorites()["effect:video:id:crop"], true);
  assert.equal(store.exclusions()["effect:video:id:crop"], true);
  store.restore("effect:video:id:crop");
  assert.equal(store.exclusions()["effect:video:id:crop"], undefined);
  assert.equal(store.favorites()["effect:video:id:crop"], true);
});
```

- [ ] **Step 5: Run the storage test and verify it fails**

Run:

```bash
node --test --test-name-pattern="palette store persists" tests/premiere-preset-command-palette.test.js
```

Expected: FAIL with `MODULE_NOT_FOUND` for `premiere-preset-palette-store`.

- [ ] **Step 6: Implement the localStorage adapter**

Create `client/premiere-preset-palette-store.js` as a UMD/CommonJS module with the exact public API below:

```js
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteStore = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  var FAVORITES_KEY = "premiereAgent.effectFavorites";
  var EXCLUSIONS_KEY = "premiereAgent.effectExclusions";

  function parseSet(storage, key) {
    var values;
    var result = {};
    var index;
    try { values = JSON.parse(storage.getItem(key) || "[]"); } catch (_) { values = []; }
    if (!Array.isArray(values)) { values = []; }
    for (index = 0; index < values.length; index += 1) {
      if (String(values[index] || "")) { result[String(values[index])] = true; }
    }
    return result;
  }

  function writeSet(storage, key, values) {
    storage.setItem(key, JSON.stringify(Object.keys(values).filter(function (value) { return values[value]; }).sort()));
  }

  function create(storage) {
    var favoriteIds = parseSet(storage, FAVORITES_KEY);
    var excludedIds = parseSet(storage, EXCLUSIONS_KEY);
    return {
      favorites: function () { return favoriteIds; },
      exclusions: function () { return excludedIds; },
      toggleFavorite: function (identity) {
        if (favoriteIds[identity]) { delete favoriteIds[identity]; } else { favoriteIds[identity] = true; }
        writeSet(storage, FAVORITES_KEY, favoriteIds);
      },
      exclude: function (identity) {
        excludedIds[identity] = true;
        writeSet(storage, EXCLUSIONS_KEY, excludedIds);
      },
      restore: function (identity) {
        delete excludedIds[identity];
        writeSet(storage, EXCLUSIONS_KEY, excludedIds);
      },
    };
  }

  return { create: create };
}));
```

- [ ] **Step 7: Run the model and storage tests**

Run:

```bash
node --test --test-name-pattern="unified palette|exclusion overrides|palette store persists" tests/premiere-preset-command-palette.test.js
```

Expected: 3 matching tests pass.

- [ ] **Step 8: Commit the pure state boundary**

```bash
git add client/premiere-preset-palette-model.js client/premiere-preset-palette-store.js tests/premiere-preset-command-palette.test.js
git commit -m "feat: add effect palette visibility state"
```

### Task 2: Standalone built-in effect host bridge

**Files:**
- Create: `host/preset-built-in-effects.jsx`
- Create: `tests/premiere-built-in-effects-host.test.js`

- [ ] **Step 1: Write failing catalog tests for every runtime video/audio row**

Create the VM harness and first catalog test:

```js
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

function loadHost({ sequence = null, qeProject }) {
  const sandbox = {
    app: { project: { activeSequence: sequence }, enableQE() {} },
    qe: { project: qeProject },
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
```

- [ ] **Step 2: Run the catalog test and verify it fails**

Run:

```bash
node --test tests/premiere-built-in-effects-host.test.js
```

Expected: FAIL because `host/preset-built-in-effects.jsx` does not exist.

- [ ] **Step 3: Implement collection normalization and catalog fingerprints**

Create `host/preset-built-in-effects.jsx` with a single global API. The list path must call both QE methods and emit every named row:

```js
var TFAgentPremiereBuiltInEffects = (function () {
  function count(collection) {
    var value;
    if (!collection) { return 0; }
    value = Number(collection.numItems);
    if (!isNaN(value)) { return value; }
    value = Number(collection.length);
    return isNaN(value) ? 0 : value;
  }

  function itemAt(collection, index) {
    if (!collection) { return null; }
    if (typeof collection.getItemAt === "function") { return collection.getItemAt(index); }
    return collection[index] !== undefined ? collection[index] : null;
  }

  function text(value) { return String(value || "").replace(/^\s+|\s+$/g, ""); }
  function lower(value) { return text(value).toLowerCase(); }

  function fingerprint(effect, mediaType) {
    return [mediaType, lower(effect && effect.matchName), lower(effect && effect.name), lower(effect && effect.category)].join("|");
  }

  function collect(methodName, mediaType, output) {
    var collection = qe.project && typeof qe.project[methodName] === "function" ? qe.project[methodName]() : null;
    var effect;
    var index;
    for (index = 0; index < count(collection); index += 1) {
      effect = itemAt(collection, index);
      if (text(effect && effect.name)) {
        output.push({
          id: "qe:" + methodName + "#" + index,
          hostRef: methodName + "#" + index + "#" + fingerprint(effect, mediaType),
          name: text(effect.name),
          categoryPath: text(effect.category) ? [text(effect.category)] : [],
          mediaType: mediaType,
          itemType: "effect",
          applySupported: true,
        });
      }
    }
  }

  function hostFingerprint(hostRef) {
    var firstHash = String(hostRef || "").indexOf("#");
    var secondHash = String(hostRef || "").indexOf("#", firstHash + 1);
    return secondHash > firstHash ? String(hostRef).substring(secondHash + 1) : "";
  }

  function disableAmbiguousRows(items) {
    var counts = {};
    var key;
    var index;
    for (index = 0; index < items.length; index += 1) {
      key = hostFingerprint(items[index].hostRef);
      counts[key] = Number(counts[key] || 0) + 1;
    }
    for (index = 0; index < items.length; index += 1) {
      if (counts[hostFingerprint(items[index].hostRef)] > 1) { items[index].applySupported = false; }
    }
  }

  function list() {
    var items = [];
    app.enableQE();
    collect("getVideoEffectList", "video", items);
    collect("getAudioEffectList", "audio", items);
    disableAmbiguousRows(items);
    return { status: "confirmed", items: items, count: items.length };
  }
```

Close the initial module with an explicit dispatcher. The `apply` declaration is added in Step 8 and is function-hoisted inside the same IIFE:

```js
  function run(jsonString) {
    var request;
    var result;
    try {
      request = JSON.parse(jsonString || "{}");
      if (request.type === "list") { result = list(); }
      else if (request.type === "apply") { result = apply(request); }
      else { result = { status: "unsupported_request", message: "Unsupported built-in effect request." }; }
      return JSON.stringify(result);
    } catch (error) {
      return JSON.stringify({ status: "host_unavailable", message: error && error.message ? String(error.message) : String(error) });
    }
  }

  return { run: run };
}());
```

Do not add file scanning or personal preset logic to this module.

- [ ] **Step 4: Run the catalog test and verify it passes**

Run:

```bash
node --test tests/premiere-built-in-effects-host.test.js
```

Expected: both catalog tests pass.

- [ ] **Step 5: Write failing apply tests for linked media, exact-one selection, and stale identity**

Add this complete fixture and the four tests to the host harness:

```js
function createApplyFixture(options) {
  const videoComponents = collection([]);
  const audioComponents = collection([]);
  const videoEffect = { name: "Crop", category: "Transform", matchName: "ADBE Crop" };
  const otherEffect = { name: "Gaussian Blur", category: "Blur", matchName: "ADBE Gaussian Blur 2" };
  const audioEffect = { name: "Studio Reverb", category: "Reverb", matchName: "ADBE Studio Reverb" };
  const time = (ticks) => ({ ticks: String(ticks) });
  const video = { nodeId: "video-1", start: time(0), end: time(100), components: videoComponents };
  const secondVideo = { nodeId: "video-2", start: time(200), end: time(300), components: collection([]) };
  const audio = { nodeId: "audio-1", mediaType: "Audio", start: time(0), end: time(100), components: audioComponents };
  const selectedByName = { video, secondVideo, audio };
  const selectedItems = options.selected.map((name) => selectedByName[name]);
  const sequence = {
    getSelection() { return collection(selectedItems); },
    videoTracks: collection([{ clips: collection([video, secondVideo]) }], "numTracks"),
    audioTracks: collection([{ clips: collection([audio]) }], "numTracks"),
  };
  let applyCalls = 0;
  let videoCatalogCalls = 0;

  function appendComponent(components, effect) {
    components[components.numItems] = { matchName: effect.matchName, displayName: effect.name };
    components.numItems += 1;
  }

  const qeVideo = {
    type: "Clip", start: time(0), end: time(100),
    addVideoEffect(effect) { applyCalls += 1; appendComponent(videoComponents, effect); return true; },
  };
  const qeSecondVideo = {
    type: "Clip", start: time(200), end: time(300),
    addVideoEffect() { applyCalls += 1; return true; },
  };
  const qeAudio = {
    type: "Clip", start: time(0), end: time(100),
    addAudioEffect(effect) { applyCalls += 1; appendComponent(audioComponents, effect); return true; },
  };
  const qeProject = {
    getVideoEffectList() {
      videoCatalogCalls += 1;
      return options.reorderCatalogAfterList && videoCatalogCalls > 1
        ? collection([otherEffect, videoEffect])
        : collection([videoEffect]);
    },
    getAudioEffectList() { return collection([audioEffect]); },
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
    videoEffectRow: listed.items.find((item) => item.mediaType === "video"),
    audioEffectRow: listed.items.find((item) => item.mediaType === "audio"),
    totalApplyCalls() { return applyCalls; },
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

test("Given one selected audio clip with linked video, When an audio effect is applied, Then only the audio component chain changes", () => {
  const fixture = createApplyFixture({ selected: ["audio", "video"] });
  const result = JSON.parse(fixture.host.run(JSON.stringify({ type: "apply", effect: fixture.audioEffectRow })));
  assert.equal(result.status, "confirmed");
  assert.equal(result.applied, 1);
  assert.equal(fixture.audioComponents.numItems, 1);
  assert.equal(fixture.videoComponents.numItems, 0);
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
```


- [ ] **Step 6: Run the apply tests and verify they fail**

Run:

```bash
node --test --test-name-pattern="linked audio|selected audio clip|two selected|reordered QE" tests/premiere-built-in-effects-host.test.js
```

Expected: FAIL because the host `apply` request is not implemented.

- [ ] **Step 7: Implement exact-media target selection and QE target resolution**

Add these behaviors inside `preset-built-in-effects.jsx`:

```js
function timeId(value) {
  if (!value) { return ""; }
  if (value.ticks !== undefined) { return "ticks:" + String(value.ticks); }
  if (value.seconds !== undefined) { return "seconds:" + String(value.seconds); }
  return "";
}

function sameClip(left, right) {
  var leftNode = text(left && left.nodeId);
  var rightNode = text(right && right.nodeId);
  if (!left || !right) { return false; }
  if (left === right) { return true; }
  if (leftNode && rightNode) { return leftNode === rightNode; }
  return timeId(left.start) && timeId(left.start) === timeId(right.start) && timeId(left.end) === timeId(right.end);
}

function selectedTarget(sequence, mediaType) {
  var selection = sequence && sequence.getSelection ? sequence.getSelection() : null;
  var tracks = mediaType === "audio" ? sequence.audioTracks : sequence.videoTracks;
  var selectedCount = count(selection);
  var target = null;
  var track;
  var clips;
  var candidate;
  var trackIndex;
  var clipIndex;
  var selectedIndex;
  for (trackIndex = 0; trackIndex < count(tracks); trackIndex += 1) {
    track = itemAt(tracks, trackIndex);
    clips = track && track.clips;
    for (clipIndex = 0; clipIndex < count(clips); clipIndex += 1) {
      candidate = itemAt(clips, clipIndex);
      for (selectedIndex = 0; selectedIndex < selectedCount; selectedIndex += 1) {
        if (sameClip(candidate, itemAt(selection, selectedIndex))) {
          if (target && target.clip !== candidate) { return null; }
          target = { clip: candidate, trackIndex: trackIndex, start: timeId(candidate.start), end: timeId(candidate.end) };
          break;
        }
      }
    }
  }
  return target;
}


function qeClipForTarget(target, mediaType) {
  var sequence = qe.project.getActiveSequence();
  var methodName = mediaType === "audio" ? "getAudioTrackAt" : "getVideoTrackAt";
  var track = sequence && typeof sequence[methodName] === "function" ? sequence[methodName](target.trackIndex) : null;
  var candidate;
  var index;
  for (index = 0; index < count(track); index += 1) {
    candidate = itemAt(track, index);
    if (lower(candidate && candidate.type) === "clip" && timeId(candidate.start) === target.start && timeId(candidate.end) === target.end) {
      return candidate;
    }
  }
  return null;
}
```

The helper uses the public track index and exact start/end identity; it never falls back to an overlapping QE clip.

- [ ] **Step 8: Implement stale-safe effect re-resolution and component verification**

Parse `hostRef` into method, index, and expected fingerprint. Re-enumerate the same QE collection immediately before mutation and require the current fingerprint to equal the stored fingerprint. Then:

```js
function resolveEffect(item) {
  var hostRef = text(item && item.hostRef);
  var firstHash = hostRef.indexOf("#");
  var secondHash = hostRef.indexOf("#", firstHash + 1);
  var methodName = firstHash > 0 ? hostRef.substring(0, firstHash) : "";
  var index = Number(firstHash > 0 && secondHash > firstHash ? hostRef.substring(firstHash + 1, secondHash) : NaN);
  var expectedFingerprint = secondHash > firstHash ? hostRef.substring(secondHash + 1) : "";
  var mediaType = lower(item && item.mediaType) === "audio" ? "audio" : "video";
  var expectedMethod = mediaType === "audio" ? "getAudioEffectList" : "getVideoEffectList";
  var collection;
  var effect;
  if (item && item.applySupported === false) {
    return { status: "unsupported_effect", message: "This duplicate effect cannot be resolved safely." };
  }
  if (methodName !== expectedMethod || isNaN(index) || !expectedFingerprint) {
    return { status: "stale_effect_identity", message: "Built-in effect identity is invalid." };
  }
  collection = qe.project && typeof qe.project[methodName] === "function" ? qe.project[methodName]() : null;
  effect = itemAt(collection, index);
  if (!effect || fingerprint(effect, mediaType) !== expectedFingerprint) {
    return { status: "stale_effect_identity", message: "Built-in effect identity changed; refresh the catalog." };
  }
  return { status: "ready", effect: effect, mediaType: mediaType, name: text(effect.name) };
}

function componentSnapshot(components) {
  var values = [];
  var index;
  for (index = 0; index < count(components); index += 1) {
    values.push(itemAt(components, index));
  }
  return values;
}

function componentMatchesEffect(component, effect) {
  var matchName = lower(component && component.matchName);
  var displayName = lower(component && component.displayName);
  return !!(lower(effect && effect.matchName) && matchName === lower(effect.matchName)) ||
    !!(lower(effect && effect.name) && displayName === lower(effect.name));
}

function oneMatchingComponentAdded(before, after, effect) {
  var beforeIndex;
  var afterIndex;
  var existed;
  if (after.length !== before.length + 1) { return false; }
  for (afterIndex = 0; afterIndex < after.length; afterIndex += 1) {
    existed = false;
    for (beforeIndex = 0; beforeIndex < before.length; beforeIndex += 1) {
      if (after[afterIndex] === before[beforeIndex]) { existed = true; break; }
    }
    if (!existed && componentMatchesEffect(after[afterIndex], effect)) { return true; }
  }
  return false;
}

function apply(request) {
  var effect = request && request.effect;
  var sequence = app && app.project ? app.project.activeSequence : null;
  var target;
  var qeTarget;
  var resolved;
  var before;
  var after;
  var addResult;
  if (!sequence) { return { status: "invalid_selection", message: "An active sequence is required." }; }
  resolved = resolveEffect(effect);
  if (resolved.status !== "ready") { return resolved; }
  target = selectedTarget(sequence, resolved.mediaType);
  if (!target) { return { status: "invalid_selection", message: "Exactly one selected " + resolved.mediaType + " clip is required." }; }
  qeTarget = qeClipForTarget(target, resolved.mediaType);
  if (!qeTarget) { return { status: "host_unavailable", message: "Selected clip could not be resolved in QE." }; }
  before = componentSnapshot(target.clip.components);
  if (resolved.mediaType === "audio") { addResult = qeTarget.addAudioEffect(resolved.effect); }
  else { addResult = qeTarget.addVideoEffect(resolved.effect); }
  if (addResult === false) { return { status: "host_write_unavailable", message: "Premiere rejected the requested effect." }; }
  after = componentSnapshot(target.clip.components);
  if (!oneMatchingComponentAdded(before, after, resolved.effect)) {
    return { status: "host_write_unavailable", message: "Premiere did not add the requested effect component." };
  }
  return { status: "confirmed", applied: 1, effectName: resolved.name, mediaType: resolved.mediaType };
}
```

If an effect row lacks enough identity to distinguish a duplicate, list it with `applySupported: false`; still return the row so all built-ins remain searchable.

- [ ] **Step 9: Run all built-in host tests**

Run:

```bash
node --test tests/premiere-built-in-effects-host.test.js
```

Expected: all catalog and apply tests pass with zero mutations in failure cases.

- [ ] **Step 10: Commit the standalone host bridge**

```bash
git add host/preset-built-in-effects.jsx tests/premiere-built-in-effects-host.test.js
git commit -m "feat: add standalone Premiere effect host"
```

### Task 3: Lazy combined catalog runtime and apply router

**Files:**
- Create: `client/premiere-preset-palette-host.js`
- Create: `client/premiere-preset-palette-runtime.js`
- Modify: `tests/premiere-preset-command-palette.test.js:109-146`
- Modify: `client/premiere-preset-palette.html:13-20`
- Modify: `tests/premiere-preset-engine.test.js:152-169`

- [ ] **Step 1: Write failing runtime tests for partial-source success and route isolation**

Add tests using injected dependencies rather than DOM globals:

```js
test("palette runtime merges personal presets with every built-in effect and preserves partial success", async () => {
  const runtimeModule = require("../client/premiere-preset-palette-runtime");
  const runtime = runtimeModule.create({
    normalizeItem: (item) => ({ ...item, identityKey: item.identityKey || item.id || item.treeId }),
    loadPersonal: async () => [{ treeId: "preset-1", name: "My Move", itemType: "preset", mediaType: "video" }],
    listBuiltIns: async () => ({ status: "confirmed", items: [
      { id: "video.crop", name: "Crop", itemType: "effect", mediaType: "video" },
      { id: "audio.reverb", name: "Studio Reverb", itemType: "effect", mediaType: "audio" },
    ] }),
  });

  const result = await runtime.load();
  assert.deepEqual(result.items.map((item) => item.name), ["My Move", "Crop", "Studio Reverb"]);
  assert.deepEqual(result.errors, []);
});

test("palette runtime routes built-ins and personal presets to different apply engines", async () => {
  const runtimeModule = require("../client/premiere-preset-palette-runtime");
  const calls = [];
  const runtime = runtimeModule.create({
    normalizeItem: (item) => item,
    loadPersonal: async () => [],
    listBuiltIns: async () => ({ status: "confirmed", items: [] }),
    applyBuiltIn: async (item) => { calls.push(["effect", item.id]); return { status: "confirmed" }; },
    applyPreset: async (item) => { calls.push(["preset", item.treeId]); return { status: "confirmed" }; },
  });

  await runtime.apply({ id: "video.crop", itemType: "effect" });
  await runtime.apply({ treeId: "tree-7", itemType: "preset" });
  assert.deepEqual(calls, [["effect", "video.crop"], ["preset", "tree-7"]]);
});
```

Add a host-transport test that proves the standalone script is loaded without `host/index.jsx`:

```js
test("palette host transport lists and applies through the standalone ExtendScript module", async () => {
  const hostModule = require("../client/premiere-preset-palette-host");
  const scripts = [];
  let callCount = 0;
  const bridge = hostModule.create({
    extensionPath: "C:/Extension",
    path,
    evalScript(source, callback) {
      scripts.push(source);
      callCount += 1;
      callback(JSON.stringify(callCount === 1
        ? { status: "confirmed", items: [] }
        : { status: "confirmed", applied: 1 }));
    },
  });

  await bridge.list();
  await bridge.apply({ id: "video.crop", itemType: "effect" });
  assert.equal(scripts.length, 2);
  assert.ok(scripts.every((source) => /preset-built-in-effects\.jsx/.test(source)));
  assert.ok(scripts.every((source) => !/host[\/]index\.jsx|PremiereAgent\./.test(source)));
});
```

Add a personal-service test that locks worker ownership and the existing preset host route:

```js
test("personal preset service owns catalog worker lifecycle and independent apply transport", async () => {
  const runtimeModule = require("../client/premiere-preset-palette-runtime");
  let terminated = false;
  class WorkerFake {
    postMessage(request) {
      const data = request.type === "catalog"
        ? [{ treeId: "tree-7", name: "Move", itemType: "preset", mediaType: "video" }]
        : { schemaVersion: 2, name: "Move", filters: [{ mediaType: "video" }] };
      this.onmessage({ data: { ok: true, data } });
    }
    terminate() { terminated = true; }
  }
  const service = runtimeModule.createPersonalService({
    Worker: WorkerFake,
    extensionPath: "C:/Extension",
    node: {
      fs: { readFile(_file, callback) { callback(null, Buffer.from("preset")); } },
      path,
    },
    engine: {
      discoverPresetFiles() { return [{ path: "C:/P/user.prfpset", version: "26.0", profile: "Profile-PC", modifiedMs: 1 }]; },
      buildApplyScript(hostPath, preset) { return hostPath + "|" + preset.name; },
    },
    evalScript(source, callback) {
      assert.match(source, /preset-application\.jsx\|Move/);
      callback(JSON.stringify({ status: "confirmed", presetName: "Move" }));
    },
  });

  const items = await service.load();
  const result = await service.apply(items[0]);
  assert.equal(items[0].treeId, "tree-7");
  assert.equal(result.status, "confirmed");
  assert.equal(service.profile(), "Profile-PC");
  service.dispose();
  assert.equal(terminated, true);
});
```

Add the partial-source test explicitly:

```js
test("palette runtime keeps personal presets when built-in enumeration fails", async () => {
  const runtimeModule = require("../client/premiere-preset-palette-runtime");
  const runtime = runtimeModule.create({
    normalizeItem: (item) => item,
    loadPersonal: async () => [{ treeId: "preset-1", name: "My Move", itemType: "preset" }],
    listBuiltIns: async () => { throw new Error("QE catalog unavailable"); },
  });

  const result = await runtime.load();
  assert.deepEqual(result.items.map((item) => item.name), ["My Move"]);
  assert.deepEqual(result.errors, ["built-in effects: QE catalog unavailable"]);
});
```

- [ ] **Step 2: Run the runtime tests and verify they fail**

Run:

```bash
node --test --test-name-pattern="palette runtime|palette host transport|personal preset service" tests/premiere-preset-command-palette.test.js
```

Expected: FAIL with `MODULE_NOT_FOUND` for the runtime and host transport modules.

- [ ] **Step 3: Implement dependency-injected load and apply orchestration**

Create `client/premiere-preset-palette-runtime.js` as a UMD/CommonJS module:

```js
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteRuntime = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function create(options) {
    function loadSource(name, loader) {
      return Promise.resolve().then(loader).then(function (value) {
        return { name: name, items: value && value.items ? value.items : value || [], error: "" };
      }).catch(function (error) {
        return { name: name, items: [], error: error && error.message ? error.message : String(error) };
      });
    }

    return {
      load: function () {
        return Promise.all([
          loadSource("personal presets", options.loadPersonal),
          loadSource("built-in effects", options.listBuiltIns),
        ]).then(function (sources) {
          var items = [];
          var errors = [];
          sources.forEach(function (source) {
            source.items.forEach(function (item) { items.push(options.normalizeItem(item)); });
            if (source.error) { errors.push(source.name + ": " + source.error); }
          });
          return { items: items, errors: errors };
        });
      },
      apply: function (item) {
        return item && item.itemType === "preset" ? options.applyPreset(item) : options.applyBuiltIn(item);
      },
    };
  }

  return { create: create };
}));
```

- [ ] **Step 4: Add the concrete CEP built-in transport module**

Create `client/premiere-preset-palette-host.js` as a UMD/CommonJS module so host script construction does not enlarge the DOM controller:

```js
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteHost = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function create(options) {
    function scriptFor(request) {
      var hostPath = options.path.join(options.extensionPath, "host", "preset-built-in-effects.jsx");
      return "$.evalFile(new File(" + JSON.stringify(hostPath) + "));
" +
        "TFAgentPremiereBuiltInEffects.run(" + JSON.stringify(JSON.stringify(request)) + ");";
    }

    function call(request) {
      return new Promise(function (resolve, reject) {
        options.evalScript(scriptFor(request), function (response) {
          var result;
          try { result = JSON.parse(response); } catch (_) {
            reject(new Error("Premiere built-in effect host returned invalid JSON."));
            return;
          }
          if (!result || result.status !== "confirmed") {
            reject(new Error(result && result.message || "Premiere built-in effect host failed."));
            return;
          }
          resolve(result);
        });
      });
    }

    return {
      list: function () { return call({ type: "list" }); },
      apply: function (item) { return call({ type: "apply", effect: item }); },
    };
  }

  return { create: create };
}));
```

Extend `premiere-preset-palette-runtime.js` with a focused personal-preset service so worker and filesystem code leaves the DOM controller:

```js
function choosePresetFile(files) {
  var version = files.length ? files[0].version : "";
  return files.filter(function (item) { return item.version === version; }).sort(function (left, right) {
    return Number(right.modifiedMs || 0) - Number(left.modifiedMs || 0);
  })[0] || null;
}

function createPersonalService(options) {
  var worker = null;
  var pending = null;
  var profile = "";

  function ensureWorker() {
    if (worker) { return worker; }
    worker = new options.Worker("premiere-preset-worker.js");
    worker.onmessage = function (event) {
      var request = pending;
      pending = null;
      if (!request) { return; }
      if (event.data && event.data.ok) { request.resolve(event.data.data); }
      else { request.reject(new Error(event.data && event.data.error || "Preset worker failed.")); }
    };
    worker.onerror = function (event) {
      var request = pending;
      pending = null;
      if (request) { request.reject(new Error(event.message || "Preset worker failed.")); }
    };
    return worker;
  }

  function requestWorker(request, transfer) {
    return new Promise(function (resolve, reject) {
      if (pending) { reject(new Error("Preset worker is already busy.")); return; }
      pending = { resolve: resolve, reject: reject };
      ensureWorker().postMessage(request, transfer || []);
    });
  }

  function load() {
    var file = choosePresetFile(options.engine.discoverPresetFiles({}));
    if (!file) { return Promise.resolve([]); }
    profile = file.profile;
    return new Promise(function (resolve, reject) {
      options.node.fs.readFile(file.path, function (error, buffer) {
        var bytes;
        if (error) { reject(error); return; }
        bytes = buffer.buffer;
        if (buffer.byteOffset || buffer.byteLength !== bytes.byteLength) {
          bytes = bytes.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
        }
        requestWorker({ type: "catalog", presetPath: file.path, bytes: bytes }, [bytes]).then(resolve, reject);
      });
    });
  }

  function apply(item) {
    var hostPath = options.node.path.join(options.extensionPath, "host", "preset-application.jsx");
    return requestWorker({ type: "parse", treeId: item.treeId }).then(function (preset) {
      var source = options.engine.buildApplyScript(hostPath, preset);
      return new Promise(function (resolve, reject) {
        options.evalScript(source, function (response) {
          try { resolve(JSON.parse(response)); }
          catch (_) { reject(new Error("Premiere preset application returned invalid JSON.")); }
        });
      });
    });
  }

  return {
    load: load,
    apply: apply,
    profile: function () { return profile; },
    dispose: function () { if (worker) { worker.terminate(); worker = null; } },
  };
}
```

Export `createPersonalService` beside `create`. In `premiere-preset-palette.js`, initialize the adapters and runtime once:

```js
var extensionPath = cs.getSystemPath(SystemPath.EXTENSION);
var personal = window.TFAgentPremierePresetPaletteRuntime.createPersonalService({
  node: node,
  engine: engine,
  Worker: Worker,
  extensionPath: extensionPath,
  evalScript: function (source, callback) { cs.evalScript(source, callback); },
});
var builtInBridge = window.TFAgentPremierePresetPaletteHost.create({
  extensionPath: extensionPath,
  path: node.path,
  evalScript: function (source, callback) { cs.evalScript(source, callback); },
});
paletteRuntime = window.TFAgentPremierePresetPaletteRuntime.create({
  normalizeItem: model.normalizeItem,
  loadPersonal: personal.load,
  listBuiltIns: builtInBridge.list,
  applyBuiltIn: builtInBridge.apply,
  applyPreset: personal.apply,
});
```

`lifecycle.loadCatalog` calls `paletteRuntime.load()` only after the first reveal. `beforeunload` calls `personal.dispose()`. The controller no longer owns `choosePresetFile`, `ensureWorker`, `requestWorker`, file reads, or host-script construction.

- [ ] **Step 5: Update script order and isolation contracts**

Load `premiere-preset-palette-store.js`, `premiere-preset-palette-host.js`, and `premiere-preset-palette-runtime.js` after the model and before `premiere-preset-palette.js`. Update `tests/premiere-preset-engine.test.js` to assert:

```js
const modelIndex = html.indexOf("premiere-preset-palette-model.js");
const storeIndex = html.indexOf("premiere-preset-palette-store.js");
const hostIndex = html.indexOf("premiere-preset-palette-host.js");
const runtimeIndex = html.indexOf("premiere-preset-palette-runtime.js");
const paletteIndex = html.indexOf("./premiere-preset-palette.js");
assert.ok(modelIndex < storeIndex && storeIndex < hostIndex && hostIndex < runtimeIndex && runtimeIndex < paletteIndex);
assert.doesNotMatch(panelHtml, /premiere-preset-palette-(?:store|host|runtime)\.js/);
```

- [ ] **Step 6: Run runtime and load-order tests**

Run:

```bash
node --test tests/premiere-preset-command-palette.test.js tests/premiere-preset-engine.test.js
```

Expected: all tests pass; the main panel remains free of palette catalog modules.

- [ ] **Step 7: Commit the combined runtime**

```bash
git add client/premiere-preset-palette-host.js client/premiere-preset-palette-runtime.js client/premiere-preset-palette.html client/premiere-preset-palette.js tests/premiere-preset-command-palette.test.js tests/premiere-preset-engine.test.js
git commit -m "feat: merge Premiere effect catalog sources"
```

### Task 4: Search, Favorites, and Excluded tab UI

**Files:**
- Modify: `client/premiere-preset-palette.html:23-43`
- Modify: `client/premiere-preset-palette.css:22-192`
- Modify: `client/premiere-preset-palette.js:10-237`
- Modify: `tests/premiere-preset-command-palette.test.js:86-133`
- Modify: `tests/ai-edit-panel.test.js:1036-1053`

- [ ] **Step 1: Write failing HTML and controller contract tests**

Update the palette contract to require the three tabs and separated row actions:

```js
test("command palette exposes Search Favorites and Excluded tabs without an unfiltered result mode", () => {
  const html = read("client/premiere-preset-palette.html");
  const palette = read("client/premiere-preset-palette.js");
  const css = read("client/premiere-preset-palette.css");

  assert.match(html, /role="tablist"[^>]*aria-label="효과 팔레트 보기"/);
  for (const tab of ["search", "favorites", "excluded"]) {
    assert.match(html, new RegExp(`id="presetPaletteTab-${tab}"[^>]*role="tab"`));
  }
  assert.match(palette, /data-favorite-index/);
  assert.match(palette, /data-exclude-index/);
  assert.match(palette, /data-restore-index/);
  assert.match(css, /\.preset-palette__tabs/);
  assert.match(css, /\.preset-row__actions/);
  assert.doesNotMatch(html, /전체 목록|all-items|browse-all/);
});
```

Update the old `ai-edit-panel` personal-only title assertion to expect the unified palette IDs while retaining isolation from `client/index.html` and `host/index.jsx`.

- [ ] **Step 2: Run the UI contract test and verify it fails**

Run:

```bash
node --test --test-name-pattern="Search Favorites and Excluded|Personal preset command palette" tests/premiere-preset-command-palette.test.js tests/ai-edit-panel.test.js
```

Expected: FAIL because the tab markup and row action data attributes do not exist.

- [ ] **Step 3: Add accessible three-tab markup**

Update the palette header to this structure:

```html
<div class="preset-palette__eyebrow">
  <h1 id="presetPaletteTitle">효과 및 프리셋</h1>
  <span>Ctrl+Space</span>
</div>
<label class="preset-search" for="presetPaletteSearch">
  <span aria-hidden="true">⌕</span>
  <input id="presetPaletteSearch" type="text" inputmode="search" role="combobox" aria-label="효과 이름 또는 폴더 검색" aria-expanded="true" aria-haspopup="listbox" autocomplete="off" spellcheck="false" placeholder="내장 효과 또는 개인 프리셋 검색" aria-controls="presetPaletteList" aria-autocomplete="list" />
</label>
<div class="preset-palette__tabs" role="tablist" aria-label="효과 팔레트 보기">
  <button id="presetPaletteTab-search" type="button" role="tab" aria-selected="true" data-palette-tab="search">검색</button>
  <button id="presetPaletteTab-favorites" type="button" role="tab" aria-selected="false" data-palette-tab="favorites">즐겨찾기</button>
  <button id="presetPaletteTab-excluded" type="button" role="tab" aria-selected="false" data-palette-tab="excluded">제외</button>
</div>
<p id="presetPaletteStatus" class="preset-palette__status" role="status" aria-live="polite">효과 카탈로그를 불러오는 중...</p>
```

Keep one listbox and one empty-state element. Change their accessible labels from personal-only wording to `효과 및 프리셋 검색 결과`.

- [ ] **Step 4: Add token-backed tabs and row action layout**

Add CSS that preserves the modeless dimensions:

```css
.preset-palette__tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px;
  padding: 3px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--surface);
}

.preset-palette__tabs button {
  min-height: 28px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: var(--muted);
  font-size: 10px;
}

.preset-palette__tabs button[aria-selected="true"] {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--text);
}

.preset-palette__tabs button:focus-visible,
.preset-row__action:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.preset-row {
  grid-template-columns: minmax(0, 1fr) auto auto;
}

.preset-row__badges,
.preset-row__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.preset-row__action {
  min-width: 28px;
  min-height: 28px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface-strong);
  color: var(--muted);
}
```

Use the existing `--danger` token for Exclude hover/focus only; do not fill the whole row red.

- [ ] **Step 5: Refactor the controller to UI-only state and tab events**

Initialize state with:

```js
var state = {
  items: [], filtered: [], selectedIndex: 0, busy: true, composing: false,
  activeTab: "search", catalogStarted: false, sourceErrors: [],
};
var visibilityStore;
var paletteRuntime;
```

Create the store during `DOMContentLoaded`, create the runtime from the Task 3 dependencies, and keep lazy loading inside the lifecycle callback. Wire tab clicks without clearing the query:

```js
function setActiveTab(tab) {
  state.activeTab = tab;
  state.selectedIndex = 0;
  render();
  focusSearch();
}

function handleTabClick(event) {
  var tab = event.target && event.target.getAttribute ? event.target.getAttribute("data-palette-tab") : "";
  if (tab === "search" || tab === "favorites" || tab === "excluded") { setActiveTab(tab); }
}
```

Arrow Left/Right may move tab focus only when a tab button owns focus. Arrow Up/Down and Enter continue to operate on the listbox and remain disabled during IME composition.

- [ ] **Step 6: Render only the active tab's bounded items**

Replace personal-only filtering with:

```js
state.filtered = model.visibleItems(state.items, {
  tab: state.activeTab,
  query: els.search.value,
  favorites: visibilityStore.favorites(),
  exclusions: visibilityStore.exclusions(),
});
visible = state.filtered.slice(0, DISPLAY_LIMIT);
```

For Search with an empty query, set empty copy to `검색어를 입력하면 내장 효과와 개인 프리셋이 표시됩니다.`. Favorites and Excluded empty copy must be `즐겨찾기가 없습니다.` and `제외한 항목이 없습니다.`. Update `aria-selected` on all three tabs each render.

- [ ] **Step 7: Render independent favorite/exclude/restore actions**

Build two badge elements (`VIDEO/AUDIO`, `EFFECT/PRESET`) and an action group. In Search/Favorites, render favorite and exclude buttons; in Excluded, render only restore:

```js
favorite.setAttribute("data-favorite-index", String(index));
favorite.setAttribute("aria-label", isFavorite ? "즐겨찾기 해제" : "즐겨찾기 추가");
favorite.textContent = isFavorite ? "★" : "☆";

exclude.setAttribute("data-exclude-index", String(index));
exclude.setAttribute("aria-label", "검색 결과에서 제외");
exclude.textContent = "제외";

restore.setAttribute("data-restore-index", String(index));
restore.setAttribute("aria-label", "제외 목록에서 복원");
restore.textContent = "복원";
```

In the delegated click handler, call `preventDefault()` and `stopPropagation()` before store mutations so no action bubbles into row selection or apply. Re-render immediately.

- [ ] **Step 8: Route apply through the runtime and preserve errors**

Replace the direct worker parse chain in `applySelected` with:

```js
function applySelected() {
  var item = state.filtered[state.selectedIndex];
  if (state.busy || !item || item.applySupported === false) { return; }
  state.busy = true;
  setStatus(item.name + " 적용 중...", "");
  paletteRuntime.apply(item).then(function (result) {
    if (!result || result.status !== "confirmed") {
      throw new Error(result && result.message || "Premiere가 적용 결과를 확인하지 못했습니다.");
    }
    setStatus(item.name + " 적용 완료", "success");
    setTimeout(lifecycle.conceal, 220);
  }).catch(function (error) {
    state.busy = false;
    setStatus(error.message, "error");
    focusSearch();
  });
}
```

Disabled built-in duplicates and unsupported presets remain favorite/exclude capable but Enter does nothing and the row exposes an explanatory title.

- [ ] **Step 9: Run UI and isolation tests**

Run:

```bash
node --test tests/premiere-preset-command-palette.test.js tests/ai-edit-panel.test.js
```

Expected: all command-palette tests pass. If `ai-edit-panel.test.js` still has unrelated dirty-worktree failures, confirm the command-palette isolation test itself passes with `--test-name-pattern="Personal preset command palette"` and record the unrelated failures without editing them.

- [ ] **Step 10: Measure the modified frontend files**

Run:

```bash
for f in client/premiere-preset-palette.js client/premiere-preset-palette-model.js client/premiere-preset-palette-store.js client/premiere-preset-palette-host.js client/premiere-preset-palette-runtime.js; do printf '%s ' "$f"; awk '!/^[[:space:]]*$/ && !/^[[:space:]]*(\/\/|#|--)/' "$f" | wc -l; done
```

Expected: every file is at or below 250 pure lines. The controller owns DOM state only; catalog loading belongs to the runtime module and evalScript construction belongs to the host module. A file above 250 pure lines is blocking and must be split by those fixed responsibilities.

- [ ] **Step 11: Commit the three-tab UI**

```bash
git add client/premiere-preset-palette.html client/premiere-preset-palette.css client/premiere-preset-palette.js tests/premiere-preset-command-palette.test.js tests/ai-edit-panel.test.js
git commit -m "feat: add effect search palette tabs"
```

### Task 5: Cross-engine regression and complete automated verification

**Files:**
- Modify: `tests/premiere-preset-engine.test.js:85-114`
- Modify: `tests/premiere-preset-command-palette.test.js`
- Modify: `tests/premiere-built-in-effects-host.test.js`

- [ ] **Step 1: Add the exact-one negative preset regression beside the linked-selection test**

Add a second selected video clip to the same sequence and assert rejection:

```js
test("Given two selected video clips, When preset selection resolves, Then no preset target is returned", () => {
  const selection = loadPresetSelection();
  const first = { nodeId: "video-1", start: { ticks: "0" }, end: { ticks: "100" } };
  const second = { nodeId: "video-2", start: { ticks: "200" }, end: { ticks: "300" } };
  const sequence = {
    getSelection() { return hostCollection([first, second]); },
    videoTracks: hostCollection([{ clips: hostCollection([first, second]) }], "numTracks"),
  };
  assert.equal(selection.selectedVideoClip(sequence), null);
});
```

- [ ] **Step 2: Run both personal-preset selection tests**

Run:

```bash
node --test --test-name-pattern="linked audio|two selected video clips" tests/premiere-preset-engine.test.js
```

Expected: both pass; the existing linked selection returns one video target and the new multi-video case returns null.

- [ ] **Step 3: Add a cross-engine integration test**

Use the runtime with a real `premiere-preset-palette-model` normalizer and assert built-in rows never call the preset worker and preset rows never call the built-in host:

```js
test("combined palette routes each catalog item only to its owning apply engine", async () => {
  const model = require("../client/premiere-preset-palette-model");
  const runtimeModule = require("../client/premiere-preset-palette-runtime");
  const calls = [];
  const runtime = runtimeModule.create({
    normalizeItem: model.normalizeItem,
    loadPersonal: async () => [],
    listBuiltIns: async () => ({ items: [] }),
    applyBuiltIn: async (item) => { calls.push("built-in:" + item.identityKey); return { status: "confirmed" }; },
    applyPreset: async (item) => { calls.push("preset:" + item.identityKey); return { status: "confirmed" }; },
  });
  const effect = model.normalizeItem({ id: "qe:getVideoEffectList#1", name: "Crop", mediaType: "video", itemType: "effect" });
  const preset = model.normalizeItem({ presetPath: "C:/P/user.prfpset", treeId: "7", name: "Move", mediaType: "video", itemType: "preset" });

  await runtime.apply(effect);
  await runtime.apply(preset);
  assert.deepEqual(calls, ["built-in:" + effect.identityKey, "preset:" + preset.identityKey]);
});
```

- [ ] **Step 4: Run the complete affected test set**

Run:

```bash
node --test tests/premiere-built-in-effects-host.test.js tests/premiere-preset-command-palette.test.js tests/premiere-preset-engine.test.js
```

Expected: all affected tests pass with zero failures.

- [ ] **Step 5: Run syntax checks for every changed runtime file**

Run:

```bash
node --check client/premiere-preset-palette-model.js
node --check client/premiere-preset-palette-store.js
node --check client/premiere-preset-palette-host.js
node --check client/premiere-preset-palette-runtime.js
node --check client/premiere-preset-palette.js
node -e 'const fs=require("node:fs"),vm=require("node:vm"); for (const file of ["host/preset-built-in-effects.jsx","host/preset-application-selection.jsx","host/preset-application.jsx"]) new vm.Script(fs.readFileSync(file,"utf8"),{filename:file}); console.log("ExtendScript syntax OK")'
```

Expected: every command exits 0 and prints `ExtendScript syntax OK` for the host files.

- [ ] **Step 6: Run the repository-wide Node suite once**

Run:

```bash
node --test --test-reporter=tap tests/*.test.js > /tmp/tf-agent-effect-palette-full.tap 2>&1
```

Expected: no new failure names beyond the current dirty-worktree baseline. At plan creation the known unrelated baseline was 8 failures among 1,318 tests: auto edit UI, old effect-palette sizing, cutout settings, subtitle correction metadata, project media explorer, silence range UI, subtitle delivery markup, and video-analysis ordering. Inspect `rg '^not ok' /tmp/tf-agent-effect-palette-full.tap` and treat any new command-palette, preset, or built-in-host failure as blocking.

- [ ] **Step 7: Remove the temporary full-suite log**

Resolve `/tmp/tf-agent-effect-palette-full.tap` to an absolute Windows path with `cygpath -w`, confirm it is within the current user's temp directory, and remove only that literal path with PowerShell `Remove-Item -LiteralPath`.

- [ ] **Step 8: Commit the integration regression coverage**

```bash
git add tests/premiere-preset-engine.test.js tests/premiere-preset-command-palette.test.js tests/premiere-built-in-effects-host.test.js
git commit -m "test: cover combined Premiere effect apply"
```

### Task 6: Installed CEP and real Premiere QA

**Files:**
- Runtime source: `client/premiere-preset-palette.html`
- Runtime source: `client/premiere-preset-palette.css`
- Runtime source: `client/premiere-preset-palette.js`
- Runtime source: `client/premiere-preset-palette-model.js`
- Runtime source: `client/premiere-preset-palette-store.js`
- Runtime source: `client/premiere-preset-palette-host.js`
- Runtime source: `client/premiere-preset-palette-runtime.js`
- Runtime source: `host/preset-built-in-effects.jsx`
- Runtime source: `host/preset-application-selection.jsx`
- Runtime source: `host/preset-application.jsx`
- Evidence: `.omo/evidence/premiere-effect-search-palette-20260828/manual-qa.md`

- [ ] **Step 1: Record the installed CEP target before mutation**

Resolve the running extension directory from the active `CEPHtmlEngine.exe` command line. Require it to equal the installed `com.dnal.premiereagent` extension directory. Record SHA-256 hashes for every source and installed target file in `manual-qa.md`. Do not assume the directory is a junction.

- [ ] **Step 2: Hot-sync only the changed palette and host files**

Back up each installed target into a timestamped directory under the user's temp directory, then use PowerShell `Copy-Item -LiteralPath` for the exact files listed above. Do not invoke installer packaging, modify `dist`, or treat this development sync as a public installer candidate.

- [ ] **Step 3: Verify Search is empty before typing**

In the real Premiere modeless palette:

1. Press `Ctrl+Space` with Premiere foreground.
2. Confirm `검색` is selected.
3. Confirm the list has zero rows before text input.
4. Capture the palette state and record the observed Korean empty-state copy.

- [ ] **Step 4: Verify built-in video effect search and application**

Select one video clip with linked audio. Search the localized name of a known built-in video effect such as Crop. Confirm the result row says `VIDEO` and `EFFECT`, apply it, then inspect Effect Controls and record the newly added component name. Failure to observe a new component is blocking even if the palette reports success.

- [ ] **Step 5: Verify built-in audio effect search and application**

Select exactly one audio clip. Search a known built-in audio effect such as Studio Reverb. Confirm the row says `AUDIO` and `EFFECT`, apply it, then inspect the audio component chain and record the new component name.

- [ ] **Step 6: Re-verify personal preset application**

Select one video clip with linked audio, search a known personal preset, apply it, and record:

- palette result `status: confirmed`;
- the added component match/display name;
- at least one represented static value or the expected keyframe count;
- no change to the linked audio component chain.

- [ ] **Step 7: Verify Favorites, Excluded, restore, and persistence**

Favorite one built-in effect and one personal preset. Confirm both appear without a query in Favorites. Exclude the built-in effect and confirm it disappears from Search and Favorites, appears in Excluded, and retains its favorite state after Restore. Conceal and reopen the palette, then confirm both favorite and exclusion state persist.

- [ ] **Step 8: Verify keyboard, IME, and compact layout**

Use Korean IME composition in the search field and confirm Enter does not apply before `compositionend`. Exercise Arrow Up/Down, Enter, Escape, tab focus, every row action, and visible focus rings. Capture the actual CEP palette at its modeless size and a narrow 400px layout; verify no horizontal page overflow or clipped row actions.

- [ ] **Step 9: Restore on failed QA or remove backups after a pass**

If a blocking regression appears, restore only the exact backed-up installed files and keep the workspace changes for diagnosis. If every QA scenario passes, remove only the timestamped temp backup directory after resolving and validating that it is inside the current user's temp root.

- [ ] **Step 10: Final scoped review**

Run:

```bash
git status --short
git diff --stat HEAD~4..HEAD
git log -4 --oneline
```

Confirm the feature commits contain only the standalone host bridge, palette state/runtime/UI, and direct tests. Report the pre-existing dirty-worktree entries separately and do not stage, revert, or clean them.
