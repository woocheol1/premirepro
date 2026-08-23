const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const model = require("../client/cutout-model.js");

test("cutout output path is a managed PNG with a stable sidecar", () => {
  const result = model.buildOutputPaths(
    "C:\\Source\\여우 캐릭터.jpg",
    "C:\\Users\\Tester\\AppData\\Local\\TFAgent",
    "20260821-142530"
  );

  assert.equal(result.directory, path.win32.join("C:\\Users\\Tester\\AppData\\Local\\TFAgent", "cutouts", "20260821-142530"));
  assert.equal(result.outputPath, path.win32.join(result.directory, "여우 캐릭터-cutout.png"));
  assert.equal(result.reportPath, result.outputPath + ".json");
  assert.equal(result.keepRegionsPath, path.win32.join(result.directory, "여우 캐릭터-keep-regions.json"));
  assert.equal(result.keepMaskPath, path.win32.join(result.directory, "여우 캐릭터-keep-mask.png"));
  assert.equal(result.refinedOutputPath, path.win32.join(result.directory, "여우 캐릭터-cutout-refined.png"));
  assert.equal(result.codexOutputPath, path.win32.join(result.directory, "codex-result.json"));
  assert.equal(result.progressPath, path.win32.join(result.directory, "cutout-progress.json"));
});

test("playhead capture path is a managed PNG input", () => {
  const capturePath = model.buildCapturePath(
    "C:\\Users\\Tester\\AppData\\Local\\TFAgent",
    "20260821-223000"
  );

  assert.equal(
    capturePath,
    path.win32.join("C:\\Users\\Tester\\AppData\\Local\\TFAgent", "cutouts", "captures", "playhead-20260821-223000.png")
  );
});

test("nested rembg model path resolves to the runtime model home", () => {
  const modelHome = model.inferModelHome(
    "C:\\Users\\Tester\\AppData\\Local\\TFAgent\\models\\rembg\\models\\u2net\\u2net.onnx",
    "C:\\Users\\Tester\\AppData\\Local\\TFAgent"
  );

  assert.equal(modelHome, path.win32.join("C:\\Users\\Tester\\AppData\\Local\\TFAgent", "models", "rembg"));
});

test("Codex prompt delegates only the deterministic local cutout worker", () => {
  const prompt = model.buildCodexPrompt({
    pythonPath: "C:\\TFAgent\\envs\\cutout\\.venv\\Scripts\\python.exe",
    workerPath: "C:\\Extension\\client\\cutout-worker.py",
    inputPath: "C:\\Source\\fox.png",
    outputPath: "C:\\Jobs\\fox-cutout.png",
    keepMaskPath: "C:\\Jobs\\fox-keep-mask.png",
    keepRegionsPath: "C:\\Jobs\\fox-keep-regions.json",
    modelHome: "C:\\TFAgent\\models\\rembg"
  });

  assert.match(prompt, /local cutout command/);
  assert.match(prompt, /--quality 'fast'/);
  assert.match(prompt, /--selection 'brush'/);
  assert.match(prompt, /decontaminate/);
  assert.match(prompt, /Do not use image generation/i);
  assert.match(prompt, /cutout-worker\.py/);
  assert.match(prompt, /--input/);
  assert.match(prompt, /--output/);
  assert.match(prompt, /--keep-mask/);
  assert.match(prompt, /--keep-regions/);
  assert.match(prompt, /fox-keep-regions\.json/);
  assert.match(prompt, /fox-keep-mask\.png/);
  assert.match(prompt, /--model-home/);
  assert.match(prompt, /exactly once/i);
});

test("cutout command maps all quality and selection modes to explicit worker arguments", () => {
  const cases = [
    { qualityMode: "precision", selectionMode: "brush", hasBrushFiles: true },
    { qualityMode: "precision", selectionMode: "automatic", hasBrushFiles: false },
    { qualityMode: "fast", selectionMode: "brush", hasBrushFiles: true },
    { qualityMode: "fast", selectionMode: "automatic", hasBrushFiles: false }
  ];

  for (const current of cases) {
    const prompt = model.buildCodexPrompt({
      pythonPath: "C:\\TFAgent\\envs\\cutout\\.venv\\Scripts\\python.exe",
      workerPath: "C:\\Extension\\client\\cutout-worker.py",
      inputPath: "C:\\Source\\fox.png",
      outputPath: "C:\\Jobs\\fox-cutout.png",
      keepMaskPath: "C:\\Jobs\\fox-keep-mask.png",
      keepRegionsPath: "C:\\Jobs\\fox-keep-regions.json",
      progressPath: "C:\\Jobs\\cutout-progress.json",
      modelHome: "C:\\TFAgent\\models\\rembg",
      qualityMode: current.qualityMode,
      selectionMode: current.selectionMode
    });

    assert.match(prompt, new RegExp(`--quality '${current.qualityMode}'`));
    assert.match(prompt, new RegExp(`--selection '${current.selectionMode}'`));
    assert.match(prompt, /--progress 'C:\\Jobs\\cutout-progress\.json'/);
    assert.equal(prompt.includes("--keep-mask"), current.hasBrushFiles);
    assert.equal(prompt.includes("--keep-regions"), current.hasBrushFiles);
  }
});

test("verification report requires real RGBA transparency", () => {
  const valid = model.parseVerificationReport(JSON.stringify({
    ok: true,
    outputPath: "C:\\Jobs\\fox-cutout.png",
    format: "PNG",
    mode: "RGBA",
    width: 1254,
    height: 1254,
    alphaMin: 0,
    alphaMax: 255,
    transparentPixels: 100,
    opaquePixels: 200,
    model: "u2net",
    decontaminate: true
  }));

  assert.equal(valid.ok, true);
  assert.equal(valid.alphaMin, 0);
  assert.throws(() => model.parseVerificationReport(JSON.stringify({
    ok: true,
    format: "PNG",
    mode: "RGB",
    alphaMin: 255,
    alphaMax: 255,
    transparentPixels: 0,
    opaquePixels: 300
  })), /알파/);
});

test("timeline payload inserts a verified PNG at the current playhead", () => {
  const payload = model.buildTimelinePayload({
    outputPath: "C:\\Jobs\\fox-cutout.png",
    durationSeconds: 5
  });

  assert.deepEqual(payload, {
    path: "C:\\Jobs\\fox-cutout.png",
    name: "fox-cutout.png",
    extension: "png",
    assetType: "image",
    durationSeconds: 5,
    mode: "insert",
    preferEmptyVideoTrack: true,
    preferEmptyAudioTrack: false,
    requireEmptyTimelineTrack: true,
    allowCreateVideoTrack: true,
    targetBinPath: ["TFagent", "PNG"],
    source: "utility-cutout-u2net",
    assetId: "utility-cutout:C:\\Jobs\\fox-cutout.png"
  });
});
