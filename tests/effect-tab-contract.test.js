const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const readClient = (name) => fs.readFileSync(path.join(repoRoot, "client", name), "utf8");

test("Effects navigation is absent from the visible panel", () => {
  const html = readClient("index.html");
  const sidebarStart = html.indexOf('<div class="tool-sidebar-scroll">');
  const sidebarEnd = html.indexOf("</div>", sidebarStart);
  const sidebar = sidebarStart >= 0 && sidebarEnd > sidebarStart ? html.slice(sidebarStart, sidebarEnd) : "";

  assert.doesNotMatch(sidebar, /id="effectToolButton"/, "Effects tab must not exist in the sidebar DOM");
  assert.doesNotMatch(html, /id="effectDetail"/, "disabled Effects detail must not exist in the main panel DOM");
  assert.doesNotMatch(html, /id="effectTabFrame"/, "disabled Effects iframe must not exist in the main panel DOM");
  assert.match(sidebar, /id="mediaToolButton"[\s\S]*id="pasteToolButton"/, "Paste must remain after the last visible media tool");
});

test("Disabled Effects feature adds no eager palette runtime or global listeners", () => {
  const html = readClient("index.html");
  const js = readClient("index.js");
  const css = readClient("styles.css");

  assert.doesNotMatch(html, /effect-palette\.html/, "disabled Effects palette must not have an eager document source");
  assert.doesNotMatch(html, /effectPaletteHostOverlay/, "hidden Effects overlay must not instantiate an eager iframe");
  assert.doesNotMatch(js, /effectQuick|EffectQuick|EFFECT_QUICK_/, "Effects quick-palette runtime must not be parsed by the main panel");
  assert.doesNotMatch(js, /effectToolButton|effectDetail|effectTabFrame|openEffectWorkflow|installEffectPaletteBridge/);
  assert.doesNotMatch(css, /effect-palette-host|effect-detail|effect-tab-shell|effectTabFrame/);
});

test("Standalone Effects palette remains isolated for a future explicit re-enable", () => {
  const html = readClient("effect-palette.html");
  const js = readClient("effect-palette.js");

  assert.match(html, /<script defer src="\.\/effect-palette\.js"><\/script>/);
  assert.match(js, /hostJsonCall\("listPremiereEffects"/);
  assert.match(js, /hostJsonCall\("previewPremiereEffectTargets"/);
  assert.match(js, /hostJsonCall\("applyPremiereEffectToSelection"/);
});

test("Effects navigation copy remains available in every supported locale", () => {
  const i18n = readClient("i18n.js");

  ["title", "subtitle", "description"].forEach((suffix) => {
    const key = `"nav.effect.${suffix}"`;
    assert.equal((i18n.match(new RegExp(key, "g")) || []).length, 3, `${key} should be defined for ko/en/ja`);
  });
});
