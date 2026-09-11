const test = require("node:test");
const assert = require("node:assert/strict");
const context = require("../client/silence-caption-context.js");

function result(entries, offset = 0) {
  return { target: { timelineStart: offset }, processedEntries: entries };
}

test("does not repeat the last timeline caption across unrelated later silence ranges", () => {
  const captions = result([
    { start: 0.1167, end: 3.0333, text: "첫 자막" },
    { start: 84.2833, end: 85.8667, text: "이제 이거를 사용하면 됩니다." }
  ]);
  for (const timelineStart of [182.3, 183.2, 184.0, 228.3]) {
    const found = context.forRange(captions, { timelineStart, timelineEnd: timelineStart + 0.4 });
    assert.equal(found.previous, null);
    assert.equal(found.next, null);
    assert.equal(found.hasSubtitles, true);
  }
});

test("applies the generated clip offset once and selects different nearby captions", () => {
  const captions = result([
    { start: 0, end: 1, text: "첫 문장" },
    { start: 2, end: 3, text: "다음 문장" },
    { start: 4, end: 5, text: "마지막 문장" }
  ], 180);
  const first = context.forRange(captions, { timelineStart: 181.2, timelineEnd: 181.8 });
  const second = context.forRange(captions, { timelineStart: 183.2, timelineEnd: 183.8 });
  assert.equal(first.previous.text, "첫 문장");
  assert.equal(first.previous.timelineStart, 180);
  assert.equal(first.next.text, "다음 문장");
  assert.equal(second.previous.text, "다음 문장");
  assert.equal(second.next.text, "마지막 문장");
});

test("captions covering either silence boundary are valid before and after context", () => {
  const captions = result([
    { start: 8, end: 10.3, text: "앞 경계를 덮는 자막" },
    { start: 10.7, end: 12, text: "뒤 경계를 덮는 자막" }
  ]);
  const found = context.forRange(captions, { timelineStart: 10, timelineEnd: 11 });
  assert.equal(found.previous.text, "앞 경계를 덮는 자막");
  assert.equal(found.next.text, "뒤 경계를 덮는 자막");
});

test("a caption spanning the entire silence legitimately supplies both boundaries", () => {
  const found = context.forRange(result([{ start: 8, end: 12, text: "계속 표시되는 자막" }]),
    { timelineStart: 10, timelineEnd: 11 });
  assert.equal(found.previous.text, "계속 표시되는 자막");
  assert.equal(found.next.text, "계속 표시되는 자막");
});

test("empty or invalid caption entries cannot claim available context", () => {
  const found = context.forRange(result([
    { start: 8, end: 9, text: "   " },
    { start: "bad", end: 10, text: "잘못된 시간" }
  ]), { timelineStart: 10, timelineEnd: 11 });
  assert.equal(found.hasSubtitles, false);
});

test("nearby context is bounded to five seconds at each silence boundary", () => {
  const found = context.forRange(result([
    { start: 0, end: 1, text: "너무 먼 앞 자막" },
    { start: 30, end: 31, text: "너무 먼 뒤 자막" }
  ]), { timelineStart: 10, timelineEnd: 20 });
  assert.equal(found.previous, null);
  assert.equal(found.next, null);
});
