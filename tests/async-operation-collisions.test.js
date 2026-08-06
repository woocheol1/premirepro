"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.join(__dirname, "..");
const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
const disabledUtilityJs = fs.readFileSync(path.join(repoRoot, "client", "utility-subtitle-removal.disabled.js"), "utf8");

function sourceBetween(startText, endText) {
  const start = js.indexOf(startText);
  const end = js.indexOf(endText, start + startText.length);
  assert.ok(start >= 0, `missing source start: ${startText}`);
  assert.ok(end > start, `missing source end: ${endText}`);
  return js.slice(start, end);
}

function assertLockBeforeAwait(source, lockText, awaitText) {
  const lockIndex = source.indexOf(lockText);
  const awaitIndex = source.indexOf(awaitText);
  assert.ok(lockIndex >= 0, `missing lock: ${lockText}`);
  assert.ok(awaitIndex >= 0, `missing await: ${awaitText}`);
  assert.ok(lockIndex < awaitIndex, `${lockText} must run before ${awaitText}`);
}

function functionSource(name) {
  return functionSourceFrom(js, name);
}

function functionSourceFrom(source, name) {
  const regularMarker = `  function ${name}(`;
  const asyncMarker = `  async function ${name}(`;
  const regularStart = source.indexOf(regularMarker);
  const asyncStart = source.indexOf(asyncMarker);
  const start = regularStart >= 0 ? regularStart : asyncStart;
  assert.ok(start >= 0, `missing function: ${name}`);
  const bodyStart = source.indexOf("{", start);
  let depth = 0;
  for (let index = bodyStart; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  throw new Error(`unterminated function: ${name}`);
}

test("subtitle and utility Codex tasks get distinct output paths even in the same millisecond", () => {
  let nonce = 0;
  const context = {
    Date: { now() { return 123456789; } },
    Math,
    agentLocalRoot() { return "/agent"; },
    node: {
      available: true,
      fs: { mkdirSync() {} },
      path: path.posix,
      crypto: { randomBytes() { nonce += 1; return Buffer.from(String(nonce).padStart(16, "0")); } }
    },
    result: null
  };
  vm.runInNewContext(
    `${functionSource("subtitleCodexLastMessagePath")}\nresult=[subtitleCodexLastMessagePath(),subtitleCodexLastMessagePath()];`,
    context
  );

  assert.notEqual(context.result[0], context.result[1]);
});

test("Frame AI thumbnail owns its preflight lock and cannot borrow an active subtitle job", () => {
  const generate = sourceBetween(
    "  async function generateFrameAiThumbnailImage() {",
    "\n  function frameAiStageKey()"
  );
  const availability = sourceBetween(
    "  function refreshFrameAiActionAvailability() {",
    "\n  function setFrameAiGenerating"
  );
  const subtitleBusy = sourceBetween(
    "  function setSubtitleBusy(isBusy) {",
    "\n  function subtitleGenerationCancelError"
  );

  assert.match(js, /frameAiThumbnailBusy:\s*false/);
  assert.match(generate, /state\.frameAiBusy\s*\|\|\s*state\.frameAiGenerating\s*\|\|\s*state\.frameAiThumbnailBusy/);
  assert.match(generate, /state\.subtitleBusy\s*\|\|\s*state\.subtitleCodexBusy/);
  assertLockBeforeAwait(generate, "state.frameAiThumbnailBusy = true", "await captureFrameAiSourceImage()");
  assertLockBeforeAwait(generate, "setSubtitleBusy(true)", "await captureFrameAiSourceImage()");
  assertLockBeforeAwait(generate, "state.frameAiThumbnailBusy = true", "await prepareFrameAiThumbnailReference(reference)");
  assert.match(generate, /finally\s*\{[\s\S]*?state\.frameAiThumbnailBusy = false;[\s\S]*?refreshFrameAiActionAvailability\(\)/);
  assert.match(availability, /var isBusy = !!state\.frameAiBusy \|\| !!state\.frameAiThumbnailBusy/);
  assert.match(availability, /generateFrameAiThumbnailButton\.disabled[\s\S]*?state\.subtitleBusy[\s\S]*?state\.subtitleCodexBusy/);
  assert.match(subtitleBusy, /refreshFrameAiActionAvailability\(\)/);
});

test("TTS generation locks before workspace awaits and all mutating result actions share the lock", () => {
  const regenerate = sourceBetween(
    "  async function regenerateTtsResult(resultId) {",
    "\n  async function regenerateTtsResultSegment"
  );
  const regenerateSegment = sourceBetween(
    "  async function regenerateTtsResultSegment(resultId, segmentIndex) {",
    "\n  function isManagedTtsResultPath"
  );
  const generateRemote = sourceBetween(
    "  async function generateRemoteTtsFromInput(retryContext) {",
    "\n  function buildRemoteTtsGenerationPayload"
  );
  const importResult = sourceBetween(
    "  async function importTtsResultToProject(result) {",
    "\n  async function addTtsResultToSequence"
  );
  const addResult = sourceBetween(
    "  async function addTtsResultToSequence(result) {",
    "\n  function subtitleSequenceKeyFromParts"
  );
  const busy = sourceBetween("  function setTtsBusy(isBusy) {", "\n  function setAudioStatus");
  const providerClick = sourceBetween("  function handleTtsProviderClick(event) {", "\n  function handleTtsVoiceSearchChange");
  const remoteVoices = sourceBetween("  function renderRemoteTtsVoices() {", "\n  async function previewRemoteTtsVoice");

  assertLockBeforeAwait(regenerate, "setTtsBusy(true)", "await ensureTtsProjectWorkspace()");
  assertLockBeforeAwait(regenerateSegment, "setTtsBusy(true)", "await ensureTtsProjectWorkspace()");
  assertLockBeforeAwait(generateRemote, "setTtsBusy(true)", "await ensureTtsProjectWorkspace()");
  [importResult, addResult].forEach((source) => {
    assert.match(source, /if \(state\.ttsBusy/);
    assertLockBeforeAwait(source, "setTtsBusy(true)", "await hostJsonCall(");
    assert.match(source, /finally\s*\{[\s\S]*?setTtsBusy\(false\)/);
  });
  assert.match(busy, /\[data-tts-busy-action\]/);
  assert.match(busy, /\[data-tts-provider\]/);
  assert.match(providerClick, /state\.ttsBusy/);
  assert.match(remoteVoices, /preview\.disabled = state\.ttsBusy/);
  assert.match(js, /data-tts-busy-action/);
});

test("utility subtitle-removal result actions and dynamic controls participate in utilityBusy", () => {
  const busy = sourceBetween("  function setUtilityBusy(isBusy) {", "\n  function refreshUtilityActionAvailability");
  const importResult = functionSourceFrom(disabledUtilityJs, "importUtilitySubtitleRemovalResult");
  const addResult = functionSourceFrom(disabledUtilityJs, "addUtilitySubtitleRemovalResultToTimeline");
  const resultRow = functionSourceFrom(disabledUtilityJs, "renderUtilitySubtitleRemovalResultRow");

  assert.match(busy, /\[data-utility-busy-control\]/);
  [importResult, addResult].forEach((source) => {
    assert.match(source, /if \(state\.utilityBusy/);
    assertLockBeforeAwait(source, "setUtilityBusy(true)", "await hostJsonCall(");
    assert.match(source, /finally\s*\{[\s\S]*?setUtilityBusy\(false\)/);
  });
  assert.match(resultRow, /data-utility-busy-control/);
  assert.match(resultRow, /disabled = state\.utilityBusy/);
});
