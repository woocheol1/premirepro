"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");

const modelPath = path.resolve(__dirname, "..", "client", "library-design-preview-model.js");
const productionReady = fs.existsSync(modelPath);

function model() {
  return require(modelPath);
}

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tf-library-design-preview-"));
  const sourceRoot = path.join(root, "source");
  const cacheDir = path.join(root, "cache");
  fs.mkdirSync(sourceRoot, { recursive: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, sourceRoot, cacheDir };
}

function cacheFor(cacheDir) {
  return model().createCache({ fs, path, crypto, cacheDir });
}

test("library design preview cache model exists for PSD and AI thumbnail lifecycle", () => {
  assert.equal(productionReady, true, "client/library-design-preview-model.js is not implemented yet");
});

test("library design preview cache model exposes the same browser and CommonJS API", { skip: !productionReady }, () => {
  const code = fs.readFileSync(modelPath, "utf8");
  const sandbox = { window: {}, module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(code, sandbox, { filename: modelPath });
  assert.equal(typeof sandbox.module.exports.createCache, "function");
  assert.equal(typeof sandbox.window.TFAgentLibraryDesignPreviewModel.createCache, "function");
});

test("library design preview cache invalidates a proxy when the source changes", { skip: !productionReady }, (t) => {
  const dirs = fixture(t);
  const sourcePath = path.join(dirs.sourceRoot, "poster.psd");
  const cache = cacheFor(dirs.cacheDir);
  fs.writeFileSync(sourcePath, "first-version");
  const first = cache.describe({ path: sourcePath, ext: "psd" });
  fs.mkdirSync(dirs.cacheDir, { recursive: true });
  fs.writeFileSync(first.proxyPath, "png-one");
  cache.commit(first, "ffmpeg");
  assert.equal(cache.isReady(first), true);

  fs.writeFileSync(sourcePath, "second-version-with-different-size");
  const second = cache.describe({ path: sourcePath, ext: "psd" });
  assert.notEqual(second.signature, first.signature);
  const result = cache.prune([dirs.sourceRoot]);

  assert.equal(result.removed, 2);
  assert.equal(fs.existsSync(first.proxyPath), false);
  assert.equal(fs.existsSync(first.metadataPath), false);
  assert.equal(fs.existsSync(sourcePath), true);
});

test("library design preview cache removes proxies for deleted and disconnected sources", { skip: !productionReady }, (t) => {
  const dirs = fixture(t);
  const connectedPath = path.join(dirs.sourceRoot, "artwork.ai");
  const otherRoot = path.join(dirs.root, "other");
  const disconnectedPath = path.join(otherRoot, "unused.psd");
  fs.mkdirSync(otherRoot, { recursive: true });
  fs.writeFileSync(connectedPath, "%PDF-1.4 connected");
  fs.writeFileSync(disconnectedPath, "8BPS disconnected");
  const cache = cacheFor(dirs.cacheDir);
  const deleted = cache.describe({ path: connectedPath, ext: "ai" });
  const disconnected = cache.describe({ path: disconnectedPath, ext: "psd" });
  fs.mkdirSync(dirs.cacheDir, { recursive: true });
  for (const descriptor of [deleted, disconnected]) {
    fs.writeFileSync(descriptor.proxyPath, "png");
    cache.commit(descriptor, descriptor.ext === "ai" ? "pdfjs" : "ffmpeg");
  }
  fs.unlinkSync(connectedPath);

  const result = cache.prune([dirs.sourceRoot]);

  assert.equal(result.removed, 4);
  assert.equal(fs.existsSync(deleted.proxyPath), false);
  assert.equal(fs.existsSync(disconnected.proxyPath), false);
  assert.equal(fs.existsSync(disconnectedPath), true, "cache cleanup must never delete source files");
});
