"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "../../../../..");
const hostPath = path.join(repoRoot, "host", "index.jsx");
const hostSource = fs.readFileSync(hostPath, "utf8");

function indexedCollection(values, countName) {
  const result = { [countName]: values.length };
  values.forEach((value, index) => { result[index] = value; });
  return result;
}

function trappedItem(id, start, end, counters) {
  const item = { nodeId: id, start: { seconds: start }, end: { seconds: end } };
  for (const name of ["text", "caption", "label", "name", "displayName", "comments"]) {
    Object.defineProperty(item, name, {
      enumerable: true,
      get() {
        counters.textReads += 1;
        return "VERIFIER_CAPTION_SECRET";
      }
    });
  }
  for (const name of ["getText", "getTextForDisplay", "getCaptionText", "getName"]) {
    item[name] = function textTrap() {
      counters.textReads += 1;
      return "VERIFIER_CAPTION_SECRET";
    };
  }
  return item;
}

function captionTrack(nodeId, itemSource) {
  return {
    nodeId,
    getTrackItems() {
      return itemSource;
    }
  };
}

function baseSequence(counters) {
  const sequence = {
    name: "Verifier active sequence",
    sequenceID: "verifier-active-sequence",
    projectItem: { nodeId: "verifier-sequence-project-item" },
    timebase: String(254016000000 / 25),
    zeroPoint: { seconds: 0 },
    end: { seconds: 12 },
    videoTracks: indexedCollection([], "numTracks"),
    audioTracks: indexedCollection([], "numTracks"),
    captionTracks: indexedCollection([], "numTracks"),
    getSettings() {
      return { videoFrameRate: { seconds: 1 / 25 }, videoDisplayFormat: 101 };
    },
    getCaptionTrackCount() {
      return 0;
    },
    getCaptionTrack() {
      return null;
    },
    performSceneEditDetectionOnSelection() {
      counters.sceneCalls += 1;
      return true;
    }
  };
  Object.defineProperty(sequence, "transcript", {
    get() {
      counters.transcriptReads += 1;
      return "VERIFIER_TRANSCRIPT_SECRET";
    }
  });
  sequence.getTranscript = function transcriptTrap() {
    counters.transcriptReads += 1;
    return "VERIFIER_TRANSCRIPT_SECRET";
  };
  return sequence;
}

function runFixture(configure) {
  const counters = { textReads: 0, transcriptReads: 0, sceneCalls: 0 };
  const sequence = baseSequence(counters);
  configure(sequence, counters);
  const project = {
    documentID: "verifier-project-document",
    name: "VERIFIER_PROJECT_NAME_SECRET",
    path: "Q:/verifier/VERIFIER_PROJECT_PATH_SECRET.prproj",
    rootItem: { nodeId: "verifier-project-root" },
    activeSequence: sequence
  };
  const sandbox = {
    app: { name: "Adobe Premiere Pro", project },
    File: function FileMock() { this.exists = true; },
    Folder: function FolderMock() {},
    Time: function TimeMock() {}
  };
  vm.runInNewContext(hostSource, sandbox, { filename: hostPath });
  const raw = sandbox.PremiereAgent.getAutoEditSnapshot("{}");
  return { response: JSON.parse(raw), raw, counters };
}

function complete(result, tracks, items) {
  return result.response.ok === true &&
    result.response.data.capabilities.completeSnapshot === true &&
    result.response.data.truncated === false &&
    result.response.data.counts.protectedTimelineTracks === tracks &&
    result.response.data.counts.protectedTimelineItems === items;
}

function typedFailure(result) {
  return result.response.ok === false &&
    result.response.stage === "snapshot.captions" &&
    result.response.code === "CAPTION_FINGERPRINT_INCOMPLETE" &&
    !Object.prototype.hasOwnProperty.call(result.response, "data");
}

const matrix = [];

function scenario(name, expected, configure) {
  const result = runFixture(configure);
  const passed = expected(result);
  matrix.push({
    name,
    passed,
    ok: result.response.ok,
    code: result.response.code || "",
    complete: result.response.data ? result.response.data.capabilities.completeSnapshot : null,
    truncated: result.response.data ? result.response.data.truncated : null,
    trackCount: result.response.data ? result.response.data.counts.protectedTimelineTracks : null,
    itemCount: result.response.data ? result.response.data.counts.protectedTimelineItems : null,
    textReads: result.counters.textReads,
    transcriptReads: result.counters.transcriptReads,
    sceneCalls: result.counters.sceneCalls,
    secretFree: !/VERIFIER_(?:CAPTION|TRANSCRIPT|PROJECT_(?:NAME|PATH))_SECRET/.test(result.raw)
  });
}

scenario("track-count-zero-agreement", (result) => complete(result, 0, 0), (sequence) => {
  sequence.captionTracks = indexedCollection([], "numTracks");
  sequence.getCaptionTrackCount = () => 0;
  sequence.getCaptionTrack = () => null;
});

scenario("track-count-zero-vs-readable-property", typedFailure, (sequence, counters) => {
  const item = trappedItem("zero-property-item", 1, 2, counters);
  const track = captionTrack("zero-property-track", indexedCollection([item], "numItems"));
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 0;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("track-count-underreported", typedFailure, (sequence, counters) => {
  const first = captionTrack("under-track-a", indexedCollection([trappedItem("under-item-a", 1, 2, counters)], "numItems"));
  const second = captionTrack("under-track-b", indexedCollection([trappedItem("under-item-b", 3, 4, counters)], "numItems"));
  sequence.captionTracks = indexedCollection([first, second], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => [first, second][index] || null;
});

scenario("track-count-overreported", typedFailure, (sequence, counters) => {
  const track = captionTrack("over-track", indexedCollection([trappedItem("over-item", 1, 2, counters)], "numItems"));
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 2;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("track-sparse-hole", typedFailure, (sequence, counters) => {
  const track = captionTrack("sparse-track", indexedCollection([trappedItem("sparse-item", 1, 2, counters)], "numItems"));
  sequence.captionTracks = { numTracks: 2, 0: track };
  sequence.getCaptionTrackCount = () => 2;
  sequence.getCaptionTrack = (index) => {
    if (index === 1) throw new Error("method hole");
    return track;
  };
});

scenario("track-throwing-method-readable-property", (result) => complete(result, 1, 1), (sequence, counters) => {
  const track = captionTrack("throw-track", indexedCollection([trappedItem("throw-item", 1, 2, counters)], "numItems"));
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => { throw new Error("count unavailable"); };
  sequence.getCaptionTrack = () => { throw new Error("track unavailable"); };
});

scenario("track-method-property-disagreement", typedFailure, (sequence, counters) => {
  const propertyTrack = captionTrack("property-track", indexedCollection([trappedItem("property-item", 1, 2, counters)], "numItems"));
  const methodTrack = captionTrack("method-track", indexedCollection([trappedItem("method-item", 5, 6, counters)], "numItems"));
  sequence.captionTracks = indexedCollection([propertyTrack], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? methodTrack : null;
});

scenario("track-method-property-same-identity", (result) => complete(result, 1, 1), (sequence, counters) => {
  const propertyTrack = captionTrack("same-track", indexedCollection([trappedItem("same-item", 1, 2, counters)], "numItems"));
  const methodTrack = captionTrack("same-track", {
    numItems: 1,
    getItemAt(index) {
      return index === 0 ? trappedItem("same-item", 1, 2, counters) : null;
    }
  });
  sequence.captionTracks = indexedCollection([propertyTrack], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? methodTrack : null;
});

scenario("track-method-beyond-declared-count", typedFailure, (sequence, counters) => {
  const track = captionTrack("beyond-track", indexedCollection([trappedItem("beyond-item", 1, 2, counters)], "numItems"));
  delete sequence.captionTracks;
  sequence.getCaptionTrackCount = () => 0;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-numItems-numeric", (result) => complete(result, 1, 1), (sequence, counters) => {
  const item = trappedItem("numeric-item", 1, 2, counters);
  const track = captionTrack("numeric-track", { numItems: 1, 0: item });
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-numItems-getItemAt", (result) => complete(result, 1, 1), (sequence, counters) => {
  const item = trappedItem("getter-item", 1, 2, counters);
  const source = { numItems: 1, getItemAt: (index) => index === 0 ? item : null };
  const track = captionTrack("getter-track", source);
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-direct-items-array", (result) => complete(result, 1, 1), (sequence, counters) => {
  const track = { nodeId: "items-array-track", items: [trappedItem("items-array-item", 1, 2, counters)] };
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-direct-items-array-like", (result) => complete(result, 1, 1), (sequence, counters) => {
  const track = { nodeId: "array-like-track", items: { length: 1, 0: trappedItem("array-like-item", 1, 2, counters) } };
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-wrapper-numItems-items-conflict", typedFailure, (sequence, counters) => {
  const wrapper = { numItems: 1, items: [trappedItem("nested-wrapper-item", 1, 2, counters)] };
  const track = captionTrack("nested-wrapper-track", wrapper);
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-numeric-getItemAt-disagreement", typedFailure, (sequence, counters) => {
  const numericItem = trappedItem("numeric-conflict-item", 1, 2, counters);
  const methodItem = trappedItem("getter-conflict-item", 5, 6, counters);
  const source = { numItems: 1, 0: numericItem, getItemAt: () => methodItem };
  const track = captionTrack("item-accessor-conflict-track", source);
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-count-zero-vs-readable-getItemAt", typedFailure, (sequence, counters) => {
  const item = trappedItem("zero-getter-item", 1, 2, counters);
  const source = { numItems: 0, getItemAt: (index) => index === 0 ? item : null };
  const track = captionTrack("zero-getter-track", source);
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

scenario("item-count-underreported-array-like", typedFailure, (sequence, counters) => {
  const first = trappedItem("under-array-item-a", 1, 2, counters);
  const second = trappedItem("under-array-item-b", 3, 4, counters);
  const source = { numItems: 1, length: 2, 0: first, 1: second };
  const track = captionTrack("under-array-track", source);
  sequence.captionTracks = indexedCollection([track], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? track : null;
});

for (const result of matrix) {
  assert.equal(result.textReads, 0, result.name + " read caption text");
  assert.equal(result.transcriptReads, 0, result.name + " read transcript text");
  assert.equal(result.sceneCalls, 0, result.name + " invoked scene mutation");
  assert.equal(result.secretFree, true, result.name + " leaked text or project name/path");
  process.stdout.write(JSON.stringify(result) + "\n");
}

const failures = matrix.filter((result) => !result.passed);
process.stdout.write(JSON.stringify({ scenarios: matrix.length, passed: matrix.length - failures.length, failed: failures.length, failures: failures.map((result) => result.name) }) + "\n");
if (failures.length) {
  process.exitCode = 1;
}
