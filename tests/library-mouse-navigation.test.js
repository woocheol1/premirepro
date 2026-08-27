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

test("library Up traverses above a connected source and ends at My PC", () => {
  const parentHandler = js.match(/function goLibraryParentFolder\(\) \{([\s\S]*?)\n  \}/);
  const forwardHandler = js.match(/function goLibraryForwardFolder\(\) \{([\s\S]*?)\n  \}/);
  const computerHandler = js.match(/function openLibraryComputerView\(preserveForward\) \{([\s\S]*?)\n  \}/);
  const openFolder = js.match(/function openLibraryFolderPath\(folderPath,\s*preserveForward\) \{([\s\S]*?)\n  \}/);
  const scanner = js.match(/function scanLibraryFolder\(rootPath,\s*currentPath\) \{([\s\S]*?)\n  \}/);
  const parentEntry = js.match(/function pushLibraryParentEntry\(rootPath,\s*currentPath,\s*result\) \{([\s\S]*?)\n  \}/);
  const pathControls = js.match(/function renderLibraryPathControls\(\) \{([\s\S]*?)\n  \}/);

  assert.match(js, /libraryComputerView:\s*false/);
  assert.ok(parentHandler, "library Up handler is missing");
  assert.doesNotMatch(parentHandler[1], /current === root|pathInsideLibraryRoot/);
  assert.match(parentHandler[1], /parent === current[\s\S]*?openLibraryComputerView\(true\)/);
  assert.ok(forwardHandler, "library forward handler is missing");
  assert.doesNotMatch(forwardHandler[1], /pathInsideLibraryRoot/);
  assert.ok(computerHandler, "My PC navigation handler is missing");
  assert.match(computerHandler[1], /state\.libraryComputerView = true/);
  assert.match(computerHandler[1], /state\.libraryCurrentPath = ""/);
  assert.match(computerHandler[1], /state\.librarySourceTab = "drives"/);
  assert.ok(openFolder, "library folder opener is missing");
  assert.match(openFolder[1], /state\.libraryComputerView = false/);
  assert.doesNotMatch(openFolder[1], /pathInsideLibraryRoot/);
  assert.ok(scanner, "library folder scanner is missing");
  assert.doesNotMatch(scanner[1], /if \(!pathInsideLibraryRoot/);
  assert.ok(parentEntry, "library parent card builder is missing");
  assert.match(parentEntry[1], /parentComputer:\s*parent === current/);
  assert.doesNotMatch(parentEntry[1], /pathInsideLibraryRoot/);
  assert.ok(pathControls, "library path controls renderer is missing");
  assert.match(pathControls[1], /state\.libraryComputerView\s*\?\s*"내 PC"/);
  assert.match(pathControls[1], /libraryUpFolderButton\.disabled[\s\S]*?state\.libraryComputerView/);
});
