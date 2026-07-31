const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function sourceBetween(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(start, -1, `Missing host marker: ${startMarker}`);
  assert.notEqual(end, -1, `Missing host marker: ${endMarker}`);
  return source.slice(start, end);
}

function createPasteHostSandbox() {
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const compatibilityHelpers = sourceBetween(
    host,
    "  function isArray(value)",
    "  function parseJson(text)"
  );
  const pasteFunction = sourceBetween(
    host,
    "  function addPastedImageToTimeline(jsonString)",
    "  function captureCurrentFrameImage(payload)"
  );
  const frameAiFunction = sourceBetween(
    host,
    "  function addFrameAiImageToTimeline(jsonString)",
    "  function ttsAssetPayload(jsonString)"
  );
  const timelinePayloads = [];
  const sandbox = {
    File: function FileMock(filePath) {
      this.exists = true;
      this.length = 1;
      this.name = path.win32.basename(String(filePath || ""));
    },
    libraryAssetPayload: function (filePath) {
      return typeof filePath === "object"
        ? filePath
        : { path: String(filePath || ""), durationSeconds: 5 };
    },
    trimText: function (value) {
      return String(value || "").replace(/^\s+|\s+$/g, "");
    },
    lowerText: function (value) {
      return String(value || "").toLowerCase();
    },
    fileNameFromPath: function (filePath) {
      return path.win32.basename(String(filePath || ""));
    },
    numeric: function (value, fallback) {
      const number = Number(value);
      return Number.isFinite(number) ? number : fallback;
    },
    firstValue: function (value, keys, fallback) {
      for (const key of keys) {
        if (value[key] !== undefined && value[key] !== null) {
          return value[key];
        }
      }
      return fallback;
    },
    addLibraryAssetToTimeline: function (serializedPayload) {
      timelinePayloads.push(serializedPayload);
      return {
        path: "C:\\Screenshots\\shot.png",
        name: "shot.png",
        binName: "TF agent Paste",
        sequenceName: "Harness Sequence",
        time: 3,
        ticks: "762048000000",
        videoTrackIndex: 1,
        audioTrackIndex: -1,
        durationSeconds: 5,
        clipAdded: true,
        imported: true,
        reused: false,
        mediaType: "image"
      };
    }
  };

  vm.runInNewContext(
    [
      "delete this.JSON;",
      'var PASTE_BIN_NAME = "TF agent Paste";',
      'var FRAME_AI_BIN_NAME = "TF agent Frame AI";',
      compatibilityHelpers,
      pasteFunction,
      frameAiFunction,
      "this.runPaste = addPastedImageToTimeline;",
      "this.runFrameAi = addFrameAiImageToTimeline;"
    ].join("\n"),
    sandbox
  );

  return { sandbox, timelinePayloads };
}

test("Paste host works when ExtendScript has no JSON global", () => {
  const { sandbox, timelinePayloads } = createPasteHostSandbox();

  const result = sandbox.runPaste("C:\\Screenshots\\shot.png");

  assert.equal(result.source, "clipboard");
  assert.equal(timelinePayloads.length, 1);
  assert.deepEqual(JSON.parse(timelinePayloads[0]), {
    path: "C:\\Screenshots\\shot.png",
    durationSeconds: 5,
    name: "shot.png",
    extension: "png",
    assetType: "image",
    targetBinName: "TF agent Paste",
    mode: "insert",
    preferEmptyVideoTrack: true,
    preferEmptyAudioTrack: false,
    requireEmptyTimelineTrack: true,
    allowCreateVideoTrack: true,
    forceNewVideoTrack: true
  });
});

test("Frame AI host works when ExtendScript has no JSON global", () => {
  const { sandbox, timelinePayloads } = createPasteHostSandbox();

  const result = sandbox.runFrameAi({
    path: "C:\\Frames\\generated.png",
    sourceFramePath: "C:\\Frames\\source.png",
    durationSeconds: 5
  });

  assert.equal(result.source, "frame-ai-imagegen2");
  assert.equal(timelinePayloads.length, 1);
  assert.equal(JSON.parse(timelinePayloads[0]).targetBinName, "TF agent Frame AI");
});
