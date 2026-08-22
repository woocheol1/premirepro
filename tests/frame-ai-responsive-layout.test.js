const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const styles = fs.readFileSync(path.resolve(__dirname, "../client/styles.css"), "utf8");

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = styles.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `${selector} CSS rule is missing`);
  return match[1];
}

test("Frame AI controls keep Korean button labels intact without squeezing the action column", () => {
  assert.match(
    rule(".frame-ai-prompt-command"),
    /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(240px,\s*0\.3fr\)/,
    "the Frame AI generation column must remain wide enough for its controls",
  );
  assert.match(
    rule(".frame-ai-concurrency-controls"),
    /grid-template-columns:\s*minmax\(82px,\s*1fr\)\s+max-content/,
    "the count control must use its content width instead of squeezing its Korean label",
  );
  assert.match(rule(".frame-ai-count-field"), /grid-template-columns:\s*auto\s+48px/);
  assert.match(rule(".frame-ai-generate-button"), /white-space:\s*nowrap/);
  assert.match(rule(".frame-ai-generate-button"), /word-break:\s*keep-all/);
  assert.match(
    rule(".action-row.frame-ai-actions"),
    /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
    "Frame AI action buttons must share the row evenly before the mobile breakpoint",
  );
  assert.match(
    styles,
    /\.frame-ai-prompt-command,\s*\.frame-ai-preview-grid,\s*\.action-row\.frame-ai-actions\s*\{\s*grid-template-columns:\s*1fr/,
    "Frame AI action buttons must stack at the existing narrow-panel breakpoint",
  );
});
