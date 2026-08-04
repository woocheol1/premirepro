const test = require("node:test");
const assert = require("node:assert/strict");

const ttsText = require("../client/tts-text-model.js");

test("normalizes long Korean TTS text into breathable segments without punctuation", () => {
  const source = "오늘은 프리미어 프로에서 무음 구간을 빠르게 정리하고 필요한 부분만 남기는 방법을 자세히 알려드리겠습니다 먼저 클립을 확인하고 무음 스캔을 실행한 다음 유지할 구간을 선택하면 됩니다";
  const result = ttsText.normalizeTtsScript(source, { enabled: true });

  assert.notEqual(result, source);
  assert.match(result, /,\s/);
  assert.match(result, /[.!?]$/);
  assert.ok(result.length >= source.length);
  assert.ok(result.split(/,\s|\n/).every((part) => part.trim().length <= 48), result);
});

test("preserves empty, punctuated, and line-broken TTS text safely", () => {
  assert.equal(ttsText.normalizeTtsScript("", { enabled: true }), "");
  assert.equal(ttsText.normalizeTtsScript("안녕하세요. 오늘은 테스트입니다!", { enabled: true }), "안녕하세요. 오늘은 테스트입니다!");
  assert.equal(ttsText.normalizeTtsScript("첫 줄입니다\n둘째 줄입니다", { enabled: true }), "첫 줄입니다.\n둘째 줄입니다.");
  assert.equal(ttsText.normalizeTtsScript("문장부호 없이 유지", { enabled: false }), "문장부호 없이 유지");
});

test("Given generated copy, When opened in results, Then it becomes editable sentence units without losing punctuation", () => {
  const sentences = ttsText.splitEditableSentences("첫 문장입니다. 두 번째 문장인가요?\nThird sentence!");

  assert.deepEqual(sentences, ["첫 문장입니다.", "두 번째 문장인가요?", "Third sentence!"]);
  assert.equal(ttsText.joinEditableSentences([" 첫 문장 수정. ", "", "둘째 문장!"]), "첫 문장 수정.\n둘째 문장!");
});

test("Given short Korean sentences, When prepared for Supertonic, Then tiny word-like fragments merge into one semantic segment", () => {
  const segments = ttsText.splitTtsSegments("안녕하세요. 반갑습니다. 이럴 수가.", {
    mode: "punctuation",
    maxChars: 32,
    minChars: 10,
    hardMaxChars: 48
  });

  assert.deepEqual(segments, ["안녕하세요. 반갑습니다. 이럴 수가."]);
  assert.equal(ttsText.countTtsWords("안녕하세요. 반갑습니다. 이럴 수가."), 4);
});

test("Given long Korean narration, When split by readable characters, Then chunks stay semantic and bounded", () => {
  const segments = ttsText.splitTtsSegments(
    "짧은 거리는 괜찮은데 벽 길이나 가구 사이 거리처럼 조금만 길어지면 갑자기 번거로워집니다.",
    { mode: "chars", maxChars: 24, minChars: 8, hardMaxChars: 32 }
  );

  assert.ok(segments.length > 1, segments);
  assert.ok(segments.every((segment) => segment.replace(/\s/g, "").length <= 32), segments);
  assert.ok(segments.every((segment) => segment.trim().split(/\s+/).length > 1), segments);
  assert.equal(segments.join(" "), "짧은 거리는 괜찮은데 벽 길이나 가구 사이 거리처럼 조금만 길어지면 갑자기 번거로워집니다.");
});

test("Given synthesized segment durations, When timing captions, Then starts include inter-segment silence and SRT stays aligned", () => {
  const timed = ttsText.buildTimedTtsSegments([
    { text: "첫 문장입니다.", duration: 1.25, audioPath: "segment-001.wav" },
    { text: "두 번째 문장입니다.", duration: 0.8, audioPath: "segment-002.wav" }
  ], 0.3);

  assert.deepEqual(timed, [
    { index: 0, text: "첫 문장입니다.", start: 0, end: 1.25, duration: 1.25, audioPath: "segment-001.wav" },
    { index: 1, text: "두 번째 문장입니다.", start: 1.55, end: 2.35, duration: 0.8, audioPath: "segment-002.wav" }
  ]);
  assert.equal(ttsText.buildTtsSrt(timed), [
    "1",
    "00:00:00,000 --> 00:00:01,250",
    "첫 문장입니다.",
    "",
    "2",
    "00:00:01,550 --> 00:00:02,350",
    "두 번째 문장입니다.",
    ""
  ].join("\r\n"));
});

test("Given Supertonic generation settings, When normalized, Then language and requested 1.2 speed stay inside the supported contract", () => {
  assert.equal(ttsText.normalizeTtsLanguage("ja"), "ja");
  assert.equal(ttsText.normalizeTtsLanguage("unknown"), "na");
  assert.equal(ttsText.normalizeTtsLanguage("unsupported"), "ko");
  assert.equal(ttsText.normalizeTtsSpeed(1.2), 1.2);
  assert.equal(ttsText.normalizeTtsSpeed(5), 1.2);
  assert.equal(ttsText.normalizeTtsSpeed(0), 0.7);
  assert.equal(ttsText.normalizeTtsQualitySteps(5), 5);
  assert.equal(ttsText.normalizeTtsQualitySteps(8.6), 9);
  assert.equal(ttsText.normalizeTtsQualitySteps(12), 12);
  assert.equal(ttsText.normalizeTtsQualitySteps(99), 12);
  assert.equal(ttsText.normalizeTtsQualitySteps(0), 5);
});
