"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const modelPath = path.resolve(__dirname, "../../../../client/auto-edit-model.js");
const plannerPath = path.resolve(__dirname, "../../../../client/auto-edit-planner.js");
const modelSource = fs.readFileSync(modelPath, "utf8");
const plannerSource = fs.readFileSync(plannerPath, "utf8");

function pureLines(source) {
  return source.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith("//")).length;
}

function sha256(source) {
  return crypto.createHash("sha256").update(source).digest("hex");
}

const namedFunctions = [];
const functionPattern = /function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g;
let match;
while ((match = functionPattern.exec(plannerSource))) {
  const parameters = match[2].trim() ? match[2].split(",").map((item) => item.trim()) : [];
  namedFunctions.push({ name: match[1], parameterCount: parameters.length });
}

const requires = Array.from(plannerSource.matchAll(/require\(([^)]+)\)/g), (item) => item[1]);
const forbidden = {
  captionOrTranscript: /caption|transcript|subtitle|diari[sz]ation/i.test(plannerSource),
  hostBridge: /hostJsonCall|evalScript|CSInterface|applyAutoEditActions|applyAiEditPlan/.test(plannerSource),
  dom: /document\.|querySelector|createElement|getElementById/.test(plannerSource),
  networkOrProcess: /child_process|XMLHttpRequest|\bfetch\s*\(|https?:\/\//.test(plannerSource),
  debugOutput: /console\.|\bdebugger\b/.test(plannerSource),
  es6IntegerBuiltin: /Number\.isInteger/.test(plannerSource)
};

assert.equal(sha256(modelSource), "990b5a031e9ad6198a302fe2793c86ee3434899ff3209e36afb502bd307b23c9");
assert.equal(sha256(plannerSource), "66f6c1b49193fe4ca845894a3f5b9c6fa3de4d8ee90e5f9f69506ae1d7c85ad8");
assert.equal(pureLines(modelSource) <= 250, true);
assert.equal(pureLines(plannerSource) <= 250, true);
assert.equal(namedFunctions.every((item) => item.parameterCount <= 3), true);
assert.deepEqual(requires, ['"./auto-edit-model.js"']);
assert.equal(Object.values(forbidden).some(Boolean), false);

console.log(JSON.stringify({
  scenario: "source-scope-loc-architecture-audit",
  hashes: { model: sha256(modelSource), planner: sha256(plannerSource) },
  pureLoc: { model: pureLines(modelSource), planner: pureLines(plannerSource) },
  maximumNamedFunctionParameters: Math.max(...namedFunctions.map((item) => item.parameterCount)),
  requires,
  forbidden,
  productionBoundary: "pure planner only; no DOM, host, process, network, transcript, caption, or mutation call"
}, null, 2));
