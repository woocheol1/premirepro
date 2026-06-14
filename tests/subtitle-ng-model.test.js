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

test("semantic mode prefers phrase boundaries instead of blind max-character slicing", () => {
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
  assert.notEqual(semantic[0].text, maxChars[0].text);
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

test("rejects preview subtitle splits that would create an empty side", () => {
  const result = subtitle.splitSubtitleEntryAtOffset([
    { index: 1, start: 0, end: 3, text: "single caption" }
  ], 0, 0, { minDuration: 0.25 });

  assert.equal(result.ok, false);
  assert.equal(result.entries.length, 1);
  assert.match(result.error, /분할|split/i);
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
  assert.match(subtitle.formatSrtEntries(result.entries), /00:00:01,000 --> 00:00:04,000\nfirst caption second caption/);
});

test("merges Korean preview subtitles without inserting a synthetic space", () => {
  const result = subtitle.mergeSubtitleEntryWithNext([
    { index: 1, start: 1, end: 2, text: "여기 보면 결제 계정에 연결된 프로젝트라고" },
    { index: 2, start: 2.2, end: 4, text: "있습니다" }
  ], 0);

  assert.equal(result.ok, true);
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].text, "여기 보면 결제 계정에 연결된 프로젝트라고있습니다");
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

  assert.deepEqual(words.slice(0, 4), [
    { word: "123", count: 2 },
    { word: "테스트입니다", count: 2 },
    { word: "beta", count: 2 },
    { word: "test", count: 2 }
  ]);
  assert.deepEqual(words.find((item) => item.word === "안녕하세요"), { word: "안녕하세요", count: 1 });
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
    { word: "captions", count: 2 },
    { word: "caption", count: 1 }
  ]);
});
