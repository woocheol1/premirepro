"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const model = require("../client/subtitle-rich-text-model.js");

test("applying bold to a partial selection preserves surrounding styles", () => {
  const result = model.applyStyle("가나다라마바사", [], 2, 5, { bold: true });

  assert.deepEqual(result, [{ start: 2, end: 5, bold: true }]);
});

test("clearing a middle selection splits an existing style run", () => {
  const result = model.clearStyle("abcdef", [{ start: 0, end: 6, italic: true }], 2, 4);

  assert.deepEqual(result, [
    { start: 0, end: 2, italic: true },
    { start: 4, end: 6, italic: true }
  ]);
});

test("overlapping style updates keep attributes outside the changed selection", () => {
  const source = [{ start: 0, end: 6, italic: true }];
  const result = model.applyStyle("abcdef", source, 2, 4, { bold: true, fontScale: 1.5 });

  assert.deepEqual(result, [
    { start: 0, end: 2, italic: true },
    { start: 2, end: 4, bold: true, italic: true, fontScale: 1.5 },
    { start: 4, end: 6, italic: true }
  ]);
});

test("normalization clips ranges and rejects unknown font values", () => {
  const result = model.normalizeRuns("abcd", [
    { start: -2, end: 2, bold: true, fontFamily: "Unknown Font" },
    { start: 2, end: 9, italic: true, fontScale: 1.7 }
  ]);

  assert.deepEqual(result, [
    { start: 0, end: 2, bold: true },
    { start: 2, end: 4, italic: true }
  ]);
});

test("style summary reports mixed values for a mixed selection", () => {
  const result = model.styleAtRange("abcd", [{ start: 0, end: 2, bold: true }], 0, 4);

  assert.deepEqual(result, {
    bold: "mixed",
    italic: false,
    fontFamily: "",
    fontScale: 1
  });
});

test("split and merge preserve range offsets", () => {
  const source = [{ start: 1, end: 5, bold: true }];
  const split = model.splitRuns("abcdef", source, 3);
  const merged = model.mergeRuns("abc", split.left, "def", split.right, " ");

  assert.deepEqual(split, {
    left: [{ start: 1, end: 3, bold: true }],
    right: [{ start: 0, end: 2, bold: true }]
  });
  assert.deepEqual(merged, [
    { start: 1, end: 3, bold: true },
    { start: 4, end: 6, bold: true }
  ]);
});

test("segments cover styled and unstyled text in display order", () => {
  const result = model.segmentsForText("abcdef", [{ start: 2, end: 4, fontFamily: "맑은 고딕", fontScale: 1.2 }]);

  assert.deepEqual(result, [
    { start: 0, end: 2, text: "ab", style: {} },
    { start: 2, end: 4, text: "cd", style: { fontFamily: "맑은 고딕", fontScale: 1.2 } },
    { start: 4, end: 6, text: "ef", style: {} }
  ]);
});
