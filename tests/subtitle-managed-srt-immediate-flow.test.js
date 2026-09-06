const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("Given a missing managed SRT When refresh is pressed Then file watching starts without a second confirmation", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const flow = js.match(/async function refreshTimelineCaptionsImmediately\(\) \{([\s\S]*?)\n  async function openSubtitleTimelineSrtModal/);

  assert.match(js, /on\(els\.refreshTimelineCaptionsButton,\s*"click",\s*refreshTimelineCaptionsImmediately\)/);
  assert.ok(flow, "immediate managed SRT refresh flow is missing");
  assert.match(flow[1], /snapshot\s*=\s*await resolveSubtitleTimelineManagedSnapshot\(\)/);
  assert.match(flow[1], /await openSubtitleTimelineSrtModal\(snapshot\)/);
  assert.match(flow[1], /if \(!snapshot\.exists\) \{[\s\S]*return startSubtitleTimelineSrtWait\(snapshot\)/);
});

test("Given no subtitle result When review opens Then result-only controls stay hidden until captions load", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const workspaceStart = html.indexOf('id="subtitleReviewResultWorkspace"');
  const workspaceEnd = html.indexOf('</div><!-- subtitleReviewResultWorkspace -->', workspaceStart);
  const workspace = html.slice(workspaceStart, workspaceEnd);
  const availability = js.match(/function refreshSubtitleActionAvailability\(\) \{([\s\S]*?)\n  function setTtsStatus/);

  assert.ok(workspaceStart >= 0, "result-only subtitle workspace is missing");
  assert.match(html.slice(Math.max(0, workspaceStart - 80), workspaceStart + 120), /id="subtitleReviewResultWorkspace"[^>]*hidden/);
  assert.match(workspace, /id="subtitlePreviewTab"/);
  assert.match(workspace, /id="subtitleActionsPanel"/);
  assert.ok(availability, "subtitle action availability renderer is missing");
  assert.match(availability[1], /els\.subtitleReviewResultWorkspace\.hidden\s*=\s*!hasSubtitleResult/);
  assert.match(availability[1], /els\.openSubtitleDeliveryButton\.hidden\s*=\s*!hasSubtitleResult/);
});
