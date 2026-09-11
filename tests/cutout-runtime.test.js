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

const fs = require("node:fs");
const os = require("node:os");

test("cutout stages a complete worker bundle inside each job without granting CEP access", (t) => {
  // Given: the installed worker lives outside the Codex workspace.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-worker-test-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const runtime = runtimeApi.create({ fs, path, process });
  const source = path.resolve(__dirname, "../client/cutout-worker.py");
  const jobs = [path.join(directory, "job-a"), path.join(directory, "job-b")];

  // When: separate jobs prepare the same installed bundle.
  const workers = jobs.map((job) => runtime.prepareWorker(source, job));

  // Then: imports and the pinned model lock stay local, byte-identical and isolated.
  assert.notEqual(workers[0], workers[1]);
  for (let index = 0; index < workers.length; index += 1) {
    assert.equal(workers[index], path.join(jobs[index], "worker", "client", "cutout-worker.py"));
    for (const name of ["cutout-worker.py", "cutout_engine.py", "cutout_pipeline.py", "cutout_selection.py"]) {
      assert.deepEqual(fs.readFileSync(path.join(path.dirname(workers[index]), name)), fs.readFileSync(path.join(path.dirname(source), name)));
    }
    assert.deepEqual(fs.readFileSync(path.join(jobs[index], "worker/runtime-lock.json")), fs.readFileSync(path.resolve(__dirname, "../runtime-lock.json")));
  }
  fs.writeFileSync(workers[0], "job-a-only");
  assert.deepEqual(fs.readFileSync(workers[1]), fs.readFileSync(source));
});

test("cutout stops before Codex when its worker bundle is incomplete", (t) => {
  // Given: an incomplete installed bundle.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-worker-missing-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const source = path.join(directory, "installed/client/cutout-worker.py");
  fs.mkdirSync(path.dirname(source), { recursive: true });
  fs.writeFileSync(source, "worker");
  const runtime = runtimeApi.create({ fs, path, process });

  // When / Then: staging reports the exact missing module instead of launching Codex.
  assert.throws(() => runtime.prepareWorker(source, path.join(directory, "job")), /cutout_engine\.py/);
});
