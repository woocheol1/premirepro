const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("Given timeline captions When the source card is pressed Then it imports without a refresh button or SRT dialog", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const activate = js.slice(js.indexOf("function activateSubtitleReviewSource"), js.indexOf("function handleSubtitleReviewSourceClick"));
  assert.match(activate, /normalized === "timeline" && !result/);
  assert.match(activate, /loadTimelineCaptionSource/);
  assert.doesNotMatch(js, /refreshTimelineCaptionsButton|refreshTimelineCaptionsImmediately/);
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  assert.doesNotMatch(html, /refreshTimelineCaptionsButton/);
  assert.doesNotMatch(js, /openSubtitleTimelineSrtModal|startSubtitleTimelineSrtWait|resolveSubtitleTimelineManagedSnapshot/);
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
