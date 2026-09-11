"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const importer = require("../client/subtitle-timeline-import.js");

function fixture(t) {
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), "caption-import-"));
  t.after(() => fs.rmSync(runDir, { recursive: true, force: true }));
  const context = { projectPath: path.join(runDir, "sample.prproj"), activeSequence: { sequenceID: "a", sequenceKey: "id:a", name: "Main" } };
  const calls = [];
  const dependencies = {
    fs, path, zlib,
    getContext: async () => context,
    exportSnapshot: async (request) => {
      calls.push(request);
      fs.writeFileSync(request.outputPath, zlib.gzipSync("<PremiereData/>"));
      return { projectPath: context.projectPath, snapshotPath: request.outputPath, sequenceID: "a", sequenceKey: "id:a", sequenceName: "Main" };
    },
    extractCaptions: (xml, identity) => {
      assert.equal(xml, "<PremiereData/>");
      assert.equal(identity.sequenceID, "a");
      const captions = [{ start: 3, end: 4, text: "Timeline edit", trackIndex: 0, clipIndex: 0 }];
      return { tracks: [{ index: 0, name: "C1", captions, captionCount: 1 }], captions };
    }
  };
  return { dependencies, context, calls, runDir };
}

test("Given a live sequence When imported Then a fresh snapshot is read and removed without SRT export", async (t) => {
  const f = fixture(t);
  const result = await importer.load(f.dependencies, { sequenceKey: "id:a", sequenceID: "a" });
  assert.equal(f.calls.length, 1);
  assert.equal(result.data.captions[0].start, 3);
  assert.equal(result.data.captions[0].text, "Timeline edit");
  assert.ok(result.data.tracks[0].fingerprint);
  assert.equal(result.data.kind, "project-snapshot");
  assert.equal(fs.existsSync(f.calls[0].outputPath), false);
});

test("Given a changed sequence When import starts Then no snapshot is exported", async (t) => {
  const f = fixture(t);
  await assert.rejects(importer.load(f.dependencies, { sequenceKey: "id:b", sequenceID: "b" }), /시퀀스/);
  assert.equal(f.calls.length, 0);
});

test("Given a sequence switched during export When import finishes Then stale data is rejected and cleaned", async (t) => {
  const f = fixture(t);
  let reads = 0;
  f.dependencies.getContext = async () => ++reads === 1 ? f.context : { ...f.context, activeSequence: { sequenceKey: "id:b", sequenceID: "b" } };
  await assert.rejects(importer.load(f.dependencies, { sequenceKey: "id:a", sequenceID: "a" }), /시퀀스/);
  assert.equal(fs.existsSync(f.calls[0].outputPath), false);
});

test("Given malformed caption data When parsing fails Then the snapshot is still removed", async (t) => {
  const f = fixture(t);
  f.dependencies.extractCaptions = () => { throw new Error("Unsupported caption format"); };
  await assert.rejects(importer.load(f.dependencies, { sequenceKey: "id:a", sequenceID: "a" }), /Unsupported/);
  assert.equal(fs.existsSync(f.calls[0].outputPath), false);
});

test("Given an existing snapshot path When loading Then its contents are never overwritten", async (t) => {
  const f = fixture(t);
  const destination = path.join(f.runDir, "timeline-caption-snapshot.prproj");
  fs.writeFileSync(destination, "existing");
  f.dependencies.fs = Object.assign({}, fs, { mkdtempSync: () => f.runDir });
  await assert.rejects(importer.load(f.dependencies, { sequenceKey: "id:a", sequenceID: "a" }), /이미/);
  assert.equal(fs.readFileSync(destination, "utf8"), "existing");
  assert.equal(f.calls.length, 0);
});

test("Given Premiere context without sequenceKey When imported Then identity is derived from sequenceID", async (t) => {
  const f = fixture(t);
  delete f.context.activeSequence.sequenceKey;
  const result = await importer.load(f.dependencies, { sequenceKey: "id:a", sequenceID: "a" });
  assert.equal(result.data.sequenceKey, "id:a");
});

test("Given an unsaved project When importing Then save guidance appears before creating files", async (t) => {
  const f = fixture(t);
  f.context.projectPath = "";
  await assert.rejects(importer.load(f.dependencies, { sequenceKey: "id:a", sequenceID: "a" }), /먼저 Premiere 프로젝트를 저장/);
  assert.equal(f.calls.length, 0);
  assert.deepEqual(fs.readdirSync(f.runDir), []);
});

test("Given a saved project When importing Then work files belong to its folder", async (t) => {
  const f = fixture(t);
  const result = await importer.load(f.dependencies, { sequenceKey: "id:a", sequenceID: "a" });
  assert.equal(path.dirname(path.dirname(result.runDir)), path.join(f.runDir, ".tf-agent"));
  assert.equal(path.dirname(f.calls[0].outputPath), result.runDir);
});
