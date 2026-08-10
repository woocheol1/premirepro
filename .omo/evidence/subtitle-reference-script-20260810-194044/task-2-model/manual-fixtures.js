"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "../../../..");
const modelPath = path.join(repoRoot, "client", "subtitle-reference-model.js");
const model = require(modelPath);

function caption(text, options = {}) {
  return {
    index: options.index ?? 1,
    start: options.start ?? 1,
    end: options.end ?? 2,
    text,
    words: options.words ?? []
  };
}

function timing(entries) {
  return entries.map((entry) => ({ index: entry.index, start: entry.start, end: entry.end }));
}

function analyze(entries, reference) {
  const alignment = model.alignReferenceToTranscript(entries, reference);
  return { alignment, suggestions: model.buildReferenceSuggestions(alignment) };
}

function failure(fixtureId, entries, reference) {
  const { alignment, suggestions } = analyze(entries, reference);
  return {
    fixtureId,
    suggestionCount: suggestions.length,
    fallbackReason: alignment.fallbackReason,
    anchorCoverage: alignment.anchorCoverage,
    returnedEntries: Object.prototype.hasOwnProperty.call(alignment, "entries")
  };
}

function deBruijnTokens(length) {
  const alphabet = "abcdefghijklmnopqrst";
  const values = Array(3 * alphabet.length).fill(0);
  const sequence = [];
  function visit(position, period) {
    if (position > 3) {
      if (3 % period === 0) {
        for (let index = 1; index <= period; index += 1) {
          sequence.push(alphabet[values[index]]);
        }
      }
      return;
    }
    values[position] = values[position - period];
    visit(position + 1, period);
    for (let index = values[position - period] + 1; index < alphabet.length; index += 1) {
      values[position] = index;
      visit(position + 1, position);
    }
  }
  visit(1, 1);
  return sequence.slice(0, length);
}

function coverageBoundary(exactMatches) {
  const tokenCount = 20000;
  const shared = deBruijnTokens(exactMatches);
  return analyze(
    [caption(shared.concat(Array(tokenCount - exactMatches).fill("가")).join(" "))],
    shared.concat(Array(tokenCount - exactMatches).fill("나")).join(" ")
  ).alignment;
}

const happyEntries = [caption("오늘 고객님께 이거진 제품 기능 설명을 정확하게 드립니다", {
  index: 4,
  start: 9.125,
  end: 12.75,
  words: [
    { word: "오늘", start: 9.125, end: 9.4 },
    { word: "고객님께", start: 9.45, end: 9.9 },
    { word: "이거진", start: 10, end: 10.35 },
    { word: "제품", start: 10.4, end: 10.7 }
  ]
})];
const beforeTiming = timing(happyEntries);
const happy = analyze(happyEntries, "오늘 고객님께 이고진 제품 기능 설명을 정확하게 드립니다");
const unit = analyze(
  [caption("distance measurement 12 kilometers remains accurate today")],
  "distance measurement 12 km remains accurate today"
);
const compactUnit = analyze(
  [caption("distance measurement 12km remains accurate today")],
  "distance measurement 12 kilometers remains accurate today"
);
const belowCoverage = coverageBoundary(6999);
const exactCoverage = coverageBoundary(7000);
const source = fs.readFileSync(modelPath, "utf8");
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox, { filename: "subtitle-reference-model.js" });

const summary = {
  command: "node .omo/evidence/subtitle-reference-script-20260810-194044/task-2-model/manual-fixtures.js",
  channel: "manual-node-data-channel",
  sanitized: true,
  fixedFixtureDataOnly: true,
  sourceSha256: crypto.createHash("sha256").update(source).digest("hex"),
  happy: {
    fixtureId: "ko-one-token-substitution",
    suggestionCount: happy.suggestions.length,
    confidences: happy.suggestions.map((item) => item.confidence),
    attachedToExistingCaption: happy.suggestions.length === 1 && happy.suggestions[0].captionIndex === 4,
    reviewOnly: happy.suggestions.every((item) => item.reviewOnly === true && item.automatic === false),
    beforeTiming,
    afterTiming: timing(happyEntries),
    timingUnchanged: JSON.stringify(beforeTiming) === JSON.stringify(timing(happyEntries)),
    captionCountUnchanged: happyEntries.length === 1,
    returnedEntries: Object.prototype.hasOwnProperty.call(happy.alignment, "entries")
  },
  unitNotation: {
    fixtureId: "number-adjacent-unit-notation",
    suggestionCount: unit.suggestions.length,
    numberSensitive: unit.suggestions.length === 1 && unit.suggestions[0].numberSensitive,
    flags: unit.suggestions.length === 1 ? unit.suggestions[0].flags : [],
    reviewOnly: unit.suggestions.length === 1 && unit.suggestions[0].reviewOnly,
    compactNotationSuggestionCount: compactUnit.suggestions.length
  },
  coverageBoundary: {
    below: {
      ratio: 6999 / 20000,
      display: belowCoverage.anchorCoverage,
      fallbackReason: belowCoverage.fallbackReason
    },
    exact: {
      ratio: 7000 / 20000,
      display: exactCoverage.anchorCoverage,
      fallbackReason: exactCoverage.fallbackReason
    }
  },
  failures: [
    failure(
      "reference-only",
      [caption("alpha bravo charlie delta echo foxtrot")],
      "reference only sentence absent from audio entirely"
    ),
    failure(
      "reordered",
      [caption("alpha bravo charlie delta echo foxtrot golf hotel")],
      "delta echo foxtrot golf hotel alpha bravo charlie"
    ),
    failure(
      "coverage-below-threshold",
      [caption("stable transcript tokens remain audio derived")],
      "unrelated wording never appears in this transcript"
    )
  ],
  moduleSurfaces: {
    commonJsExportCount: Object.keys(model).length,
    browserGlobalExportCount: Object.keys(sandbox.window.TFAgentSubtitleReferenceModel || {}).length,
    browserGlobalName: "TFAgentSubtitleReferenceModel"
  }
};

if (summary.happy.suggestionCount !== 1
    || summary.happy.confidences[0] !== "alignment-high"
    || !summary.happy.attachedToExistingCaption
    || !summary.happy.timingUnchanged
    || !summary.happy.captionCountUnchanged
    || summary.happy.returnedEntries
    || summary.unitNotation.suggestionCount !== 1
    || !summary.unitNotation.numberSensitive
    || summary.unitNotation.flags.join(",") !== "number-sensitive"
    || !summary.unitNotation.reviewOnly
    || summary.unitNotation.compactNotationSuggestionCount !== 0
    || summary.coverageBoundary.below.display !== 0.35
    || summary.coverageBoundary.below.fallbackReason !== "low-anchor-coverage"
    || summary.coverageBoundary.exact.display !== 0.35
    || summary.coverageBoundary.exact.fallbackReason !== ""
    || summary.failures.some((item) => item.suggestionCount !== 0 || !item.fallbackReason || item.returnedEntries)
    || summary.moduleSurfaces.commonJsExportCount !== 7
    || summary.moduleSurfaces.browserGlobalExportCount !== 7) {
  throw new Error("manual fixture assertion failed");
}

process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
