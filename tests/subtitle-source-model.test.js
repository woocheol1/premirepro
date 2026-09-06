"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const model = require("../client/subtitle-source-model.js");

test("Given generated and timeline edits When sources switch Then each result reference is preserved", () => {
  // Given
  let store = model.createStore();
  const generated = { id: "generated", entries: [{ text: "생성 수정" }] };
  const timeline = { id: "timeline", entries: [{ text: "타임라인 수정" }] };
  store = model.rememberGenerated(store, generated);
  store = model.rememberTimeline(store, "seq-1", 2, timeline);

  // When
  store = model.activate(store, "timeline", "seq-1", 2);
  const activeTimeline = model.activeResult(store);
  store = model.activate(store, "generated", "seq-1", 2);
  const activeGenerated = model.activeResult(store);

  // Then
  assert.equal(activeTimeline, timeline);
  assert.equal(activeGenerated, generated);
});

test("Given cached captions from another sequence When timeline source activates Then stale data is not returned", () => {
  // Given
  let store = model.rememberTimeline(model.createStore(), "seq-1", 0, { id: "old" });

  // When
  store = model.activate(store, "timeline", "seq-2", 0);

  // Then
  assert.equal(model.activeResult(store), null);
});

test("Given edits cached for two caption tracks When each track activates Then its own result is restored", () => {
  // Given
  let store = model.createStore();
  const korean = { id: "ko" };
  const english = { id: "en" };
  store = model.rememberTimeline(store, "seq-1", 0, korean);
  store = model.rememberTimeline(store, "seq-1", 1, english);

  // When
  const selectedKorean = model.activeResult(model.activate(store, "timeline", "seq-1", 0));
  const selectedEnglish = model.activeResult(model.activate(store, "timeline", "seq-1", 1));

  // Then
  assert.equal(selectedKorean, korean);
  assert.equal(selectedEnglish, english);
});
