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
    "zoomInToolButton",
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
});
