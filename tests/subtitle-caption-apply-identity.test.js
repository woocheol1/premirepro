"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "host", "index.jsx"), "utf8");
function harness() {
  const calls = [];
  const children = { numItems: 0 };
  const sequence = { sequenceID: "current", createCaptionTrack(item, time) { calls.push(["create", item.name, time]); return true; } };
  const project = { activeSequence: sequence, rootItem: { children }, importFiles(paths) {
    calls.push(["import", paths[0]]);
    children[children.numItems++] = { name: "captions" };
    return true;
  } };
  const sandbox = { app: { project } };
  vm.runInNewContext(source, sandbox);
  return { calls, run(sequenceKey) {
    const action = { type: "createCaptionTrack", path: "D:/captions.srt", startAtTime: 3 };
    if (sequenceKey !== undefined) action.sequenceKey = sequenceKey;
    return JSON.parse(sandbox.PremiereAgent.applyActions(JSON.stringify({ actions: [action] })));
  } };
}
test("rejects changed active sequence before importing or creating a caption track", () => {
  const host = harness();
  const result = host.run("id:previous");
  assert.equal(result.data.failed, 1);
  assert.match(result.data.errors[0].error, /sequence changed/i);
  assert.deepEqual(host.calls, []);
});
for (const key of ["id:current", undefined]) {
  test(`applies captions with ${key === undefined ? "an existing unguarded action" : "a matching sequence"}`, () => {
    const host = harness();
    const result = host.run(key);
    assert.equal(result.data.failed, 0);
    assert.equal(result.data.applied, 1);
    assert.deepEqual(host.calls, [["import", "D:/captions.srt"], ["create", "captions", 3]]);
  });
}
