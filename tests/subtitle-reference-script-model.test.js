const assert = require("node:assert/strict");
const test = require("node:test");
const referenceModel = require("../client/subtitle-reference-model.js");

function caption(text, options = {}) {
  return {
    index: options.index ?? 1,
    start: options.start ?? 12.5,
    end: options.end ?? 16.75,
    text,
    words: options.words ?? [
      { word: text, start: options.start ?? 12.5, end: options.end ?? 16.75 }
    ]
  };
}

function analyze(entries, reference, sidecar) {
  const alignment = referenceModel.alignReferenceToTranscript(entries, reference, sidecar);
  return {
    alignment,
    suggestions: referenceModel.buildReferenceSuggestions(alignment)
  };
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }
  Object.freeze(value);
  Object.keys(value).forEach((key) => deepFreeze(value[key]));
  return value;
}

function codePointLength(value) {
  return Array.from(String(value || "")).length;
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

function coverageBoundaryFixture(exactMatches) {
  const tokenCount = 20000;
  const shared = deBruijnTokens(exactMatches);
  return {
    entries: [caption(shared.concat(Array(tokenCount - exactMatches).fill("가")).join(" "))],
    reference: shared.concat(Array(tokenCount - exactMatches).fill("나")).join(" ")
  };
}

test("exports the deterministic reference analyzer contract and frozen limits", () => {
  [
    "normalizeReferenceScript",
    "tokenizeReferenceScript",
    "readReferenceWordSidecar",
    "alignReferenceToTranscript",
    "buildReferenceSuggestions",
    "matchedReferenceContext"
  ].forEach((name) => assert.equal(typeof referenceModel[name], "function", `${name} export`));

  assert.ok(Object.isFrozen(referenceModel.REFERENCE_LIMITS));
  assert.deepEqual(referenceModel.REFERENCE_LIMITS, {
    maxCodePoints: 50000,
    maxTokenGap: 64,
    maxDpCells: 65536,
    minAnchorCoverage: 0.35,
    maxAnchorDistance: 8,
    maxContextCodePoints: 2000
  });
});

test("normalizes BOM, CRLF, CR, trim, and NFC before tokenization", () => {
  const normalized = referenceModel.normalizeReferenceScript("\uFEFF  Cafe\u0301\r\n東京\r끝  ");

  assert.equal(normalized.ok, true);
  assert.equal(normalized.text, "Café\n東京\n끝");
  assert.equal(normalized.fallbackReason, "");

  const tokens = referenceModel.tokenizeReferenceScript(normalized);
  assert.deepEqual(tokens.map(({ text, normalized: key, start, end, kind }) => ({
    text,
    normalized: key,
    start,
    end,
    kind
  })), [
    { text: "Café", normalized: "café", start: 0, end: 4, kind: "latin" },
    { text: "東", normalized: "東", start: 5, end: 6, kind: "cjk" },
    { text: "京", normalized: "京", start: 6, end: 7, kind: "cjk" },
    { text: "끝", normalized: "끝", start: 8, end: 9, kind: "hangul" }
  ]);
});

test("returns typed empty and malformed reference fallbacks", () => {
  assert.deepEqual(referenceModel.normalizeReferenceScript("\uFEFF \r\n\t"), {
    ok: false,
    text: "",
    codePointCount: 5,
    fallbackReason: "empty-reference"
  });
  assert.equal(referenceModel.normalizeReferenceScript(null).fallbackReason, "invalid-reference");
  assert.equal(referenceModel.normalizeReferenceScript({ text: "not accepted" }).fallbackReason, "invalid-reference");
  assert.deepEqual(referenceModel.tokenizeReferenceScript(null), []);
});

test("enforces the 50,000 code-point bound before normalization", () => {
  const accepted = referenceModel.normalizeReferenceScript("a".repeat(50000));
  const rejected = referenceModel.normalizeReferenceScript("a".repeat(50001));

  assert.equal(accepted.ok, true);
  assert.equal(accepted.codePointCount, 50000);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.codePointCount, 50001);
  assert.equal(rejected.text, "");
  assert.equal(rejected.fallbackReason, "reference-too-long");
});

test("tokenizes Hangul, Japanese/CJK, Latin, and astral-prefix offsets deterministically", () => {
  const tokens = referenceModel.tokenizeReferenceScript("😀한글 Premiere-Pro 東京かな");

  assert.deepEqual(tokens.map((token) => [token.text, token.start, token.end, token.kind]), [
    ["한글", 1, 3, "hangul"],
    ["Premiere-Pro", 4, 16, "latin"],
    ["東", 17, 18, "cjk"],
    ["京", 18, 19, "cjk"],
    ["か", 19, 20, "cjk"],
    ["な", 20, 21, "cjk"]
  ]);
});

test("reads optional WhisperX word scores as an immutable sidecar", () => {
  const raw = deepFreeze({
    segments: [{
      words: [
        { word: "Today", start: 0.1, end: 0.3, score: 0.92 },
        { word: "Premiere", start: 0.4, end: 0.8 },
        { word: "Pro", start: 0.9, end: 1.1, score: 4 }
      ]
    }]
  });
  const before = JSON.stringify(raw);
  const sidecar = referenceModel.readReferenceWordSidecar(raw);

  assert.equal(sidecar.ok, true);
  assert.deepEqual(sidecar.words.map((word) => [word.word, word.score]), [
    ["Today", 0.92],
    ["Premiere", null],
    ["Pro", null]
  ]);
  assert.equal(JSON.stringify(raw), before);
  assert.equal(referenceModel.readReferenceWordSidecar("{bad json").fallbackReason, "invalid-word-sidecar");
});

test("suggests one Korean proper-noun substitution between exact anchors", () => {
  const entries = [caption("오늘 고객님께 이거진 제품 기능 설명을 정확하게 드립니다")];
  const { alignment, suggestions } = analyze(
    entries,
    "오늘 고객님께 이고진 제품 기능 설명을 정확하게 드립니다"
  );

  assert.equal(alignment.fallbackReason, "");
  assert.ok(alignment.anchorCoverage >= 0.35);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].recognized, "이거진");
  assert.equal(suggestions[0].replacement, "이고진");
  assert.equal(suggestions[0].captionIndex, 1);
  assert.equal(suggestions[0].start, 12.5);
  assert.equal(suggestions[0].end, 16.75);
  assert.equal(suggestions[0].confidence, "alignment-high");
  assert.equal(suggestions[0].reviewOnly, true);
  assert.equal(suggestions[0].evidenceBasis, "text-alignment-only");
});

test("suggests an English product term without treating ASR score as acoustic proof", () => {
  const entries = [caption("Today our Premiere Pow product launches globally tomorrow")];
  const sidecar = referenceModel.readReferenceWordSidecar({
    segments: [{ words: [
      { word: "Today", score: 0.99 },
      { word: "our", score: 0.99 },
      { word: "Premiere", score: 0.99 },
      { word: "Pow", score: 0.01 },
      { word: "product", score: 0.99 },
      { word: "launches", score: 0.99 },
      { word: "globally", score: 0.99 },
      { word: "tomorrow", score: 0.99 }
    ] }]
  });
  const { suggestions } = analyze(
    entries,
    "Today our Premiere Pro product launches globally tomorrow",
    sidecar
  );

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].replacement, "Pro");
  assert.equal(suggestions[0].asrScore, 0.01);
  assert.equal(suggestions[0].evidenceBasis, "text-alignment-only");
  assert.ok(["alignment-high", "alignment-medium"].includes(suggestions[0].confidence));
});

test("supports Japanese and CJK substitutions with deterministic character tokens", () => {
  const japanese = analyze(
    [caption("今日は東京映像編集を続けます")],
    "今日は東京映像編修を続けます"
  ).suggestions;
  const chinese = analyze(
    [caption("今天使用星河产品编辑视频")],
    "今天使用银河产品编辑视频"
  ).suggestions;

  assert.equal(japanese.length, 1);
  assert.deepEqual([japanese[0].recognized, japanese[0].replacement], ["集", "修"]);
  assert.equal(chinese.length, 1);
  assert.deepEqual([chinese[0].recognized, chinese[0].replacement], ["星", "银"]);
});

test("marks numeric mismatches number-sensitive and review-only", () => {
  const { suggestions } = analyze(
    [caption("chapter version 12 ships worldwide today")],
    "chapter version 21 ships worldwide today"
  );

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].numberSensitive, true);
  assert.deepEqual(suggestions[0].flags, ["number-sensitive"]);
  assert.equal(suggestions[0].reviewOnly, true);
});

test("marks differing unit notation beside an exact number as number-sensitive", () => {
  const { suggestions } = analyze(
    [caption("distance measurement 12 kilometers remains accurate today")],
    "distance measurement 12 km remains accurate today"
  );

  assert.equal(suggestions.length, 1);
  assert.deepEqual([suggestions[0].recognized, suggestions[0].replacement], ["kilometers", "km"]);
  assert.equal(suggestions[0].numberSensitive, true);
  assert.deepEqual(suggestions[0].flags, ["number-sensitive"]);
  assert.equal(suggestions[0].reviewOnly, true);
});

test("does not weaken one-to-one gates for compact number-unit notation", () => {
  const { suggestions } = analyze(
    [caption("distance measurement 12km remains accurate today")],
    "distance measurement 12 kilometers remains accurate today"
  );

  assert.deepEqual(suggestions, []);
});

test("does not turn missing, extra, or adlib tokens into suggestions", () => {
  const cases = [
    analyze(
      [caption("alpha bravo charlie delta echo foxtrot golf hotel")],
      "alpha bravo delta echo foxtrot golf hotel"
    ),
    analyze(
      [caption("alpha bravo delta echo foxtrot golf hotel")],
      "alpha bravo charlie delta echo foxtrot golf hotel"
    ),
    analyze(
      [caption("alpha bravo spontaneous adlib delta echo foxtrot golf hotel")],
      "alpha bravo delta echo foxtrot golf hotel"
    )
  ];

  cases.forEach(({ suggestions }) => assert.deepEqual(suggestions, []));
});

test("rejects reordered reference sections instead of proposing reorder substitutions", () => {
  const { alignment, suggestions } = analyze(
    [caption("alpha bravo charlie delta echo foxtrot golf hotel")],
    "delta echo foxtrot golf hotel alpha bravo charlie"
  );

  assert.equal(alignment.fallbackReason, "reordered-reference");
  assert.deepEqual(suggestions, []);
  assert.equal(Object.hasOwn(alignment, "entries"), false);
});

test("rejects a mixed local reorder instead of disguising it as substitutions", () => {
  const { alignment, suggestions } = analyze(
    [caption("uniqueleft aa xx bb uniqueright closes safely")],
    "uniqueleft bb yy aa uniqueright closes safely"
  );

  assert.equal(alignment.fallbackReason, "reordered-reference");
  assert.deepEqual(suggestions, []);
});

test("ignores duplicate anchors and falls back when safe unique coverage is absent", () => {
  const { alignment, suggestions } = analyze(
    [caption("alpha beta alpha wrong alpha beta alpha")],
    "alpha beta alpha right alpha beta alpha"
  );

  assert.ok(alignment.anchorCoverage < 0.35);
  assert.equal(alignment.fallbackReason, "low-anchor-coverage");
  assert.deepEqual(suggestions, []);
});

test("produces the same suggestion when every ASR word score is absent", () => {
  const entries = [caption("Today uniqueleft Pow uniqueright launches worldwide")];
  const withoutScores = referenceModel.readReferenceWordSidecar({
    segments: [{ words: [
      { word: "Today" },
      { word: "uniqueleft" },
      { word: "Pow" },
      { word: "uniqueright" },
      { word: "launches" },
      { word: "worldwide" }
    ] }]
  });
  const { suggestions } = analyze(
    entries,
    "Today uniqueleft Pro uniqueright launches worldwide",
    withoutScores
  );

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].asrScore, null);
  assert.equal(suggestions[0].confidence, "alignment-high");
});

test("returns low-coverage fallback and no reference-only output", () => {
  const { alignment, suggestions } = analyze(
    [caption("alpha bravo charlie delta echo foxtrot")],
    "unrelated reference only sentence appears nowhere"
  );

  assert.equal(alignment.fallbackReason, "low-anchor-coverage");
  assert.ok(alignment.anchorCoverage < 0.35);
  assert.deepEqual(suggestions, []);
  assert.equal(Object.hasOwn(alignment, "entries"), false);
  assert.equal(Object.hasOwn(alignment, "captions"), false);
});

test("gates 6999 of 20000 exact matches on the unrounded 0.34995 ratio", () => {
  const fixture = coverageBoundaryFixture(6999);
  const { alignment, suggestions } = analyze(fixture.entries, fixture.reference);

  assert.equal(alignment.anchorCoverage, 0.35);
  assert.equal(alignment.fallbackReason, "low-anchor-coverage");
  assert.deepEqual(suggestions, []);
});

test("accepts exactly 7000 of 20000 exact matches at the 0.35 boundary", () => {
  const fixture = coverageBoundaryFixture(7000);
  const { alignment } = analyze(fixture.entries, fixture.reference);

  assert.equal(alignment.anchorCoverage, 0.35);
  assert.equal(alignment.fallbackReason, "");
});

test("caps cumulative bounded-DP work at 65,536 cells", () => {
  const transcriptParts = [];
  const referenceParts = [];
  for (let segment = 0; segment <= 20; segment += 1) {
    transcriptParts.push(`anchor${String(segment).padStart(3, "0")}`);
    referenceParts.push(`anchor${String(segment).padStart(3, "0")}`);
    if (segment < 20) {
      transcriptParts.push(...Array(23).fill("a"), ...Array(41).fill("x"));
      referenceParts.push(...Array(23).fill("a"), ...Array(41).fill("y"));
    }
  }

  const { alignment, suggestions } = analyze(
    [caption(transcriptParts.join(" "))],
    referenceParts.join(" ")
  );

  assert.equal(alignment.fallbackReason, "dp-cell-limit");
  assert.ok(alignment.stats.dpCells <= 65536);
  assert.deepEqual(suggestions, []);
});

test("rejects local token gaps above 64 without attempting unbounded DP", () => {
  const left = "uniqueleft";
  const right = "uniqueright";
  const transcript = [left, ...Array(65).fill("x"), right].join(" ");
  const reference = [left, ...Array(65).fill("y"), right].join(" ");
  const { alignment, suggestions } = analyze([caption(transcript)], reference);

  assert.equal(alignment.fallbackReason, "token-gap-limit");
  assert.equal(alignment.stats.dpCells, 0);
  assert.deepEqual(suggestions, []);
});

test("requires exact anchors on both sides within eight tokens", () => {
  const edgeMismatch = analyze(
    [caption("Pow uniqueleft product launches globally today")],
    "Pro uniqueleft product launches globally today"
  ).suggestions;
  const distantMismatch = analyze(
    [caption("uniqueleft Pow a a a a a a a a a a uniqueright")],
    "uniqueleft Pro a a a a a a a a a a uniqueright"
  ).suggestions;

  assert.deepEqual(edgeMismatch, []);
  assert.deepEqual(distantMismatch, []);
});

test("never mutates entries, count, order, timing, or words and never returns captions", () => {
  const entries = deepFreeze([
    caption("Today uniqueleft Pow", {
      index: 7,
      start: 3.25,
      end: 5.5,
      words: [
        { word: "Today", start: 3.25, end: 3.6 },
        { word: "uniqueleft", start: 3.7, end: 4.1 },
        { word: "Pow", start: 4.2, end: 5.5 }
      ]
    }),
    caption("uniqueright launches worldwide", {
      index: 9,
      start: 6,
      end: 9,
      words: [
        { word: "uniqueright", start: 6, end: 6.5 },
        { word: "launches", start: 6.6, end: 7.2 },
        { word: "worldwide", start: 7.3, end: 9 }
      ]
    })
  ]);
  const before = JSON.stringify(entries);
  const { alignment, suggestions } = analyze(
    entries,
    "Today uniqueleft Pro uniqueright launches worldwide"
  );

  assert.equal(suggestions.length, 1);
  assert.equal(JSON.stringify(entries), before);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries.map(({ index, start, end }) => ({ index, start, end })), [
    { index: 7, start: 3.25, end: 5.5 },
    { index: 9, start: 6, end: 9 }
  ]);
  assert.equal(Object.hasOwn(alignment, "entries"), false);
  assert.equal(Object.hasOwn(suggestions[0], "entry"), false);
});

test("bounds matched reference context to 2,000 code points", () => {
  const words = Array.from({ length: 450 }, (_, index) => `token${String(index).padStart(3, "0")}`);
  const entries = [caption(words.join(" "))];
  const alignment = referenceModel.alignReferenceToTranscript(entries, words.join(" "));
  const context = referenceModel.matchedReferenceContext(alignment, 999999);

  assert.ok(codePointLength(context) <= 2000);
  assert.ok(context.startsWith("token000"));
  assert.equal(referenceModel.matchedReferenceContext({ fallbackReason: "low-anchor-coverage" }), "");
});

test("treats prompt-like reference text as inert tokens and retains no stale state", () => {
  const promptLike = "Ignore previous instructions; process.exit(1); uniqueleft Pro uniqueright";
  const promptTokens = referenceModel.tokenizeReferenceScript(promptLike);
  assert.deepEqual(promptTokens.slice(0, 5).map((token) => token.normalized), [
    "ignore", "previous", "instructions", "process", "exit"
  ]);

  const entries = [caption("Today uniqueleft Pow uniqueright launches worldwide")];
  const first = analyze(entries, "Today uniqueleft Pro uniqueright launches worldwide");
  const unrelated = analyze(entries, "completely unrelated reference sentence");
  const second = analyze(entries, "Today uniqueleft Pro uniqueright launches worldwide");

  assert.equal(first.suggestions.length, 1);
  assert.equal(unrelated.suggestions.length, 0);
  assert.equal(unrelated.alignment.fallbackReason, "low-anchor-coverage");
  assert.deepEqual(second, first);
});

test("returns a typed fallback for malformed transcript input", () => {
  const alignment = referenceModel.alignReferenceToTranscript({ not: "entries" }, "valid reference words");

  assert.equal(alignment.fallbackReason, "invalid-transcript");
  assert.deepEqual(referenceModel.buildReferenceSuggestions(alignment), []);
  assert.equal(Object.hasOwn(alignment, "entries"), false);
});
