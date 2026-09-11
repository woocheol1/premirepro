"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const navigation = require("../client/subtitle-word-navigation.js");
const model = require("../client/subtitle-ng-model.js");

function fixture(entries) {
  const nav = navigation.create({ buildWordList: model.buildSubtitleWordList });
  const request = { owner: {}, variant: "original", entries, word: "로그인" };
  function seek(word = request.word) {
    const hit = nav.next({ ...request, word });
    assert.equal(nav.commit(hit), true);
    return hit;
  }
  return { nav, request, seek };
}

test("cycles three chronological locations and wraps after successful seeks", () => {
  const { seek } = fixture([{ start: 30, text: "로그인" }, { start: 10, text: "로그인" }, { start: 20, text: "로그인" }]);
  const hits = [seek(), seek(), seek(), seek()];
  assert.deepEqual(hits.map(hit => [hit.start, hit.occurrenceIndex, hit.total]), [[10, 0, 3], [20, 1, 3], [30, 2, 3], [10, 0, 3]]);
});

test("keeps word cursors independent and uses canonical particle and case normalization", () => {
  const { seek } = fixture([{ start: 1, text: "로그인은 API" }, { start: 2, text: "로그인을 api" }]);
  assert.deepEqual([seek().start, seek("api").start, seek().start, seek("api").start], [1, 1, 2, 2]);
});

test("repeats pending location when seek fails without commit", () => {
  const { nav, request } = fixture([{ start: 1, text: "로그인" }, { start: 2, text: "로그인" }]);
  assert.equal(nav.next(request).start, 1);
  assert.equal(nav.next(request).start, 1);
});

test("resets on owner, variant, caption edits and timestamps", () => {
  for (const change of [
    state => { state.request.owner = {}; },
    state => { state.request.variant = "translated"; },
    state => { state.request.entries[0].text = "로그인 API"; },
    state => { state.request.entries[0].start = 0.5; },
    state => { state.request.entries[0].words = [{ word: "로그인", start: 1.2 }]; }
  ]) {
    const state = fixture([{ start: 1, text: "로그인" }, { start: 2, text: "로그인" }]);
    state.seek();
    change(state);
    assert.equal(state.nav.next(state.request).occurrenceIndex, 0);
  }
});

test("rejects pending commit after source replacement or in-place edit", () => {
  const { nav, request } = fixture([{ start: 1, text: "로그인" }]);
  const old = nav.next(request);
  nav.next({ ...request, owner: {} });
  assert.equal(nav.commit(old), false);
  const current = nav.next(request);
  request.entries[0].text = "로그인 API";
  assert.equal(nav.commit(current), false);
});

test("uses exact aligned word times without adding timeline offsets", () => {
  const { seek } = fixture([{ start: 2, end: 8, text: "로그인은 로그인", words: [
    { word: "로그인은", start: 3, end: 4 }, { word: "로그인", start: 6, end: 7 }
  ] }]);
  assert.deepEqual([seek().start, seek().start, seek().start], [3, 6, 3]);
});

test("preserves repeated token counts at caption start when exact times are absent or stale", () => {
  for (const words of [[], [{ word: "다른", start: 3 }, { word: "로그인", start: 6 }]]) {
    const { seek } = fixture([{ start: 2, end: 8, text: "로그인 로그인", words }]);
    const hits = [seek(), seek()];
    assert.deepEqual(hits.map(hit => [hit.start, hit.occurrenceIndex, hit.total]), [[2, 0, 2], [2, 1, 2]]);
  }
});


test("uses canonical noun chip without stripping its particle-shaped stem twice", () => {
  const entries = [{ start: 1, text: "고양이는" }, { start: 2, text: "고양이가" }];
  const chip = model.buildSubtitleWordList(entries)[0];
  assert.equal(chip.word, "고양이");
  const { seek } = fixture(entries);
  assert.deepEqual([seek(chip.word).start, seek(chip.word).start], [1, 2]);
});
