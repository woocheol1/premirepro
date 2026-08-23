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

test("cutout runtime reports every precision and fast model path separately", () => {
  const localRoot = "C:\\Users\\Tester\\AppData\\Local\\TFAgent";
  const runtime = runtimeApi.create({
    fs: { existsSync: () => false },
    path: path.win32,
    os: { homedir: () => "C:\\Users\\Tester" },
    process: { platform: "win32", env: {} },
    localRoot,
    model: { inferModelHome: () => path.win32.join(localRoot, "models", "rembg") }
  });

  const paths = runtime.paths();
  assert.deepEqual(paths.models, {
    u2net: path.win32.join(localRoot, "models", "rembg", "models", "u2net", "u2net.onnx"),
    samEncoder: path.win32.join(localRoot, "models", "rembg", "models", "sam", "sam_vit_b_01ec64.encoder.onnx"),
    samDecoder: path.win32.join(localRoot, "models", "rembg", "models", "sam", "sam_vit_b_01ec64.decoder.onnx"),
    birefnetGeneralLite: path.win32.join(localRoot, "models", "rembg", "models", "birefnet-general-lite", "birefnet-general-lite.onnx")
  });
  assert.deepEqual(paths.missingModels, ["u2net", "samEncoder", "samDecoder", "birefnetGeneralLite"]);
});
