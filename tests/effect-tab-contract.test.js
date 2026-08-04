const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const readClient = (name) => fs.readFileSync(path.join(repoRoot, "client", name), "utf8");

test("Effects navigation is immediately above Paste", () => {
  // Given: the rendered sidebar source and its ordered tool actions.
  const html = readClient("index.html");
  const sidebarStart = html.indexOf('<div class="tool-sidebar-scroll">');
  const sidebarEnd = html.indexOf("</div>", sidebarStart);
  const sidebar = sidebarStart >= 0 && sidebarEnd > sidebarStart ? html.slice(sidebarStart, sidebarEnd) : "";
  const effectIndex = sidebar.indexOf('id="effectToolButton"');
  const pasteIndex = sidebar.indexOf('id="pasteToolButton"');
  const between = effectIndex >= 0 && pasteIndex > effectIndex ? sidebar.slice(effectIndex, pasteIndex) : "";

  // When: the sidebar order is inspected.
  // Then: Effects is a real navigation action directly before the Paste action.
  assert.ok(effectIndex >= 0, "Effects navigation tab is missing");
  assert.ok(pasteIndex > effectIndex, "Effects navigation must precede Paste");
  assert.doesNotMatch(between, /id="(?!effectToolButton|pasteToolButton)[^"]*ToolButton"/, "no tool tab may sit between Effects and Paste");
});

test("Effects detail iframe loads lazily once and refreshes on reopen", () => {
  // Given: the panel shell and controller source.
  const html = readClient("index.html");
  const js = readClient("index.js");
  const detailStart = html.indexOf('id="effectDetail"');
  const detailEnd = html.indexOf("</div>", detailStart);
  const detail = detailStart >= 0 && detailEnd > detailStart ? html.slice(detailStart, detailEnd) : "";

  // When: lazy-frame and reopen behavior are inspected.
  // Then: the iframe starts without an eager src, gets the embedded tab URL once, and exposes refreshEffects.
  assert.match(detail, /id="effectTabFrame"/);
  assert.match(detail, /data-src="\.\/effect-palette\.html\?embedded=1&tab=1"/);
  assert.doesNotMatch(detail, /id="effectTabFrame"[^>]*\ssrc=/, "Effects iframe must not eagerly load the palette");
  assert.match(js, /function openEffectWorkflow\(\)/);
  assert.match(js, /effectTabFrame/);
  assert.match(js, /setAttribute\("src",\s*"\.\/effect-palette\.html\?embedded=1&tab=1"\)/);
  assert.match(js, /TFAgentEffectPaletteFrame[\s\S]*?refreshEffects/);
});

test("Effects navigation wires the active button and detail shell", () => {
  // Given: the panel cache, event wiring, and detail activation controller.
  const html = readClient("index.html");
  const js = readClient("index.js");

  // When: the Effects navigation contract is inspected.
  // Then: the tab, detail, and iframe are cached and the existing tool shell activates them together.
  assert.match(html, /id="effectToolButton"[^>]*data-i18n-nav-title="nav\.effect\.title"[^>]*data-i18n-nav-subtitle="nav\.effect\.subtitle"/);
  assert.match(html, /id="effectDetail"[^>]*class="[^\"]*tool-detail/);
  assert.match(js, /"effectToolButton"/);
  assert.match(js, /"effectDetail"/);
  assert.match(js, /"effectTabFrame"/);
  assert.match(js, /on\(els\.effectToolButton,\s*"click",\s*openEffectWorkflow\)/);
  assert.match(js, /toggleToolButton\(els\.effectToolButton,\s*active === "effect"\)/);
  assert.match(js, /toggleToolDetail\(els\.effectDetail,\s*active === "effect"\)/);
  assert.match(js, /function openEffectWorkflow\(\)[\s\S]*?setWorkspaceTab\("tools"\)[\s\S]*?setToolDetail\("effect"\)/);
});

test("Effects navigation copy exists in every supported locale", () => {
  // Given: the three-locale message table and the Effects navigation attributes.
  const i18n = readClient("i18n.js");
  const html = readClient("index.html");

  // When: locale keys are counted and referenced by the tab.
  // Then: title, subtitle, and description each have Korean, English, and Japanese entries.
  ["title", "subtitle", "description"].forEach((suffix) => {
    const key = `"nav.effect.${suffix}"`;
    assert.equal((i18n.match(new RegExp(key, "g")) || []).length, 3, `${key} should be defined for ko/en/ja`);
  });
  assert.match(html, /data-i18n-description="nav\.effect\.description"/);
  assert.match(html, /data-i18n-nav-title="nav\.effect\.title"/);
  assert.match(html, /data-i18n-nav-subtitle="nav\.effect\.subtitle"/);
});
