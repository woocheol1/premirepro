(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSubtitleSourceModel = api;
  }
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function normalizeSource(value) {
    return value === "timeline" ? "timeline" : "generated";
  }

  function timelineKey(sequenceKey, trackIndex) {
    var key = String(sequenceKey || "").trim();
    var index = Number(trackIndex);
    return key && isFinite(index) && index >= 0
      ? key + "::track:" + String(Math.floor(index))
      : "";
  }

  function createStore() {
    return {
      activeSource: "generated",
      activeTimelineKey: "",
      generated: null,
      timelines: {}
    };
  }

  function rememberGenerated(store, result) {
    return Object.assign({}, store || createStore(), {
      generated: result || null
    });
  }

  function rememberTimeline(store, sequenceKey, trackIndex, result) {
    var current = store || createStore();
    var key = timelineKey(sequenceKey, trackIndex);
    var timelines = Object.assign({}, current.timelines || {});
    if (key) {
      timelines[key] = result || null;
    }
    return Object.assign({}, current, {
      timelines: timelines
    });
  }

  function activate(store, source, sequenceKey, trackIndex) {
    var current = store || createStore();
    var activeSource = normalizeSource(source);
    return Object.assign({}, current, {
      activeSource: activeSource,
      activeTimelineKey: activeSource === "timeline"
        ? timelineKey(sequenceKey, trackIndex)
        : ""
    });
  }

  function activeResult(store) {
    var current = store || createStore();
    return current.activeSource === "timeline"
      ? ((current.timelines || {})[current.activeTimelineKey] || null)
      : (current.generated || null);
  }

  return {
    normalizeSource: normalizeSource,
    timelineKey: timelineKey,
    createStore: createStore,
    rememberGenerated: rememberGenerated,
    rememberTimeline: rememberTimeline,
    activate: activate,
    activeResult: activeResult
  };
}));
