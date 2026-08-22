const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("cutout worker is deterministic, alpha-verifying, and sidecar-backed", () => {
  const worker = fs.readFileSync(path.join(repoRoot, "client", "cutout-worker.py"), "utf8");

  assert.match(worker, /^#!\/usr\/bin\/env -S uv run --script/m);
  assert.match(worker, /rembg==/);
  assert.match(worker, /Pillow==/);
  assert.match(worker, /new_session\("u2net"/);
  assert.match(worker, /remove\([\s\S]*session=session[\s\S]*alpha_matting=False[\s\S]*post_process_mask=False/);
  assert.match(worker, /decontaminate=True/);
  assert.match(worker, /alphaMin/);
  assert.match(worker, /transparentPixels/);
  assert.match(worker, /keep_mask/);
  assert.match(worker, /select_marked_foreground/);
  assert.match(worker, /selectedPixels/);
  assert.match(worker, /output_path\.with_suffix\(output_path\.suffix \+ "\.json"\)/);
});

test("cutout worker checks the nested model path produced by rembg 2.0.81", () => {
  const worker = fs.readFileSync(path.join(repoRoot, "client", "cutout-worker.py"), "utf8");

  assert.match(worker, /model_home \/ "models" \/ "u2net" \/ "u2net\.onnx"/);
});

test("cutout runtime is pinned, isolated, packaged, and visible to setup", () => {
  const lock = JSON.parse(fs.readFileSync(path.join(repoRoot, "runtime-lock.json"), "utf8"));
  const common = fs.readFileSync(path.join(repoRoot, "runtime-common.ps1"), "utf8");
  const installer = fs.readFileSync(path.join(repoRoot, "install-background-removal.ps1"), "utf8");
  const setup = fs.readFileSync(path.join(repoRoot, "setup-tf-agent.ps1"), "utf8");
  const packager = fs.readFileSync(path.join(repoRoot, "package-premiere-agent.ps1"), "utf8");
  const verifier = fs.readFileSync(path.join(repoRoot, "verify-premiere-agent-package.ps1"), "utf8");

  assert.match(lock.python_packages.rembg, /^\d/);
  assert.match(lock.python_packages.pillow, /^\d/);
  assert.match(common, /"cutout"/);
  assert.match(installer, /Ensure-TFAgentComponentVenv -Name "cutout"/);
  assert.match(installer, /Set-TFAgentComponentState -Name "cutout"/);
  assert.match(setup, /Background removal|Cutout|누끼/i);
  assert.match(packager, /install-background-removal\.ps1/);
  for (const entry of ["install-background-removal.ps1", "client\\cutout-model.js", "client\\cutout-runtime.js", "client\\cutout-mask-editor.js", "client\\cutout-edge-refiner.js", "client\\cutout-controller.js", "client\\cutout-worker.py", "client\\cutout.css"]) {
    assert.match(verifier, new RegExp(entry.replace(/[.\\]/g, "\\$&")));
  }
});

test("Codex workspace includes the managed model, environment, and output roots", () => {
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");

  assert.match(controller, /runCodexCli\(runner, prompt, \{/);
  assert.match(controller, /cwd: options\.localRoot,/);
  assert.match(controller, /additionalDirectories: \[pathRef\.dirname\(paths\.worker\), pathRef\.dirname\(sourcePath\)\]/);
  assert.doesNotMatch(controller, /runCodexCli\(runner, prompt, \{ cwd: outputs\.directory,/);
});

test("cutout controller reuses Premiere playhead capture and delegates runtime repair to settings", () => {
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");

  assert.match(controller, /hostJsonCall\("captureCurrentFrameImage"/);
  assert.match(controller, /buildCapturePath/);
  assert.match(controller, /options\.openRuntimeSettings\(\)/);
  assert.doesNotMatch(controller, /install-background-removal\.ps1/);
  assert.doesNotMatch(controller, /childProcess\.execFile/);
});

test("CEP Node process module anchors the managed Windows cutout paths", () => {
  const index = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const initializeCutout = index.match(/function initializeCutout\(\) \{([\s\S]*?)\n  function detectHost/);
  const codexDeps = index.match(/function codexAdapterDeps\(\) \{([\s\S]*?)\n  function detectCodexRunner/);

  assert.match(index, /process:\s*typeof process !== "undefined" \? process : require\("process"\)/);
  assert.match(index, /var processRef = node\.process \|\|/);
  assert.ok(initializeCutout, "initializeCutout is missing");
  assert.ok(codexDeps, "codexAdapterDeps is missing");
  assert.match(initializeCutout[1], /process:\s*node\.process \|\| \(typeof process/);
  assert.match(codexDeps[1], /process:\s*node\.process \|\| \(typeof process/);
});

test("cutout foreground editor exposes brush, eraser, zoom, and a managed keep mask", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");
  const editor = fs.readFileSync(path.join(repoRoot, "client", "cutout-mask-editor.js"), "utf8");

  for (const id of ["cutoutBrushButton", "cutoutEraserButton", "cutoutBrushSizeInput", "cutoutZoomOutButton", "cutoutZoomInButton", "cutoutZoomValue", "clearCutoutMaskButton", "cutoutMaskCanvas", "cutoutBrushCursor"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /id="cutoutBrushSizeInput"[^>]*min="10"[^>]*max="150"/);
  assert.match(editor, /destination-out/);
  assert.match(editor, /pointerdown/);
  assert.match(editor, /pointerenter/);
  assert.match(editor, /brushSize \* scale/);
  assert.match(editor, /ctrlKey/);
  assert.match(editor, /Math\.max\(50, Math\.min\(400,/);
  assert.match(controller, /keepMaskPath/);
  assert.match(controller, /saveMask/);
});

test("cutout result editor exposes real-time zero-to-twenty pixel edge refinement", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");
  const refiner = fs.readFileSync(path.join(repoRoot, "client", "cutout-edge-refiner.js"), "utf8");

  assert.match(html, /id="cutoutEdgeInput"[^>]*min="0"[^>]*max="20"[^>]*value="0"/);
  assert.match(html, /id="cutoutResultCanvas"/);
  assert.match(html, /id="cutoutEdgeWarning"/);
  assert.match(refiner, /requestAnimationFrame/);
  assert.match(refiner, /Uint8Array/);
  assert.match(refiner, /toDataURL\("image\/png"\)/);
  assert.match(controller, /refinedOutputPath/);
});
