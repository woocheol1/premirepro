"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const host = fs.readFileSync(path.join(__dirname, "..", "host", "index.jsx"), "utf8");

test("subtitle graphics use sequence dimensions and a dedicated video track", () => {
  const create = host.match(/function createSubtitleGraphicTrack\(action\) \{([\s\S]*?)\n  function /);

  assert.ok(create, "createSubtitleGraphicTrack is missing");
  assert.match(create[1], /createVideoTrackIfSupported\(sequence, videoTracks\)/);
  assert.match(create[1], /importOrFindPath\(item\.path, true\)/);
  assert.match(create[1], /setProjectItemDuration\(projectItem, duration\)/);
  assert.match(create[1], /setClipDuration\(clip, start, duration\)/);
  assert.match(create[1], /track\.overwriteClip\(projectItem, ticksFromSeconds\(start\)\)/);
  assert.match(host, /if \(type === "createSubtitleGraphicTrack"\)/);
  assert.match(host, /videoFrameWidth/);
  assert.match(host, /videoFrameHeight/);
});
