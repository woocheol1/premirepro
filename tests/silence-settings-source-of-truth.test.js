const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");

test("visible silence settings remain the only configurable removal policy", () => {
  // Given: the production panel source that builds and consumes the scan payload.
  const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const payload = source.match(/function silenceRemovalPayload\(\) \{([\s\S]*?)\n  function silenceSettingsSignature/);
  const mapper = source.match(/function sourceSilencesToTimelineRanges\(sourceRanges, target, options\) \{([\s\S]*?)\n  function sourceSilencesToSpeechTimelineRanges/);
  const analyzer = source.match(/async function analyzeSilenceForOriginalTarget\(originalTarget, options, cancelToken\) \{([\s\S]*?)\n  function markSilencePreviewStale/);
  const scanner = source.match(/async function scanSilenceRemoval\(\) \{([\s\S]*?)\n  function rangeSourceLabel/);

  // When: the complete silence-removal path is inspected.
  assert.ok(payload, "silenceRemovalPayload is missing");
  assert.ok(mapper, "sourceSilencesToTimelineRanges is missing");
  assert.ok(analyzer, "analyzeSilenceForOriginalTarget is missing");
  assert.ok(scanner, "scanSilenceRemoval is missing");

  // Then: threshold, minimum duration, and padding come from the visible controls,
  // and no second fixed merge-gap policy can override those settings.
  assert.match(payload[1], /thresholdDb:\s*clampNumberValue\(els\.silenceDbInput\.value/);
  assert.match(payload[1], /minDuration:\s*clampNumberValue\(els\.silenceMinDurationInput\.value/);
  assert.match(payload[1], /padding:\s*clampNumberValue\(els\.silencePaddingInput\.value/);
  assert.doesNotMatch(source, /SILENCE_RANGE_MERGE_GAP_SECONDS|function silenceRangeMergeGap/);
  assert.match(mapper[1], /return mergeTimelineRanges\(ranges\);/);
  assert.match(analyzer[1], /mergeTimelineRanges\(timelineRanges\);/);
  assert.match(scanner[1], /assignRangeIds\(mergeTimelineRanges\(allRanges\)\)/);
});

test("stored silence settings are preserved even when they match an older preset", () => {
  // Given: a user-selected tuple that also appeared in an older release.
  const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const readDefaults = source.match(/function readFeatureDefaults\(\) \{([\s\S]*?)\n  function clampNumberValue/);

  // When: the stored-settings loader is inspected.
  assert.ok(readDefaults, "readFeatureDefaults is missing");

  // Then: it clamps stored values but never replaces an exact numeric tuple.
  assert.doesNotMatch(readDefaults[1], /Number\(stored\.silenceDb\)\s*===/);
  assert.match(readDefaults[1], /defaults\.silenceDb = clampNumberValue\(stored\.silenceDb/);
  assert.match(readDefaults[1], /defaults\.minSilence = clampNumberValue\(stored\.minSilence/);
  assert.match(readDefaults[1], /defaults\.silencePadding = clampNumberValue\(stored\.silencePadding/);
});
