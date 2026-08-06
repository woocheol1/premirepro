"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const i18n = fs.readFileSync(path.join(root, "client", "i18n.js"), "utf8");

function functionSource(name) {
  const markers = [`  function ${name}(`, `  async function ${name}(`];
  const start = markers.reduce((found, marker) => found >= 0 ? found : js.indexOf(marker), -1);
  assert.ok(start >= 0, `missing function: ${name}`);
  const bodyStart = js.indexOf("{", start);
  let depth = 0;
  for (let index = bodyStart; index < js.length; index += 1) {
    if (js[index] === "{") depth += 1;
    if (js[index] === "}") depth -= 1;
    if (depth === 0) return js.slice(start, index + 1);
  }
  throw new Error(`unterminated function: ${name}`);
}

test("Paste settings expose a 1-to-10 screenshot-count dropdown with six selected by default", () => {
  const select = html.match(/<select id="pasteScreenshotLimitSelect"[\s\S]*?<\/select>/);
  assert.ok(select, "Paste screenshot limit select is missing from settings");
  const options = [...select[0].matchAll(/<option value="(\d+)"(?: selected)?>(\d+)<\/option>/g)];
  assert.deepEqual(options.map((match) => Number(match[1])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.match(select[0], /<option value="6" selected>6<\/option>/);
  assert.match(i18n, /"settings\.paste\.heading"/);
  assert.match(i18n, /"settings\.paste\.limit\.label"/);
  assert.match(i18n, /"settings\.paste\.limit\.help"/);
});

test("Paste screenshot count loads, clamps, and persists through local settings", () => {
  const stored = new Map([["premiereAgent.pasteSettings", JSON.stringify({ screenshotLimit: 10 })]]);
  const context = {
    SCREENSHOT_CANDIDATE_LIMIT: 6,
    SCREENSHOT_CANDIDATE_MAX_LIMIT: 10,
    PASTE_SETTINGS_STORAGE_KEY: "premiereAgent.pasteSettings",
    JSON,
    Number,
    Math,
    isFinite,
    state: { pasteScreenshotLimit: 6 },
    els: {
      pasteScreenshotLimitSelect: { value: "6" },
      pasteImageCandidateLimitHelp: { textContent: "" }
    },
    localStorage: {
      getItem(key) { return stored.get(key) || null; },
      setItem(key, value) { stored.set(key, value); }
    },
    window: {
      TFAgentI18n: {
        translate(_key, _locale, values) { return `limit-${values.count}`; }
      }
    }
  };
  vm.runInNewContext([
    functionSource("normalizePasteScreenshotLimit"),
    functionSource("pasteScreenshotLimitHelpText"),
    functionSource("updatePasteScreenshotLimitControls"),
    functionSource("loadPasteSettings"),
    functionSource("savePasteSettings"),
    functionSource("handlePasteScreenshotLimitChange"),
    "loadPasteSettings();",
    "result={loaded:state.pasteScreenshotLimit,select:els.pasteScreenshotLimitSelect.value,help:els.pasteImageCandidateLimitHelp.textContent};",
    "els.pasteScreenshotLimitSelect.value='4'; handlePasteScreenshotLimitChange();",
    "result.saved=JSON.parse(localStorage.getItem(PASTE_SETTINGS_STORAGE_KEY)).screenshotLimit;",
    "result.clamped=normalizePasteScreenshotLimit(99);",
    "result.fallback=normalizePasteScreenshotLimit('invalid');"
  ].join("\n"), context);

  assert.deepEqual(JSON.parse(JSON.stringify(context.result)), {
    loaded: 10,
    select: "10",
    help: "limit-10",
    saved: 4,
    clamped: 10,
    fallback: 6
  });
});

test("Paste collection uses the saved screenshot count for both scans and the merged result", async () => {
  const calls = [];
  const context = {
    SCREENSHOT_CANDIDATE_LIMIT: 6,
    SCREENSHOT_CANDIDATE_MAX_LIMIT: 10,
    SCREENSHOT_REFRESH_SETTLE_MS: 0,
    Number,
    Math,
    isFinite,
    state: { pasteScreenshotLimit: 9 },
    collectRecentScreenshotCandidates(_paths, limit) {
      calls.push(["scan", limit]);
      return [{ id: `candidate-${calls.length}` }];
    },
    mergePasteImageCandidatesByPath(candidates, limit) {
      calls.push(["merge", limit]);
      return candidates.slice(0, limit);
    },
    delay() { return Promise.resolve(); },
    result: null
  };
  vm.runInNewContext([
    functionSource("normalizePasteScreenshotLimit"),
    functionSource("collectScreenshotImageCandidates"),
    "result=collectScreenshotImageCandidates();"
  ].join("\n"), context);

  const result = await context.result;
  assert.deepEqual(calls, [["scan", 9], ["scan", 9], ["merge", 9]]);
  assert.equal(result.candidates.length, 2);
});
