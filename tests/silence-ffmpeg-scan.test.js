const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const silenceUi = require("../client/silence-ui-model.js");

const repoRoot = path.resolve(__dirname, "..");

function loadSilenceScanner(child) {
  const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const start = source.indexOf("function runFfmpegSilencedetect(");
  const end = source.indexOf("  function mergeTimelineRanges", start);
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
  const start = source.indexOf("function mergeTimelineRanges(");
  const end = source.indexOf("  function sourceSilencesToSpeechTimelineRanges", start);
  assert.ok(start >= 0 && end > start, "sourceSilencesToTimelineRanges is missing");
  const sandbox = {
    SILENCE_DEFAULT_PADDING: 0.3,
    SILENCE_DEFAULT_MIN_DURATION: 0.5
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

test("default silence profile removes a deliberate pause without cutting a 120 millisecond phoneme dip", () => {
  // Given: a phoneme dip followed by a deliberate spoken-word pause.
  const mapRanges = loadSilenceRangeMapper();
  const detected = [{ start: 0.1, end: 0.22 }, { start: 0.6, end: 0.95 }];
  const target = {
    id: "clip-1",
    clipName: "narration.wav",
    sourceIn: 0,
    sourceOut: 1.2,
    timelineStart: 0,
    timelineEnd: 1.2,
    sequenceFrameDuration: 1 / 30
  };

  // When: the production default profile maps the detected pause.
  const ranges = mapRanges(detected, target, {
    minDuration: silenceUi.DEFAULTS.minSilence,
    padding: silenceUi.DEFAULTS.silencePadding
  });

  // Then: only the deliberate pause remains a removal candidate.
  assert.equal(ranges.length, 1, "the default profile must preserve a 120 ms audible dip");
  assert.ok(ranges[0].sourceStart >= detected[1].start);
  assert.ok(ranges[0].sourceEnd - ranges[0].sourceStart >= silenceUi.DEFAULTS.minSilence - 0.000001);
});

test("tight default padding keeps speech between separate silent pauses", () => {
  // Given: two removable pauses with 200 ms of speech between them.
  const mapRanges = loadSilenceRangeMapper();
  const detected = [{ start: 0.1, end: 0.6 }, { start: 0.8, end: 1.3 }];
  const target = {
    id: "clip-1",
    clipName: "narration.wav",
    sourceIn: 0,
    sourceOut: 2,
    timelineStart: 0,
    timelineEnd: 2,
    sequenceFrameDuration: 1 / 30
  };

  // When: the tight production profile maps both pauses.
  const ranges = mapRanges(detected, target, {
    minDuration: silenceUi.DEFAULTS.minSilence,
    padding: silenceUi.DEFAULTS.silencePadding
  });

  // Then: the speech bridge prevents the pauses from merging into one destructive cut.
  assert.equal(ranges.length, 2, "default padding must preserve speech between distinct silent pauses");
});

test("silence mapping never merges across a 20 millisecond audible bridge", () => {
  // Given: separate silent pauses with a brief above-threshold sound between them.
  const mapRanges = loadSilenceRangeMapper();
  const detected = [{ start: 0.1, end: 0.6 }, { start: 0.62, end: 1.12 }];
  const target = {
    id: "clip-1",
    clipName: "narration.wav",
    sourceIn: 0,
    sourceOut: 1.5,
    timelineStart: 0,
    timelineEnd: 1.5,
    sequenceFrameDuration: 1 / 60
  };

  // When: the production profile maps both pauses.
  const ranges = mapRanges(detected, target, {
    minDuration: silenceUi.DEFAULTS.minSilence,
    padding: silenceUi.DEFAULTS.silencePadding
  });

  // Then: any positive audible bridge keeps the deletion ranges separate.
  assert.equal(ranges.length, 2, "above-threshold sound must never be swallowed by silence merging");
});
