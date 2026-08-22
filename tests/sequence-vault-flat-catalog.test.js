const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

function read(filePath) {
  return fs.readFileSync(path.join(repoRoot, filePath), "utf8");
}

test("sequence vault shows one flat catalog while preserving its default storage folder", () => {
  const html = read("client/index.html");
  const css = read("client/styles.css");
  const controller = read("client/sequence-vault-controller.js");
  const catalogRule = css.match(/\.sequence-vault-catalog\s*\{([\s\S]*?)\n\}/);

  assert.doesNotMatch(html, /class="sequence-vault-folders"|id="sequenceVaultFolderList"|id="addSequenceVaultFolderButton"/);
  assert.match(html, /class="sequence-vault-catalog">\s*<section class="sequence-vault-browser"/);
  assert.ok(catalogRule, "sequence vault catalog layout is missing");
  assert.match(catalogRule[1], /grid-template-columns:\s*minmax\(300px,\s*1fr\)\s+284px/);
  assert.doesNotMatch(catalogRule[1], /164px/);
  assert.match(controller, /var DEFAULT_COLLECTION = "기본 보관함";/);
  assert.match(controller, /state\.collection === "all" \? DEFAULT_COLLECTION : state\.collection/);
  assert.match(controller, /state\.query \? "검색어를 바꿔 보세요\."/);
});
