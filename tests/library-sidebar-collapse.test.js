const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");

test("library source sidebar exposes an accessible collapse control", () => {
  // Given the library source header markup
  const toggle = html.match(/<button id="toggleLibrarySidebarButton"[\s\S]*?<\/button>/);

  // When the collapse control is inspected
  assert.ok(toggle, "library source sidebar toggle should exist");

  // Then it describes and controls the source panel without text-only iconography
  assert.match(toggle[0], /aria-controls="libraryFolderPanel"/);
  assert.match(toggle[0], /aria-expanded="true"/);
  assert.match(toggle[0], /<svg[\s\S]*?<\/svg>/);
});

test("library source sidebar collapse expands the catalog layout", () => {
  // Given the library catalog stylesheet
  const collapsedRule = styles.match(
    /\.library-catalog-view\.library-sidebar-collapsed \.asset-library-layout\s*\{([\s\S]*?)\}/
  );

  // When the collapsed layout rule is inspected
  assert.ok(collapsedRule, "collapsed library sidebar layout rule should exist");

  // Then only the compact toggle rail remains beside the catalog
  assert.match(collapsedRule[1], /grid-template-columns:\s*36px 0 minmax\(0,\s*1fr\);/);
  assert.match(styles, /\.library-sidebar-collapsed \.library-source-tab-strip[\s\S]*?display:\s*none;/);
  assert.match(styles, /\.library-sidebar-collapsed \.library-source-tab-panel[\s\S]*?display:\s*none;/);
  assert.match(styles, /\.library-sidebar-collapsed \.library-sidebar-resizer\s*\{[\s\S]*?visibility:\s*hidden;/);
  assert.doesNotMatch(
    styles,
    /\.library-sidebar-collapsed \.library-sidebar-resizer[^\{]*\{[^\}]*display:\s*none;/
  );
});

test("library source sidebar state is rendered and persisted", () => {
  // Given the library view settings controller
  const applyFn = script.match(/function applyLibrarySidebarState\(\)\s*\{([\s\S]*?)\n  \}/);
  const toggleFn = script.match(/function toggleLibrarySidebar\(\)\s*\{([\s\S]*?)\n  \}/);

  // When its state handlers are inspected
  assert.ok(applyFn, "library source sidebar state renderer should exist");
  assert.ok(toggleFn, "library source sidebar toggle handler should exist");

  // Then collapse state, accessibility copy, and saved view settings stay synchronized
  assert.match(applyFn[1], /library-sidebar-collapsed/);
  assert.match(applyFn[1], /aria-expanded/);
  assert.match(toggleFn[1], /saveLibraryViewSettings\(\)/);
  assert.match(script, /sidebarExpanded:\s*state\.librarySidebarExpanded/);
});
