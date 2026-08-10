"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");
const hostPath = path.join(repoRoot, "host", "index.jsx");

function loadHost(project, appOverrides) {
  const fileStates = (project && project.__fileStates) || {};
  const sandbox = {
    app: Object.assign({ project }, appOverrides || {}),
    File: function FileMock(filePath) {
      this.exists = fileStates[String(filePath || "")] !== false;
    },
    Folder: function FolderMock() {}, Time: function TimeMock() {}
  };
  vm.runInNewContext(fs.readFileSync(hostPath, "utf8"), sandbox, { filename: hostPath });
  return sandbox;
}

function collection(items) {
  const result = { numItems: items.length };
  items.forEach((item, index) => { result[index] = item; });
  return result;
}

function projectItem(overrides) {
  const item = Object.assign({ name: "clip.mp4", nodeId: "item-1", type: 1, treePath: "Project/Footage/clip.mp4",
    getMediaPath() { return "D:/Project/Footage/clip.mp4"; }, isSequence() { return false; }, isOffline() { return false; },
    getInPoint() { return { seconds: 0 }; }, getOutPoint() { return { seconds: 4 }; } }, overrides || {});
  return item;
}

function responseFor(project, payload) {
  return responseFromSandbox(loadHost(project), payload);
}

function responseFromSandbox(sandbox, payload) {
  return JSON.parse(sandbox.PremiereAgent.listProjectMedia(JSON.stringify(payload || {})));
}

function fixtureProject(items, fileStates) {
  const project = { name: "Fixture Project", path: "D:/Project/fixture.prproj", rootItem: { children: collection(items) } };
  project.__fileStates = fileStates || {};
  return project;
}

test("Given an active Premiere project host, When the host contract is loaded, Then list and select Project Media actions are exported", () => {
  const sandbox = loadHost({ name: "Fixture", path: "fixture.prproj", rootItem: { children: { numItems: 0 } } });

  assert.equal(typeof sandbox.PremiereAgent.listProjectMedia, "function");
  assert.equal(typeof sandbox.PremiereAgent.selectProjectMediaItem, "function");
  assert.equal(typeof sandbox.PremiereAgent.confirmProjectMediaItemSelection, "function");
});

test("Given media placed across project sequences, When Project Media is listed, Then every sequence track and timeline range is returned", () => {
  // Given: one ProjectItem appears on two video tracks and one audio track across two sequences.
  const source = projectItem({ name: "interview.mp4", nodeId: "shared-source" });
  const clip = (start, end) => ({ name: "interview.mp4", projectItem: source, start: { seconds: start }, end: { seconds: end } });
  const sequenceA = {
    name: "메인 편집", sequenceID: "sequence-a", timebase: "254016000000",
    videoTracks: collection([{ name: "V1", clips: collection([clip(3, 8)]) }, { name: "B-roll", clips: collection([clip(12.5, 16)]) }]),
    audioTracks: collection([])
  };
  const sequenceB = {
    name: "숏폼", sequenceID: "sequence-b", timebase: "254016000000",
    videoTracks: collection([]), audioTracks: collection([{ name: "대사", clips: collection([clip(1.25, 6.75)]) }])
  };
  const project = fixtureProject([source]);
  project.sequences = { 0: sequenceA, 1: sequenceB, numSequences: 2 };

  // When: the host builds the Project Media response.
  const result = responseFor(project, {});

  // Then: usage identity and exact timeline positions are attached to the matching media row.
  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.items[0].usageCount, 3);
  assert.deepEqual(result.data.items[0].usages, [
    { sequenceKey: "id:sequence-a", sequenceID: "sequence-a", sequenceName: "메인 편집", trackType: "video", trackIndex: 0, trackName: "V1", clipIndex: 0, timelineStart: 3, timelineEnd: 8 },
    { sequenceKey: "id:sequence-a", sequenceID: "sequence-a", sequenceName: "메인 편집", trackType: "video", trackIndex: 1, trackName: "B-roll", clipIndex: 0, timelineStart: 12.5, timelineEnd: 16 },
    { sequenceKey: "id:sequence-b", sequenceID: "sequence-b", sequenceName: "숏폼", trackType: "audio", trackIndex: 0, trackName: "대사", clipIndex: 0, timelineStart: 1.25, timelineEnd: 6.75 }
  ]);
});

test("Given nested project bins and mixed ProjectItems, When media is listed, Then Library-supported media and path-backed unknown candidates remain", () => {
  const nestedVideo = projectItem({ name: "deep.MOV", nodeId: "video-deep", treePath: "Project/Footage/Nested/deep.MOV", getMediaPath: () => "D:/media/shared.mov", getInPoint: () => ({ seconds: 2 }), getOutPoint: () => ({ seconds: 7 }) });
  const duplicateVideo = projectItem({ name: "duplicate.mp4", nodeId: "video-duplicate", getMediaPath: () => "D:/media/shared.mov" });
  const unknown = projectItem({ name: "data.XYZ", nodeId: "unknown-1", treePath: "Project/Other/data.XYZ", getMediaPath: () => "D:/media/data.XYZ" });
  const stillImage = projectItem({ name: "Still.png", nodeId: "image", treePath: "Project/Design/Still.png", getMediaPath: () => "D:/media/still.png" });
  const noPathVideo = projectItem({ name: "offline.MP4", nodeId: "video-no-path", getMediaPath: () => "", isOffline: () => true });
  const noPathUnknown = projectItem({ name: "unknown.xyz", nodeId: "unknown-no-path", getMediaPath: () => "" });
  const nestedBin = { name: "Nested", type: 2, children: collection([nestedVideo]) };
  const rootBin = { name: "Footage", type: 2, children: collection([nestedBin, duplicateVideo]) };
  const excluded = [
    { name: "Audio.wav", nodeId: "audio", type: 1, getMediaPath: () => "D:/media/audio.wav", isSequence: () => false },
    { name: "Captions.srt", nodeId: "captions", type: 1, getMediaPath: () => "D:/media/captions.srt", isSequence: () => false },
    { name: "Graphic.mogrt", nodeId: "mogrt", type: 1, getMediaPath: () => "D:/media/Graphic.mogrt", isSequence: () => false },
    { name: "Nested.prproj", nodeId: "premiere", type: 1, getMediaPath: () => "D:/media/Nested.prproj", isSequence: () => false },
    { name: "Nested.aep", nodeId: "after-effects", type: 1, getMediaPath: () => "D:/media/Nested.aep", isSequence: () => false },
    { name: "Sequence", nodeId: "sequence", type: 4, getMediaPath: () => "", isSequence: () => true },
    { name: "Multicam.mp4", nodeId: "multicam", type: 1, getMediaPath: () => "D:/media/Multicam.mp4", isSequence: () => false, isMulticamClip: () => true },
    { name: "Merged.mov", nodeId: "merged", type: 1, getMediaPath: () => "D:/media/Merged.mov", isSequence: () => false, isMergedClip: () => true },
    { name: "NoExtension", nodeId: "no-extension", type: 1, getMediaPath: () => "D:/media/no-extension", isSequence: () => false }
  ];
  const project = fixtureProject([rootBin, stillImage, unknown, noPathVideo, noPathUnknown].concat(excluded), { "D:/media/data.XYZ": true, "D:/media/shared.mov": true, "D:/media/still.png": true });
  const result = responseFor(project, {});

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.type, "listProjectMedia");
  assert.equal(result.data.hasProject, true);
  assert.equal(result.data.projectName, "Fixture Project");
  assert.equal(result.data.projectPath, "D:/Project/fixture.prproj");
  assert.deepEqual(result.data.items.map((item) => item.projectItemId), ["video-deep", "video-duplicate", "image", "unknown-1", "video-no-path", "audio", "captions", "mogrt", "premiere", "after-effects"]);
  assert.equal(result.data.items[0].binPath, "Footage/Nested");
  assert.equal(result.data.items[0].extension, "mov");
  assert.equal(result.data.items[0].mediaClass, "video");
  assert.equal(result.data.items[2].mediaClass, "image");
  assert.equal(result.data.items[3].mediaClass, "unknown");
  assert.equal(result.data.items[0].durationSeconds, 5);
  assert.equal(result.data.items[0].durationSource, "source-range");
  assert.equal(result.data.items[4].status, "unknown");
  assert.equal(result.data.items[4].isOffline, null);
  assert.equal(result.data.items[0].isMulticam, false);
  assert.equal(result.data.items[0].isMerged, false);
  assert.deepEqual(Object.keys(result.data.items[0]).sort(), [
    "binPath", "classificationEvidence", "durationSeconds", "durationSource", "extension",
    "isMerged", "isMulticam", "isOffline", "isSequence", "mediaClass", "mediaPath",
    "name", "projectItemId", "status", "usageCount", "usages"
  ]);
  assert.equal(Object.prototype.hasOwnProperty.call(result.data.items[0], "duration"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(result.data.items[0], "hasVideo"), false);
  assert.equal(result.data.items.length, 10);
  assert.equal(result.data.items.filter((item) => item.mediaPath === "D:/media/shared.mov").length, 2);
  assert.ok(result.data.excludedCount >= 6);
  assert.equal(result.data.truncated, false);
});

test("Given guarded offline and duration APIs, When one item throws, Then status fallback and source-range isolation stay truthful", () => {
  const preferredOnline = projectItem({ name: "preferred.mp4", nodeId: "preferred-online", isOffline: () => false, getMediaPath: () => "D:/media/missing.mp4" });
  const fallbackOffline = projectItem({ name: "fallback.mp4", nodeId: "fallback-offline", isOffline: () => { throw new Error("offline API unavailable"); }, getMediaPath: () => "D:/media/missing.mp4" });
  const brokenDuration = projectItem({ name: "broken.mov", nodeId: "broken-duration", getMediaPath: () => "D:/media/broken.mov", getInPoint: () => { throw new Error("in point unavailable"); }, getOutPoint: () => { throw new Error("out point unavailable"); } });
  const negativeDuration = projectItem({ name: "negative.mov", nodeId: "negative-duration", getInPoint: () => ({ seconds: 8 }), getOutPoint: () => ({ seconds: 3 }) });
  const project = fixtureProject([preferredOnline, fallbackOffline, brokenDuration, negativeDuration], { "D:/media/missing.mp4": false });
  const result = responseFor(project, {});

  assert.equal(result.ok, true, result.error);
  const byId = Object.fromEntries(result.data.items.map((item) => [item.projectItemId, item]));
  assert.equal(byId["preferred-online"].status, "online");
  assert.equal(byId["preferred-online"].isOffline, false);
  assert.equal(byId["fallback-offline"].status, "offline");
  assert.equal(byId["fallback-offline"].isOffline, true);
  assert.equal(byId["broken-duration"].durationSeconds, null);
  assert.equal(byId["broken-duration"].durationSource, "");
  assert.equal(byId["negative-duration"].durationSeconds, null);
  assert.equal(byId["negative-duration"].durationSource, "");
});

test("Given a ProjectItem whose no-argument media path is empty, When indexed fallback is available, Then the indexed path is used", () => {
  const calls = [];
  const indexed = projectItem({ name: "indexed.xyz", nodeId: "indexed-path", getMediaPath(index) {
      calls.push(arguments.length ? index : "none");
      return arguments.length ? "D:/media/indexed.xyz" : "";
    } });
  const result = responseFor(fixtureProject([indexed]), {});

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.items[0].mediaPath, "D:/media/indexed.xyz");
  assert.ok(calls.includes(0));
});

test("Given a live project root, When bins and items mutate between calls in one sandbox, Then the refresh sees current count and parent bin paths", () => {
  const moving = projectItem({ name: "moving.mp4", nodeId: "moving", treePath: "Stale/Old/moving.mp4", getMediaPath: () => "D:/media/moving.mp4" });
  const added = projectItem({ name: "added.ogv", nodeId: "added", treePath: "Stale/Old/added.ogv", getMediaPath: () => "D:/media/added.ogv" });
  const oldBin = { name: "Old", type: 2, children: collection([moving]) };
  const newBin = { name: "New", type: 2, children: collection([]) };
  const project = fixtureProject([oldBin, newBin]);
  const sandbox = loadHost(project);
  const first = responseFromSandbox(sandbox, {});

  oldBin.children = collection([]);
  newBin.children = collection([moving, added]);
  const second = responseFromSandbox(sandbox, {});

  assert.deepEqual(first.data.items.map((item) => [item.projectItemId, item.binPath]), [["moving", "Old"]]);
  assert.deepEqual(second.data.items.map((item) => [item.projectItemId, item.binPath]), [["moving", "New"], ["added", "New"]]);
  assert.equal(second.data.itemCount, 2);
});

test("Given every Library-supported video extension, When project media is listed, Then each extension is returned as client-ready video", () => {
  const extensions = [
    "mp4", "mov", "m4v", "avi", "mxf", "mkv", "webm", "3gp", "3g2", "mpg", "mpeg", "mpe",
    "m1v", "m2v", "m2p", "m2t", "m2ts", "mts", "ts", "wmv", "asf", "dv", "vob", "mod", "tod",
    "ogv", "ogm", "r3d", "braw", "crm", "ari", "arx", "insv", "360", "lrv"
  ];
  const items = extensions.map((extension) => projectItem({ name: `sample.${extension.toUpperCase()}`, nodeId: `video-${extension}`, getMediaPath: () => `D:/media/sample.${extension}` }));
  const result = responseFor(fixtureProject(items), {});

  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data.items.map((item) => item.extension), extensions);
  assert.deepEqual(result.data.items.map((item) => item.mediaClass), extensions.map(() => "video"));
});

test("Given every Library-supported visual still extension, When project media is listed, Then each extension is returned as client-ready image", () => {
  // Given
  const extensions = ["png", "jpg", "jpeg", "gif", "webp", "tif", "tiff", "bmp", "psd", "ai", "eps", "svg", "exr", "dpx", "apng"];
  const items = extensions.map((extension) => projectItem({ name: `design.${extension.toUpperCase()}`, nodeId: `image-${extension}`, getMediaPath: () => `D:/media/design.${extension}` }));

  // When
  const result = responseFor(fixtureProject(items), {});

  // Then
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.data.items.map((item) => item.extension), extensions);
  assert.deepEqual(result.data.items.map((item) => item.mediaClass), extensions.map(() => "image"));
});

test("Given every remaining Library-supported extension, When project media is listed, Then audio, project, and other file families are retained", () => {
  const groups = {
    audio: ["wav", "mp3", "aif", "aiff", "m4a", "aac", "flac", "ogg", "oga", "wma", "ac3", "mp2", "mpa"],
    project: ["mogrt", "prproj", "prfpset", "prpreset", "sqpreset", "aep", "aepx", "aet", "ffx", "srt", "vtt"],
    other: ["jsx", "jsxbin", "json", "mgjson", "csv", "tsv", "txt", "c4d", "pdf", "ttf", "otf", "ttc", "otc", "woff", "woff2", "eot"]
  };
  const items = Object.keys(groups).flatMap((family) => groups[family].map((extension) => projectItem({ name: `sample.${extension.toUpperCase()}`, nodeId: `${family}-${extension}`, getMediaPath: () => `D:/media/sample.${extension}` })));
  const result = responseFor(fixtureProject(items), {});

  assert.equal(result.ok, true, result.error);
  Object.keys(groups).forEach((family) => {
    const extensions = groups[family];
    const listed = result.data.items.filter((item) => item.projectItemId.indexOf(family + "-") === 0);
    assert.deepEqual(listed.map((item) => item.extension), extensions);
    assert.deepEqual(listed.map((item) => item.mediaClass), extensions.map(() => family));
  });
});

test("Given a nested clip nodeId, When project reveal is requested, Then the host prepares Source Monitor and confirms only Premiere's resulting Project selection", () => {
  const target = projectItem({ name: "선택할 클립.braw", nodeId: "target-node", getMediaPath: () => "D:/media/선택할 클립.braw" });
  const nested = { name: "저장소2", type: 2, children: collection([target]) };
  const parent = { name: "저장소1", type: 2, children: collection([nested]) };
  const project = fixtureProject([parent]);
  project.documentID = "active-doc";
  const events = [];
  let projectSelection = [];
  const sandbox = loadHost(project, {
    findMenuCommandId: (label) => /^Bin: /.test(label) ? 77 : 0,
    executeCommand: (commandId) => { events.push(`focus:${commandId}`); },
    sourceMonitor: {
      openProjectItem: (item) => { events.push(`source:${item.nodeId}`); }
    },
    getProjectViewIDs: () => [101, 202],
    getProjectFromViewID: (viewId) => viewId === 202 ? project : { documentID: "other-doc" },
    getProjectViewSelection: (viewId) => viewId === 202 ? projectSelection : []
  });

  const response = JSON.parse(sandbox.PremiereAgent.selectProjectMediaItem(JSON.stringify({ projectItemId: "target-node" })));

  assert.equal(response.ok, true, response.error);
  assert.equal(response.data.type, "selectProjectMediaItem");
  assert.equal(response.data.projectItemId, "target-node");
  assert.equal(response.data.binPath, "저장소1/저장소2");
  assert.equal(response.data.prepared, true);
  assert.deepEqual(events, ["focus:77", "source:target-node"]);

  const beforeReveal = JSON.parse(sandbox.PremiereAgent.confirmProjectMediaItemSelection(JSON.stringify({ projectItemId: "target-node" })));
  assert.equal(beforeReveal.ok, true, beforeReveal.error);
  assert.equal(beforeReveal.data.selected, false);

  projectSelection = [target];
  const afterReveal = JSON.parse(sandbox.PremiereAgent.confirmProjectMediaItemSelection(JSON.stringify({ projectItemId: "target-node" })));
  assert.equal(afterReveal.ok, true, afterReveal.error);
  assert.equal(afterReveal.data.selected, true);
  assert.equal(afterReveal.data.viewId, 202);
});

test("Given a root clip and a saved project name, When project reveal is requested, Then the host focuses Premiere's Window Project submenu name", () => {
  const target = projectItem({ name: "root.mp4", nodeId: "root-node", getMediaPath: () => "D:/media/root.mp4" });
  const project = fixtureProject([target]);
  project.name = "Fixture Project.prproj";
  const labels = [];
  const events = [];
  const sandbox = loadHost(project, {
    findMenuCommandId: (label) => {
      labels.push(label);
      return label === "Fixture Project.prproj" ? 88 : 0;
    },
    executeCommand: (commandId) => { events.push(`focus:${commandId}`); },
    sourceMonitor: {
      openProjectItem: (item) => { events.push(`source:${item.nodeId}`); }
    }
  });

  const response = JSON.parse(sandbox.PremiereAgent.selectProjectMediaItem(JSON.stringify({ projectItemId: "root-node" })));

  assert.equal(response.ok, true, response.error);
  assert.ok(labels.includes("Fixture Project.prproj"));
  assert.deepEqual(events, ["focus:88", "source:root-node"]);
});

test("Given a stale Project Media identity, When selection is requested, Then the host returns an actionable error and changes no selection", () => {
  const project = fixtureProject([projectItem({ nodeId: "current-node" })]);
  const sandbox = loadHost(project, {
    getProjectViewIDs: () => [1]
  });

  const response = JSON.parse(sandbox.PremiereAgent.selectProjectMediaItem(JSON.stringify({ projectItemId: "removed-node" })));

  assert.equal(response.ok, false);
  assert.match(response.error, /removed-node|찾을 수|not found/i);
});

test("Given a bounded project scan, When limit values are malformed or oversized, Then the host clamps the scan and reports truncation", () => {
  const items = [0, 1, 2].map((index) => projectItem({
    name: `clip-${index}.mp4`,
    nodeId: `clip-${index}`,
    getMediaPath() {
      return `D:/media/clip-${index}.mp4`;
    }
  }));
  const project = fixtureProject(items);
  const limited = responseFor(project, { limit: 0 });
  const oversized = responseFor(project, { limit: 999999 });

  assert.equal(limited.ok, true, limited.error);
  assert.equal(limited.data.scannedCount, 1);
  assert.equal(limited.data.itemCount, 1);
  assert.equal(limited.data.truncated, true);
  assert.equal(oversized.ok, true, oversized.error);
  assert.equal(oversized.data.scannedCount, 3);
  assert.equal(oversized.data.itemCount, 3);
  assert.equal(oversized.data.truncated, false);
});

test("Given no active project or root, When listProjectMedia is called, Then it returns an empty non-error response", () => {
  const missingProject = responseFor(null, {});
  const missingRoot = responseFor({ name: "No Root", path: "no-root.prproj" }, {});

  for (const response of [missingProject, missingRoot]) {
    assert.equal(response.ok, true, response.error);
    assert.equal(response.data.type, "listProjectMedia");
    assert.equal(response.data.hasProject, false);
    assert.deepEqual(response.data.items, []);
    assert.equal(response.data.itemCount, 0);
    assert.equal(response.data.scannedCount, 0);
  }
});

test("Given a malformed request string, When the exported wrapper parses it, Then it reports the error without throwing", () => {
  const sandbox = loadHost(fixtureProject([]));

  const response = JSON.parse(sandbox.PremiereAgent.listProjectMedia("{"));

  assert.equal(response.ok, false);
  assert.match(response.error, /Unexpected|JSON|parse/i);
});
