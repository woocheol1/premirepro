"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const host = fs.readFileSync(path.join(root, "host", "index.jsx"), "utf8");
const client = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");

test("TTS timeline host adds captions from the managed SRT at the inserted audio time", () => {
  const hostAdd = host.match(/function addTtsAssetToTimeline\(jsonString\) \{([\s\S]*?)\n  function sequenceDimensionValue/);
  const clientPayload = client.match(/function ttsPremierePayload\(result, includeCaptions\) \{([\s\S]*?)\n  async function importTtsResultToProject/);
  const clientAdd = client.match(/async function addTtsResultToSequence\(result\) \{([\s\S]*?)\n  function subtitleSequenceKeyFromParts/);

  assert.ok(hostAdd, "TTS timeline host integration is missing");
  assert.ok(clientPayload, "TTS timeline payload integration is missing");
  assert.ok(clientAdd, "TTS timeline client integration is missing");
  assert.match(hostAdd[1], /payload\.includeCaptions/);
  assert.match(hostAdd[1], /payload\.subtitlePath/);
  assert.match(hostAdd[1], /createCaptionTrack\(\{/);
  assert.match(hostAdd[1], /startAtTime:\s*seconds/);
  assert.match(clientAdd[1], /includeCaptions/);
  assert.match(clientPayload[1], /subtitlePath/);
  assert.match(clientAdd[1], /captionTrack/);
});
