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

test("padding preserves speech when a speed-adjusted pause is too short to cut safely", () => {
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

  // Then: preserving both 300 ms edges leaves no removable interval.
  assert.equal(ranges.length, 0, "padding must never shrink to force a deletion");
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
  assert.ok(Math.abs(ranges[0].sourceStart - (detected[1].start + silenceUi.DEFAULTS.silencePadding)) < 0.000001);
  assert.ok(Math.abs(ranges[0].sourceEnd - (detected[1].end - silenceUi.DEFAULTS.silencePadding)) < 0.000001);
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

test("short detected pauses preserve the full configured lead-in before the next word", () => {
  // Given: a 350 ms pause qualifies for the 300 ms detection threshold.
  const mapRanges = loadSilenceRangeMapper();
  const target = { sourceIn: 0, sourceOut: 2, timelineStart: 0, timelineEnd: 2, sequenceFrameDuration: 1 / 30 };
  // When: 100 ms padding is requested on each edge.
  const ranges = mapRanges([{ start: 0.6, end: 0.95 }], target, { minDuration: 0.3, padding: 0.1 });
  // Then: removal stops 100 ms before the next word, even when the remaining cut is shorter than the detection minimum.
  assert.equal(ranges.length, 1);
  assert.ok(Math.abs(ranges[0].sourceStart - 0.7) < 0.000001);
  assert.ok(Math.abs(ranges[0].sourceEnd - 0.85) < 0.000001, "the next word must retain its full 100 ms lead-in");
});

for (const speed of [0.8, 1, 1.2, 2]) {
  test("speech padding survives source-to-timeline mapping at speed " + speed, () => {
    // Given: a qualifying internal pause in a speed-adjusted clip.
    const mapRanges = loadSilenceRangeMapper();
    const target = { sourceIn: 1, sourceOut: 3, timelineStart: 10, timelineEnd: 10 + 2 / speed, sequenceFrameDuration: 1 / 30 };
    // When: the pause is converted to a timeline deletion.
    const ranges = mapRanges([{ start: 1.6, end: 1.95 }], target, { minDuration: 0.3, padding: 0.1 });
    // Then: the source lead-in stays intact at every playback speed.
    assert.equal(ranges.length, 1);
    assert.ok(Math.abs(ranges[0].sourceEnd - 1.85) < 0.000001);
    assert.ok(Math.abs(ranges[0].timelineEnd - (10 + 0.85 / speed)) < 0.000001);
  });
}

test("leading silence preserves padding before the first word", () => {
  // Given: the first 300 ms of the clip is detected as silence.
  const mapRanges = loadSilenceRangeMapper();
  const target = { sourceIn: 0, sourceOut: 2, timelineStart: 0, timelineEnd: 2, sequenceFrameDuration: 1 / 30 };
  // When: the first word needs its configured 100 ms lead-in.
  const ranges = mapRanges([{ start: 0, end: 0.3 }], target, { minDuration: 0.3, padding: 0.1 });
  // Then: only the first 200 ms is removed.
  assert.equal(ranges.length, 1);
  assert.equal(ranges[0].sourceStart, 0);
  assert.ok(Math.abs(ranges[0].sourceEnd - 0.2) < 0.000001);
});

test("silence near a clip edge retains padding when speech still follows", () => {
  // Given: 20 ms of audible sound remains after detected silence.
  const mapRanges = loadSilenceRangeMapper();
  const target = { sourceIn: 0, sourceOut: 1, timelineStart: 0, timelineEnd: 1, sequenceFrameDuration: 1 / 60 };
  // When: the cut is mapped with 100 ms of protection.
  const ranges = mapRanges([{ start: 0.5, end: 0.98 }], target, { minDuration: 0.3, padding: 0.1 });
  // Then: proximity to the clip edge must not erase that protection.
  assert.equal(ranges.length, 1);
  assert.ok(Math.abs(ranges[0].sourceEnd - 0.88) < 1e-7);
});

test("silence with no complete frame inside its padded bounds is kept", () => {
  // Given: generous padding leaves 40 ms between two non-aligned frame boundaries at 25 fps.
  const mapRanges = loadSilenceRangeMapper();
  const target = { sourceIn: 0, sourceOut: 2, timelineStart: 0, timelineEnd: 2, sequenceFrameDuration: 0.04 };
  // When: preserving padding leaves only 0.61 to 0.65 as a possible cut.
  const ranges = mapRanges([{ start: 0.41, end: 0.85 }], target, { minDuration: 0.3, padding: 0.2 });
  // Then: no candidate enters a transaction that cannot remove one whole frame safely.
  assert.equal(ranges.length, 0);
});
