const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.resolve(__dirname, "../client/index.html"), "utf8");
const styles = fs.readFileSync(path.resolve(__dirname, "../client/cutout.css"), "utf8");

test("cutout expert settings keep optimal defaults without occupying the panel", () => {
  const settings = html.match(/<(?:div|label) class="cutout-setting[^"]*"[^>]*>/g);
  assert.ok(settings, "cutout settings are missing");
  assert.equal(settings.length, 4);
  settings.slice(0, 3).forEach((setting) => assert.match(setting, /\bhidden\b/));
  assert.match(html, /id="cutoutDurationInput"[^>]*value="5"/);
  assert.doesNotMatch(settings[3], /\bhidden\b/);
  assert.match(styles, /\.cutout-setting\[hidden\]\s*\{[^}]*display:\s*none/);
});
