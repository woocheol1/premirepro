const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("Mask To Motion panel exposes an explicit import, reference, and Position conversion workflow", function () {
  const html = read("client/index.html");

  assert.match(html, /id="maskToMotionToolButton"/);
  assert.match(html, /id="maskToMotionDetail"/);
  assert.match(html, /id="loadMaskToMotionButton"[^>]*>마스크 불러오기<\/button>/);
  assert.match(html, /id="maskToMotionMaskSelect"/);
  assert.match(html, /id="maskToMotionReferenceSelect"[\s\S]*?value="first"[\s\S]*?value="playhead"/);
  assert.match(html, /id="applyMaskToMotionButton"[^>]*disabled[^>]*>Motion으로 변환<\/button>/);
  assert.match(html, /AI Object Mask는 지원하지 않습니다/);
  assert.match(html, /Motion &gt; Position/);
});

test("Mask To Motion browser models load before the panel controller", function () {
  const html = read("client/index.html");
  const projectIndex = html.indexOf('./mask-to-motion-project.js');
  const parserIndex = html.indexOf('./mask-to-motion-parser.js');
  const modelIndex = html.indexOf('./mask-to-motion-model.js');
  const controllerIndex = html.indexOf('./index.js');

  assert.ok(projectIndex >= 0 && parserIndex > projectIndex && modelIndex > parserIndex);
  assert.ok(controllerIndex > modelIndex);
});

test("Mask To Motion controller reads the saved project and calls both host bridge boundaries", function () {
  const client = read("client/index.js");

  assert.match(client, /TFAgentMaskToMotionProject/);
  assert.match(client, /TFAgentMaskToMotionParser/);
  assert.match(client, /TFAgentMaskToMotionModel/);
  assert.match(client, /node\.fs\.readFileSync\(target\.projectPath\)/);
  assert.match(client, /maskToMotionProject\.decodeProject/);
  assert.match(client, /maskToMotionParser\.extractRegularMaskTracks/);
  assert.match(client, /maskToMotionModel\.buildPositionKeyframes/);
  assert.match(client, /hostJsonCall\("inspectMaskToMotionTarget"/);
  assert.match(client, /hostJsonCall\("applyMaskToMotionPosition"/);
});

test("Mask To Motion styling reuses design tokens without feature-local colors", function () {
  const css = read("client/styles.css");
  const start = css.indexOf(".mask-to-motion-detail");
  const end = css.indexOf("\n:root", start);
  const block = start >= 0 ? css.slice(start, end >= 0 ? end : start + 9000) : "";

  assert.ok(block.length > 0);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i);
  assert.match(block, /var\(--surface/);
  assert.match(block, /var\(--accent/);
  assert.match(block, /:focus-visible/);
});
