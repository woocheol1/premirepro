const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const paletteSource = fs.readFileSync(path.join(root, "client", "effect-palette.js"), "utf8");

class FakeElement {
  constructor(tagName, id = "") {
    this.tagName = tagName.toUpperCase();
    this.id = id;
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.listeners = {};
    this.className = "";
    this.textContent = "";
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.hidden = false;
    this.firstChild = null;
    this.classList = {
      toggle: (name, enabled) => {
        const names = new Set(this.className.split(/\s+/).filter(Boolean));
        if (enabled) names.add(name); else names.delete(name);
        this.className = Array.from(names).join(" ");
      }
    };
  }

  addEventListener(name, handler) {
    (this.listeners[name] || (this.listeners[name] = [])).push(handler);
  }

  dispatch(name, event = {}) {
    const payload = Object.assign({ target: this, preventDefault() {}, stopPropagation() {} }, event);
    for (const handler of this.listeners[name] || []) handler(payload);
  }

  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] || null; }
  appendChild(child) { child.parentNode = this; this.children.push(child); this.firstChild = this.children[0] || null; return child; }
  removeChild(child) { this.children = this.children.filter((item) => item !== child); this.firstChild = this.children[0] || null; child.parentNode = null; return child; }
  focus() {}
  select() {}

  closest(selector) {
    let current = this;
    while (current) {
      if (selector.includes("[data-apply-index]") && current.getAttribute("data-apply-index") !== null) return current;
      if (selector.includes("[data-select-index]") && current.getAttribute("data-select-index") !== null) return current;
      if (selector.includes("[data-favorite-index]") && current.getAttribute("data-favorite-index") !== null) return current;
      if (selector.includes("[data-effect-root]") && current.getAttribute("data-effect-root") !== null) return current;
      if (selector.includes("[data-effect-folder]") && current.getAttribute("data-effect-folder") !== null) return current;
      if (selector.includes("[data-effect-index]") && current.getAttribute("data-effect-index") !== null) return current;
      current = current.parentNode;
    }
    return null;
  }
}

function createPaletteHarness({ search = "?popup=1", query = "", effects, applyResult, previewResults } = {}) {
  const ids = [
    "effectPaletteSearch", "effectPaletteList", "effectPaletteStatus", "effectPaletteEmpty",
    "effectPaletteFavoriteFilter", "effectPaletteSelectionStatus", "effectPaletteApplySelectedButton",
    "effectPaletteClearSelectionButton", "effectPaletteTargetStatus", "effectPaletteApiStatus",
    "effectPaletteRefreshTargetsButton", "effectPaletteApplyLog", "effectPaletteCloseAfterApply",
    "effectPaletteCloseButton"
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, new FakeElement("div", id)]));
  elements.effectPaletteSearch.tagName = "INPUT";
  elements.effectPaletteList.tagName = "DIV";
  elements.effectPaletteCloseAfterApply.tagName = "INPUT";
  elements.effectPaletteFavoriteFilter.tagName = "BUTTON";
  elements.effectPaletteApplySelectedButton.tagName = "BUTTON";
  elements.effectPaletteClearSelectionButton.tagName = "BUTTON";
  elements.effectPaletteRefreshTargetsButton.tagName = "BUTTON";
  elements.effectPaletteCloseButton.tagName = "BUTTON";
  elements.effectPaletteSearch.value = query;
  elements.effectPaletteCloseAfterApply.parentNode = new FakeElement("label", "effectPaletteCloseAfterApplyControl");
  elements.effectPaletteCloseAfterApply.parentNode.appendChild(elements.effectPaletteCloseAfterApply);
  const document = {
    documentElement: new FakeElement("html"),
    listeners: {},
    addEventListener(name, handler) { (this.listeners[name] || (this.listeners[name] = [])).push(handler); },
    getElementById(id) { return elements[id] || null; },
    createElement(tagName) { return new FakeElement(tagName); },
    createTextNode(text) { const node = new FakeElement("span"); node.textContent = String(text); return node; }
  };
  const storage = new Map();
  const calls = [];
  let currentEffects = effects || [];
  let previewCallIndex = 0;
  const bridge = {
    hostJsonCall(name) {
      calls.push(name);
      if (name === "listPremiereEffects") return JSON.stringify({ ok: true, data: { effects: currentEffects } });
      if (name === "previewPremiereEffectTargets") {
        const configured = previewResults && previewResults.length
          ? previewResults[Math.min(previewCallIndex, previewResults.length - 1)]
          : { ok: true, data: { effectType: "video", selectedCount: 1, targets: [{ clipName: "Selected Clip" }] } };
        previewCallIndex += 1;
        return JSON.stringify(configured);
      }
      if (name === "applyPremiereEffectToSelection") return JSON.stringify(applyResult || { ok: true, data: { applied: 1 } });
      throw new Error("unexpected host call: " + name);
    }
  };
  let closeCalls = 0;
  const window = {
    location: { search },
    parent: { TFAgentEffectPaletteBridge: bridge },
    opener: null,
    listeners: {},
    addEventListener(name, handler) { (this.listeners[name] || (this.listeners[name] = [])).push(handler); },
    dispatch(name, event = {}) { for (const handler of this.listeners[name] || []) handler(event); },
    focus() {},
    close() { closeCalls += 1; },
    resizeTo() {},
    moveTo() {}
  };
  const sandbox = {
    window,
    document,
    localStorage: { getItem(key) { return storage.has(key) ? storage.get(key) : null; }, setItem(key, value) { storage.set(key, String(value)); } },
    setTimeout(callback) { callback(); return 1; },
    clearTimeout() {},
    setInterval() { return 1; },
    clearInterval() {},
    Promise,
    JSON,
    Date,
    Number,
    String,
    Math,
    isNaN,
    console
  };
  vm.runInNewContext(paletteSource, sandbox, { filename: "client/effect-palette.js" });
  for (const handler of document.listeners.DOMContentLoaded || []) handler();
  return {
    elements,
    document,
    window,
    calls,
    get closeCalls() { return closeCalls; },
    setEffects(next) { currentEffects = next; }
  };
}

function findElements(rootElement, attributeName) {
  const found = [];
  const visit = (element) => {
    if (element.getAttribute && element.getAttribute(attributeName) !== null) found.push(element);
    for (const child of element.children || []) visit(child);
  };
  visit(rootElement);
  return found;
}

function flush() {
  return new Promise((resolve) => setImmediate(resolve));
}

test("Given localized duplicate names, When each stable ID is selected, Then both effects remain separate", async () => {
  const harness = createPaletteHarness({ query: "Blur", effects: [
    { id: "blur.en", name: "Blur", category: "Localized", effectType: "video", applySupported: true },
    { id: "blur.ko", name: "Blur", category: "Localized", effectType: "video", applySupported: true }
  ] });
  await flush();
  const list = harness.elements.effectPaletteList;
  let rows = findElements(list, "data-effect-index");
  const firstBadge = rows[0].children[0];
  list.dispatch("click", { target: firstBadge });
  rows = findElements(list, "data-effect-index");
  const secondBadge = rows[1].children[0];
  list.dispatch("click", { target: secondBadge });
  rows = findElements(list, "data-effect-index");
  assert.equal(rows[0].getAttribute("aria-selected"), "true");
  assert.equal(rows[1].getAttribute("aria-selected"), "true");
});

test("Given a localized Premiere label, When an English descriptor is searched, Then the runtime row remains discoverable", async () => {
  const harness = createPaletteHarness({ effects: [
    { id: "qe.getVideoEffectList#91", name: "Lumetri 색상", category: "Effect", effectType: "video", applySupported: true },
    { id: "qe.getVideoEffectList#92", name: "가우시안 흐림", category: "Effect", effectType: "video", applySupported: true }
  ] });
  await flush();

  harness.elements.effectPaletteSearch.value = "  Lumetri Color  ";
  harness.elements.effectPaletteSearch.dispatch("input");

  const rows = findElements(harness.elements.effectPaletteList, "data-effect-index");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].children[1].children[0].textContent, "Lumetri 색상");
});

test("Given an unsupported preset, When apply controls and batch selection are used, Then no apply call is attempted", async () => {
  const harness = createPaletteHarness({ query: "Film", effects: [
    { id: "preset.unverified", itemType: "preset", name: "Film Look", category: "Presets", applySupported: false }
  ] });
  await flush();
  const list = harness.elements.effectPaletteList;
  const row = findElements(list, "data-effect-index")[0];
  const applyButton = row.children[2];
  assert.equal(applyButton.disabled, true);
  list.dispatch("click", { target: applyButton });
  list.dispatch("click", { target: row.children[0] });
  assert.equal(harness.elements.effectPaletteApplySelectedButton.disabled, true);
  harness.elements.effectPaletteApplySelectedButton.dispatch("click");
  await flush();
  assert.equal(harness.calls.filter((name) => name === "applyPremiereEffectToSelection").length, 0);
});

test("Given tab=1, When the parent refreshes and an effect is applied, Then the tab stays visible and refreshable", async () => {
  const harness = createPaletteHarness({ search: "?tab=1", query: "effect", effects: [
    { id: "tab.effect", name: "Initial", category: "Video", applySupported: true }
  ] });
  await flush();
  assert.equal(harness.document.documentElement.getAttribute("data-effect-palette-mode"), "tab");
  assert.equal(harness.elements.effectPaletteCloseButton.hidden, true);
  assert.equal(harness.elements.effectPaletteCloseAfterApply.parentNode.hidden, true);
  harness.elements.effectPaletteList.dispatch("click", { target: findElements(harness.elements.effectPaletteList, "data-apply-index")[0] });
  await flush();
  assert.equal(harness.closeCalls, 0);
  assert.equal(findElements(harness.elements.effectPaletteList, "data-effect-index").length, 1);
  harness.setEffects([{ id: "tab.effect", name: "Refreshed", category: "Video", applySupported: true }]);
  await harness.window.TFAgentEffectPaletteFrame.refreshEffects();
  assert.equal(findElements(harness.elements.effectPaletteList, "data-effect-index")[0].children[1].children[0].textContent, "Refreshed");
  assert.equal(harness.calls.filter((name) => name === "previewPremiereEffectTargets").length, 3);
});

test("Given one successful and one skipped clip target, When one effect is applied, Then partial completion and the host warning are visible", async () => {
  const harness = createPaletteHarness({
    search: "?tab=1",
    query: "Partial",
    effects: [{ id: "partial.effect", name: "Partial Effect", category: "Video", applySupported: true }],
    applyResult: {
      ok: true,
      data: {
        applied: 1,
        skipped: 1,
        warnings: ["Clip B: matching QE video clip was not found."]
      }
    }
  });
  await flush();

  harness.elements.effectPaletteList.dispatch("click", { target: findElements(harness.elements.effectPaletteList, "data-apply-index")[0] });
  await flush();

  assert.match(harness.elements.effectPaletteStatus.textContent, /partially applied/i);
  assert.match(harness.elements.effectPaletteStatus.textContent, /1 clip target skipped/i);
  assert.match(harness.elements.effectPaletteStatus.className, /error-text/);
  assert.match(harness.elements.effectPaletteApplyLog.children[0].children[0].children[0].textContent, /Partial Effect/);
  assert.match(harness.elements.effectPaletteApplyLog.children[0].children[0].children[1].textContent, /Clip B/);
});

test("Given a selected effect with a mixed target outcome, When batch apply runs, Then skipped targets remain visible in the batch summary and log", async () => {
  const harness = createPaletteHarness({
    search: "?tab=1",
    query: "Partial",
    effects: [{ id: "partial.batch", name: "Partial Batch", category: "Video", applySupported: true }],
    applyResult: {
      ok: true,
      data: {
        applied: 1,
        skipped: 1,
        warnings: ["Clip B: matching QE video clip was not found."]
      }
    }
  });
  await flush();
  const row = findElements(harness.elements.effectPaletteList, "data-effect-index")[0];
  harness.elements.effectPaletteList.dispatch("click", { target: row.children[0] });

  harness.elements.effectPaletteApplySelectedButton.dispatch("click");
  await flush();

  assert.match(harness.elements.effectPaletteStatus.textContent, /1 clip target skipped/i);
  assert.match(harness.elements.effectPaletteStatus.className, /error-text/);
  assert.match(harness.elements.effectPaletteApplyLog.children[0].children[0].children[0].textContent, /1 clip target skipped/i);
  assert.match(harness.elements.effectPaletteApplyLog.children[1].children[0].children[0].textContent, /partially applied/i);
  assert.match(harness.elements.effectPaletteApplyLog.children[1].children[0].children[1].textContent, /Clip B/);
});

test("Given keyboard focus on palette controls, When Tab or Enter is pressed, Then native control navigation is not hijacked", async () => {
  const harness = createPaletteHarness({ effects: [
    { id: "keyboard.effect", name: "Keyboard Effect", category: "Video", applySupported: true }
  ] });
  await flush();
  const keydown = harness.document.listeners.keydown[0];
  let prevented = 0;

  keydown({
    key: "Tab",
    target: harness.elements.effectPaletteFavoriteFilter,
    preventDefault() { prevented += 1; }
  });
  keydown({
    key: "Enter",
    target: harness.elements.effectPaletteRefreshTargetsButton,
    preventDefault() { prevented += 1; }
  });
  await flush();

  assert.equal(prevented, 0);
  assert.equal(harness.calls.filter((name) => name === "applyPremiereEffectToSelection").length, 0);
});

test("Given a narrow tab iframe, When the palette CSS is applied, Then core controls and status text can fit without horizontal clipping", () => {
  const paletteCss = fs.readFileSync(path.join(root, "client", "effect-palette.css"), "utf8");

  assert.match(paletteCss, /html\[data-effect-palette-mode="tab"\]\s*\.effect-palette-window\s*\{[\s\S]*?min-width:\s*0[;\s][\s\S]*?min-height:\s*0[;\s]/);
  assert.match(paletteCss, /@media\s*\(max-width:\s*620px\)[\s\S]*?html\[data-effect-palette-mode="tab"\][\s\S]*?\.effect-row[\s\S]*?grid-template-columns:\s*28px\s+minmax\(0,\s*1fr\)\s+auto/);
  assert.match(paletteCss, /html\[data-effect-palette-mode="tab"\][\s\S]*?\.favorite-toggle[\s\S]*?display:\s*none/);
  assert.match(paletteCss, /html\[data-effect-palette-mode="tab"\][\s\S]*?\.palette-toolbar p[\s\S]*?overflow-wrap:\s*anywhere/);
  assert.match(paletteCss, /html\[data-effect-palette-mode="tab"\][\s\S]*?\.palette-apply-log[\s\S]*?overflow-wrap:\s*anywhere/);
});

test("Given a long effect name, When the catalog is scrollable, Then rows grow with wrapped content instead of overlapping", () => {
  const css = fs.readFileSync(path.join(root, "client", "effect-palette.css"), "utf8");

  assert.match(css, /\.effect-list\s*\{[\s\S]*display:\s*flex;[\s\S]*flex-direction:\s*column;/);
  assert.match(css, /\.effect-row\s*\{[\s\S]*flex:\s*0 0 auto;/);
  assert.match(css, /html\[data-effect-palette-mode="tab"\][\s\S]*\.effect-copy strong,[\s\S]*overflow-wrap:\s*anywhere;/);
});

test("Given effects from multiple host folders, When the palette first loads without a search, Then it renders collapsed folder summaries instead of every effect row", async () => {
  const harness = createPaletteHarness({ effects: [
    { id: "video.blur", name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", applySupported: true },
    { id: "video.crop", name: "Crop", category: "Transform", effectType: "video", applySupported: true },
    { id: "audio.pitch", name: "Pitch Shifter", category: "Pitch", effectType: "audio", applySupported: true },
    { id: "preset.look", name: "Film Look", category: "Looks", effectType: "video", itemType: "preset", applySupported: false }
  ] });
  await flush();

  const roots = findElements(harness.elements.effectPaletteList, "data-effect-root");
  const rows = findElements(harness.elements.effectPaletteList, "data-effect-index");
  assert.equal(roots.length, 3);
  assert.equal(rows.length, 0);
  assert.deepEqual(roots.map((root) => root.getAttribute("aria-expanded")), ["false", "false", "false"]);
});

test("Given an exact Premiere preset folder path, When folders are expanded, Then nested disclosures preserve that path and effect items share a dense grid", async () => {
  const harness = createPaletteHarness({ effects: [
    {
      id: "preset.zoom-in",
      name: "01_Zoom In",
      category: "Essential Motion 3.0",
      categoryPath: ["01.메인", "Essential Motion 3.0"],
      effectType: "video",
      itemType: "preset",
      applySupported: false
    },
    {
      id: "preset.zoom-out",
      name: "02_Zoom Out",
      category: "Essential Motion 3.0",
      categoryPath: ["01.메인", "Essential Motion 3.0"],
      effectType: "video",
      itemType: "preset",
      applySupported: false
    }
  ] });
  await flush();

  const list = harness.elements.effectPaletteList;
  list.dispatch("click", { target: findElements(list, "data-effect-root")[0] });
  let folders = findElements(list, "data-effect-folder");
  assert.equal(folders.length, 1);
  assert.equal(folders[0].children[1].textContent, "01.메인");
  assert.equal(folders[0].getAttribute("aria-level"), "2");

  list.dispatch("click", { target: folders[0] });
  folders = findElements(list, "data-effect-folder");
  const nested = folders.find((folder) => folder.getAttribute("aria-level") === "3");
  assert.ok(nested, "nested Premiere preset folder is missing");
  assert.equal(nested.children[1].textContent, "Essential Motion 3.0");

  list.dispatch("click", { target: nested });
  const rows = findElements(list, "data-effect-index");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].getAttribute("aria-level"), "4");
  assert.match(rows[0].parentNode.className, /effect-item-grid/);
  assert.equal(rows[0].parentNode, rows[1].parentNode);
});

test("Given a wider effects panel, When a folder is open, Then compact effect cards auto-fill multiple columns", () => {
  const css = fs.readFileSync(path.join(root, "client", "effect-palette.css"), "utf8");

  assert.match(css, /\.effect-item-grid\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(180px,\s*1fr\)\)/);
  assert.match(css, /@media\s*\(max-width:\s*620px\)[\s\S]*?\.effect-item-grid\s*\{[\s\S]*?minmax\(132px,\s*1fr\)/);
  assert.match(css, /\.effect-row\s*\{[\s\S]*?min-height:\s*38px/);
});

test("Given the timeline selection changes after the initial preview, When Apply is pressed, Then the palette rechecks the selected target before mutating Premiere", async () => {
  const harness = createPaletteHarness({
    query: "Crop",
    effects: [{ id: "video.crop", name: "Crop", category: "Transform", effectType: "video", applySupported: true }],
    previewResults: [
      { ok: true, data: { effectType: "video", selectedCount: 0, targets: [] } },
      { ok: true, data: { effectType: "video", selectedCount: 1, targets: [{ clipName: "Selected Clip" }] } }
    ]
  });
  await flush();

  const applyButton = findElements(harness.elements.effectPaletteList, "data-apply-index")[0];
  harness.elements.effectPaletteList.dispatch("click", { target: applyButton });
  await flush();

  const previewCall = harness.calls.lastIndexOf("previewPremiereEffectTargets");
  const applyCall = harness.calls.lastIndexOf("applyPremiereEffectToSelection");
  assert.equal(harness.calls.filter((name) => name === "previewPremiereEffectTargets").length, 2);
  assert.ok(previewCall > -1 && previewCall < applyCall);
  assert.equal(harness.calls.filter((name) => name === "applyPremiereEffectToSelection").length, 1);
});

test("Given the timeline selection changes outside CEP, When focus returns to the palette, Then the target status refreshes without a manual button click", async () => {
  const harness = createPaletteHarness({
    query: "Crop",
    effects: [{ id: "video.crop", name: "Crop", category: "Transform", effectType: "video", applySupported: true }],
    previewResults: [
      { ok: true, data: { effectType: "video", selectedCount: 0, targets: [] } },
      { ok: true, data: { effectType: "video", selectedCount: 1, targets: [{ clipName: "Timeline Clip" }] } }
    ]
  });
  await flush();

  harness.window.dispatch("focus");
  await flush();

  assert.equal(harness.calls.filter((name) => name === "previewPremiereEffectTargets").length, 2);
  assert.match(harness.elements.effectPaletteTargetStatus.textContent, /비디오 클립 1개 선택됨/);
  assert.match(harness.elements.effectPaletteTargetStatus.textContent, /Timeline Clip/);
});

test("Given a collapsed host category, When it is expanded and Apply is pressed, Then the selected runtime effect reaches the Premiere bridge", async () => {
  const harness = createPaletteHarness({ effects: [
    { id: "video.crop", name: "Crop", category: "Transform", effectType: "video", applySupported: true }
  ] });
  await flush();

  const rootButton = findElements(harness.elements.effectPaletteList, "data-effect-root")[0];
  harness.elements.effectPaletteList.dispatch("click", { target: rootButton });
  const folderButton = findElements(harness.elements.effectPaletteList, "data-effect-folder")[0];
  harness.elements.effectPaletteList.dispatch("click", { target: folderButton });
  const applyButton = findElements(harness.elements.effectPaletteList, "data-apply-index")[0];
  harness.elements.effectPaletteList.dispatch("click", { target: applyButton });
  await flush();

  assert.equal(harness.calls.filter((name) => name === "applyPremiereEffectToSelection").length, 1);
});
