const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

function read(filePath) {
  return fs.readFileSync(path.join(repoRoot, filePath), "utf8");
}

test("auto edit stays packaged while its tool navigation tab is hidden", () => {
  const html = read("client/index.html");
  const css = read("client/styles.css");

  assert.match(html, /<button id="autoEditToolButton"[^>]*\shidden(?:\s|>)/);
  assert.match(css, /\.tool-nav-button\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
  assert.match(html, /id="autoEditDetail"/);
});
