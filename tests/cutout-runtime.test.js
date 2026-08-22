const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const runtimeApi = require("../client/cutout-runtime.js");

test("cutout runtime resolves worker paths without an undefined browser root", () => {
  const runtime = runtimeApi.create({
    fs: { existsSync: () => false },
    path: path.win32,
    os: { homedir: () => "C:\\Users\\Tester" },
    process: { platform: "win32", env: {} },
    localRoot: "C:\\Users\\Tester\\AppData\\Local\\TFAgent",
    model: { inferModelHome: () => "C:\\Models" }
  });

  assert.doesNotThrow(() => runtime.paths());
  assert.equal(runtime.paths().worker, path.win32.join(".", "client", "cutout-worker.py"));
});
