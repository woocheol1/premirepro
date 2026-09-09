const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.resolve(__dirname, "../client/index.js"), "utf8").replace(/\r\n/g, "\n");

function extract(name) {
  const match = source.match(new RegExp(`  (?:async )?function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}`));
  assert.ok(match, `${name} must exist`);
  return match[0];
}

function harness() {
  const pending = [];
  const progress = [];
  const statuses = [];
  const stages = [];
  const state = { frameAiSource: { sourceFramePath: "/source.png", sequenceName: "Portrait", playheadTime: 12 }, frameAiPollToken: 0 };
  const context = {
    state,
    els: { frameAiConcurrentCheck: { checked: true }, frameAiGenerationCountInput: { value: "2" }, frameAiPromptInput: { value: "change lighting" } },
    window: { TFAgentLicenseFeatureGuard: { authorize: async () => {} } },
    trimText: value => String(value).trim(),
    frameAiFileSequence: 0,
    node: { path: path.posix, fs: { existsSync: () => false } },
    pasteTimestamp: () => "same-millisecond",
    fallbackUniqueMediaFileName: name => name,
    frameAiGeneratedDir: () => "/generated",
    frameAiCodexDir: () => "/codex",
    agentLocalRoot: () => "/agent",
    FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS: 100,
    FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS: 1000,
    codexAdapterDeps: () => ({}),
    codexAdapter: {
      runCodexImagegenAppServer: (runner, payload) => new Promise((resolve, reject) => pending.push({ payload, resolve, reject })),
      buildImagegen2Prompt: payload => payload,
      runCodexCli: async () => { throw new Error("fallback failed"); }
    },
    parseFrameAiImagegen2Response: JSON.parse,
    verifyFrameAiImagegen2Output: (json, sourcePath, outputPath) => {
      assert.equal(json.outputPath, outputPath);
      assert.equal(sourcePath, "/source.png");
      return json;
    },
    verifyExistingFrameAiFile: () => {},
    detectCodexRunner: () => ({ command: "codex" }),
    frameAiReferencePayload: () => [{ path: "/person.png", role: "identity reference" }],
    frameAiAspectRatio: () => "9:16",
    setFrameAiGenerating: value => { state.frameAiGenerating = value; },
    setFrameAiStatus: (message, error) => statuses.push({ message, error }),
    setFrameAiStage: (stage, message) => stages.push({ stage, message }),
    updateFrameAiBatchProgress: (done, total) => progress.push([done, total]),
    renderFrameAiPanel: () => {},
    frameAiAutoAddEnabled: () => false,
    errorMessage: error => error.message,
  };
  const names = ["frameAiGenerationCount", "uniqueFrameAiFilePath", "uniqueFrameAiOutputPath", "uniqueFrameAiResponsePath", "runFrameAiGenerationCandidate", "generateFrameAiImageBatch", "generateFrameAiImage"];
  vm.createContext(context);
  vm.runInContext(names.map(extract).join("\n"), context);
  return { context, state, pending, progress, statuses, stages };
}

async function started(h, count) {
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.pending.length, count, "every candidate must start before any response settles");
  assert.equal(h.state.frameAiGenerating, true);
  assert.deepEqual(h.progress, [[0, count]]);
}

function succeed(candidate) {
  candidate.resolve({ stdout: JSON.stringify({ outputPath: candidate.payload.outputPath }) });
}

for (const count of [2, 3]) {
  test(`${count} frame candidates run concurrently with distinct outputs and stable selection`, async () => {
    const h = harness();
    h.context.els.frameAiGenerationCountInput.value = String(count);
    const running = h.context.generateFrameAiImage();
    await started(h, count);
    assert.equal(new Set(h.pending.map(item => item.payload.outputPath)).size, count);
    h.pending.forEach((item, index) => {
      assert.equal(item.payload.variantIndex, index + 1);
      assert.equal(item.payload.variantCount, count);
      assert.equal(item.payload.aspectRatio, "9:16");
      assert.equal(item.payload.referenceImages[0].path, "/person.png");
    });
    h.pending.slice().reverse().forEach(succeed);
    await running;
    assert.equal(h.state.frameAiGeneratedResults.length, count);
    assert.equal(h.state.frameAiGenerated.variantIndex, 1);
    assert.equal(h.state.frameAiGenerating, false);
    assert.deepEqual(h.progress.at(-1), [count, count]);
  });
}

test("partial candidate failure retains successful results and reports failed count", async () => {
  const h = harness();
  const running = h.context.generateFrameAiImageBatch("change lighting", 3);
  await started(h, 3);
  h.pending[0].reject(new Error("app-server failed"));
  succeed(h.pending[1]);
  succeed(h.pending[2]);
  await running;
  assert.equal(h.state.frameAiGeneratedResults.length, 2);
  assert.equal(h.state.frameAiGenerated.variantIndex, 2);
  assert.match(h.statuses.at(-1).message, /실패 1개/);
  assert.equal(h.statuses.at(-1).error, true);
  assert.deepEqual(h.progress.at(-1), [3, 3]);
  assert.equal(h.state.frameAiGenerating, false);
});

test("all candidate failures clear stale results and release generation state", async () => {
  const h = harness();
  h.state.frameAiGenerated = { outputPath: "/old.png" };
  const running = h.context.generateFrameAiImageBatch("change lighting", 2);
  await started(h, 2);
  h.pending.forEach(item => item.reject(new Error("app-server failed")));
  await running;
  assert.equal(h.state.frameAiGenerated, null);
  assert.equal(h.state.frameAiGeneratedResults.length, 0);
  assert.equal(h.stages.at(-1).stage, "failed");
  assert.match(h.statuses.at(-1).message, /fallback failed/);
  assert.equal(h.state.frameAiGenerating, false);
});

test("concurrency toggle routes a single request and clamps batch count to two or three", async () => {
  const h = harness();
  h.context.els.frameAiConcurrentCheck.checked = false;
  let request;
  h.context.generateFrameAiImageWithRequest = async value => { request = value; };
  await h.context.generateFrameAiImage();
  assert.equal(request, "change lighting");
  assert.equal(h.pending.length, 0);
  h.context.els.frameAiConcurrentCheck.checked = true;
  for (const [input, expected] of [["1", 2], ["2", 2], ["3", 3], ["9", 3], ["invalid", 2]]) {
    h.context.els.frameAiGenerationCountInput.value = input;
    assert.equal(h.context.frameAiGenerationCount(), expected);
  }
});


test("candidate authorization rejection is a failed candidate rather than a null success", async () => {
  const h = harness();
  h.context.window.TFAgentLicenseFeatureGuard.authorize = async () => { throw new Error("authorization denied"); };
  await assert.rejects(
    h.context.runFrameAiGenerationCandidate({ command: "codex" }, { sourceFramePath: "/source.png" }, 1, 2),
    /authorization denied/
  );
  assert.equal(h.pending.length, 0);
});
