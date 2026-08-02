"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "../../../../..");
const hostPath = path.join(repoRoot, "host", "index.jsx");
const hostSource = fs.readFileSync(hostPath, "utf8");

function indexed(values, countName = "numItems") {
  const collection = { [countName]: values.length };
  values.forEach((value, index) => { collection[index] = value; });
  return collection;
}

function item(id, start, end, counters) {
  const value = { nodeId: id, start: { seconds: start }, end: { seconds: end } };
  for (const name of ["text", "caption", "label", "name", "displayName", "comments"]) {
    Object.defineProperty(value, name, {
      enumerable: true,
      get() {
        counters.textReads += 1;
        return "FINAL_MATRIX_CAPTION_SECRET";
      }
    });
  }
  for (const name of ["getText", "getTextForDisplay", "getCaptionText", "getName"]) {
    value[name] = () => {
      counters.textReads += 1;
      return "FINAL_MATRIX_CAPTION_SECRET";
    };
  }
  return value;
}

function track(id, source) {
  return { nodeId: id, getTrackItems() { return source; } };
}

function baseSequence(counters) {
  const sequence = {
    name: "Final matrix active sequence",
    sequenceID: "final-matrix-sequence",
    projectItem: { nodeId: "final-matrix-sequence-project-item" },
    timebase: String(254016000000 / 25),
    zeroPoint: { seconds: 0 },
    end: { seconds: 12 },
    videoTracks: indexed([], "numTracks"),
    audioTracks: indexed([], "numTracks"),
    captionTracks: indexed([], "numTracks"),
    getSettings() { return { videoFrameRate: { seconds: 1 / 25 }, videoDisplayFormat: 101 }; },
    getCaptionTrackCount() { return 0; },
    getCaptionTrack() { return null; },
    performSceneEditDetectionOnSelection() {
      counters.sceneCalls += 1;
      return true;
    }
  };
  Object.defineProperty(sequence, "transcript", {
    get() {
      counters.transcriptReads += 1;
      return "FINAL_MATRIX_TRANSCRIPT_SECRET";
    }
  });
  sequence.getTranscript = () => {
    counters.transcriptReads += 1;
    return "FINAL_MATRIX_TRANSCRIPT_SECRET";
  };
  return sequence;
}

function run(configure) {
  const counters = { textReads: 0, transcriptReads: 0, sceneCalls: 0 };
  const sequence = baseSequence(counters);
  configure(sequence, counters);
  const sandbox = {
    app: {
      name: "Adobe Premiere Pro",
      project: {
        documentID: "final-matrix-document",
        name: "FINAL_MATRIX_PROJECT_NAME_SECRET",
        path: "Q:/final/FINAL_MATRIX_PROJECT_PATH_SECRET.prproj",
        rootItem: { nodeId: "final-matrix-project-root" },
        activeSequence: sequence
      }
    },
    File: function FileMock() { this.exists = true; },
    Folder: function FolderMock() {},
    Time: function TimeMock() {}
  };
  vm.runInNewContext(hostSource, sandbox, { filename: hostPath });
  const raw = sandbox.PremiereAgent.getAutoEditSnapshot("{}");
  return { response: JSON.parse(raw), raw, counters };
}

function complete(tracks, items) {
  return (result) => result.response.ok === true &&
    result.response.data.capabilities.completeSnapshot === true &&
    result.response.data.truncated === false &&
    result.response.data.counts.protectedTimelineTracks === tracks &&
    result.response.data.counts.protectedTimelineItems === items;
}

function incomplete(result) {
  return result.response.ok === false &&
    result.response.stage === "snapshot.captions" &&
    result.response.code === "CAPTION_FINGERPRINT_INCOMPLETE" &&
    !Object.prototype.hasOwnProperty.call(result.response, "data");
}

const matrix = [];

function scenario(name, expected, configure) {
  const result = run(configure);
  const noReads = result.counters.textReads === 0 &&
    result.counters.transcriptReads === 0 &&
    result.counters.sceneCalls === 0;
  const secretFree = !/FINAL_MATRIX_(?:CAPTION|TRANSCRIPT|PROJECT_(?:NAME|PATH))_SECRET/.test(result.raw);
  matrix.push({
    name,
    passed: expected(result) && noReads && secretFree,
    ok: result.response.ok,
    code: result.response.code || "",
    complete: result.response.data ? result.response.data.capabilities.completeSnapshot : null,
    tracks: result.response.data ? result.response.data.counts.protectedTimelineTracks : null,
    items: result.response.data ? result.response.data.counts.protectedTimelineItems : null,
    textReads: result.counters.textReads,
    transcriptReads: result.counters.transcriptReads,
    sceneCalls: result.counters.sceneCalls,
    secretFree
  });
}

scenario("track-zero-agreement", complete(0, 0), (sequence) => {
  sequence.captionTracks = indexed([], "numTracks");
});

scenario("track-method-count-zero-vs-readable-property", incomplete, (sequence, counters) => {
  const value = track("track-zero-property", indexed([item("item-zero-property", 1, 2, counters)]));
  sequence.captionTracks = indexed([value], "numTracks");
  sequence.getCaptionTrackCount = () => 0;
  sequence.getCaptionTrack = (index) => index === 0 ? value : null;
});

scenario("track-method-accessor-disagreement", incomplete, (sequence, counters) => {
  const propertyTrack = track("track-property", indexed([item("item-property", 1, 2, counters)]));
  const methodTrack = track("track-method", indexed([item("item-method", 3, 4, counters)]));
  sequence.captionTracks = indexed([propertyTrack], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? methodTrack : null;
});

scenario("track-property-numeric-vs-getItemAt-conflict", incomplete, (sequence, counters) => {
  const numericTrack = track("track-numeric", indexed([item("item-numeric", 1, 2, counters)]));
  const accessorTrack = track("track-accessor", indexed([item("item-accessor", 3, 4, counters)]));
  sequence.captionTracks = { numTracks: 1, 0: numericTrack, getItemAt: (index) => index === 0 ? accessorTrack : null };
  delete sequence.getCaptionTrackCount;
  delete sequence.getCaptionTrack;
});

scenario("track-property-count-metadata-disagreement", incomplete, (sequence, counters) => {
  const value = track("track-count-metadata", indexed([item("item-count-metadata", 1, 2, counters)]));
  sequence.captionTracks = { numTracks: 1, length: 2, 0: value };
  delete sequence.getCaptionTrackCount;
  delete sequence.getCaptionTrack;
});

scenario("track-sparse-method-and-property", incomplete, (sequence, counters) => {
  const value = track("track-sparse", indexed([item("item-sparse", 1, 2, counters)]));
  sequence.captionTracks = { numTracks: 2, 0: value };
  sequence.getCaptionTrackCount = () => 2;
  sequence.getCaptionTrack = (index) => {
    if (index === 1) throw new Error("track hole");
    return value;
  };
});

scenario("track-throwing-method-readable-property", complete(1, 1), (sequence, counters) => {
  const value = track("track-property-only", indexed([item("item-property-only", 1, 2, counters)]));
  sequence.captionTracks = indexed([value], "numTracks");
  sequence.getCaptionTrackCount = () => { throw new Error("count unavailable"); };
  sequence.getCaptionTrack = () => { throw new Error("track unavailable"); };
});

scenario("track-beyond-declared-method-count", incomplete, (sequence, counters) => {
  const value = track("track-beyond", indexed([item("item-beyond", 1, 2, counters)]));
  delete sequence.captionTracks;
  sequence.getCaptionTrackCount = () => 0;
  sequence.getCaptionTrack = (index) => index === 0 ? value : null;
});

scenario("track-property-same-accessor-signature", complete(1, 1), (sequence, counters) => {
  const numericTrack = track("track-same", indexed([item("item-same", 1, 2, counters)]));
  const accessorTrack = track("track-same", { numItems: 1, getItemAt: (index) => index === 0 ? item("item-same", 1, 2, counters) : null });
  sequence.captionTracks = { numTracks: 1, 0: numericTrack, getItemAt: (index) => index === 0 ? accessorTrack : null };
  delete sequence.getCaptionTrackCount;
  delete sequence.getCaptionTrack;
});

function configureSingleTrack(sequence, value) {
  sequence.captionTracks = indexed([value], "numTracks");
  sequence.getCaptionTrackCount = () => 1;
  sequence.getCaptionTrack = (index) => index === 0 ? value : null;
}

scenario("item-numeric-vs-getItemAt-conflict", incomplete, (sequence, counters) => {
  const source = { numItems: 1, 0: item("item-numeric-conflict", 1, 2, counters), getItemAt: () => item("item-method-conflict", 3, 4, counters) };
  configureSingleTrack(sequence, track("track-item-conflict", source));
});

scenario("item-zero-count-vs-readable-getItemAt", incomplete, (sequence, counters) => {
  const source = { numItems: 0, getItemAt: (index) => index === 0 ? item("item-zero-readable", 1, 2, counters) : null };
  configureSingleTrack(sequence, track("track-zero-readable", source));
});

scenario("item-numItems-underreports-length-and-extra-item", incomplete, (sequence, counters) => {
  const source = { numItems: 1, length: 2, 0: item("item-under-a", 1, 2, counters), 1: item("item-under-b", 3, 4, counters) };
  configureSingleTrack(sequence, track("track-under", source));
});

scenario("item-getTrackItems-vs-items-array-like-conflict", incomplete, (sequence, counters) => {
  const methodSource = indexed([item("item-method-source", 1, 2, counters)]);
  const value = track("track-source-conflict", methodSource);
  value.items = { length: 1, 0: item("item-items-source", 3, 4, counters) };
  configureSingleTrack(sequence, value);
});

scenario("item-empty-vs-readable-array-like-conflict", incomplete, (sequence, counters) => {
  const value = track("track-empty-conflict", indexed([]));
  value.items = { length: 1, 0: item("item-array-like-readable", 1, 2, counters) };
  configureSingleTrack(sequence, value);
});

scenario("item-count-metadata-disagreement-without-extra", incomplete, (sequence, counters) => {
  const source = { numItems: 1, length: 2, 0: item("item-count-only", 1, 2, counters) };
  configureSingleTrack(sequence, track("track-count-only", source));
});

scenario("item-sparse-accessor-throws", incomplete, (sequence, counters) => {
  const source = { numItems: 2, 0: item("item-sparse-a", 1, 2, counters), getItemAt: () => { throw new Error("accessor unavailable"); } };
  configureSingleTrack(sequence, track("track-sparse-item", source));
});

scenario("item-throwing-method-readable-numeric", complete(1, 1), (sequence, counters) => {
  const source = { numItems: 1, 0: item("item-numeric-only", 1, 2, counters), getItemAt: () => { throw new Error("method unavailable"); } };
  configureSingleTrack(sequence, track("track-numeric-only", source));
});

scenario("item-matching-numeric-and-getItemAt", complete(1, 1), (sequence, counters) => {
  const source = { numItems: 1, 0: item("item-matching", 1, 2, counters), getItemAt: (index) => index === 0 ? item("item-matching", 1, 2, counters) : null };
  configureSingleTrack(sequence, track("track-matching", source));
});

scenario("item-getItemAt-vs-getEffectAt-conflict", incomplete, (sequence, counters) => {
  const source = {
    numItems: 1,
    getItemAt: () => item("item-get-item", 1, 2, counters),
    getEffectAt: () => item("item-get-effect", 3, 4, counters)
  };
  configureSingleTrack(sequence, track("track-method-conflict", source));
});

for (const result of matrix) {
  process.stdout.write(JSON.stringify(result) + "\n");
}
const failures = matrix.filter((result) => !result.passed);
process.stdout.write(JSON.stringify({ scenarios: matrix.length, passed: matrix.length - failures.length, failed: failures.length, failures: failures.map((result) => result.name) }) + "\n");
if (failures.length) process.exitCode = 1;
