const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");

const repoRoot = path.resolve(__dirname, "..");

function loadSilenceScanner(child) {
  const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const start = source.indexOf("function runFfmpegSilencedetect(");
  const end = source.indexOf("  function silenceRangeMergeGap", start);
  assert.ok(start >= 0 && end > start, "runFfmpegSilencedetect is missing");
  const scannerSource = source.slice(start, end);
  const sandbox = {
    Promise,
    setTimeout,
    clearTimeout,
    SILENCE_SCAN_TIMEOUT_MS: 1000,
    node: {
      childProcess: {
        spawn() {
          return child;
        }
      }
    },
    findFfmpegBinary() {
      return "ffmpeg";
    },
    silenceDetectFilter() {
      return "silencedetect";
    },
    parseFfmpegSilences() {
      return [];
    },
    offsetSilenceRanges(ranges) {
      return ranges;
    },
    errorMessage(error) {
      return String(error && error.message || error);
    }
  };
  vm.runInNewContext(scannerSource + "\nthis.runFfmpegSilencedetect = runFfmpegSilencedetect;", sandbox);
  return sandbox.runFfmpegSilencedetect;
}

function loadSilenceRangeMapper() {
  const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const start = source.indexOf("function silenceRangeMergeGap(");
  const end = source.indexOf("  function sourceSilencesToSpeechTimelineRanges", start);
  assert.ok(start >= 0 && end > start, "sourceSilencesToTimelineRanges is missing");
  const sandbox = {
    SILENCE_DEFAULT_PADDING: 0.3,
    SILENCE_DEFAULT_MIN_DURATION: 0.5,
    SILENCE_RANGE_MERGE_GAP_SECONDS: 0.6
  };
  vm.runInNewContext(
    source.slice(start, end) + "\nthis.sourceSilencesToTimelineRanges = sourceSilencesToTimelineRanges;",
    sandbox
  );
  return sandbox.sourceSilencesToTimelineRanges;
}

test("silence scan reports ffmpeg failures even when stderr contains diagnostics", async () => {
  const child = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = function kill() {};
  const scan = loadSilenceScanner(child);
  const result = scan("C:\\media\\voice.wav", -35, 0.5, 0, 10, { cancelled: false });

  child.stderr.emit("data", "Invalid data found when processing input");
  child.emit("close", 1);

  await assert.rejects(result, /1[\s\S]*Invalid data/i);
});

test("detected silence removes at least the configured minimum on a 120 percent speed clip", () => {
  // Given: FFmpeg detected a 0.55 second internal silence with the default 0.5 second minimum.
  const mapRanges = loadSilenceRangeMapper();
  const frameDuration = 1 / 30;
  const detected = [{ start: 0.399979, end: 0.950042 }];
  const target = {
    id: "clip-1",
    clipName: "fixture.wav",
    sourceIn: 0,
    sourceOut: 1.62,
    timelineStart: 0,
    timelineEnd: 1.35,
    sequenceFrameDuration: frameDuration
  };

  // When: the default 0.3 second padding is applied to both sides.
  const ranges = mapRanges(detected, target, { minDuration: 0.5, padding: 0.3 });

  // Then: padding is reduced so the cut removes the requested 0.5 source seconds,
  // instead of leaving nearly the whole silent waveform visible.
  assert.equal(ranges.length, 1, "a confirmed below-threshold interval must remain a removal candidate");
  assert.ok(ranges[0].sourceEnd - ranges[0].sourceStart >= 0.5 - 0.000001);
  assert.ok(ranges[0].timelineEnd - ranges[0].timelineStart >= (0.5 / 1.2) - 0.000001);
  assert.ok(ranges[0].sourceStart >= detected[0].start);
  assert.ok(ranges[0].sourceEnd <= detected[0].end);
});
