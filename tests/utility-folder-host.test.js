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

function remove(items, item) {
  const remaining = Array.from({ length: items.numItems }, (_, index) => items[index]).filter((entry) => entry !== item);
  for (let index = 0; index < items.numItems; index += 1) delete items[index];
  items.numItems = 0;
  remaining.forEach((entry) => append(items, entry));
}

function bin(name, parent) {
  const item = { name, type: 2, children: collection([]) };
  item.createBin = function (childName) {
    const child = bin(childName, item);
    append(item.children, child);
    return child;
  };
  item.deleteBin = function () {
    if (parent) remove(parent.children, item);
    return 0;
  };
  return item;
}

function media(parent, overrides) {
  const item = Object.assign({
    name: "interview.mp4",
    nodeId: "media-1",
    type: 1,
    treePath: "Project/interview.mp4",
    getMediaPath() { return "D:/Media/interview.mp4"; },
    isSequence() { return false; },
    isOffline() { return false; },
    moveCount: 0
  }, overrides || {});
  item.moveBin = function (target) {
    remove(parent.children, item);
    append(target.children, item);
    parent = target;
    item.moveCount += 1;
    return 0;
  };
  append(parent.children, item);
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
  const existingVideo = media(root);
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const options = { rootBinName: "TF Organized", organizeMode: "extension", reuseExistingBins: false };

  const firstPreview = call(sandbox, "previewUtilityFolderOrganization", options);
  const firstApplied = call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: firstPreview.projectSignature,
    plannedMoves: firstPreview.plannedMoves
  });
  existingVideo.treePath = "Fixture.prproj\\TF Organized\\MP4\\interview.mp4";
  const secondPreview = call(sandbox, "previewUtilityFolderOrganization", options);
  const secondApplied = call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: secondPreview.projectSignature,
    plannedMoves: secondPreview.plannedMoves
  });

  assert.equal(firstApplied.rootBinName, "TF Organized");
  assert.equal(secondApplied.rootBinName, "TF Organized");
  assert.equal(secondPreview.plannedMoveCount, 0);
  assert.equal(secondPreview.unchangedCount, 1);
  assert.equal(secondApplied.moved, 0);
  assert.equal(existingVideo.moveCount, 1);

  const organizationRoots = Array.from(
    { length: root.children.numItems },
    (_, index) => root.children[index]
  ).filter((item) => /^TF Organized(?:-\d+)?$/.test(item.name));
  assert.deepEqual(organizationRoots.map((item) => item.name), ["TF Organized"]);
});

test("Given an organized project, When an earlier category arrives, Then rerun keeps existing items and appends only the new category", () => {
  const root = bin("Project");
  const existingVideo = media(root, {
    name: "인터뷰.mp4",
    nodeId: "existing-video",
    treePath: "Fixture.prproj\\인터뷰.mp4",
    getMediaPath() { return "D:/Media/인터뷰.mp4"; }
  });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const options = {
    rootBinName: "Forder",
    organizeMode: "numbered",
    createEmptyBins: false,
    skipSequences: false
  };

  const firstPreview = call(sandbox, "previewUtilityFolderOrganization", options);
  call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: firstPreview.projectSignature,
    plannedMoves: firstPreview.plannedMoves
  });
  existingVideo.treePath = "Fixture.prproj\\Forder\\1. 영상\\인터뷰.mp4";
  const newSequence = media(root, {
    name: "새 시퀀스",
    nodeId: "new-sequence",
    treePath: "Fixture.prproj\\새 시퀀스",
    getMediaPath() { return ""; },
    isSequence() { return true; }
  });

  const secondPreview = call(sandbox, "previewUtilityFolderOrganization", options);

  assert.equal(secondPreview.plannedMoveCount, 1);
  assert.equal(secondPreview.unchangedCount, 1);
  assert.equal(secondPreview.plannedMoves[0].name, "새 시퀀스");
  assert.equal(secondPreview.plannedMoves[0].targetBinPath, "Forder/2. Sequences");
  assert.deepEqual(secondPreview.targetBins.map((target) => target.name), ["1. 영상", "2. Sequences"]);

  const secondApplied = call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: secondPreview.projectSignature,
    plannedMoves: secondPreview.plannedMoves
  });

  assert.equal(secondApplied.moved, 1);
  assert.equal(existingVideo.moveCount, 1);
  assert.equal(newSequence.moveCount, 1);
});

test("Given an existing numbered category, When more files of that category arrive, Then rerun reuses its folder without duplicates", () => {
  const root = bin("Project");
  const existingVideo = media(root, {
    name: "기존 영상.mp4",
    nodeId: "existing-video-same-kind",
    treePath: "Fixture.prproj\\기존 영상.mp4",
    getMediaPath() { return "D:/Media/existing.mp4"; }
  });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const options = { rootBinName: "Forder", organizeMode: "numbered", createEmptyBins: false };
  const firstPreview = call(sandbox, "previewUtilityFolderOrganization", options);
  call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: firstPreview.projectSignature,
    plannedMoves: firstPreview.plannedMoves
  });
  existingVideo.treePath = "Fixture.prproj\\Forder\\1. 영상\\기존 영상.mp4";
  const newVideo = media(root, {
    name: "추가 영상.mp4",
    nodeId: "new-video-same-kind",
    treePath: "Fixture.prproj\\추가 영상.mp4",
    getMediaPath() { return "D:/Media/new.mp4"; }
  });

  const secondPreview = call(sandbox, "previewUtilityFolderOrganization", options);
  const secondApplied = call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: secondPreview.projectSignature,
    plannedMoves: secondPreview.plannedMoves
  });
  const organizationRoot = Array.from({ length: root.children.numItems }, (_, index) => root.children[index])
    .find((item) => item.name === "Forder");
  const numberedBins = Array.from({ length: organizationRoot.children.numItems }, (_, index) => organizationRoot.children[index]);

  assert.equal(secondPreview.plannedMoveCount, 1);
  assert.equal(secondPreview.unchangedCount, 1);
  assert.equal(secondPreview.plannedMoves[0].targetBinPath, "Forder/1. 영상");
  assert.equal(secondApplied.moved, 1);
  assert.equal(existingVideo.moveCount, 1);
  assert.equal(newVideo.moveCount, 1);
  assert.deepEqual(numberedBins.map((item) => item.name), ["1. 영상"]);
  assert.deepEqual(
    Array.from({ length: numberedBins[0].children.numItems }, (_, index) => numberedBins[0].children[index].name).sort(),
    ["기존 영상.mp4", "추가 영상.mp4"].sort()
  );
});

test("Given a reviewed preview, When an item changes without changing project counts, Then apply rejects the stale plan", () => {
  const root = bin("Project");
  const item = media(root, {
    name: "인터뷰.mp4",
    nodeId: "mutable-video",
    treePath: "Fixture.prproj\\인터뷰.mp4",
    getMediaPath() { return "D:/Media/interview.mp4"; }
  });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const options = {
    rootBinName: "Forder",
    organizeMode: "numbered",
    createEmptyBins: false
  };
  const preview = call(sandbox, "previewUtilityFolderOrganization", options);

  item.name = "이름 변경됨.mp4";
  item.treePath = "Fixture.prproj\\이름 변경됨.mp4";
  const response = JSON.parse(sandbox.PremiereAgent.applyUtilityFolderOrganization(JSON.stringify({
    ...options,
    projectSignature: preview.projectSignature,
    plannedMoves: preview.plannedMoves
  })));

  assert.equal(response.ok, false);
  assert.match(response.error, /changed after preview/i);
  assert.equal(item.moveCount, 0);
});

test("Given a reviewed preview, When organization options change, Then apply rejects the mismatched plan", () => {
  const root = bin("Project");
  const item = media(root, {
    name: "인터뷰.mp4",
    nodeId: "option-change-video",
    treePath: "Fixture.prproj\\인터뷰.mp4"
  });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const previewOptions = { rootBinName: "Forder", organizeMode: "numbered", createEmptyBins: false };
  const preview = call(sandbox, "previewUtilityFolderOrganization", previewOptions);

  const response = JSON.parse(sandbox.PremiereAgent.applyUtilityFolderOrganization(JSON.stringify({
    ...previewOptions,
    rootBinName: "다른 정리 폴더",
    projectSignature: preview.projectSignature,
    plannedMoves: preview.plannedMoves
  })));

  assert.equal(response.ok, false);
  assert.match(response.error, /changed after preview/i);
  assert.equal(item.moveCount, 0);
  assert.equal(root.children.numItems, 1);
});

test("legacy numbered root requests resolve to the canonical folder", () => {
  const root = bin("Project");
  const canonical = bin("TF Organized", root);
  append(root.children, canonical);
  media(root);
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });

  const preview = call(sandbox, "previewUtilityFolderOrganization", {
    rootBinName: "TF Organized-4",
    organizeMode: "extension",
    reuseExistingBins: false
  });

  assert.equal(preview.rootBinName, "TF Organized");
  assert.equal(preview.plannedMoves[0].targetBinPath, "TF Organized/MP4");
});

test("pathless sequences use the English Sequences folder name", () => {
  const root = bin("Project");
  media(root, {
    name: "중첩 시퀀스 03",
    nodeId: "sequence-1",
    treePath: "Fixture.prproj\\1강.prproj\\중첩 시퀀스 03",
    getMediaPath() { return ""; },
    isSequence() { return true; }
  });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });

  const preview = call(sandbox, "previewUtilityFolderOrganization", {
    rootBinName: "TF Organized",
    organizeMode: "extension",
    skipSequences: false,
    groupPathlessByProjectFolder: true
  });

  assert.equal(preview.plannedMoves[0].targetBinPath, "TF Organized/Sequences");
});

test("Given a sequence used inside another sequence, When folder organization applies, Then it moves into the nested subfolder", () => {
  const root = bin("Project");
  const mainSequence = media(root, {
    name: "Main Sequence",
    nodeId: "sequence-main",
    treePath: "Fixture.prproj\\Main Sequence",
    getMediaPath() { return ""; },
    isSequence() { return true; }
  });
  const nestedSequence = media(root, {
    name: "Nested Sequence",
    nodeId: "sequence-nested",
    treePath: "Fixture.prproj\\Nested Sequence",
    getMediaPath() { return ""; },
    isSequence() { return true; }
  });
  const project = {
    name: "Fixture",
    path: "D:/Fixture.prproj",
    rootItem: root,
    sequences: collection([{
      projectItem: mainSequence,
      videoTracks: collection([{ clips: collection([{ projectItem: nestedSequence }]) }]),
      audioTracks: collection([])
    }])
  };
  const sandbox = loadHost(project);
  const options = {
    rootBinName: "Forder",
    organizeMode: "numbered",
    createEmptyBins: false,
    skipSequences: false
  };

  const preview = call(sandbox, "previewUtilityFolderOrganization", options);
  const targetsByName = Object.fromEntries(preview.plannedMoves.map((move) => [move.name, move.targetBinPath]));

  assert.deepEqual(targetsByName, {
    "Main Sequence": "Forder/1. Sequences",
    "Nested Sequence": "Forder/1. Sequences/중첩"
  });
  assert.deepEqual(preview.targetBins.map((target) => target.path), [
    "Forder/1. Sequences",
    "Forder/1. Sequences/중첩"
  ]);

  const applied = call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: preview.projectSignature,
    plannedMoves: preview.plannedMoves
  });
  const sequenceBin = root.children[0];

  assert.equal(applied.moved, 2);
  assert.equal(sequenceBin.name, "Forder");
  assert.equal(sequenceBin.children[0].name, "1. Sequences");
  assert.equal(sequenceBin.children[0].children[0].name, "Main Sequence");
  assert.equal(sequenceBin.children[0].children[1].name, "중첩");
  assert.equal(sequenceBin.children[0].children[1].children[0].name, "Nested Sequence");
});

test("Given mixed project items, When numbered organization previews, Then folders follow project sequence video order", () => {
  const root = bin("Project");
  media(root, { name: "편집.prproj", nodeId: "project-1", getMediaPath() { return "D:/Media/편집.prproj"; } });
  media(root, {
    name: "메인 시퀀스",
    nodeId: "sequence-1",
    getMediaPath() { return ""; },
    isSequence() { return true; }
  });
  media(root, { name: "인터뷰.mp4", nodeId: "video-1", getMediaPath() { return "D:/Media/인터뷰.mp4"; } });
  media(root, { name: "포스터.jpg", nodeId: "image-1", getMediaPath() { return "D:/Media/포스터.jpg"; } });
  media(root, { name: "음악.wav", nodeId: "audio-1", getMediaPath() { return "D:/Media/음악.wav"; } });
  media(root, { name: "메모.txt", nodeId: "other-1", getMediaPath() { return "D:/Media/메모.txt"; } });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });

  const preview = call(sandbox, "previewUtilityFolderOrganization", {
    rootBinName: "TF Organized",
    organizeMode: "numbered",
    createEmptyBins: true,
    skipSequences: false,
    includeOffline: true,
    groupPathlessByProjectFolder: true
  });
  const targetsByName = Object.fromEntries(preview.plannedMoves.map((move) => [move.name, move.targetBinPath]));

  assert.deepEqual(preview.targetBins.map((target) => target.name), [
    "1. 프로젝트",
    "2. Sequences",
    "3. 영상",
    "4. 이미지",
    "5. 오디오",
    "6. 기타"
  ]);
  assert.deepEqual(targetsByName, {
    "편집.prproj": "TF Organized/1. 프로젝트",
    "메인 시퀀스": "TF Organized/2. Sequences",
    "인터뷰.mp4": "TF Organized/3. 영상",
    "포스터.jpg": "TF Organized/4. 이미지",
    "음악.wav": "TF Organized/5. 오디오",
    "메모.txt": "TF Organized/6. 기타"
  });
});

test("Given missing media categories, When numbered organization previews, Then existing folders receive contiguous numbers", () => {
  const root = bin("Project");
  media(root, {
    name: "메인 시퀀스",
    nodeId: "sequence-contiguous",
    getMediaPath() { return ""; },
    isSequence() { return true; }
  });
  media(root, { name: "인터뷰.mp4", nodeId: "video-contiguous", getMediaPath() { return "D:/Media/인터뷰.mp4"; } });
  media(root, { name: "포스터.jpg", nodeId: "image-contiguous", getMediaPath() { return "D:/Media/포스터.jpg"; } });
  media(root, { name: "메모.txt", nodeId: "other-contiguous", getMediaPath() { return "D:/Media/메모.txt"; } });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });

  const preview = call(sandbox, "previewUtilityFolderOrganization", {
    rootBinName: "TF Organized",
    organizeMode: "numbered",
    createEmptyBins: false,
    skipSequences: false
  });

  assert.deepEqual(preview.targetBins.map((target) => target.name), [
    "1. Sequences",
    "2. 영상",
    "3. 이미지",
    "4. 기타"
  ]);
});

test("Given no custom root name, When numbered organization previews, Then Forder is used", () => {
  const root = bin("Project");
  media(root, { name: "인터뷰.mp4", nodeId: "video-default-root", getMediaPath() { return "D:/Media/인터뷰.mp4"; } });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });

  const preview = call(sandbox, "previewUtilityFolderOrganization", {
    organizeMode: "numbered",
    createEmptyBins: false
  });

  assert.equal(preview.rootBinName, "Forder");
  assert.equal(preview.plannedMoves[0].targetBinPath, "Forder/1. 영상");
});

test("Given empty Project bins, When organization applies with empty-bin removal enabled, Then empty bins are deleted after moves", () => {
  const root = bin("Project");
  const empty = bin("빈 폴더", root);
  const source = bin("소스", root);
  const nestedEmpty = bin("중첩 빈 폴더", source);
  append(root.children, empty);
  append(root.children, source);
  append(source.children, nestedEmpty);
  media(source, { name: "인터뷰.mp4", nodeId: "video-cleanup", getMediaPath() { return "D:/Media/인터뷰.mp4"; } });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const options = {
    rootBinName: "TF Organized",
    organizeMode: "numbered",
    createEmptyBins: false,
    removeEmptyBins: true
  };

  const preview = call(sandbox, "previewUtilityFolderOrganization", options);
  const applied = call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: preview.projectSignature,
    plannedMoves: preview.plannedMoves
  });

  assert.equal(applied.emptyBinsRemoved, 3);
  assert.deepEqual(
    Array.from({ length: root.children.numItems }, (_, index) => root.children[index].name),
    ["TF Organized"]
  );
});

test("legacy numbered roots merge into the canonical root and are removed only after emptying", () => {
  const root = bin("Project");
  const canonical = bin("TF Organized", root);
  const legacy = bin("TF Organized-2", root);
  const legacyProject = bin("1강.prproj", legacy);
  append(root.children, canonical);
  append(root.children, legacy);
  append(legacy.children, legacyProject);
  media(legacyProject, {
    name: "중첩 시퀀스 03",
    nodeId: "sequence-legacy",
    treePath: "Fixture.prproj\\TF Organized-2\\1강.prproj\\중첩 시퀀스 03",
    getMediaPath() { return ""; },
    isSequence() { return true; }
  });
  const sandbox = loadHost({ name: "Fixture", path: "D:/Fixture.prproj", rootItem: root });
  const options = {
    rootBinName: "TF Organized",
    organizeMode: "extension",
    skipSequences: true,
    groupPathlessByProjectFolder: true
  };
  const preview = call(sandbox, "previewUtilityFolderOrganization", options);
  const applied = call(sandbox, "applyUtilityFolderOrganization", {
    ...options,
    projectSignature: preview.projectSignature,
    plannedMoves: preview.plannedMoves
  });

  assert.equal(preview.plannedMoves[0].targetBinPath, "TF Organized/Sequences");
  assert.equal(applied.legacyRootBinsRemoved, 1);
  assert.deepEqual(
    Array.from({ length: root.children.numItems }, (_, index) => root.children[index].name)
      .filter((name) => /^TF Organized(?:-\d+)?$/.test(name)),
    ["TF Organized"]
  );
});
