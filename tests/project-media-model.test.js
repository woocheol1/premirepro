"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const modelPath = path.resolve(__dirname, "..", "client", "project-media-model.js");

function model() {
  return require(modelPath);
}

function item(overrides) {
  return Object.assign({
    projectItemId: "item-1",
    name: "Clip",
    binPath: "Project",
    mediaPath: "D:/Project/clip.mp4",
    extension: "mp4",
    mediaClass: "video",
    classificationEvidence: ["extension"],
    status: "online",
    durationSeconds: 4,
    durationSource: "host",
    isSequence: false,
    isMulticam: false,
    isMerged: false
  }, overrides || {});
}

function ids(items) {
  return items.map((value) => value.projectItemId);
}

test("Given the Project Media boundary, When the model is loaded, Then its complete public API is explicit", () => {
  const api = model();

  assert.deepEqual(Object.keys(api).sort(), [
    "DEFAULT_FILTERS",
    "countExtensions",
    "deriveBinOptions",
    "deriveExtensionOptions",
    "deriveStatusOptions",
    "deriveView",
    "filterAndSortItems",
    "formatProjectLocation",
    "normalizeFilters",
    "normalizeItems",
    "normalizeProjectMediaResponse",
    "reconcileFilters",
    "resetFilters",
    "sourceDirectory"
  ]);
});

test("Given project and source paths, When display helpers format them, Then bins use rooted backslashes and source filenames are removed", () => {
  const api = model();

  assert.equal(api.formatProjectLocation("저장소1/저장소2"), "\\저장소1\\저장소2");
  assert.equal(api.formatProjectLocation(""), "\\");
  assert.equal(api.sourceDirectory("D:/촬영/저장소/클립.R3D"), "D:\\촬영\\저장소");
  assert.equal(api.sourceDirectory("D:\\clip.mov"), "D:\\");
  assert.equal(api.sourceDirectory("\\\\server\\share\\folder\\clip.mov"), "\\\\server\\share\\folder");
  assert.equal(api.sourceDirectory("clip.mp4"), "");
});

test("Given CommonJS and browser loaders, When the UMD model is loaded, Then both environments expose the API", () => {
  // Given: a dependency-free model file and isolated browser-like globals.
  const api = model();
  const code = fs.readFileSync(modelPath, "utf8");
  const sandbox = { window: {}, module: { exports: {} }, globalThis: {} };

  // When: the same source is evaluated as a CommonJS/browser UMD module.
  vm.runInNewContext(code, sandbox, { filename: modelPath });

  // Then: the CommonJS export and browser global expose the same model surface.
  assert.equal(typeof api.normalizeProjectMediaResponse, "function");
  assert.equal(typeof sandbox.module.exports.normalizeProjectMediaResponse, "function");
  assert.equal(typeof sandbox.window.TFAgentProjectMediaModel.normalizeFilters, "function");
});

test("Given raw candidates with explicit and fallback fields, When normalized, Then boundaries are canonical without mutating input", () => {
  // Given: CJK content, a long filename, fallback identity/path fields, and malformed evidence.
  const longName = "長い素材" + "x".repeat(220) + ".MOV";
  const raw = [{
    nodeId: "node-7",
    name: "  한국어 Clip  ",
    treePath: "Project / Footage",
    mediaPath: "D:/Project/Footage/Clip.MP4",
    extension: ".MP4",
    mediaClass: "VIDEO",
    classificationEvidence: ["host", "", 7],
    status: "offline",
    durationSeconds: "12.5",
    durationSource: "in-out",
    usages: [{
      sequenceKey: "id:sequence-1",
      sequenceID: "sequence-1",
      sequenceName: "메인 편집",
      trackType: "video",
      trackIndex: 0,
      trackName: "V1",
      clipIndex: 2,
      timelineStart: 12.25,
      timelineEnd: 17.75
    }, { sequenceName: "broken", trackType: "data", timelineStart: -1 }],
    isSequence: true,
    isMulticam: true,
    isMerged: true
  }, {
    id: "fallback-id",
    name: longName,
    treePath: "Project / Stills",
    mediaPath: "D:/Project/Stills/cover.png"
  }];
  const before = JSON.parse(JSON.stringify(raw));

  // When: raw host candidates cross the model boundary.
  const result = model().normalizeProjectMediaResponse(raw);

  // Then: every field is normalized, unknown metadata stays honest, and input is untouched.
  assert.deepEqual(result[0], {
    projectItemId: "node-7",
    name: "한국어 Clip",
    binPath: "Project / Footage",
    mediaPath: "D:/Project/Footage/Clip.MP4",
    extension: "mp4",
    mediaClass: "video",
    classificationEvidence: ["host"],
    status: "offline",
    durationSeconds: 12.5,
    durationSource: "in-out",
    usageCount: 1,
    occurrenceCount: 1,
    usages: [{
      sequenceKey: "id:sequence-1",
      sequenceID: "sequence-1",
      sequenceName: "메인 편집",
      trackType: "video",
      trackIndex: 0,
      trackName: "V1",
      clipIndex: 2,
      timelineStart: 12.25,
      timelineEnd: 17.75
    }],
    usageSequences: [{
      sequenceKey: "id:sequence-1",
      sequenceID: "sequence-1",
      sequenceName: "메인 편집",
      usages: [{
        sequenceKey: "id:sequence-1",
        sequenceID: "sequence-1",
        sequenceName: "메인 편집",
        trackType: "video",
        trackIndex: 0,
        trackName: "V1",
        clipIndex: 2,
        timelineStart: 12.25,
        timelineEnd: 17.75
      }]
    }],
    isSequence: true,
    isMulticam: true,
    isMerged: true
  });
  assert.equal(result[1].projectItemId, "fallback-id");
  assert.equal(result[1].extension, "png");
  assert.equal(result[1].mediaClass, "unknown");
  assert.equal(result[1].status, "unknown");
  assert.equal(result[1].name, longName);
  assert.equal(result[1].usageCount, 0);
  assert.equal(result[1].occurrenceCount, 0);
  assert.deepEqual(result[1].usages, []);
  assert.deepEqual(result[1].usageSequences, []);
  assert.deepEqual(raw, before);
});

test("Given split clip usages across sequences, When normalized, Then usage counts and groups represent distinct sequences", () => {
  // Given: two split occurrences in one sequence and one occurrence in another.
  const result = model().normalizeProjectMediaResponse([item({
    usages: [
      { sequenceKey: "id:main", sequenceID: "main", sequenceName: "메인", trackType: "video", trackIndex: 0, trackName: "V1", clipIndex: 0, timelineStart: 1, timelineEnd: 2 },
      { sequenceKey: "id:main", sequenceID: "main", sequenceName: "메인", trackType: "video", trackIndex: 0, trackName: "V1", clipIndex: 1, timelineStart: 4, timelineEnd: 5 },
      { sequenceKey: "id:short", sequenceID: "short", sequenceName: "숏폼", trackType: "audio", trackIndex: 1, trackName: "A2", clipIndex: 0, timelineStart: 8, timelineEnd: 9 }
    ]
  })]);

  // When: the item crosses the Project Media model boundary.
  const normalized = result[0];

  // Then: the displayed usage count is two sequences while all three positions remain available.
  assert.equal(normalized.usageCount, 2);
  assert.equal(normalized.occurrenceCount, 3);
  assert.deepEqual(normalized.usageSequences.map((group) => ({
    sequenceKey: group.sequenceKey,
    sequenceName: group.sequenceName,
    positionCount: group.usages.length,
    starts: group.usages.map((usage) => usage.timelineStart)
  })), [
    { sequenceKey: "id:main", sequenceName: "메인", positionCount: 2, starts: [1, 4] },
    { sequenceKey: "id:short", sequenceName: "숏폼", positionCount: 1, starts: [8] }
  ]);
});

test("Given malformed and unknown candidates, When normalized, Then unknown candidates are retained with safe nullable fields", () => {
  // Given: an unknown media class/status, invalid duration, and a non-object candidate.
  const raw = [null, { id: 0, name: "other.bin", mediaClass: "unrecognized", status: "gone", durationSeconds: -2, hasVideo: true }, "bad"];

  // When: the malformed boundary is normalized.
  const result = model().normalizeProjectMediaResponse(raw);

  // Then: no candidate is silently dropped and undocumented duration/video claims are absent.
  assert.equal(result.length, 3);
  assert.equal(result[0].mediaClass, "unknown");
  assert.equal(result[1].projectItemId, "0");
  assert.equal(result[1].mediaClass, "unknown");
  assert.equal(result[1].status, "unknown");
  assert.equal(result[1].durationSeconds, null);
  assert.equal(Object.prototype.hasOwnProperty.call(result[1], "duration"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(result[1], "hasVideo"), false);
  assert.equal(result[2].projectItemId, "");
});

test("Given Library file families, When project media items are normalized, Then audio, project, and other labels remain available to the format column", () => {
  const result = model().normalizeProjectMediaResponse([
    item({ projectItemId: "audio", extension: "wav", mediaClass: "audio" }),
    item({ projectItemId: "project", extension: "mogrt", mediaClass: "project" }),
    item({ projectItemId: "other", extension: "pdf", mediaClass: "other" })
  ]);

  assert.deepEqual(result.map((item) => item.mediaClass), ["audio", "project", "other"]);
});

test("Given normalized candidates, When extension and bin/status options are derived, Then counts and option order are deterministic", () => {
  // Given: repeated extensions, discovered bins, and all supported statuses.
  const candidates = [
    item({ projectItemId: "a", extension: ".MP4", binPath: "Root/A", status: "online" }),
    item({ projectItemId: "b", extension: "mov", binPath: "Root/A", status: "offline" }),
    item({ projectItemId: "c", extension: "wav", binPath: "Root/B", status: "unknown" }),
    item({ projectItemId: "d", extension: "mp4", binPath: "Root/B", status: "online" })
  ];

  // When: option facets are built from candidates.
  const api = model();
  const extensions = api.deriveExtensionOptions(candidates);
  const bins = api.deriveBinOptions(candidates);
  const statuses = api.deriveStatusOptions(candidates);

  // Then: all options include aggregate counts and sorted discovered values.
  assert.deepEqual(extensions, [
    { id: "all", label: "All", count: 4 },
    { id: "mov", label: "mov", count: 1 },
    { id: "mp4", label: "mp4", count: 2 },
    { id: "wav", label: "wav", count: 1 }
  ]);
  assert.deepEqual(bins, [
    { id: "all", label: "All", count: 4 },
    { id: "Root/A", label: "Root/A", count: 2 },
    { id: "Root/B", label: "Root/B", count: 2 }
  ]);
  assert.deepEqual(statuses, [
    { id: "all", label: "All", count: 4 },
    { id: "online", label: "Online", count: 2 },
    { id: "offline", label: "Offline", count: 1 },
    { id: "unknown", label: "Unknown", count: 1 }
  ]);
});

test("Given name/path search, multiple extensions, a bin, and online status, When a view is derived, Then every predicate is ANDed and extensions are ORed", () => {
  // Given: two online matches with different extensions plus near-miss candidates.
  const candidates = [
    item({ projectItemId: "mp4-online", name: "Alpha", binPath: "Project/Bin", mediaPath: "D:/Project/Bin/alpha.MP4", extension: "mp4", status: "online" }),
    item({ projectItemId: "mov-online", name: "Beta", binPath: "Project/Bin", mediaPath: "D:/Project/Bin/beta.MOV", extension: "mov", status: "online" }),
    item({ projectItemId: "wav-online", name: "Gamma", binPath: "Project/Bin", mediaPath: "D:/Project/Bin/gamma.WAV", extension: "wav", status: "online" }),
    item({ projectItemId: "mp4-offline", name: "Delta", binPath: "Project/Bin", mediaPath: "D:/Project/Bin/delta.MP4", extension: "mp4", status: "offline" }),
    item({ projectItemId: "mov-other-bin", name: "Epsilon", binPath: "Other", mediaPath: "D:/Other/epsilon.MOV", extension: "mov", status: "online" })
  ];

  // When: query, OR extension selection, exact bin, and exact status are combined.
  const view = model().deriveView(candidates, {
    search: "PROJECT/BIN",
    selectedExtensions: [".MP4", "MOV"],
    binPath: "Project/Bin",
    status: "online",
    sortKey: "name",
    sortDirection: "asc"
  });

  // Then: only the two online MP4/MOV items in the searched bin remain.
  assert.equal(view.total, 5);
  assert.equal(view.visible, 2);
  assert.equal(view.offline, 1);
  assert.deepEqual(ids(view.items), ["mp4-online", "mov-online"]);
  assert.deepEqual(view.extensionCounts, { mov: 2, mp4: 2, wav: 1 });
});

test("Given duplicate project media sort keys, When each key is sorted both directions, Then null durations stay last and ties use name then ID", () => {
  // Given: duplicate names/extensions, paths, and one unavailable duration.
  const candidates = [
    item({ projectItemId: "z-id", name: "Bravo", extension: "mp4", durationSeconds: 5, mediaPath: "z/path.mp4" }),
    item({ projectItemId: "b-id", name: "Alpha", extension: "mov", durationSeconds: null, mediaPath: "a/path.mov" }),
    item({ projectItemId: "c-id", name: "Alpha", extension: "mp4", durationSeconds: 2, mediaPath: "c/path.mp4" }),
    item({ projectItemId: "a-id", name: "Alpha", extension: "mov", durationSeconds: 9, mediaPath: "b/path.mov" })
  ];
  const sort = (sortKey, sortDirection) => model().filterAndSortItems(candidates, { sortKey, sortDirection });

  // When: each supported sort key is requested in ascending and descending order.
  const results = {
    nameAsc: ids(sort("name", "asc")), nameDesc: ids(sort("name", "desc")),
    extensionAsc: ids(sort("extension", "asc")), extensionDesc: ids(sort("extension", "desc")),
    durationAsc: ids(sort("duration", "asc")), durationDesc: ids(sort("duration", "desc")),
    pathAsc: ids(sort("path", "asc")), pathDesc: ids(sort("path", "desc"))
  };

  // Then: every direction is deterministic, with the null duration always at the end.
  assert.deepEqual(results.nameAsc, ["a-id", "b-id", "c-id", "z-id"]);
  assert.deepEqual(results.nameDesc, ["z-id", "a-id", "b-id", "c-id"]);
  assert.deepEqual(results.extensionAsc, ["a-id", "b-id", "c-id", "z-id"]);
  assert.deepEqual(results.extensionDesc, ["c-id", "z-id", "a-id", "b-id"]);
  assert.deepEqual(results.durationAsc, ["c-id", "z-id", "a-id", "b-id"]);
  assert.deepEqual(results.durationDesc, ["a-id", "z-id", "c-id", "b-id"]);
  assert.deepEqual(results.pathAsc, ["b-id", "a-id", "c-id", "z-id"]);
  assert.deepEqual(results.pathDesc, ["z-id", "c-id", "a-id", "b-id"]);
});

test("Given stale filters and available options, When filters are normalized or reconciled, Then reset defaults and pruning are stable", () => {
  // Given: malformed values and selections that are absent after a refresh.
  const api = model();
  const normalized = api.normalizeFilters({
    search: null,
    selectedExtensions: [".MP4", "mp4", "", 4],
    binPath: "",
    status: "gone",
    sortKey: "duration",
    sortDirection: "DESC"
  });
  const available = [item({ projectItemId: "kept", extension: "mp4", binPath: "Current" })];

  // When: stale choices are reconciled against the refreshed candidate set.
  const reconciled = api.reconcileFilters(available, {
    selectedExtensions: ["mp4", "mov"], binPath: "Missing", status: "offline", search: "clip", sortKey: "path", sortDirection: "desc"
  });

  // Then: canonical values are accepted, invalid values use defaults, and reset is a fresh object.
  assert.deepEqual(normalized, { search: "", selectedExtensions: ["mp4"], binPath: "all", status: "all", sortKey: "duration", sortDirection: "desc" });
  assert.deepEqual(reconciled, { search: "clip", selectedExtensions: ["mp4"], binPath: "all", status: "offline", sortKey: "path", sortDirection: "desc" });
  assert.deepEqual(api.resetFilters(), api.DEFAULT_FILTERS);
  assert.notEqual(api.resetFilters(), api.DEFAULT_FILTERS);
  assert.notEqual(api.resetFilters().selectedExtensions, api.DEFAULT_FILTERS.selectedExtensions);
});

test("Given no project media input, When a view is derived, Then the empty state has zero counts and no items", () => {
  // Given: an empty candidate response.
  // When: the default view is derived.
  const view = model().deriveView([], {});

  // Then: aggregate and visible counts are zero while the filter contract remains available.
  assert.deepEqual({ total: view.total, visible: view.visible, offline: view.offline, items: view.items }, { total: 0, visible: 0, offline: 0, items: [] });
  assert.deepEqual(view.extensionCounts, {});
  assert.deepEqual(view.extensionOptions, [{ id: "all", label: "All", count: 0 }]);
  assert.deepEqual(view.binOptions, [{ id: "all", label: "All", count: 0 }]);
});
