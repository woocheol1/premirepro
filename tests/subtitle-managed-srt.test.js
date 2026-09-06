"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const model = require("../client/subtitle-managed-srt.js");

test("Given a saved project and sequence When the managed path is built Then it is stable beside the project", () => {
  // Given
  const projectPath = path.join("D:", "Work", "브랜드 필름.prproj");

  // When
  const first = model.managedSrtPath(projectPath, "메인 / 01", path);
  const second = model.managedSrtPath(projectPath, "메인 / 01", path);

  // Then
  assert.equal(first, second);
  assert.equal(path.dirname(first), path.dirname(projectPath));
  assert.match(path.basename(first), /^브랜드-필름__메인-01__timeline-captions\.srt$/);
});

test("Given an unsaved project When the managed path is built Then it rejects the request", () => {
  // Given / When / Then
  assert.throws(
    () => model.managedSrtPath("", "Main", path),
    (error) => error && error.code === "TIMELINE_SRT_PROJECT_UNSAVED"
  );
});

test("Given file metadata When signatures are compared Then only a changed size or mtime is newer", () => {
  // Given
  const before = model.fileSignature({ size: 120, mtimeMs: 1000 });

  // When / Then
  assert.equal(model.signatureChanged(before, model.fileSignature({ size: 120, mtimeMs: 1000 })), false);
  assert.equal(model.signatureChanged(before, model.fileSignature({ size: 121, mtimeMs: 1000 })), true);
  assert.equal(model.signatureChanged(before, model.fileSignature({ size: 120, mtimeMs: 1001 })), true);
});

test("Given a UTF-8 BOM SRT When normalized Then the BOM is removed without changing captions", () => {
  // Given
  const source = "\uFEFF1\n00:00:00,000 --> 00:00:01,000\n안녕\n";

  // When
  const result = model.normalizeSrtText(source);

  // Then
  assert.equal(result, "1\n00:00:00,000 --> 00:00:01,000\n안녕\n");
});

test("Given a missing managed file When a valid SRT appears Then the watcher resolves once and unhooks", async () => {
  // Given
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-agent-managed-srt-"));
  const target = path.join(directory, "timeline.srt");
  const watcher = model.waitForSrtChange(fs, target, null, { intervalMs: 20, timeoutMs: 1000 });

  try {
    // When
    fs.writeFileSync(target, "1\n00:00:00,000 --> 00:00:01,000\n새 자막\n", "utf8");
    const result = await watcher.promise;

    // Then
    assert.equal(result.path, target);
    assert.ok(result.signature.size > 0);
  } finally {
    watcher.cancel();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("Given an existing file When it stays unchanged Then cancellation rejects with the typed code", async () => {
  // Given
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-agent-managed-srt-"));
  const target = path.join(directory, "timeline.srt");
  fs.writeFileSync(target, "existing", "utf8");
  const before = model.fileSignature(fs.statSync(target));
  const watcher = model.waitForSrtChange(fs, target, before, { intervalMs: 20, timeoutMs: 1000 });

  try {
    // When
    watcher.cancel();

    // Then
    await assert.rejects(
      watcher.promise,
      (error) => error && error.code === "TIMELINE_SRT_WAIT_CANCELLED"
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("Given no export When the bounded wait expires Then it rejects with the timeout code", async () => {
  // Given
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-agent-managed-srt-"));
  const target = path.join(directory, "timeline.srt");
  const watcher = model.waitForSrtChange(fs, target, null, {
    intervalMs: 20,
    settleMs: 20,
    timeoutMs: 40
  });

  try {
    // When / Then
    await assert.rejects(
      watcher.promise,
      (error) => error && error.code === "TIMELINE_SRT_WAIT_TIMEOUT"
    );
  } finally {
    watcher.cancel();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("Given an overwrite that changes twice When the watcher settles Then it resolves the final file", async () => {
  // Given
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-agent-managed-srt-"));
  const target = path.join(directory, "timeline.srt");
  fs.writeFileSync(target, "old", "utf8");
  const before = model.fileSignature(fs.statSync(target));
  const watcher = model.waitForSrtChange(fs, target, before, {
    intervalMs: 20,
    settleMs: 80,
    timeoutMs: 1000
  });

  try {
    // When
    fs.writeFileSync(target, "partial", "utf8");
    setTimeout(() => fs.writeFileSync(target, "complete caption export", "utf8"), 30);
    const result = await watcher.promise;

    // Then
    assert.equal(result.signature.size, fs.statSync(target).size);
  } finally {
    watcher.cancel();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
