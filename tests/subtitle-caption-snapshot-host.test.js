"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const hostSource = fs.readFileSync(path.join(__dirname, "..", "host", "index.jsx"), "utf8");

// Unit harness: exportAsProject is mocked; these tests do not verify Premiere serialization.
function harness(options = {}) {
  const files = new Map(options.existing ? [["D:/runs/captions.prproj", 25]] : []);
  const calls = [];
  const sequence = {
    sequenceID: "caption-sequence", name: "Captions", timebase: "10160640000",
    zeroPoint: { seconds: 0 }, end: { seconds: 12 },
    exportAsProject(outputPath) {
      calls.push(["export", outputPath]);
      if (options.throwExport) throw new Error("export unavailable");
      if (!options.missingOutput) files.set(outputPath, options.emptyOutput ? 0 : 30);
      if (options.afterExport) options.afterExport(sandbox);
      return Object.hasOwn(options, "exportResult") ? options.exportResult : 0;
    }
  };
  if (options.unsupported) delete sequence.exportAsProject;
  const project = {
    path: "D:/projects/original.prproj", documentID: "original-project",
    activeSequence: options.noSequence ? null : sequence,
    save() { calls.push(["save"]); throw new Error("must not save"); },
    saveAs() { calls.push(["saveAs"]); throw new Error("must not saveAs"); }
  };
  function FileMock(value) {
    this.fsName = path.win32.normalize(String(value)).split(String.fromCharCode(92)).join("/");
    this.parent = { exists: true };
    Object.defineProperty(this, "exists", { get: () => files.has(this.fsName) });
    Object.defineProperty(this, "length", { get: () => files.get(this.fsName) || 0 });
  }
  const sandbox = { app: { project }, File: FileMock };
  vm.runInNewContext(hostSource, sandbox);
  return {
    calls, sandbox,
    run(payload = {}) {
      return JSON.parse(sandbox.PremiereAgent.exportTimelineCaptionSnapshot(JSON.stringify({
        sequenceKey: "id:caption-sequence", outputPath: "D:/runs/captions.prproj", ...payload
      })));
    }
  };
}

test("snapshot exports the selected sequence without saving the original, accepting numeric zero success", () => {
  const host = harness();
  const result = host.run();
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, {
    projectPath: "D:/projects/original.prproj", snapshotPath: "D:/runs/captions.prproj",
    sequenceID: "caption-sequence", sequenceKey: "id:caption-sequence", sequenceName: "Captions",
    sequenceTimebase: "10160640000", sequenceZeroPoint: 0, sequenceEnd: 12
  });
  assert.deepEqual(host.calls, [["export", "D:/runs/captions.prproj"]]);
});

for (const sequenceKey of ["", "id:other-sequence", " id:caption-sequence"]) {
  test(`snapshot rejects unmatched sequence key ${JSON.stringify(sequenceKey)}`, () => {
    const host = harness();
    assert.equal(host.run({ sequenceKey }).ok, false);
    assert.deepEqual(host.calls, []);
  });
}

for (const [name, options] of Object.entries({
  "no active sequence": { noSequence: true },
  "existing output": { existing: true },
  "unsupported export": { unsupported: true }
})) {
  test(`snapshot rejects ${name} before export`, () => {
    const host = harness(options);
    assert.equal(host.run().ok, false);
    assert.deepEqual(host.calls, []);
  });
}

for (const outputPath of ["D:/PROJECTS/ORIGINAL.prproj", "D:/projects/sub/../original.prproj", "D:/runs/captions.srt", ""]) {
  test(`snapshot rejects unsafe destination ${JSON.stringify(outputPath)}`, () => {
    const host = harness();
    assert.equal(host.run({ outputPath }).ok, false);
    assert.deepEqual(host.calls, []);
  });
}

for (const [name, options] of Object.entries({
  "false return even when a file exists": { exportResult: false },
  "missing file": { missingOutput: true },
  "empty file": { emptyOutput: true },
  "export exception": { throwExport: true },
  "changed project": { afterExport(sandbox) { sandbox.app.project.path = "D:/other.prproj"; } },
  "changed project identity": { afterExport(sandbox) { sandbox.app.project.documentID = "other"; } },
  "changed sequence": { afterExport(sandbox) { sandbox.app.project.activeSequence = { sequenceID: "other" }; } },
  "closed sequence": { afterExport(sandbox) { sandbox.app.project.activeSequence = null; } }
})) {
  test(`snapshot rejects ${name}`, () => {
    const host = harness(options);
    assert.equal(host.run().ok, false);
    assert.deepEqual(host.calls, [["export", "D:/runs/captions.prproj"]]);
  });
}

test("unsaved project reports save guidance without export", () => {
  const host = harness();
  host.sandbox.app.project.path = "";
  const result = host.run();
  assert.equal(result.ok, false);
  assert.match(result.error, /먼저 Premiere 프로젝트를 저장/);
  assert.deepEqual(host.calls, []);
});
