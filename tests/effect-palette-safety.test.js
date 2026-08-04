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
      if (selector.includes("[data-effect-index]") && current.getAttribute("data-effect-index") !== null) return current;
      current = current.parentNode;
    }
    return null;
  }
}

function createPaletteHarness({ search = "?popup=1", effects, applyResult } = {}) {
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
  const bridge = {
    hostJsonCall(name) {
      calls.push(name);
      if (name === "listPremiereEffects") return JSON.stringify({ ok: true, data: { effects: currentEffects } });
      if (name === "previewPremiereEffectTargets") return JSON.stringify({ ok: true, data: { selectedCount: 0, targets: [] } });
      if (name === "applyPremiereEffectToSelection") return JSON.stringify(applyResult || { ok: true, data: { applied: 1 } });
      throw new Error("unexpected host call: " + name);
    }
  };
  let closeCalls = 0;
  const window = {
    location: { search },
    parent: { TFAgentEffectPaletteBridge: bridge },
    opener: null,
    addEventListener() {},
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

function flush() {
  return new Promise((resolve) => setImmediate(resolve));
}

test("Given localized duplicate names, When each stable ID is selected, Then both effects remain separate", async () => {
  const harness = createPaletteHarness({ effects: [
    { id: "blur.en", name: "Blur", category: "Localized", effectType: "video", applySupported: true },
    { id: "blur.ko", name: "Blur", category: "Localized", effectType: "video", applySupported: true }
  ] });
  await flush();
  const list = harness.elements.effectPaletteList;
  const firstBadge = list.children[0].children[0];
  list.dispatch("click", { target: firstBadge });
  const secondBadge = list.children[1].children[0];
  list.dispatch("click", { target: secondBadge });
  assert.equal(list.children[0].getAttribute("aria-selected"), "true");
  assert.equal(list.children[1].getAttribute("aria-selected"), "true");
});

test("Given an unsupported preset, When apply controls and batch selection are used, Then no apply call is attempted", async () => {
  const harness = createPaletteHarness({ effects: [
    { id: "preset.unverified", itemType: "preset", name: "Film Look", category: "Presets", applySupported: false }
  ] });
  await flush();
  const list = harness.elements.effectPaletteList;
  const row = list.children[0];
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
  const harness = createPaletteHarness({ search: "?tab=1", effects: [
    { id: "tab.effect", name: "Initial", category: "Video", applySupported: true }
  ] });
  await flush();
  assert.equal(harness.document.documentElement.getAttribute("data-effect-palette-mode"), "tab");
  assert.equal(harness.elements.effectPaletteCloseButton.hidden, true);
  assert.equal(harness.elements.effectPaletteCloseAfterApply.parentNode.hidden, true);
  harness.elements.effectPaletteList.dispatch("click", { target: harness.elements.effectPaletteList.children[0].children[2] });
  await flush();
  assert.equal(harness.closeCalls, 0);
  assert.equal(harness.elements.effectPaletteList.children.length, 1);
  harness.setEffects([{ id: "tab.effect", name: "Refreshed", category: "Video", applySupported: true }]);
  await harness.window.TFAgentEffectPaletteFrame.refreshEffects();
  assert.equal(harness.elements.effectPaletteList.children[0].children[1].children[0].textContent, "Refreshed");
});
