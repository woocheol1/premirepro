"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const hostPath = path.resolve(__dirname, "..", "host", "index.jsx");

function collection(items) {
  const result = { numItems: 0 };
  items.forEach((item) => append(result, item));
  return result;
}

function append(items, item) {
  items[items.numItems] = item;
  items.numItems += 1;
}

function bin(name) {
  const item = { name, type: 2, children: collection([]) };
  item.createBin = function (childName) {
    const child = bin(childName);
    append(item.children, child);
    return child;
  };
  return item;
}

function loadHost(project) {
  const sandbox = {
    app: { project },
    File: function FileMock() { this.exists = true; },
    Folder: function FolderMock() {},
    Time: function TimeMock() {}
  };
  vm.runInNewContext(fs.readFileSync(hostPath, "utf8"), sandbox, { filename: hostPath });
  return sandbox;
}

function call(sandbox, name, payload) {
  const response = JSON.parse(sandbox.PremiereAgent[name](JSON.stringify(payload || {})));
  assert.equal(response.ok, true, response.error);
  return response.data;
}

test("repeated utility folder organization reuses one root folder", () => {
  const root = bin("Project");
  const media = {
    name: "interview.mp4",
    nodeId: "media-1",
    type: 1,
    treePath: "Project/interview.mp4",
    getMediaPath() { return "D:/Media/interview.mp4"; },
    isSequence() { return false; },
    isOffline() { return false; },
    moveBin() { return true; }
  };
  append(root.children, media);
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const options = { rootBinName: "TF Organized", organizeMode: "extension", reuseExistingBins: false };

  for (let run = 0; run < 2; run += 1) {
    const preview = call(sandbox, "previewUtilityFolderOrganization", options);
    const applied = call(sandbox, "applyUtilityFolderOrganization", {
      ...options,
      projectSignature: preview.projectSignature,
      plannedMoves: preview.plannedMoves
    });
    assert.equal(applied.rootBinName, "TF Organized");
  }

  const organizationRoots = Array.from(
    { length: root.children.numItems },
    (_, index) => root.children[index]
  ).filter((item) => /^TF Organized(?:-\d+)?$/.test(item.name));
  assert.deepEqual(organizationRoots.map((item) => item.name), ["TF Organized"]);
});
