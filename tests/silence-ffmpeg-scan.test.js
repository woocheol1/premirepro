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
