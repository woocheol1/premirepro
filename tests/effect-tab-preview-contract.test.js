"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const mockPath = path.join(root, "tests", "fixtures", "dev-preview-cep-mock.js");
const mockSource = fs.readFileSync(mockPath, "utf8");

function loadMock(search = "?effectQa=1") {
  const document = {
    addEventListener() {}
  };
  const window = {
    location: { search },
    setTimeout
  };
  const sandbox = {
    window,
    document,
    setTimeout,
    clearTimeout,
    console
  };
  window.window = window;
  vm.runInNewContext(mockSource, sandbox, { filename: mockPath });
  return window;
}

function evalScript(cep, expression) {
  return new Promise((resolve) => {
    cep.evalScript(expression, (raw) => resolve(JSON.parse(raw)));
  });
}

test("effectQa preview reports a connected Premiere runtime mock", async () => {
  const window = loadMock();
  const response = await evalScript(window.__adobe_cep__, "PremiereAgent.ping('{}')");

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.premiereHost, true);
  assert.equal(response.data.devPreview, true);
  assert.equal(response.data.effectQa, true);
});

test("effectQa preview exposes only stable runtime effect rows and capability metadata", async () => {
  const window = loadMock();
  const first = await evalScript(window.__adobe_cep__, "PremiereAgent.listPremiereEffects('{}')");
  const second = await evalScript(window.__adobe_cep__, "PremiereAgent.listPremiereEffects('{}')");
  const rows = first.data.effects;
  const secondRows = second.data.effects;
  const crop = rows.find((row) => row.name === "Crop");
  const lumetri = rows.find((row) => row.name === "Lumetri Color");
  const audio = rows.find((row) => row.effectType === "audio");
  const preset = rows.find((row) => row.itemType === "preset");
  const longLabel = rows.find((row) => row.id === "runtime:video:long-english-label");

  assert.equal(first.ok, true, first.error);
  assert.equal(first.data.fallbackOnly, false);
  assert.equal(first.data.apiLimited, false);
  assert.ok(Array.isArray(rows) && rows.length >= 4, "runtime rows should include video, audio, and preset entries");
  assert.ok(crop, "runtime Crop effect is missing");
  assert.equal(crop.effectType, "video");
  assert.ok(crop.id, "Crop must have a stable id");
  assert.ok(crop.hostRef, "Crop must have a stable hostRef");
  assert.equal(crop.id, crop.hostRef);
  assert.ok(lumetri, "Lumetri Color runtime effect is missing");
  assert.ok(audio, "an audio runtime effect is missing");
  assert.ok(preset, "a runtime preset row is missing");
  assert.equal(preset.applySupported, false);
  assert.ok(preset.limitation || preset.limitations, "unsupported preset must explain its limitation");
  assert.ok(preset.capability || preset.capabilities, "unsupported preset must expose capability metadata");
  assert.ok(longLabel && longLabel.name.length > 70, "preview must exercise a genuinely long English effect label");
  assert.ok(rows.length >= 30, "preview must exercise a scrollable runtime catalog");
  assert.deepEqual(secondRows.map((row) => ({ id: row.id, hostRef: row.hostRef })), rows.map((row) => ({ id: row.id, hostRef: row.hostRef })));
  assert.ok(first.data.capabilities, "runtime catalog capabilities are missing");
  assert.ok(Array.isArray(first.data.limitations) && first.data.limitations.length > 0, "runtime catalog limitations are missing");
});

test("effectQa preview reports no selected targets and rejects apply with a concrete selection error", async () => {
  const window = loadMock();
  const preview = await evalScript(window.__adobe_cep__, "PremiereAgent.previewPremiereEffectTargets('{}')");
  const apply = await evalScript(window.__adobe_cep__, "PremiereAgent.applyPremiereEffectToSelection('{}')");

  assert.equal(preview.ok, true, preview.error);
  assert.equal(preview.data.selectedCount, 0);
  assert.deepEqual(preview.data.targets, []);
  assert.equal(apply.ok, false);
  assert.match(apply.error, /no selected|no selection|selection/i);
  assert.match(apply.error, /clip|target/i);
});

test("effectQa does not change the existing ttsQa project fixture", async () => {
  const window = loadMock("?effectQa=1&ttsQa=1");
  const context = await evalScript(window.__adobe_cep__, "PremiereAgent.getContext('{}')");
  const tts = await evalScript(window.__adobe_cep__, "PremiereAgent.addTtsAssetToTimeline('{}')");

  assert.equal(context.ok, true, context.error);
  assert.equal(context.data.projectPath, "C:\\TF Agent Preview\\Project Alpha\\project-alpha.prproj");
  assert.equal(context.data.activeSequence.sequenceID, "tts-qa-sequence");
  assert.equal(tts.ok, true, tts.error);
  assert.equal(tts.data.clipAdded, true);
});
