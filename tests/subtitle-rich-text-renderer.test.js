"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const model = require("../client/subtitle-rich-text-model.js");

function fakeCanvas() {
  const calls = [];
  const context = {
    font: "",
    lineJoin: "",
    lineWidth: 0,
    strokeStyle: "",
    fillStyle: "",
    clearRect() {},
    measureText(text) {
      const size = Number((this.font.match(/([0-9.]+)px/) || [0, 40])[1]);
      return { width: String(text).length * size * 0.55 };
    },
    strokeText(text, x, y) {
      calls.push({ type: "stroke", text, x, y, font: this.font });
    },
    fillText(text, x, y) {
      calls.push({ type: "fill", text, x, y, font: this.font });
    }
  };
  return {
    width: 0,
    height: 0,
    calls,
    getContext() { return context; },
    toDataURL() { return "data:image/png;base64,AAAA"; }
  };
}

test("mixed subtitle styles render into a transparent full-frame canvas", () => {
  global.subtitleRichTextModel = model;
  const renderer = require("../client/subtitle-rich-text-renderer.js");
  const canvas = fakeCanvas();

  const result = renderer.renderCaption(canvas, {
    text: "빠른 부분 서식",
    styleRuns: [{ start: 3, end: 5, bold: true, italic: true, fontFamily: "Arial", fontScale: 1.5 }]
  }, { width: 1920, height: 1080 });

  assert.equal(canvas.width, 1920);
  assert.equal(canvas.height, 1080);
  assert.equal(result.dataUrl, "data:image/png;base64,AAAA");
  assert.ok(canvas.calls.some((call) => call.type === "fill"));
  assert.ok(canvas.calls.some((call) => /italic 900/.test(call.font) && /Arial/.test(call.font)));
  assert.ok(result.lines.length >= 1);
});
