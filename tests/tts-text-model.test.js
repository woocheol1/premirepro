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
