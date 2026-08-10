const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

test("library mouse back uses the existing Up action and forward restores that folder", () => {
  const mouseHandler = js.match(/function handleLibraryMouseNavigation\(event\) \{([\s\S]*?)\n  \}/);
  const parentHandler = js.match(/function goLibraryParentFolder\(\) \{([\s\S]*?)\n  \}/);
  const forwardHandler = js.match(/function goLibraryForwardFolder\(\) \{([\s\S]*?)\n  \}/);
  const openFolder = js.match(/function openLibraryFolderPath\(folderPath,\s*preserveForward\) \{([\s\S]*?)\n  \}/);

  assert.doesNotMatch(html, /library-navigation-model\.js/);
  assert.doesNotMatch(js, /pushState|replaceState|popstate/);
  assert.match(js, /document\.addEventListener\("mouseup",\s*handleLibraryMouseNavigation,\s*true\)/);
  assert.ok(mouseHandler, "library mouse navigation handler is missing");
  assert.match(mouseHandler[1], /event\.button === 3\s*\?\s*goLibraryParentFolder\(\)\s*:\s*goLibraryForwardFolder\(\)/);
  assert.ok(parentHandler, "library Up handler is missing");
  assert.match(parentHandler[1], /state\.libraryForwardPaths\.push\(current\)/);
  assert.match(parentHandler[1], /openLibraryFolderPath\(parent,\s*true\)/);
  assert.ok(forwardHandler, "library forward handler is missing");
  assert.match(forwardHandler[1], /state\.libraryForwardPaths\.pop\(\)/);
  assert.match(forwardHandler[1], /openLibraryFolderPath\(target,\s*true\)/);
  assert.ok(openFolder, "library folder opener is missing");
  assert.match(openFolder[1], /if \(!preserveForward\)[\s\S]*?state\.libraryForwardPaths = \[\]/);
});
