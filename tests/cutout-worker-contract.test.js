const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("cutout worker is deterministic, alpha-verifying, and sidecar-backed", () => {
  const worker = fs.readFileSync(path.join(repoRoot, "client", "cutout-worker.py"), "utf8");
  const engine = fs.readFileSync(path.join(repoRoot, "client", "cutout_engine.py"), "utf8");
  const pipeline = fs.readFileSync(path.join(repoRoot, "client", "cutout_pipeline.py"), "utf8");
  const selection = fs.readFileSync(path.join(repoRoot, "client", "cutout_selection.py"), "utf8");

  assert.match(worker, /^#!\/usr\/bin\/env -S uv run --script/m);
  assert.match(worker, /rembg==/);
  assert.match(worker, /Pillow==/);
  assert.match(engine, /"sam"/);
  assert.match(engine, /"birefnet-general-lite"/);
  assert.match(engine, /"u2net"/);
  assert.match(engine, /alpha_matting=False/);
  assert.match(engine, /post_process_mask=False/);
  assert.match(engine, /decontaminate=True/);
  assert.match(engine, /alphaMin/);
  assert.match(engine, /transparentPixels/);
  assert.match(engine, /selectedPixels/);
  assert.match(engine, /output_path\.with_suffix\(output_path\.suffix \+ "\.json"\)/);
  assert.match(pipeline, /class ProgressWriter/);
  assert.match(selection, /parse_brush_regions/);
  assert.match(selection, /select_marked_foreground/);
});

test("cutout worker checks the nested model path produced by rembg 2.0.81", () => {
  const worker = fs.readFileSync(path.join(repoRoot, "client", "cutout-worker.py"), "utf8");

  assert.match(worker, /Path\("models\/u2net\/u2net\.onnx"\)/);
  assert.match(worker, /Path\("models\/sam\/sam_vit_b_01ec64\.encoder\.onnx"\)/);
  assert.match(worker, /Path\("models\/sam\/sam_vit_b_01ec64\.decoder\.onnx"\)/);
  assert.match(worker, /Path\("models\/birefnet-general-lite\/birefnet-general-lite\.onnx"\)/);
  assert.match(worker, /sha256_matches/);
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
  assert.match(installer, /uv pip install --python \$python --system --break-system-packages @packages/);
  assert.doesNotMatch(installer, /Join-Path \(if \(/);
  assert.match(installer, /--quality\s+all/);
  assert.match(installer, /Set-TFAgentComponentState -Name "cutout"/);
  assert.match(setup, /Background removal|Cutout|누끼/i);
  assert.match(packager, /install-background-removal\.ps1/);
  for (const entry of ["install-background-removal.ps1", "client\\cutout-model.js", "client\\cutout-runtime.js", "client\\cutout-mask-editor.js", "client\\cutout-edge-refiner.js", "client\\cutout-controller.js", "client\\cutout-worker.py", "client\\cutout_engine.py", "client\\cutout_pipeline.py", "client\\cutout_selection.py", "client\\cutout.css"]) {
    assert.match(verifier, new RegExp(entry.replace(/[.\\]/g, "\\$&")));
  }
  assert.match(verifier, /\.onnx/);
});

test("Codex workspace includes the managed model, environment, and output roots", () => {
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");

  assert.match(controller, /runCodexCli\(runner, prompt, \{/);
  assert.match(controller, /cwd: options\.localRoot,/);
  assert.match(controller, /fsRef\.copyFileSync\(sourcePath, outputs\.sourceCopyPath\)/);
  assert.match(controller, /inputPath: outputs\.sourceCopyPath/);
  assert.ok(controller.includes("runtime.prepareWorker(paths.worker, outputs.directory)"));
  assert.ok(controller.includes("workerPath: workerPath"));
  assert.match(controller, /additionalDirectories: \[\]/);
  assert.doesNotMatch(controller, /additionalDirectories: \[[^\]]*dirname\(sourcePath\)/);
  assert.doesNotMatch(controller, /additionalDirectories: \[[^\]]*dirname\(paths\.worker\)/);
  assert.doesNotMatch(controller, /runCodexCli\(runner, prompt, \{ cwd: outputs\.directory,/);
});

test("cutout controller reuses Premiere playhead capture without exposing runtime repair", () => {
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");

  assert.match(controller, /hostJsonCall\("captureCurrentFrameImage"/);
  assert.match(controller, /buildCapturePath/);
  assert.doesNotMatch(controller, /openRuntimeSettings/);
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
  const css = fs.readFileSync(path.join(repoRoot, "client", "cutout.css"), "utf8");
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");
  const editor = fs.readFileSync(path.join(repoRoot, "client", "cutout-mask-editor.js"), "utf8");

  for (const id of ["cutoutBrushButton", "cutoutEraserButton", "cutoutBrushSizeInput", "cutoutZoomOutButton", "cutoutZoomInButton", "cutoutZoomValue", "clearCutoutMaskButton", "cutoutExpandEditorButton", "cutoutMaskCanvas", "cutoutBrushCursor"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /id="cutoutBrushSizeInput"[^>]*min="10"[^>]*max="150"/);
  assert.match(editor, /destination-out/);
  assert.match(editor, /brushRegions\.push\(activeBrushRegion\)/);
  assert.match(editor, /version:\s*2,\s*width:\s*maskCanvas\.width,\s*height:\s*maskCanvas\.height,\s*regions:\s*regions/);
  assert.match(editor, /bounds:\s*bounds/);
  assert.match(editor, /point:\s*\[Math\.round\(region\.point\.x\),\s*Math\.round\(region\.point\.y\)\]/);
  assert.match(editor, /markedPixels:\s*markedPixels/);
  assert.match(editor, /setSelectionEnabled/);
  assert.match(editor, /pointerdown/);
  assert.match(editor, /pointerenter/);
  assert.match(editor, /brushSize \* scale/);
  assert.match(editor, /ctrlKey/);
  assert.match(editor, /Math\.max\(50, Math\.min\(400,/);
  assert.match(css, /\.cutout-preview-grid\.editor-expanded/);
  for (const className of ["cutout-tool-segment", "cutout-tool-button", "cutout-icon-button", "cutout-quiet-button", "cutout-focus-button", "cutout-action-input", "cutout-action-input-primary", "cutout-action-run", "cutout-action-timeline"]) {
    assert.match(html, new RegExp(`class="[^"]*${className}`));
  }
  assert.match(css, /--cutout-control-height:\s*30px/);
  assert.match(css, /--cutout-compact-control-height:\s*28px/);
  assert.match(css, /--cutout-motion-fast:\s*140ms/);
  assert.match(css, /\.cutout-tool-segment/);
  assert.match(css, /\.cutout-action-input-primary/);
  assert.match(css, /\.cutout-action-timeline/);
  assert.match(css, /button:focus-visible/);
  assert.match(editor, /cutoutExpandEditorButton/);
  assert.match(editor, /event\.key !== "Escape"/);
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

test("cutout precision controls expose optional brush selection and worker-backed progress", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "cutout.css"), "utf8");
  const controller = fs.readFileSync(path.join(repoRoot, "client", "cutout-controller.js"), "utf8");

  for (const id of [
    "cutoutQualityPrecisionButton",
    "cutoutQualityFastButton",
    "cutoutUseBrushCheck",
    "cutoutProgressBar",
    "cutoutProgressFill",
    "cutoutProgressPercent",
    "cutoutProgressMessage",
    "cutoutOpenSettingsButton"
  ]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /id="cutoutUseBrushCheck"[^>]*checked/);
  assert.match(html, /id="cutoutProgressBar"[^>]*role="progressbar"[^>]*aria-valuemin="0"[^>]*aria-valuemax="100"[^>]*aria-valuenow="0"/);
  assert.match(html, /id="cutoutProgressMessage"[^>]*aria-live="polite"/);
  assert.match(css, /\.cutout-mode-controls/);
  assert.match(css, /\.cutout-progress-track/);
  assert.match(controller, /qualityMode = "precision"/);
  assert.match(controller, /selectionMode = "brush"/);
  assert.match(controller, /setInterval\([^,]+, 250\)/);
  assert.match(controller, /cancelToken/);
  assert.match(controller, /adapter\.cancelRun/);
  assert.match(controller, /maskEditor\.setSelectionEnabled/);
});
