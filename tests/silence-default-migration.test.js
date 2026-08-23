const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

function readFeatureDefaults(stored) {
  const source = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const readStart = source.indexOf("function readFeatureDefaults(");
  const clampStart = source.indexOf("  function clampNumberValue(", readStart);
  const clampEnd = source.indexOf("  function isFiniteNumber(", clampStart);
  assert.ok(readStart >= 0 && clampStart > readStart && clampEnd > clampStart);
  const sandbox = {
    JSON,
    Math,
    Number,
    isNaN,
    FEATURE_DEFAULTS_STORAGE_KEY: "premiereAgent.featureDefaults",
    SILENCE_DEFAULT_DB: -30,
    SILENCE_DEFAULT_MIN_DURATION: 0.3,
    SILENCE_DEFAULT_PADDING: 0.08,
    localStorage: {
      getItem() {
        return JSON.stringify(stored);
      }
    }
  };
  vm.runInNewContext(
    source.slice(readStart, clampStart) + source.slice(clampStart, clampEnd) +
      "\nthis.readFeatureDefaults = readFeatureDefaults;",
    sandbox
  );
  return JSON.parse(JSON.stringify(sandbox.readFeatureDefaults()));
}

test("interim silence settings remain the selected profile", () => {
  // Given: a selected tuple that also appeared in an interim panel release.
  const stored = { silenceDb: -30, minSilence: 0.35, silencePadding: 0.08 };

  // When: the panel loads the stored settings.
  const defaults = readFeatureDefaults(stored);

  // Then: the selected values remain the source of truth.
  assert.deepEqual(defaults, stored);
});

test("short silence settings remain the selected profile", () => {
  // Given: a selected tuple with a short minimum duration.
  const stored = { silenceDb: -30, minSilence: 0.1, silencePadding: 0.04 };

  // When: the panel loads the stored settings.
  const defaults = readFeatureDefaults(stored);

  // Then: the selected values remain the source of truth.
  assert.deepEqual(defaults, stored);
});

test("conservative silence settings remain the selected profile", () => {
  // Given: a selected tuple with a longer minimum duration and padding.
  const stored = { silenceDb: -30, minSilence: 0.5, silencePadding: 0.3 };

  // When: the panel loads the stored settings.
  const defaults = readFeatureDefaults(stored);

  // Then: the selected values remain the source of truth.
  assert.deepEqual(defaults, stored);
});

test("custom silence settings remain the selected profile", () => {
  // Given: a user-authored profile.
  const stored = { silenceDb: -42, minSilence: 0.2, silencePadding: 0.04 };

  // When: the panel loads the stored settings.
  const defaults = readFeatureDefaults(stored);

  // Then: the selected values remain the source of truth.
  assert.deepEqual(defaults, stored);
});
