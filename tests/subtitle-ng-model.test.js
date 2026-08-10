const assert = require("node:assert/strict");
const test = require("node:test");
const subtitle = require("../client/subtitle-ng-model.js");

const SAMPLE_SRT = [
  "1",
  "00:00:00,000 --> 00:00:06,000",
  "안녕하세요. 오늘은 테스트입니다, 준비됐나요?",
  "",
  "2",
  "00:00:06,200 --> 00:00:08,000",
  "아니 다시 시작할게요",
  "",
  "3",
  "00:00:08,300 --> 00:00:11,000",
  "테스트 문장입니다",
  "",
  "4",
  "00:00:11,400 --> 00:00:14,000",
  "테스트 문장입니다"
].join("\n");

function compactSubtitleText(value) {
  return String(value || "").replace(/\s+/g, "");
}

function assertMonotonicCaptionTiming(entries, parentStart, parentEnd) {
  entries.forEach((entry, index) => {
    assert.ok(entry.start >= parentStart, `entry ${index + 1} starts before its parent`);
    assert.ok(entry.end <= parentEnd, `entry ${index + 1} ends after its parent`);
    assert.ok(entry.start < entry.end, `entry ${index + 1} must have a positive duration`);
    if (index > 0) {
      assert.ok(entries[index - 1].end <= entry.start, `entry ${index + 1} overlaps the previous entry`);
    }
  });
}

test("normalizes subtitle split settings to supported modes and ranges", () => {
  assert.deepEqual(subtitle.SPLIT_MODES, ["semantic", "sentence", "punctuation", "maxChars"]);
  assert.equal(subtitle.DEFAULT_SPLIT_SETTINGS.mode, "semantic");
  assert.equal(subtitle.normalizeSubtitleSplitSettings({ mode: "source" }).mode, "semantic");

  const invalid = subtitle.normalizeSubtitleSplitSettings({
    mode: "words",
    maxChars: 999,
    punctuation: [";", "."]
  });

  assert.equal(invalid.mode, subtitle.DEFAULT_SPLIT_SETTINGS.mode);
  assert.equal(invalid.maxChars, subtitle.DEFAULT_SPLIT_SETTINGS.maxChars);
  assert.ok(invalid.punctuation.includes("."));
  assert.ok(!invalid.punctuation.includes(";"));
});

test("default subtitle reflow uses semantic split mode", () => {
  const result = subtitle.reflowSrtText(SAMPLE_SRT, {});

  assert.equal(result.settings.mode, "semantic");
  assert.ok(result.entries.length >= 4);
  assert.equal(result.entries[0].start, 0);
  assert.ok(result.entries[0].end <= 6);
  assert.equal(result.entries[0].text, "안녕하세요. 오늘은 테스트입니다, 준비됐나요?");
  assert.equal(result.entries[3].start, 11.4);
  assert.equal(result.entries[3].end, 14);
});

test("semantic mode keeps entries under max character count", () => {
  const srt = [
    "1",
    "00:00:10,000 --> 00:00:20,000",
    "이 문장은 일부러 길게 만든 자막입니다. 의미 단위 기준에서는 최대 글자수 안에서 자연스럽게 나뉘어야 합니다.",
    ""
  ].join("\n");
  const result = subtitle.reflowSrtText(srt, {
    mode: "semantic",
    maxChars: 12
  });

  assert.ok(result.entries.length > 1);
  assert.equal(result.entries[0].start, 10);
  assert.equal(result.entries.at(-1).end, 20);
  assert.ok(result.entries.every((entry) => entry.text.length <= 12));
});

test("semantic and max-character modes prefer phrase boundaries instead of blind slicing", () => {
  const entries = [{
    index: 1,
    start: 0,
    end: 8,
    text: "Today we explain the setup clearly, then show the practical Premiere workflow"
  }];

  const semantic = subtitle.reflowSubtitleEntries(entries, {
    mode: "semantic",
    maxChars: 44
  });
  const maxChars = subtitle.reflowSubtitleEntries(entries, {
    mode: "maxChars",
    maxChars: 44
  });

  assert.ok(semantic.every((entry) => entry.text.length <= 44));
  assert.equal(semantic[0].text, "Today we explain the setup clearly,");
  assert.ok(maxChars.every((entry) => entry.text.length <= 44));
  assert.equal(maxChars[0].text, "Today we explain the setup clearly,");
});

test("semantic mode uses WhisperX word timing for split caption boundaries", () => {
  const json = JSON.stringify({
    segments: [{
      start: 0,
      end: 4,
      text: "Today we plan carefully, then we edit quickly",
      words: [
        { word: "Today", start: 0.1, end: 0.3 },
        { word: "we", start: 0.35, end: 0.5 },
        { word: "plan", start: 0.55, end: 0.8 },
        { word: "carefully,", start: 0.85, end: 1.2 },
        { word: "then", start: 1.8, end: 2.0 },
        { word: "we", start: 2.05, end: 2.2 },
        { word: "edit", start: 2.25, end: 2.55 },
        { word: "quickly", start: 2.6, end: 3.0 }
      ]
    }]
  });

  const result = subtitle.reflowWhisperxJsonText(json, {
    mode: "semantic",
    maxChars: 31
  });

  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0].text, "Today we plan carefully,");
  assert.equal(result.entries[0].start, 0.1);
  assert.equal(result.entries[0].end, 1.2);
  assert.equal(result.entries[1].start, 1.8);
  assert.equal(result.entries[1].end, 3.0);
  assert.ok(result.entries.every((entry) => entry.start < entry.end));
});

test("WhisperX JSON word timestamps drive split caption timings", () => {
  const json = JSON.stringify({
    segments: [{
      start: 0,
      end: 5,
      text: "안녕하세요. 다음 문장입니다.",
      words: [
        { word: "안녕하세요.", start: 0.4, end: 1.2 },
        { word: "다음", start: 2.0, end: 2.35 },
        { word: "문장입니다.", start: 2.36, end: 3.4 }
      ]
    }]
  });
  const result = subtitle.reflowWhisperxJsonText(json, {
    mode: "sentence",
    maxChars: 42
  });

  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0].start, 0.4);
  assert.equal(result.entries[0].end, 1.2);
  assert.equal(result.entries[1].start, 2.0);
  assert.equal(result.entries[1].end, 3.4);
  assert.match(result.srt, /00:00:00,400 --> 00:00:01,200/);
  assert.match(result.srt, /00:00:02,000 --> 00:00:03,400/);
});

test("max-character reflow follows uneven WhisperX word timing and natural phrase boundaries", () => {
  const json = JSON.stringify({
    segments: [{
      start: 0,
      end: 10,
      text: "먼저 짧게 말하고, 뒤에서는 훨씬 길게 설명합니다",
      words: [
        { word: "먼저", start: 0.2, end: 0.4 },
        { word: "짧게", start: 0.45, end: 0.7 },
        { word: "말하고,", start: 0.75, end: 1.1 },
        { word: "뒤에서는", start: 5.2, end: 5.7 },
        { word: "훨씬", start: 5.8, end: 6.2 },
        { word: "길게", start: 6.3, end: 6.8 },
        { word: "설명합니다", start: 7.1, end: 9.6 }
      ]
    }]
  });

  const result = subtitle.reflowWhisperxJsonText(json, {
    mode: "maxChars",
    maxChars: 15
  });

  assert.deepEqual(result.entries.map((entry) => entry.text), [
    "먼저 짧게 말하고,",
    "뒤에서는 훨씬 길게",
    "설명합니다"
  ]);
  assert.deepEqual(result.entries.map((entry) => [entry.start, entry.end]), [
    [0.2, 1.1],
    [5.2, 6.8],
    [7.1, 9.6]
  ]);
  assert.ok(result.entries.every((entry) => entry.text.length <= 15));
  assert.notEqual(result.entries[0].end, 10 / result.entries.length);
  assertMonotonicCaptionTiming(result.entries, 0, 10);
});

test("partial WhisperX word timestamps retain every word and interpolate only missing intervals", () => {
  const sourceText = "앞부분은 짧게 말하고 뒷부분은 길게 말합니다";
  const json = JSON.stringify({
    segments: [{
      start: 0,
      end: 10,
      text: sourceText,
      words: [
        { word: "앞부분은", start: 0.2, end: 0.8 },
        { word: "짧게" },
        { word: "말하고", start: 1.1, end: 1.6 },
        { word: "뒷부분은" },
        { word: "길게", start: 6.8, end: 7.4 },
        { word: "말합니다", start: 8.5, end: 9.6 }
      ]
    }]
  });

  const result = subtitle.reflowWhisperxJsonText(json, {
    mode: "maxChars",
    maxChars: 15
  });

  assert.equal(result.sourceEntries[0].words.length, 6);
  assert.deepEqual(
    result.sourceEntries[0].words.map((word) => [word.text, word.start, word.end]),
    [
      ["앞부분은", 0.2, 0.8],
      ["짧게", 0.8, 1.1],
      ["말하고", 1.1, 1.6],
      ["뒷부분은", 1.6, 6.8],
      ["길게", 6.8, 7.4],
      ["말합니다", 8.5, 9.6]
    ]
  );
  assert.equal(compactSubtitleText(result.entries.map((entry) => entry.text).join(" ")), compactSubtitleText(sourceText));
  assertMonotonicCaptionTiming(result.entries, 0, 10);
});

test("missing word timestamps use parent-bounded text-weighted fallback instead of equal caption durations", () => {
  const json = JSON.stringify({
    segments: [{
      start: 0,
      end: 10,
      text: "짧게 아주아주아주긴표현 마지막",
      words: [
        { word: "짧게" },
        { word: "아주아주아주긴표현" },
        { word: "마지막" }
      ]
    }]
  });

  const result = subtitle.reflowWhisperxJsonText(json, {
    mode: "maxChars",
    maxChars: 15
  });

  assert.deepEqual(result.entries.map((entry) => entry.text), [
    "짧게 아주아주아주긴표현",
    "마지막"
  ]);
  assert.equal(result.entries[0].start, 0);
  assert.equal(result.entries[0].end, 7.857);
  assert.equal(result.entries[1].start, 7.857);
  assert.equal(result.entries[1].end, 10);
  assert.notEqual(result.entries[0].end, 5);
  assertMonotonicCaptionTiming(result.entries, 0, 10);
});

test("word-aware max-character reflow preserves mixed no-space source text", () => {
  const sourceText = "한국어English2026혼합문장을테스트합니다";
  const json = JSON.stringify({
    segments: [{
      start: 0,
      end: 6,
      text: sourceText,
      words: [
        { word: "한국어", start: 0, end: 1 },
        { word: "English", start: 1.1, end: 2 },
        { word: "2026", start: 2.1, end: 3 },
        { word: "혼합문장을", start: 3.1, end: 4.5 },
        { word: "테스트합니다", start: 4.6, end: 6 }
      ]
    }]
  });

  const result = subtitle.reflowWhisperxJsonText(json, {
    mode: "maxChars",
    maxChars: 10
  });

  assert.equal(result.entries.map((entry) => entry.text).join(""), sourceText);
  assert.ok(result.entries.every((entry) => entry.text.length <= 10));
  assertMonotonicCaptionTiming(result.entries, 0, 6);
});

test("punctuation tokens stay with spoken text and never become a leading caption", () => {
  const json = JSON.stringify({
    segments: [{
      start: 0,
      end: 4,
      text: "ABCDEFGHIJKLMNO, 다음 단계",
      words: [
        { word: "ABCDEFGHIJKLMNO", start: 0, end: 1.5 },
        { word: ",", start: 1.5, end: 1.6 },
        { word: "다음", start: 2, end: 2.5 },
        { word: "단계", start: 2.6, end: 3.2 }
      ]
    }]
  });

  const result = subtitle.reflowWhisperxJsonText(json, {
    mode: "maxChars",
    maxChars: 15
  });

  assert.equal(compactSubtitleText(result.entries.map((entry) => entry.text).join("")), "ABCDEFGHIJKLMNO,다음단계");
  assert.ok(result.entries.every((entry) => entry.text.length <= 15));
  assert.ok(result.entries.every((entry) => !/^[,.?!。？！、，；：]/.test(entry.text)));
  assertMonotonicCaptionTiming(result.entries, 0, 4);
});

test("changing max-character settings always reflows the original WhisperX word timeline", () => {
  const json = JSON.stringify({
    segments: [{
      start: 1,
      end: 9,
      text: "원본 단어 시간을 기준으로 다시 분할합니다",
      words: [
        { word: "원본", start: 1.2, end: 1.8 },
        { word: "단어", start: 2, end: 2.5 },
        { word: "시간을", start: 3.4, end: 4.2 },
        { word: "기준으로", start: 5, end: 5.8 },
        { word: "다시", start: 6.5, end: 6.9 },
        { word: "분할합니다", start: 7.2, end: 8.6 }
      ]
    }]
  });
  const first = subtitle.reflowWhisperxJsonText(json, { mode: "maxChars", maxChars: 15 });
  subtitle.reflowWhisperxJsonText(json, { mode: "maxChars", maxChars: 8 });
  const restored = subtitle.reflowWhisperxJsonText(json, { mode: "maxChars", maxChars: 15 });

  assert.deepEqual(restored.entries, first.entries);
  assert.equal(restored.srt, first.srt);
});

test("parses WhisperX SRT timestamps that use dot milliseconds for Japanese output", () => {
  const srt = [
    "1",
    "00:00:00.000 --> 00:00:02.400",
    "こんにちは。今日はテストです。",
    "",
    "2",
    "00:00:02.500 --> 00:00:05.000",
    "次の字幕です。",
    ""
  ].join("\n");

  const entries = subtitle.parseSrtEntries(srt);
  const reflowed = subtitle.reflowSrtText(srt, {
    mode: "semantic",
    maxChars: 42
  });

  assert.equal(entries.length, 2);
  assert.equal(entries[0].start, 0);
  assert.equal(entries[0].end, 2.4);
  assert.equal(entries[0].text, "こんにちは。今日はテストです。");
  assert.equal(reflowed.entries.length, 2);
  assert.equal(reflowed.entries[1].start, 2.5);
  assert.equal(reflowed.entries[1].end, 5);
});

test("splits SRT entries by Korean and English sentence punctuation", () => {
  const entries = subtitle.parseSrtEntries(SAMPLE_SRT);
  const reflowed = subtitle.reflowSubtitleEntries(entries, {
    mode: "punctuation",
    punctuation: [".", "?", ","],
    maxChars: 42
  });

  assert.equal(reflowed[0].text, "안녕하세요.");
  assert.equal(reflowed[1].text, "오늘은 테스트입니다,");
  assert.equal(reflowed[2].text, "준비됐나요?");
  assert.equal(reflowed[0].start, 0);
  assert.ok(reflowed[0].end < reflowed[1].start);
  assert.equal(reflowed[2].end, 6);
});

test("reflows generated subtitles by maximum character count without rerunning transcription", () => {
  const entries = subtitle.parseSrtEntries(SAMPLE_SRT);
  const reflowed = subtitle.reflowSubtitleEntries(entries, {
    mode: "maxChars",
    maxChars: 8
  });

  assert.ok(reflowed.length > entries.length);
  assert.ok(reflowed.every((entry) => entry.text.length <= 8));
  assert.equal(reflowed[0].sourceIndex, 1);
  assert.equal(reflowed[0].start, 0);
  assert.equal(reflowed.filter((entry) => entry.sourceIndex === 1).at(-1).end, 6);
});

test("formats reflowed entries back to SRT for preview and Premiere import", () => {
  const result = subtitle.reflowSrtText(SAMPLE_SRT, {
    mode: "sentence",
    maxChars: 42
  });

  assert.ok(result.entries.length > 4);
  assert.match(result.srt, /1\n00:00:00,000 -->/);
  assert.match(result.srt, /안녕하세요\./);
  assert.equal(result.settings.mode, "sentence");
});

test("splits an edited preview subtitle at the caret offset and keeps timing inside the original entry", () => {
  const result = subtitle.splitSubtitleEntryAtOffset([
    { index: 1, start: 1, end: 5, text: "hello today test" }
  ], 0, 6, { minDuration: 0.25 });

  assert.equal(result.ok, true);
  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0].index, 1);
  assert.equal(result.entries[1].index, 2);
  assert.equal(result.entries[0].text, "hello");
  assert.equal(result.entries[1].text, "today test");
  assert.equal(result.entries[0].start, 1);
  assert.equal(result.entries[1].end, 5);
  assert.equal(result.entries[0].end, result.entries[1].start);
  assert.ok(result.splitTime > 1 && result.splitTime < 5);
  assert.ok(result.entries[0].end - result.entries[0].start >= 0.25);
  assert.ok(result.entries[1].end - result.entries[1].start >= 0.25);
  assert.match(subtitle.formatSrtEntries(result.entries), /2\n00:00:0\d,\d{3} --> 00:00:05,000\ntoday test/);
});

test("splits an edited preview subtitle at the center of a WhisperX word gap", () => {
  const result = subtitle.splitSubtitleEntryAtWordBoundary([
    {
      index: 1,
      start: 1,
      end: 5,
      text: "hello today test",
      words: [
        { text: "hello", start: 1, end: 1.8 },
        { text: "today", start: 2, end: 3.1 },
        { text: "test", start: 3.3, end: 5 }
      ]
    }
  ], 0, 2, { minDuration: 0.25 });

  assert.equal(result.ok, true);
  assert.equal(result.splitTime, 3.2);
  assert.equal(result.entries[0].text, "hello today");
  assert.equal(result.entries[1].text, "test");
  assert.equal(result.entries[0].end, 3.2);
  assert.equal(result.entries[1].start, 3.2);
  assert.equal(result.entries[0].words.length, 2);
  assert.equal(result.entries[1].words.length, 1);
});

test("resolves an exact word boundary only when both resulting captions stay usable", () => {
  const entry = {
    start: 0,
    end: 2,
    text: "alpha beta",
    words: [
      { text: "alpha", start: 0, end: 0.6 },
      { text: "beta", start: 0.8, end: 2 }
    ]
  };

  assert.equal(subtitle.subtitleWordBoundaryTime(entry, 1, { minDuration: 0.2 }), 0.7);
  assert.equal(subtitle.subtitleWordBoundaryTime({
    ...entry,
    end: 0.45,
    words: [
      { text: "alpha", start: 0, end: 0.06 },
      { text: "beta", start: 0.1, end: 0.45 }
    ]
  }, 1, { minDuration: 0.2 }), null);
});

test("drops incompatible WhisperX word timing when a short word boundary uses proportional timing", () => {
  const result = subtitle.splitSubtitleEntryAtWordBoundary([
    {
      index: 1,
      start: 0,
      end: 0.45,
      text: "alpha beta",
      words: [
        { text: "alpha", start: 0, end: 0.06 },
        { text: "beta", start: 0.1, end: 0.45 }
      ]
    }
  ], 0, 1, { minDuration: 0.2 });

  assert.equal(result.ok, true);
  assert.ok(result.splitTime >= 0.2);
  assert.equal("words" in result.entries[0], false);
  assert.equal("words" in result.entries[1], false);
});

test("rejects preview subtitle splits that would create an empty side", () => {
  const result = subtitle.splitSubtitleEntryAtOffset([
    { index: 1, start: 0, end: 3, text: "single caption" }
  ], 0, 0, { minDuration: 0.25 });

  assert.equal(result.ok, false);
  assert.equal(result.entries.length, 1);
  assert.match(result.error, /분할|split/i);
});

test("does not split a one-word subtitle at its terminal word boundary", () => {
  const result = subtitle.splitSubtitleEntryAtWordBoundary([
    {
      index: 1,
      start: 0,
      end: 2,
      text: "single",
      words: [{ text: "single", start: 0, end: 2 }]
    }
  ], 0, 1, { minDuration: 0.2 });

  assert.equal(result.ok, false);
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].text, "single");
});

test("merges an edited preview subtitle with the next entry and extends its end time", () => {
  const result = subtitle.mergeSubtitleEntryWithNext([
    { index: 1, start: 1, end: 2, text: "first caption" },
    { index: 2, start: 2.2, end: 4, text: "second caption" },
    { index: 3, start: 4.2, end: 5, text: "third caption" }
  ], 0);

  assert.equal(result.ok, true);
  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0].index, 1);
  assert.equal(result.entries[0].start, 1);
  assert.equal(result.entries[0].end, 4);
  assert.equal(result.entries[0].text, "first caption second caption");
  assert.equal(result.entries[1].index, 2);
  assert.equal(result.entries[1].text, "third caption");
  assert.equal(result.mergeTime, 2.1);
  assert.match(subtitle.formatSrtEntries(result.entries), /00:00:01,000 --> 00:00:04,000\nfirst caption second caption/);
});

test("merges word-timed preview subtitles without losing their word boundaries", () => {
  const result = subtitle.mergeSubtitleEntryWithNext([
    {
      index: 1,
      start: 1,
      end: 2,
      text: "first caption",
      words: [
        { text: "first", start: 1, end: 1.4 },
        { text: "caption", start: 1.45, end: 2 }
      ]
    },
    {
      index: 2,
      start: 2.2,
      end: 4,
      text: "second caption",
      words: [
        { text: "second", start: 2.2, end: 2.8 },
        { text: "caption", start: 2.85, end: 4 }
      ]
    }
  ], 0);

  assert.equal(result.ok, true);
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].start, 1);
  assert.equal(result.entries[0].end, 4);
  assert.deepEqual(result.entries[0].words.map((word) => word.text), ["first", "caption", "second", "caption"]);
  assert.equal(result.entries[0].words[0].start, 1);
  assert.equal(result.entries[0].words.at(-1).end, 4);
});

test("merges Korean preview subtitles with one normalized word space", () => {
  const result = subtitle.mergeSubtitleEntryWithNext([
    { index: 1, start: 1, end: 2, text: "여기 보면 결제 계정에 연결된 프로젝트라고" },
    { index: 2, start: 2.2, end: 4, text: "있습니다" }
  ], 0);

  assert.equal(result.ok, true);
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].text, "여기 보면 결제 계정에 연결된 프로젝트라고 있습니다");
});

test("display timing pads captions without negative starts or overlap", () => {
  const adjusted = subtitle.applySubtitleDisplayTiming([
    { index: 1, start: 0.05, end: 1.0, text: "first caption" },
    { index: 2, start: 1.18, end: 2.0, text: "next caption" }
  ], {
    timingStartPadding: 0.1,
    timingEndPadding: 0.2,
    fillGaps: false
  }, {
    start: 0,
    end: 2.2
  });

  assert.equal(adjusted[0].start, 0);
  assert.equal(adjusted[1].start, 1.08);
  assert.equal(adjusted[0].end, adjusted[1].start);
  assert.ok(adjusted[1].end <= 2.2);
  assert.ok(adjusted.every((entry) => entry.end > entry.start));
});

test("display timing can fill gaps between captions when enabled", () => {
  const entries = [
    { index: 1, start: 0.4, end: 1.0, text: "front caption" },
    { index: 2, start: 1.8, end: 2.4, text: "back caption" }
  ];
  const kept = subtitle.applySubtitleDisplayTiming(entries, {
    timingStartPadding: 0,
    timingEndPadding: 0,
    fillGaps: false
  });
  const filled = subtitle.applySubtitleDisplayTiming(entries, {
    timingStartPadding: 0,
    timingEndPadding: 0,
    fillGaps: true
  });

  assert.equal(kept[0].end, 1.0);
  assert.equal(filled[0].end, filled[1].start);
  assert.equal(filled[0].end, 1.8);
  assert.equal(filled[1].end, 2.4);
});

test("semantic reflow still supports display timing padding and gap fill", () => {
  const reflowed = subtitle.reflowSubtitleEntries([{
    index: 1,
    start: 0.4,
    end: 3.2,
    text: "Today we prepare carefully, then we finish"
  }], {
    mode: "semantic",
    maxChars: 27
  });
  const adjusted = subtitle.applySubtitleDisplayTiming(reflowed, {
    mode: "semantic",
    maxChars: 27,
    timingStartPadding: 0.1,
    timingEndPadding: 0.2,
    fillGaps: true
  }, {
    start: 0,
    end: 4
  });

  assert.ok(reflowed.length > 1);
  assert.equal(adjusted[0].start, 0.3);
  assert.equal(adjusted[0].end, adjusted[1].start);
  assert.ok(adjusted.every((entry) => entry.start < entry.end));
});

test("detects Korean retry, short interruption, and repeated NG candidates", () => {
  const entries = subtitle.parseSrtEntries(SAMPLE_SRT);
  const candidates = subtitle.detectNgCandidates(entries);
  const types = candidates.map((candidate) => candidate.type);

  assert.ok(types.includes("retry"));
  assert.ok(types.includes("repeat"));
  assert.ok(candidates.some((candidate) => candidate.text.includes("아니 다시")));
  assert.ok(candidates.every((candidate) => typeof candidate.start === "number" && candidate.end > candidate.start));
});

test("NG candidates include keyword, severity, confidence, and nearby caption context", () => {
  const entries = [
    { index: 1, start: 0, end: 1.4, text: "오늘은 기능을 소개합니다" },
    { index: 2, start: 1.6, end: 2.4, text: "다시 할게요" },
    { index: 3, start: 2.6, end: 4.2, text: "오늘은 자막 기능을 설명합니다" },
    { index: 4, start: 4.5, end: 6.0, text: "오늘은 자막 기능을 설명합니다" },
    { index: 5, start: 6.2, end: 7.0, text: "잠깐 이거 실수했네요" },
    { index: 6, start: 7.4, end: 9.0, text: "다음 단계로 넘어갑니다" }
  ];
  const candidates = subtitle.detectNgCandidates(entries);
  const repeat = candidates.find((candidate) => candidate.type === "repeat");
  const retry = candidates.find((candidate) => candidate.type === "retry");

  assert.ok(repeat, "nearby repeated captions should be detected");
  assert.ok(retry, "retry context words should be detected");
  assert.equal(repeat.captionIndex, 3);
  assert.equal(repeat.keyword, "오늘은 자막 기능을 설명합니다");
  assert.ok(["low", "medium", "high"].includes(repeat.severity));
  assert.equal(typeof repeat.confidence, "number");
  assert.ok(repeat.contextBefore.length >= 2 && repeat.contextBefore.length <= 3);
  assert.ok(repeat.contextAfter.length >= 2 && repeat.contextAfter.length <= 3);
  assert.deepEqual(Object.keys(repeat.contextBefore[0]).sort(), ["end", "index", "start", "text"]);
  assert.ok(candidates.every((candidate) => candidate.contextBefore && candidate.contextAfter));
});

test("detects repeated takes with a short filler line between them", () => {
  const entries = subtitle.parseSrtEntries([
    "1",
    "00:00:00,000 --> 00:00:02,000",
    "오늘은 테스트 문장입니다",
    "",
    "2",
    "00:00:02,100 --> 00:00:02,600",
    "음",
    "",
    "3",
    "00:00:03,000 --> 00:00:05,000",
    "오늘은 테스트 문장입니다"
  ].join("\n"));
  const candidates = subtitle.detectNgCandidates(entries);

  assert.ok(candidates.some((candidate) => candidate.type === "repeat" && candidate.start === 0));
});

test("does not mark normal repeated explanation as NG repeat without retry context", () => {
  const entries = [
    { index: 1, start: 0, end: 3, text: "오늘은 프리미어에서 자막을 만드는 방법을 설명하겠습니다" },
    { index: 2, start: 3.6, end: 5.8, text: "먼저 클립을 선택하고 음성을 분석합니다" },
    { index: 3, start: 6.3, end: 9.3, text: "오늘은 프리미어에서 자막을 만드는 방법을 설명하겠습니다" }
  ];
  const candidates = subtitle.detectNgCandidates(entries);

  assert.equal(candidates.filter((candidate) => candidate.type === "repeat").length, 0);
});

test("detects retry repeat only when retry context makes the first take disposable", () => {
  const entries = [
    { index: 1, start: 0, end: 1.4, text: "아니 다시 오늘은 테스트 문장입니다" },
    { index: 2, start: 1.8, end: 3.5, text: "오늘은 테스트 문장입니다" }
  ];
  const candidates = subtitle.detectNgCandidates(entries);
  const repeat = candidates.find((candidate) => candidate.type === "repeat");

  assert.ok(candidates.some((candidate) => candidate.type === "retry"));
  assert.ok(repeat);
  assert.equal(repeat.start, 0);
  assert.match(repeat.reason, /재시도|정정|반복/);
});

test("does not mark short shared words as repeated NG", () => {
  const entries = [
    { index: 1, start: 0, end: 1.2, text: "오늘은 설정을 봅니다" },
    { index: 2, start: 1.6, end: 2.8, text: "오늘은 결과를 봅니다" }
  ];
  const candidates = subtitle.detectNgCandidates(entries);

  assert.equal(candidates.filter((candidate) => candidate.type === "repeat").length, 0);
});

test("does not mark long-gap repeated lines as NG repeat", () => {
  const entries = [
    { index: 1, start: 0, end: 1.8, text: "이 버튼을 누르면 자막이 생성됩니다" },
    { index: 2, start: 14, end: 15.8, text: "이 버튼을 누르면 자막이 생성됩니다" }
  ];
  const candidates = subtitle.detectNgCandidates(entries);

  assert.equal(candidates.filter((candidate) => candidate.type === "repeat").length, 0);
});

test("NG candidate reasons are concrete Korean explanations", () => {
  const entries = [
    { index: 1, start: 0, end: 0.5, text: "어" },
    { index: 2, start: 0.7, end: 2.0, text: "이제 자막을 생성합니다" }
  ];
  const candidates = subtitle.detectNgCandidates(entries);

  assert.ok(candidates.length > 0);
  assert.ok(candidates.every((candidate) => /[가-힣]/.test(candidate.reason)));
  assert.ok(candidates.every((candidate) => candidate.reason.length >= 8));
});

test("NG candidate selection is preserved in apply payload", () => {
  const entries = subtitle.parseSrtEntries(SAMPLE_SRT);
  const candidates = subtitle.detectNgCandidates(entries);
  const firstId = candidates[0].id;
  const next = subtitle.setNgCandidateExcluded(candidates, firstId, true);
  const payload = subtitle.ngCandidatesForPayload(next);

  assert.equal(next.find((candidate) => candidate.id === firstId).excluded, true);
  assert.equal(payload.length, 1);
  assert.equal(payload[0].id, firstId);
  assert.equal(payload[0].start, candidates[0].start);
});

test("builds a compact subtitle word list from processed entries", () => {
  const words = subtitle.buildSubtitleWordList([
    { index: 1, start: 0, end: 2, text: "alpha beta beta, TEST test 123 123." },
    { index: 2, start: 2, end: 4, text: "안녕하세요 테스트입니다 테스트입니다" }
  ]);

  assert.deepEqual(words, [
    { word: "테스트", count: 2, start: 2 },
    { word: "beta", count: 2, start: 0 },
    { word: "test", count: 2, start: 0 },
    { word: "alpha", count: 1, start: 0 }
  ]);
  assert.ok(words.every((item) => !/-->|00:00/.test(item.word)));
});

test("builds subtitle word list from SRT text and filters by query", () => {
  const srt = [
    "1",
    "00:00:00,000 --> 00:00:02,000",
    "Premiere captions captions.",
    "",
    "2",
    "00:00:02,000 --> 00:00:04,000",
    "Caption backup, review."
  ].join("\n");

  const words = subtitle.buildSubtitleWordList(srt, "caption");

  assert.deepEqual(words, [
    { word: "captions", count: 2, start: 0 },
    { word: "caption", count: 1, start: 2 }
  ]);
});

test("subtitle word list keeps noun candidates only and records the first caption time", () => {
  const words = subtitle.buildSubtitleWordList([
    { index: 1, start: 1.25, end: 2.5, text: "행복한 고양이가 매우 빠르게 달린다" },
    { index: 2, start: 4.5, end: 6, text: "고양이는 영상 편집을 좋아한다" }
  ]);

  assert.deepEqual(words, [
    { word: "고양이", count: 2, start: 1.25 },
    { word: "영상", count: 1, start: 4.5 },
    { word: "편집", count: 1, start: 4.5 }
  ]);
});

test("subtitle duration single applies a rounded duration without changing starts or metadata", () => {
  const entries = [
    {
      index: 10,
      start: 0,
      end: 0.8,
      text: "first caption",
      role: "keep-first",
      metadata: { lane: "A" },
      words: [
        { text: "first", start: 0.1, end: 0.4, confidence: 0.9 },
        { text: "caption", start: 0.45, end: 0.7, confidence: 0.8 }
      ]
    },
    { index: 20, start: 3, end: 3.8, text: "second caption", role: "keep-second", metadata: { lane: "B" } },
    { index: 30, start: 6, end: 6.8, text: "third caption", role: "keep-third", metadata: { lane: "C" } }
  ];
  const before = structuredClone(entries);
  const result = subtitle.setSubtitleEntryDuration(entries, 0, 2.3456, { start: 0, end: 9 });

  assert.equal(subtitle.normalizeSubtitleDurationSeconds(2.3456), 2.346);
  assert.equal(result.ok, true);
  assert.equal(result.requestedSeconds, 2.346);
  assert.equal(result.appliedCount, 1);
  assert.equal(result.clampedCount, 0);
  assert.deepEqual(result.entries.map((entry) => entry.end), [2.346, 3.8, 6.8]);
  assert.deepEqual(result.entries.map((entry) => entry.start), [0, 3, 6]);
  assert.equal(result.entries[0].index, 10);
  assert.equal(result.entries[0].role, "keep-first");
  assert.deepEqual(result.entries[0].metadata, { lane: "A" });
  assert.deepEqual(result.entries[0].words, entries[0].words);
  assert.deepEqual(entries, before);
});

test("subtitle duration single clamps to the next caption start and reports the clamp", () => {
  const result = subtitle.setSubtitleEntryDuration([
    { index: 1, start: 0, end: 0.8, text: "first" },
    { index: 2, start: 3, end: 3.8, text: "second" }
  ], 0, 5, { start: 0, end: 9 });

  assert.equal(result.ok, true);
  assert.equal(result.entries[0].end, 3);
  assert.equal(result.entries[0].start, 0);
  assert.equal(result.clampedCount, 1);
});

test("subtitle duration single clamps to the finite selection end", () => {
  const result = subtitle.setSubtitleEntryDuration([
    { index: 1, start: 0, end: 0.8, text: "first" },
    { index: 2, start: 3, end: 3.8, text: "second" },
    { index: 3, start: 6, end: 6.8, text: "third" }
  ], 2, 5, { start: 0, end: 8 });

  assert.equal(result.ok, true);
  assert.equal(result.entries[2].end, 8);
  assert.equal(result.clampedCount, 1);
});

test("subtitle duration uses the original maximum end when the bound end is Infinity", () => {
  const entries = [
    { index: 1, start: 0, end: 0.8, text: "first" },
    { index: 2, start: 3, end: 3.8, text: "second" },
    { index: 3, start: 6, end: 7.25, text: "third" }
  ];
  const result = subtitle.setSubtitleEntryDuration(entries, 2, 30, { start: 0, end: Infinity });

  assert.equal(result.ok, true);
  assert.equal(result.entries[2].end, 7.25);
  assert.equal(result.clampedCount, 1);
});

test("subtitle duration all applies atomically to every caption", () => {
  const entries = [
    { index: 1, start: 0, end: 0.8, text: "first" },
    { index: 2, start: 3, end: 3.8, text: "second" },
    { index: 3, start: 6, end: 6.8, text: "third" }
  ];
  const before = structuredClone(entries);
  const result = subtitle.setAllSubtitleDurations(entries, 1.5, { start: 0, end: 9 });

  assert.equal(result.ok, true);
  assert.deepEqual(result.entries.map((entry) => entry.start), [0, 3, 6]);
  assert.deepEqual(result.entries.map((entry) => entry.end), [1.5, 4.5, 7.5]);
  assert.equal(result.requestedSeconds, 1.5);
  assert.equal(result.appliedCount, 3);
  assert.equal(result.clampedCount, 0);
  assert.deepEqual(entries, before);
});

test("subtitle duration deletes the entire words property when timed words do not fit the new span", () => {
  const cases = [
    { start: NaN, end: 0.4 },
    { start: -0.1, end: 0.4 },
    { start: 0.1, end: 2.1 }
  ];

  cases.forEach((timing) => {
    const entries = [
      { index: 1, start: 0, end: 0.8, text: "first", words: [{ text: "bad", start: timing.start, end: timing.end }] },
      { index: 2, start: 3, end: 3.8, text: "second" }
    ];
    const result = subtitle.setSubtitleEntryDuration(entries, 0, 1, { start: 0, end: 9 });
    assert.equal(result.ok, true);
    assert.equal("words" in result.entries[0], false);
  });
});

test("subtitle duration preserves every in-range words array and its item shape", () => {
  const entries = [{
    index: 1,
    start: 0,
    end: 0.8,
    text: "first",
    words: [{ word: "first", start: 0.1, end: 0.9, custom: { keep: true } }]
  }];
  const beforeWords = structuredClone(entries[0].words);
  const result = subtitle.setSubtitleEntryDuration(entries, 0, 1.2, { start: 0, end: 9 });

  assert.equal(result.ok, true);
  assert.deepEqual(result.entries[0].words, beforeWords);
});

test("subtitle duration rejects invalid inputs with typed failures and unchanged entries", () => {
  const source = [
    { index: 1, start: 0, end: 0.8, text: "first" },
    { index: 2, start: 3, end: 3.8, text: "second" }
  ];
  const snapshot = structuredClone(source);
  const failures = [
    ["INVALID_DURATION", () => subtitle.setSubtitleEntryDuration(source, 0, 0.19, { start: 0, end: 9 })],
    ["INVALID_DURATION", () => subtitle.setSubtitleEntryDuration(source, 0, 30.01, { start: 0, end: 9 })],
    ["INVALID_DURATION", () => subtitle.setSubtitleEntryDuration(source, 0, NaN, { start: 0, end: 9 })],
    ["INVALID_DURATION", () => subtitle.setSubtitleEntryDuration(source, 0, Infinity, { start: 0, end: 9 })],
    ["INVALID_INDEX", () => subtitle.setSubtitleEntryDuration(source, -1, 1, { start: 0, end: 9 })],
    ["INVALID_INDEX", () => subtitle.setSubtitleEntryDuration(source, 99, 1, { start: 0, end: 9 })],
    ["EMPTY_ENTRIES", () => subtitle.setAllSubtitleDurations([], 1, { start: 0, end: 9 })],
    ["INVALID_BOUNDS", () => subtitle.setAllSubtitleDurations(source, 1, undefined)],
    ["INVALID_BOUNDS", () => subtitle.setAllSubtitleDurations(source, 1, { start: 3, end: 3 })],
    ["INVALID_BOUNDS", () => subtitle.setAllSubtitleDurations(source, 1, { start: -1, end: 9 })]
  ];

  failures.forEach(([code, run]) => {
    const result = run();
    assert.equal(result.ok, false);
    assert.equal(result.code, code);
    assert.deepEqual(result.entries, code === "EMPTY_ENTRIES" ? [] : snapshot);
  });
  assert.deepEqual(source, snapshot);
});

test("subtitle duration rejects invalid starts, ordering, and overlap", () => {
  const invalidFixtures = [
    [
      { index: 1, start: 0, end: 0.8, text: "first" },
      { index: 2, start: NaN, end: 3.8, text: "bad" }
    ],
    [
      { index: 1, start: 0, end: 0.8, text: "first" },
      { index: 2, start: 2, end: 1.9, text: "inverted" }
    ],
    [
      { index: 1, start: 0, end: 3.1, text: "overlap" },
      { index: 2, start: 3, end: 3.8, text: "second" }
    ]
  ];

  invalidFixtures.forEach((entries) => {
    const result = subtitle.setAllSubtitleDurations(entries, 1, { start: 0, end: 9 });
    assert.equal(result.ok, false);
    assert.equal(result.code, "INVALID_BOUNDS");
  });
});

test("subtitle duration batch rolls back when any available slot is shorter than 0.2 seconds", () => {
  const entries = [
    { index: 1, start: 0, end: 1, text: "first" },
    { index: 2, start: 2, end: 2.1, text: "short final slot" }
  ];
  const before = structuredClone(entries);
  const result = subtitle.setAllSubtitleDurations(entries, 1, { start: 0, end: 2.1 });

  assert.equal(result.ok, false);
  assert.equal(result.code, "INSUFFICIENT_SLOT");
  assert.deepEqual(result.entries, before);
  assert.deepEqual(entries, before);
});

test("subtitle duration accepts an exact 0.2 second single slot despite binary floating point", () => {
  const result = subtitle.setSubtitleEntryDuration([
    { index: 1, start: 0.1, end: 0.2, text: "exact single slot" }
  ], 0, 0.2, { start: 0, end: 0.3 });

  assert.equal(result.ok, true);
  assert.equal(result.code, undefined);
  assert.equal(result.entries[0].start, 0.1);
  assert.equal(result.entries[0].end, 0.3);
});

test("subtitle duration accepts exact 0.2 second slots for every batch entry", () => {
  const result = subtitle.setAllSubtitleDurations([
    { index: 1, start: 0.1, end: 0.2, text: "first exact slot" },
    { index: 2, start: 0.5, end: 0.6, text: "second exact slot" }
  ], 0.2, { start: 0, end: 0.7 });

  assert.equal(result.ok, true);
  assert.deepEqual(result.entries.map((entry) => entry.start), [0.1, 0.5]);
  assert.deepEqual(result.entries.map((entry) => entry.end), [0.3, 0.7]);
  assert.equal(result.appliedCount, 2);
  assert.equal(result.clampedCount, 0);
});

test("subtitle duration preserves valid metadata-only timed words", () => {
  const words = [
    { start: 0.11, end: 0.2, tokenIndex: 4, score: 0.91 },
    { start: 0.21, end: 0.29, tokenIndex: 5, score: 0.88 }
  ];
  const result = subtitle.setSubtitleEntryDuration([
    { index: 1, start: 0.1, end: 0.9, text: "metadata words", words: words }
  ], 0, 0.2, { start: 0, end: 0.3 });

  assert.equal(result.ok, true);
  assert.deepEqual(result.entries[0].words, words);
  assert.deepEqual(result.entries[0].words, [
    { start: 0.11, end: 0.2, tokenIndex: 4, score: 0.91 },
    { start: 0.21, end: 0.29, tokenIndex: 5, score: 0.88 }
  ]);
});

test("subtitle duration results keep the documented timing result shape", () => {
  const success = subtitle.setSubtitleEntryDuration([
    { index: 1, start: 0, end: 1, text: "first" }
  ], 0, 2, { start: 0, end: 3 });
  const failure = subtitle.setSubtitleEntryDuration([
    { index: 1, start: 0, end: 1, text: "first" }
  ], 0, 0.19, { start: 0, end: 3 });

  assert.deepEqual(Object.keys(success).sort(), ["appliedCount", "clampedCount", "entries", "ok", "requestedSeconds"]);
  assert.deepEqual(Object.keys(failure).sort(), ["code", "entries", "error", "ok"]);
  assert.equal(typeof success.entries[0].start, "number");
  assert.equal(typeof success.entries[0].end, "number");
});

test("subtitle word list excludes Korean predicates, modifiers, and adverbs while retaining nominal stems", () => {
  const words = subtitle.buildSubtitleWordList([
    {
      index: 1,
      start: 0,
      end: 4,
      text: "현재 결과 미리보기와 결과 작업을 함께 보여 줍니다. 필요한 정보는 탭으로 전환합니다."
    },
    {
      index: 2,
      start: 5,
      end: 9,
      text: "고유 명사 목록을 확인하고 빠르게 관리해서 새로운 설정을 적용합니다."
    }
  ]);
  const observed = words.map((item) => item.word).sort();

  assert.deepEqual(observed, [
    "결과", "관리", "명사", "목록", "미리보기", "설정", "작업", "적용", "전환", "정보", "탭", "확인"
  ].sort());
  assert.equal(words.find((item) => item.word === "결과").count, 2);
  assert.equal(words.find((item) => item.word === "관리").start, 5);
});
