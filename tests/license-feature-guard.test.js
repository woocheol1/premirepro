"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { create } = require("../client/license-feature-guard");
const presetHost = require("../client/premiere-preset-palette-host");

function fixture(allowed) {
  const calls = [];
  const statuses = [];
  const denials = [];
  const guard = create({
    request: async (path, options) => {
      calls.push({ path, options });
      return { ok: true, status: { allowed, state: allowed ? "ACTIVE_ONLINE" : "REVOKED", enforcementEnabled: true } };
    },
    onStatus: status => statuses.push(status),
    onDenied: status => denials.push(status)
  });
  return { guard, calls, statuses, denials };
}

function extract(file, name) {
  const text = fs.readFileSync(file, "utf8");
  const match = new RegExp("  (?:async )?function " + name + "[(]").exec(text);
  assert.ok(match, name);
  const start = match.index;
  const end = text.indexOf("\n  function ", start + 5);
  const asyncEnd = text.indexOf("\n  async function ", start + 5);
  return text.slice(start, Math.min(...[end, asyncEnd].filter(n => n > start)));
}

test("denied authorization never invokes paid work and publishes account recovery", async () => {
  const f = fixture(false);
  let executed = false;
  await assert.rejects(f.guard.run(() => { executed = true; }), /계정/);
  assert.equal(executed, false);
  assert.equal(f.denials[0].state, "REVOKED");
  assert.equal(f.calls[0].path, "/api/license/authorize");
  assert.equal(f.calls[0].options.method, "POST");
});

test("each paid invocation obtains fresh bridge authorization", async () => {
  const f = fixture(true);
  assert.equal(await f.guard.run(() => 17), 17);
  assert.equal(await f.guard.run(() => 18), 18);
  assert.equal(f.calls.length, 2);
});

test("missing and malformed authorization responses fail closed", async () => {
  for (const response of [null, { ok: true }, { ok: true, status: {} }, { ok: true, status: { allowed: false } }]) {
    const guard = create({ request: async () => response });
    await assert.rejects(guard.run(() => assert.fail("must not run")));
  }
  const guard = create({ request: async () => { throw new Error("bridge offline"); } });
  await assert.rejects(guard.run(() => assert.fail("must not run")), /bridge offline/);
});

test("inspection and recovery work without authorization while mutations and unknown calls do not", async () => {
  const f = fixture(false);
  for (const name of ["getContext", "rollbackSilenceRemovalTransaction", "commitSilenceRemovalTransaction", "rollbackAutoEditTransaction", "retryAutoEditCleanup", "finalizeAutoEditTransaction"]) {
    assert.equal(await f.guard.host(name, () => name), name);
  }
  assert.equal(f.calls.length, 0);
  for (const name of ["applyActions", "applyAutoEditBatch", "beginAutoEditTransaction", "applyPremiereEffectToSelection", "futurePaidOperation"]) {
    await assert.rejects(f.guard.host(name, () => assert.fail("must not run")));
  }
});

for (const file of ["client/index.js", "client/effect-palette.js"]) {
  test(file + " host boundary denies before host dispatch", async () => {
    const f = fixture(false);
    const context = vm.createContext({ window: { TFAgentLicenseFeatureGuard: f.guard }, authorizedHostJsonCall: () => assert.fail("host must not run") });
    vm.runInContext(extract(file, "hostJsonCall"), context);
    await assert.rejects(context.hostJsonCall("applyPremiereEffectToSelection", {}));
    assert.equal(f.denials.length, 1);
  });
}

test("standalone preset palette denies before evalScript and allows an authenticated apply", async () => {
  let calls = 0;
  const options = { path: require("node:path"), extensionPath: ".", evalScript: (_, cb) => { calls++; cb('{"status":"confirmed"}'); } };
  await assert.rejects(presetHost.create(options).apply({ name: "Blur" }), /LICENSE_REQUIRED/);
  await assert.rejects(presetHost.create({ ...options, licenseGuard: fixture(false).guard }).apply({ name: "Blur" }));
  assert.equal(calls, 0);
  await presetHost.create({ ...options, licenseGuard: fixture(true).guard }).apply({ name: "Blur" });
  assert.equal(calls, 1);
});

for (const name of ["runGpuTts", "generateTtsWithPayload", "generateRemoteProviderWithExplicitSave", "runWhisperx", "runWhisperxWithWorker", "runCodexCli", "runFfmpegSilencedetect", "runFfmpegMulticamAudioAnalysis", "downloadMediaResult", "runFrameAiGenerationCandidate"]) {
  test(name + " rejects before touching local worker or filesystem dependencies", async () => {
    const f = fixture(false);
    const context = vm.createContext({ window: { TFAgentLicenseFeatureGuard: f.guard } });
    vm.runInContext(extract("client/index.js", name), context);
    await assert.rejects(context[name](), error => error.code === "LICENSE_REQUIRED");
    assert.equal(f.denials.length, 1);
  });
}

for (const name of ["generateAutoEditProposal", "generateFrameAiImageWithRequest", "generateFrameAiImageBatch", "generateFrameAiThumbnailImage", "generateFrameAiImage", "scanSilenceRemoval", "analyzeMulticamSpeakers", "generateTtsFromInput", "generateRemoteTtsFromInput", "regenerateTtsResultSegment", "previewTtsVoiceSample", "generateSubtitleFromSelection", "exportSubtitleSrt", "correctCurrentSubtitleWithCodex", "translateCurrentSubtitleWithCodex", "analyzeCurrentSubtitleInsights"]) {
  test(name + " denied UI start returns without touching feature state", async () => {
    const f = fixture(false);
    const context = vm.createContext({ window: { TFAgentLicenseFeatureGuard: f.guard } });
    vm.runInContext(extract("client/index.js", name), context);
    assert.equal(await context[name](), null);
    assert.equal(f.denials.length, 1);
  });
}

test("cutout denies before starting worker but cancellation remains available", async () => {
  const text = fs.readFileSync("client/cutout-controller.js", "utf8");
  const start = text.indexOf("    async function run() {");
  const end = text.indexOf("\n    function ", start + 5);
  const source = text.slice(start, end);
  const messages = [];
  const context = vm.createContext({ busy: false, canRun: () => true, root: { TFAgentLicenseFeatureGuard: fixture(false).guard }, setStatus: text => messages.push(text) });
  vm.runInContext(source, context);
  await context.run();
  assert.equal(messages.length, 1);
  context.busy = true;
  context.cancelToken = {};
  context.adapter = { cancelRun: () => true };
  context.lastProgressPercent = 10;
  context.selectionMode = "auto";
  context.setProgress = () => {};
  context.setStage = () => {};
  await context.run();
  assert.equal(context.cancelRequested, true);
});

test("standalone palette denial opens the main account recovery panel", async () => {
  const opened = [];
  const root = {
    document: { getElementById: () => null },
    CustomEvent: function (name, options) { this.type = name; this.detail = options.detail; },
    dispatchEvent() {},
    CSInterface: function () { this.requestOpenExtension = id => opened.push(id); },
    TFAgentLicenseBridge: { request: async () => ({ ok: true, status: { allowed: false, state: "REVOKED" } }) }
  };
  vm.runInNewContext(fs.readFileSync("client/license-feature-guard.js", "utf8"), { window: root });
  await assert.rejects(root.TFAgentLicenseFeatureGuard.authorize());
  assert.deepEqual(opened, ["com.dnal.premiereagent.panel"]);
});
