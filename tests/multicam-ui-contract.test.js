"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("speaker camera cut UI names the ordinary-track workflow and native limitation", () => {
  const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
  const i18n = fs.readFileSync(path.join(root, "client", "i18n.js"), "utf8");

  assert.match(html, /<strong>멀티캠<\/strong>/);
  assert.match(html, /data-i18n="multicam\.native\.notice"/);
  assert.match(html, /미리 동기화된 일반 V\/A 트랙/);
  assert.match(html, /네이티브 멀티캠은 현재 표시 각도로 처리/);
  assert.match(html, />화자 카메라 컷 적용<\/button>/);
  assert.match(i18n, /\["multicam\.native\.notice"/);
  assert.match(i18n, /Speaker Camera Cuts/);
});

test("speaker camera cut client warns for native sources and gates only mapping conflicts", () => {
  const js = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
  const availability = js.match(/function refreshMulticamActionAvailability\(\) \{([\s\S]*?)\n  function handleMulticamOptionChange/);
  const refresh = js.match(/async function refreshMulticamTracks\(options\) \{([\s\S]*?)\n  async function analyzeMulticamSpeakers/);
  const refine = js.match(/async function refineMulticamSegmentsWithTrackAudio\(data, payload\) \{([\s\S]*?)\n  function updateMulticamSegmentFromMapping/);

  assert.ok(availability, "camera-cut availability controller is missing");
  assert.ok(refresh, "camera-cut sequence refresh is missing");
  assert.ok(refine, "camera-cut audio refinement is missing");
  assert.match(js, /function multicamMappingConflictState\(\)/);
  assert.match(availability[1], /mappingConflict/);
  assert.doesNotMatch(availability[1], /nativeUnsupported/);
  assert.match(availability[1], /analyzeMulticamButton\.disabled = state\.multicamBusy \|\| !hasContext \|\| !!mappingConflict/);
  assert.match(refresh[1], /data\.nativeMulticam && data\.nativeMulticam\.detected/);
  assert.match(refresh[1], /Adobe 네이티브 멀티캠/);
  assert.match(refine[1], /if \(candidates\.length\) \{\s*requireAudioAnalyzer\(\);\s*\}/);
  assert.doesNotMatch(refine[1], /audioModel = await ensureMulticamAudioModel\(\);\s*requireAudioAnalyzer\(\);/);
});
