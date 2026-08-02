"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const modelPath = path.resolve(__dirname, "../../../../client/auto-edit-model.js");
const commonJs = require(modelPath);
const sandbox = { window: {}, module: { exports: {} }, globalThis: {} };
vm.runInNewContext(fs.readFileSync(modelPath, "utf8"), sandbox, { filename: modelPath });
assert.equal(sandbox.window.TFAutoEditModel, sandbox.module.exports);
assert.deepEqual(Object.keys(sandbox.window.TFAutoEditModel).sort(), Object.keys(commonJs).sort());
console.log("BROWSER_GLOBAL window.TFAutoEditModel");
console.log("COMMONJS_SURFACE " + Object.keys(commonJs).sort().join(","));
console.log("SURFACE_EQUAL true");
