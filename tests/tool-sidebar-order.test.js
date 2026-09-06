const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("tool sidebar groups Codex features before local tools and keeps fixed bottom actions", () => {
  // Given: the shipped tool sidebar markup.
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const sidebarMatch = html.match(/<aside class="tool-sidebar"[\s\S]*?<\/aside>/);

  // When: the scrollable tool-button order is read from the DOM.
  assert.ok(sidebarMatch, "tool sidebar is missing");
  const scrollMatch = sidebarMatch[0].match(/<div class="tool-sidebar-scroll">([\s\S]*?)<\/div>\s*<button id="settingsButton"/);
  assert.ok(scrollMatch, "scrollable sidebar tools or fixed settings button are missing");
  const toolIds = Array.from(scrollMatch[1].matchAll(/id="([^"]+ToolButton)"/g), (match) => match[1]);

  // Then: Codex-backed tools lead, local tools follow, Paste ends the scroll area, and Auto Edit stays hidden.
  assert.deepEqual(toolIds, [
    "frameAiToolButton",
    "autoEditToolButton",
    "videoAnalysisToolButton",
    "utilityToolButton",
    "subtitleToolButton",
    "maskToMotionToolButton",
    "silenceToolButton",
    "multicamToolButton",
    "ttsToolButton",
    "libraryToolButton",
    "projectMediaToolButton",
    "sequenceVaultToolButton",
    "mediaToolButton",
    "pasteToolButton"
  ]);
  assert.match(scrollMatch[1], /<button id="autoEditToolButton"[^>]*\shidden(?:\s|>)/);
  assert.doesNotMatch(scrollMatch[1], /id="zoomInToolButton"/);
});

test("tool sidebar identifies Codex-dependent tabs and explains the requirement first", () => {
  // Given: the shipped sidebar markup, tooltip renderer, and token-backed styles.
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const i18n = fs.readFileSync(path.join(repoRoot, "client", "i18n.js"), "utf8");

  // When: tabs marked as requiring Codex are read in DOM order.
  const requiredIds = Array.from(
    html.matchAll(/<button id="([^"]+)"[^>]*data-codex-required="true"[^>]*>/g),
    (match) => match[1]
  );

  // Then: every Codex-dependent entry point is marked and the shared tooltip leads with the requirement.
  assert.deepEqual(requiredIds, [
    "frameAiToolButton",
    "autoEditToolButton",
    "videoAnalysisToolButton",
    "utilityToolButton",
    "utilityCutoutTabButton"
  ]);
  assert.match(css, /\.tool-nav-button\[data-codex-required="true"\]/);
  assert.match(css, /\.utility-subtab\[data-codex-required="true"\]/);
  assert.match(css, /\.tool-nav-tooltip-description\s*\{[^}]*word-break:\s*keep-all;/);
  assert.equal((i18n.match(/"nav\.codexRequired"/g) || []).length, 3);
  assert.match(i18n, /"nav\.codexRequired": "GPT 연결 필요"/);
  assert.match(js, /button\.getAttribute\("data-codex-required"\) === "true"/);
  assert.match(js, /button\.getAttribute\("data-codex-required-label"\)/);
  assert.match(js, /requirement\.className = "tool-nav-tooltip-requirement"/);
  assert.match(js, /translatedRequirement\s*&&\s*translatedRequirement\s*!==\s*"nav\.codexRequired"/);
  assert.match(js, /requirementText\s*=\s*customRequirementText\s*\|\|\s*"GPT 연결 필요"/);
  assert.ok(
    js.indexOf('requirement.className = "tool-nav-tooltip-requirement"') <
      js.indexOf('title.className = "tool-nav-tooltip-title"'),
    "the GPT requirement must be rendered before the tab title"
  );
  assert.match(html, /id="utilityToolButton"[^>]*data-codex-required-label="누끼 탭만 GPT 연결 필요"/);
  assert.match(html, /id="utilityCutoutTabButton"[^>]*data-codex-required="true"[^>]*aria-label="누끼, GPT 연결 필요"/);
  assert.match(html, /<strong>누끼<\/strong><small>GPT 연결 필요 · <span class="utility-subtab-nowrap">배경 제거<\/span><\/small>/);
  assert.match(css, /\.utility-subtab-nowrap\s*\{[^}]*white-space:\s*nowrap;/);
});
