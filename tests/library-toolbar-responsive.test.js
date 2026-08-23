const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const stylesPath = path.join(__dirname, "..", "client", "styles.css");
const styles = fs.readFileSync(stylesPath, "utf8");

test("library toolbar wraps action groups before search controls collapse", () => {
  // Given the catalog toolbar's desktop layout rule
  const toolbarRule = styles.match(
    /\.library-catalog-view \.library-toolbar\s*\{([\s\S]*?)\}/
  );

  // When the rule is inspected for its column sizing strategy
  assert.ok(toolbarRule, "library catalog toolbar rule should exist");

  // Then the actual container width, not only the viewport, controls wrapping
  assert.match(
    toolbarRule[1],
    /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*420px\),\s*1fr\)\);/
  );
  assert.doesNotMatch(
    toolbarRule[1],
    /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/
  );
});
