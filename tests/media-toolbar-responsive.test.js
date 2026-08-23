const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const stylesPath = path.join(__dirname, "..", "client", "styles.css");
const styles = fs.readFileSync(stylesPath, "utf8");

test("Given a tablet-width media panel, When search controls render, Then every action stays inside the panel", () => {
  // Given the shared tablet and narrow viewport rule boundaries
  const mediaStylesStart = styles.indexOf(".media-search-toolbar");
  const tabletStart = styles.indexOf("@media (max-width: 760px) {", mediaStylesStart);
  const narrowStart = styles.indexOf("@media (max-width: 620px) {", tabletStart);
  const tabletRules = styles.slice(tabletStart, narrowStart);

  // When the photo/media search layout enters that tablet range
  assert.ok(mediaStylesStart >= 0 && tabletStart >= 0 && narrowStart > tabletStart);

  // Then the fixed desktop tracks reflow before the search button can be clipped
  assert.match(
    tabletRules,
    /\.media-search-row\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/
  );
  assert.match(tabletRules, /\.media-search-field\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;/);
  assert.match(tabletRules, /\.media-search-button\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;/);
});

test("Given a short tablet-width Project Media panel, When controls stack, Then the detail owns vertical scrolling", () => {
  // Given the Project Media tablet and narrow viewport rule boundaries
  const projectStylesStart = styles.indexOf(".project-media-detail");
  const tabletStart = styles.indexOf("@media (max-width: 760px) {", projectStylesStart);
  const narrowStart = styles.indexOf("@media (max-width: 620px) {", tabletStart);
  const tabletRules = styles.slice(tabletStart, narrowStart);

  // When the stacked control content is taller than the available panel
  assert.ok(projectStylesStart >= 0 && tabletStart >= 0 && narrowStart > tabletStart);

  // Then content height expands naturally and the detail scrolls instead of overlapping rows
  assert.match(tabletRules, /\.project-media-detail\s*\{[^}]*overflow-y:\s*auto;/);
  assert.match(
    tabletRules,
    /\.project-media-workspace\s*\{[^}]*height:\s*auto;[^}]*min-height:\s*100%;[^}]*overflow-y:\s*visible;/
  );
});
