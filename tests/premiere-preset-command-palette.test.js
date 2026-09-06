"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const childProcess = require("node:child_process");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.join(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("search exposes only built-in effect names and rejects preset or transition rows", () => {
  const model = require("../client/premiere-preset-palette-model");
  const items = [
    model.normalizeItem({ id: "video.auto-reframe", name: "자동 리프레임", categoryPath: ["비디오 효과", "변형"], mediaType: "video", itemType: "effect" }),
    model.normalizeItem({ id: "video.transform", name: "변형", categoryPath: ["비디오 효과", "변형"], mediaType: "video", itemType: "effect" }),
    model.normalizeItem({ presetPath: "C:/Presets/user.prfpset", treeId: "tree-7", name: "스무스 변형 이동", categoryPath: ["개인 프리셋"], mediaType: "video", itemType: "preset" }),
    model.normalizeItem({ id: "video.dissolve", name: "교차 디졸브", categoryPath: ["비디오 전환"], mediaType: "video", itemType: "transition" }),
    model.normalizeItem({ id: "video.duplicate", name: "중복 효과", categoryPath: ["비디오 효과"], mediaType: "video", itemType: "effect", applySupported: false }),
    model.normalizeItem({ id: "audio.reverb", name: "스튜디오 리버브", categoryPath: ["오디오 효과", "리버브"], mediaType: "audio", itemType: "effect" }),
  ];

  assert.deepEqual(model.visibleItems(items, { tab: "search", query: "", favorites: {}, exclusions: {} }), []);
  assert.deepEqual(
    model.visibleItems(items, { tab: "search", query: "변형", favorites: {}, exclusions: {} }).map((item) => item.name),
    ["변형"],
  );
  assert.deepEqual(
    model.visibleItems(items, { tab: "search", query: "디졸브", favorites: {}, exclusions: {} }),
    [],
  );
  assert.deepEqual(
    model.visibleItems(items, { tab: "search", query: "중복", favorites: {}, exclusions: {} }),
    [],
  );
  assert.deepEqual(
    model.visibleItems(items, { tab: "search", query: "비디오 효과", favorites: {}, exclusions: {} }),
    [],
  );
  assert.deepEqual(
    model.visibleItems(items, { tab: "search", query: "audio", favorites: {}, exclusions: {} }),
    [],
  );
  assert.equal(model.moveSelection(0, 1, 3), 1);
  assert.equal(model.moveSelection(0, -1, 3), 2);
  assert.equal(model.moveSelection(0, 1, 0), 0);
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

test("favorites and exclusions survive extension reinstall through shared file storage", (context) => {
  const storeModule = require("../client/premiere-preset-palette-store");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-effect-visibility-"));
  const filePath = path.join(directory, "premiere-effect-palette-visibility.json");
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));

  function memoryStorage() {
    const values = new Map();
    return {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); },
    };
  }

  const firstInstall = storeModule.create(storeModule.createFileStorage({
    fs,
    path,
    filePath,
    fallback: memoryStorage(),
  }));
  firstInstall.toggleFavorite("effect:video:getvideoeffectlist#4#old");
  firstInstall.migrateIdentity(
    "effect:video:getvideoeffectlist#4#old",
    "effect:video:ae.adbe crop",
  );
  firstInstall.exclude("preset:profile#tree:7");

  const reinstalled = storeModule.create(storeModule.createFileStorage({
    fs,
    path,
    filePath,
    fallback: memoryStorage(),
  }));
  assert.equal(reinstalled.favorites()["effect:video:ae.adbe crop"], true);
  assert.equal(reinstalled.exclusions()["preset:profile#tree:7"], true);

  const palette = read("client/premiere-preset-palette.js");
  assert.match(palette, /createFileStorage/);
  assert.match(palette, /premiere-effect-palette-visibility\.json/);
});

test("built-in visibility identity remains stable when QE list positions change", () => {
  const model = require("../client/premiere-preset-palette-model");
  const before = model.normalizeItem({
    name: "Crop",
    matchName: "AE.ADBE Crop",
    hostRef: "getVideoEffectList#4#old",
    mediaType: "video",
    itemType: "effect",
  });
  const after = model.normalizeItem({
    name: "자르기",
    matchName: "AE.ADBE Crop",
    hostRef: "getVideoEffectList#18#new",
    mediaType: "video",
    itemType: "effect",
  });

  assert.equal(before.identityKey, after.identityKey);
  assert.equal(before.identityKey, "effect:video:ae.adbe crop");
});

test("command palette exposes Search Favorites and Excluded tabs without an unfiltered result mode", () => {
  const html = read("client/premiere-preset-palette.html");
  const palette = read("client/premiere-preset-palette.js") + read("client/premiere-preset-palette-view.js");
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
  assert.match(html, /<h1 id="presetPaletteTitle">Premiere 기본 효과<\/h1>/);
  assert.match(html, /개인 프리셋\(<code>\.prfpset<\/code>\)은 목록과 자동 적용에서 제외됩니다\./);
  assert.doesNotMatch(html, /효과 및 프리셋/);
});

test("search results wait for explicit Search or Enter and use complete Korean actions and hierarchy paths", () => {
  const html = read("client/premiere-preset-palette.html");
  const palette = read("client/premiere-preset-palette.js");
  const view = read("client/premiere-preset-palette-view.js");
  const model = read("client/premiere-preset-palette-model.js");

  assert.match(html, /id="presetPaletteSearchButton"[^>]*>검색<\/button>/);
  assert.match(html, /<kbd>Enter<\/kbd> 검색/);
  assert.match(palette, /committedQuery:\s*""/);
  assert.match(palette, /queryDirty:\s*false/);
  assert.match(palette, /function commitSearch\(\)/);
  assert.match(palette, /els\.searchButton\.addEventListener\("click", commitSearch\)/);
  assert.match(palette, /event\.target === els\.search[\s\S]*commitSearch\(\)/);
  assert.match(view, /query:\s*state\.committedQuery/);
  assert.match(view, /state\.queryDirty/);
  assert.doesNotMatch(view, /query:\s*els\.search\.value/);
  assert.match(view, /isFavorite \? "즐겨찾기 해제" : "즐겨찾기"/);
  assert.doesNotMatch(view, /"즐김"/);
  assert.match(model, /path\.join\(" > "\)/);
  assert.match(html, /aria-label="Premiere 기본 효과 이름 검색"/);
});

test("successful apply keeps the palette open and exposes a prominent close button", () => {
  const html = read("client/premiere-preset-palette.html");
  const palette = read("client/premiere-preset-palette.js");
  const css = read("client/premiere-preset-palette.css");
  const applyBlock = palette.match(/function applySelected\(\)[\s\S]*?function setStatus/);

  assert.ok(applyBlock);
  assert.doesNotMatch(applyBlock[0], /lifecycle\.conceal/);
  assert.match(html, /id="presetPaletteCloseButton"[^>]*class="preset-palette__close"[^>]*>닫기<\/button>/);
  assert.match(palette, /els\.closeButton = document\.getElementById\("presetPaletteCloseButton"\)/);
  assert.match(palette, /els\.closeButton\.addEventListener\("click", function \(\) \{ lifecycle\.conceal\(\); \}\)/);
  assert.match(css, /\.preset-palette__close\s*\{[\s\S]*min-width:\s*64px;[\s\S]*min-height:\s*32px;/);
});

test("palette position stays inside the available display near every screen edge", () => {
  const lifecycle = require("../client/premiere-preset-palette-lifecycle");
  const bounds = { left: 0, top: 0, width: 2526, height: 1365, paletteWidth: 522, paletteHeight: 672 };

  assert.deepEqual(lifecycle.clampPalettePosition({ screenX: 817, screenY: 1118 }, bounds), { x: 829, y: 681 });
  assert.deepEqual(lifecycle.clampPalettePosition({ screenX: -30, screenY: -50 }, bounds), { x: 12, y: 12 });
});

test("CEP system paths are normalized before native process launch", () => {
  let closed = false;
  const context = {
    window: {
      __adobe_cep__: {
        getSystemPath: () => "file:///C:/Users/PC/AppData/Roaming/Adobe/CEP/extensions/TF%20agent",
        closeExtension: () => { closed = true; },
      },
      location: { pathname: "" },
    },
  };
  vm.runInNewContext(read("client/lib/CSInterface.js"), context);

  const cs = new context.window.CSInterface();
  assert.equal(cs.getSystemPath("extension"), "C:/Users/PC/AppData/Roaming/Adobe/CEP/extensions/TF agent");
  cs.closeExtension();
  assert.equal(closed, true);
});

test("invisible Premiere startup extension owns only the lightweight hotkey controller", () => {
  const panelHtml = read("client/index.html");
  const launcherHtml = read("client/premiere-preset-hotkey.html");
  const paletteHtml = read("client/premiere-preset-palette.html");
  const manifest = read("CSXS/manifest.xml");
  const hotkeyJs = read("client/premiere-preset-hotkey.js");
  const hotkeyPs = read("client/premiere-preset-hotkey.ps1");

  const launcherBlock = manifest.match(/<Extension Id="com\.dnal\.premiereagent\.presetHotkey">([\s\S]*?)<\/Extension>/)[1];
  assert.match(launcherBlock, /<MainPath>\.\/client\/premiere-preset-hotkey\.html<\/MainPath>/);
  assert.match(launcherBlock, /<AutoVisible>false<\/AutoVisible>/);
  assert.match(launcherBlock, /<StartOn>[\s\S]*?<Event>com\.adobe\.csxs\.events\.ApplicationActivate<\/Event>[\s\S]*?<\/StartOn>/);
  assert.match(launcherBlock, /<Type>Custom<\/Type>/);
  assert.doesNotMatch(launcherBlock, /<Menu>/);
  assert.doesNotMatch(panelHtml, /premiere-preset-hotkey\.js/);
  assert.match(launcherHtml, /lib\/CSInterface\.js/);
  assert.match(launcherHtml, /premiere-preset-hotkey\.js/);
  assert.doesNotMatch(paletteHtml, /premiere-preset-hotkey\.js/);
  assert.doesNotMatch(hotkeyJs, /listPresets|parsePreset|readFileSync/);
  assert.match(hotkeyJs, /windowsHide:\s*true/);
  assert.match(hotkeyJs, /watchFile\(signalPath/);
  assert.match(hotkeyJs, /requestOpenExtension\(PALETTE_EXTENSION_ID/);
  assert.match(hotkeyPs, /WH_KEYBOARD_LL/);
  assert.match(hotkeyPs, /Adobe Premiere Pro/);
  assert.match(hotkeyPs, /CallNextHookEx/);
  assert.match(hotkeyPs, /SignalPath/);
});

test("Given a closing modeless palette, When one hotkey signal arrives, Then a bounded reopen retry restores visibility", () => {
  const listeners = {};
  const scheduled = [];
  const openRequests = [];
  let signalListener = null;
  const child = {
    stdout: { on() {} },
    stderr: { on() {} },
    on() {},
    kill() {},
  };
  const context = {
    window: { addEventListener(type, listener) { listeners[type] = listener; } },
    document: { addEventListener(type, listener) { listeners[type] = listener; } },
    SystemPath: { EXTENSION: "extension" },
    CSInterface: function CSInterface() {
      this.getSystemPath = () => "C:/CEP";
      this.requestOpenExtension = (id) => { openRequests.push(id); };
    },
    process: { env: { LOCALAPPDATA: "C:/Local" }, pid: 42, platform: "win32" },
    require(name) {
      if (name === "fs") {
        return {
          existsSync: () => true,
          mkdirSync() {},
          writeFileSync() {},
          watchFile(_path, _options, listener) { signalListener = listener; },
          unwatchFile() {},
          readFile(_path, _encoding, callback) {
            callback(null, JSON.stringify({ requestId: "one", screenX: 20, screenY: 30 }));
          },
        };
      }
      if (name === "path") { return path.win32; }
      if (name === "child_process") { return { spawn: () => child }; }
      throw new Error(`Unexpected module: ${name}`);
    },
    setTimeout(listener, delay) { scheduled.push({ listener, delay }); },
    Date,
    JSON,
    Number,
    String,
  };

  vm.runInNewContext(read("client/premiere-preset-hotkey.js"), context);
  listeners.DOMContentLoaded();
  signalListener();

  assert.equal(openRequests.length, 1);
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].delay, 900);
  scheduled[0].listener();
  assert.equal(openRequests.length, 2);
  assert.deepEqual(openRequests, [
    "com.dnal.premiereagent.effectPalette",
    "com.dnal.premiereagent.effectPalette",
  ]);
});

test("Given a concealed palette, When one open request arrives, Then the live CEP document reveals without closing", (context) => {
  const lifecycleModule = require("../client/premiere-preset-palette-lifecycle");
  const originalWindow = global.window;
  const originalDocument = global.document;
  const originalScreen = global.screen;
  const originalSetInterval = global.setInterval;
  const originalSetTimeout = global.setTimeout;
  const classes = new Set();
  const intervalCallbacks = [];
  const moves = [];
  let closeCalls = 0;
  let request = {
    requestId: "initial",
    requestedAt: new Date().toISOString(),
    screenX: 40,
    screenY: 50,
  };

  context.after(() => {
    global.window = originalWindow;
    global.document = originalDocument;
    global.screen = originalScreen;
    global.setInterval = originalSetInterval;
    global.setTimeout = originalSetTimeout;
  });
  global.window = {
    outerWidth: 520,
    outerHeight: 640,
    resizeTo() {},
    moveTo(x, y) { moves.push([x, y]); },
    focus() {},
  };
  global.document = {
    body: {
      classList: {
        add(name) { classes.add(name); },
        remove(name) { classes.delete(name); },
      },
    },
  };
  global.screen = { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1080 };
  global.setInterval = (listener) => { intervalCallbacks.push(listener); return 1; };
  global.setTimeout = (listener) => { listener(); return 1; };

  const lifecycle = lifecycleModule.create({
    node: {
      fs: { readFileSync: () => JSON.stringify(request) },
      path: path.win32,
      os: { homedir: () => "C:/Users/Test" },
    },
    search: { value: "old query" },
    render() {},
    focus() {},
    loadCatalog() {},
    close() { closeCalls += 1; },
    resetSelection() {},
    resetQuery() {},
  });
  lifecycle.start();
  lifecycle.conceal();
  request = {
    requestId: "next",
    requestedAt: new Date().toISOString(),
    screenX: 100,
    screenY: 120,
  };

  intervalCallbacks[0]();

  assert.equal(closeCalls, 0, "conceal must keep the CEP document alive for the next shortcut");
  assert.deepEqual(moves.at(-2), [-32000, -32000]);
  assert.deepEqual(moves.at(-1), [112, 132]);
  assert.equal(classes.has("is-concealed"), false);
});

test("modeless extension routes to the built-in effect-only palette", () => {
  const manifest = read("CSXS/manifest.xml");
  const html = read("client/premiere-preset-palette.html");
  const palette = read("client/premiere-preset-palette.js");
  const lifecycle = read("client/premiere-preset-palette-lifecycle.js");

  assert.match(
    manifest,
    /Extension Id="com\.dnal\.premiereagent\.effectPalette"[\s\S]*?<MainPath>\.\/client\/premiere-preset-palette\.html<\/MainPath>[\s\S]*?<AutoVisible>false<\/AutoVisible>/,
  );
  const extensionBlock = manifest.match(/<Extension Id="com\.dnal\.premiereagent\.effectPalette">([\s\S]*?)<\/Extension>/)[1];
  assert.match(extensionBlock, /<ScriptPath>\.\/host\/preset-bootstrap\.jsx<\/ScriptPath>/);
  assert.match(extensionBlock, /--disable-features=TSFImeSupport/);
  assert.doesNotMatch(extensionBlock, /host\/index\.jsx/);
  assert.match(html, /id="presetPaletteSearch" type="text" inputmode="search"/);
  assert.match(html, /id="presetPaletteSearch"[^>]*role="combobox"[^>]*aria-label="Premiere 기본 효과 이름 검색"[^>]*aria-expanded="true"/);
  assert.match(html, /id="presetPaletteList"[^>]*role="listbox"/);
  assert.doesNotMatch(html, /premiere-preset-(?:xml|source|catalog|parser|engine)\.js/);
  assert.match(html, /premiere-preset-palette\.js/);
  assert.doesNotMatch(html, /effect-palette\.js|effectPaletteFavoriteFilter|effectPaletteApplySelectedButton/);
  assert.match(lifecycle, /classList\.remove\("is-concealed"\);\s*try \{ window\.focus\(\); \}/);
  assert.match(lifecycle, /window\.moveTo\(HIDDEN_POSITION, HIDDEN_POSITION\)/);
  assert.doesNotMatch(palette, /closeExtension/);
});

test("palette loads lazily, preserves IME, and exposes only the built-in effect host path", () => {
  const palette = read("client/premiere-preset-palette.js");
  const view = read("client/premiere-preset-palette-view.js");
  const host = read("client/premiere-preset-palette-host.js");
  const lifecycle = read("client/premiere-preset-palette-lifecycle.js");

  assert.doesNotMatch(palette.match(/DOMContentLoaded[\s\S]*?\n  \}\);/)[0], /loadCatalog\(\)/);
  assert.match(lifecycle, /function revealPalette[\s\S]*loadCatalog/);
  assert.match(lifecycle, /function concealPalette/);
  assert.match(lifecycle, /freshOpenRequest[\s\S]*revealPalette\(request\)/);
  assert.match(palette, /compositionstart/);
  assert.match(palette, /compositionend/);
  assert.match(palette, /event\.isComposing|state\.composing/);
  assert.match(view, /removeAttribute\("aria-activedescendant"\)/);
  assert.match(view, /createElement\(tag\)/);
  assert.match(view, /row\.tabIndex = -1/);
  assert.match(palette, /ArrowDown/);
  assert.match(palette, /ArrowUp/);
  assert.match(palette, /Enter/);
  assert.match(palette, /Escape/);
  assert.match(palette, /paletteRuntime\.apply/);
  assert.doesNotMatch(palette, /buildApplyScript/);
  assert.doesNotMatch(palette, /createPersonalService|loadPersonal|applyPreset/);
  assert.match(host, /preset-built-in-effects\.jsx/);
  assert.doesNotMatch(palette, /closeExtension/);
  assert.doesNotMatch(
    palette + host,
    /host[\\/]index\.jsx|PremiereAgent\.|importPremierePresetPath/
  );
});

test("palette runtime loads only built-in effects and never invokes the personal preset loader", async () => {
  const runtimeModule = require("../client/premiere-preset-palette-runtime");
  let personalLoadCalls = 0;
  const runtime = runtimeModule.create({
    normalizeItem: (item) => ({ ...item, identityKey: item.identityKey || item.id || item.treeId }),
    loadPersonal: async () => { personalLoadCalls += 1; return [{ treeId: "preset-1", name: "My Move", itemType: "preset", mediaType: "video" }]; },
    listBuiltIns: async () => ({ status: "confirmed", items: [
      { id: "video.crop", name: "Crop", itemType: "effect", mediaType: "video" },
      { id: "audio.reverb", name: "Studio Reverb", itemType: "effect", mediaType: "audio" },
      { id: "video.dissolve", name: "Cross Dissolve", itemType: "transition", mediaType: "video" },
      { treeId: "preset-from-host", name: "Host Preset", itemType: "preset", mediaType: "video" },
    ] }),
  });

  const result = await runtime.load();
  assert.deepEqual(result.items.map((item) => item.name), ["Crop", "Studio Reverb"]);
  assert.equal(personalLoadCalls, 0);
  assert.deepEqual(result.errors, []);
});

test("palette runtime applies built-in effects and rejects presets before any preset engine call", async () => {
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
  await assert.rejects(
    runtime.apply({ treeId: "tree-7", itemType: "preset" }),
    /기본 효과만 적용할 수 있습니다/,
  );
  assert.deepEqual(calls, [["effect", "video.crop"]]);
});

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
  assert.ok(scripts.every((source) => !/host[\\/]index\.jsx|PremiereAgent\./.test(source)));
});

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

test("palette runtime stays empty instead of falling back to personal presets when built-in enumeration fails", async () => {
  const runtimeModule = require("../client/premiere-preset-palette-runtime");
  let personalLoadCalls = 0;
  const runtime = runtimeModule.create({
    normalizeItem: (item) => item,
    loadPersonal: async () => { personalLoadCalls += 1; return [{ treeId: "preset-1", name: "My Move", itemType: "preset" }]; },
    listBuiltIns: async () => { throw new Error("QE catalog unavailable"); },
  });

  const result = await runtime.load();
  assert.deepEqual(result.items, []);
  assert.equal(personalLoadCalls, 0);
  assert.deepEqual(result.errors, ["built-in effects: QE catalog unavailable"]);
});

test("palette worker lists and reconstructs the selected preset from one cached document", () => {
  const worker = require("../client/premiere-preset-worker");
  const presetPath = path.join(root, "tests", "fixtures", "preset-application", "personal-video-presets.prfpset");
  const text = fs.readFileSync(presetPath, "utf8");

  const items = worker.execute({ type: "catalog", text, presetPath });
  const preset = worker.execute({ type: "parse", treeId: "tree-transform" });

  assert.equal(items.length, 3);
  assert.equal(preset.name, "Move Smooth");
  assert.equal(preset.filters[0].parameters[1].keyframes.length, 2);
});

test("hotkey helper is foreground scoped and releases with its CEP owner", () => {
  const hotkeyPs = read("client/premiere-preset-hotkey.ps1");

  assert.match(hotkeyPs, /GetForegroundWindow/);
  assert.match(hotkeyPs, /GetWindowThreadProcessId/);
  assert.match(hotkeyPs, /ParentPid/);
  assert.match(hotkeyPs, /Get-Process -Id \$ParentPid/);
  assert.match(hotkeyPs, /VK_SPACE/);
  assert.match(hotkeyPs, /VK_CONTROL/);
});

test("packaged PowerShell hotkey compiles and registers without a visible window", async (context) => {
  if (process.platform !== "win32") { context.skip("Windows-only helper"); return; }
  const scriptPath = path.join(root, "client", "premiere-preset-hotkey.ps1");
  const child = childProcess.spawn("powershell.exe", [
    "-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
    "-File", scriptPath, "-ParentPid", String(process.pid), "-ProbeOnly",
  ], { windowsHide: true });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += String(chunk); });
  child.stderr.on("data", (chunk) => { stderr += String(chunk); });
  const exitCode = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error("hotkey probe timed out")); }, 10000);
    child.on("exit", (code) => { clearTimeout(timer); resolve(code); });
  });

  assert.equal(exitCode, 0, stderr);
  assert.match(stdout, /"type":"ready"/);
});
