"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("native multicam recognition preserves mappings and exposes current-angle warning", () => {
  const js = fs.readFileSync(path.resolve(__dirname, "..", "client", "index.js"), "utf8");
  const ensure = js.match(/function ensureMulticamSpeakerMappings\(\) \{([\s\S]*?)\n  function readMulticamSpeakerMappingsFromDom/);
  const tracks = js.match(/function renderMulticamTracks\(\) \{([\s\S]*?)\n  function multicamSpeakerSelectField/);
  const refresh = js.match(/async function refreshMulticamTracks\(options\) \{([\s\S]*?)\n  async function analyzeMulticamSpeakers/);

  assert.ok(ensure, "speaker mapping state initializer is missing");
  assert.ok(tracks, "camera-cut track summary renderer is missing");
  assert.ok(refresh, "camera-cut sequence refresh is missing");
  assert.doesNotMatch(ensure[1], /multicamNativeUnsupported\(\)[\s\S]*state\.multicamSpeakerMappings = \[\]/);
  assert.match(tracks[1], /현재 각도로 처리/);
  assert.doesNotMatch(tracks[1], /return;[\s\S]*Adobe 네이티브 멀티캠 미지원/);
  assert.match(refresh[1], /multicamEngineStatus\.textContent = "네이티브 멀티캠 · 현재 각도로 처리"/);
});
