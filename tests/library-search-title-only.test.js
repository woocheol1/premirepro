const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("Given descendant library results, When a query is entered, Then only displayed titles are searchable", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const i18n = fs.readFileSync(path.join(repoRoot, "client", "i18n.js"), "utf8");
  const filterMatch = js.match(/function filteredLibraryAssets\(\) \{([\s\S]*?)\n  function currentLibraryAssetSource/);

  assert.ok(filterMatch, "library asset filter is missing");
  assert.match(filterMatch[1], /searchable = lowerText\(asset\.name \|\| ""\)/);
  assert.match(filterMatch[1], /searchable\.indexOf\(query\) < 0/);
  assert.doesNotMatch(filterMatch[1], /startsWith\(query\)/);
  assert.doesNotMatch(filterMatch[1], /relativePath/);
  assert.match(html, /id="librarySearchInput"[^>]*data-i18n-placeholder="library\.search\.placeholder"[^>]*placeholder="파일 제목 검색"/);
  assert.match(i18n, /\["library\.search\.placeholder", "파일 제목 검색", "Search file titles", "ファイルタイトルを検索"\]/);
});

test("Given a library search draft, When Search is clicked or Enter is pressed, Then the same explicit search runs", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const wiringMatch = js.match(/wireImeSafeSearchInput\(els\.librarySearchInput, function \(\) \{([\s\S]*?)\}, function \(\) \{([\s\S]*?)\}\);/);

  assert.match(html, /id="librarySearchButton"[^>]*class="primary-action library-search-submit-button"[^>]*data-i18n="common\.search"[^>]*>검색<\/button>/);
  assert.match(js, /"librarySearchInput",\s*"librarySearchButton"/);
  assert.match(js, /on\(els\.librarySearchButton, "click", function \(\) \{[\s\S]*?state\.librarySearchQuery = els\.librarySearchInput \? els\.librarySearchInput\.value : "";[\s\S]*?renderLibraryAssets\(\);[\s\S]*?scheduleLibrarySearchAssets\(\);[\s\S]*?\}\);/);
  assert.ok(wiringMatch, "library search IME wiring is missing");
  assert.doesNotMatch(wiringMatch[1], /librarySearchQuery|renderLibraryAssets/);
  assert.match(wiringMatch[2], /els\.librarySearchButton\.click\(\)/);
});
