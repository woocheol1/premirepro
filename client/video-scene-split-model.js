(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TFAgentVideoSceneSplitModel = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function normalizeCardSize(value) {
    var numeric = Number(value);
    var clamped = Math.max(124, Math.min(340, isFinite(numeric) ? numeric : 220));
    if (clamped >= 336) return 340;
    return 124 + Math.round((clamped - 124) / 8) * 8;
  }

  function decorateSegments(source, segments, thumbnailPaths) {
    return (segments || []).map(function (segment, index) {
      var result = {};
      Object.keys(segment || {}).forEach(function (key) { result[key] = segment[key]; });
      result.segmentId = String(segment.id || "segment-" + String(index));
      result.id = source.id + ":" + result.segmentId;
      result.sourceId = source.id;
      result.sourcePath = source.path;
      result.sourceName = source.name;
      result.sourceSceneIndex = index;
      result.sourcePosterPath = String(source.posterPath || "");
      result.thumbnailPath = String(thumbnailPaths && thumbnailPaths[index] || source.posterPath || "");
      return result;
    });
  }

  function replaceSourceSegments(existing, sourceId, incoming) {
    var kept = (existing || []).filter(function (segment) { return segment.sourceId !== sourceId; });
    return kept.concat(incoming || []);
  }

  function visibleSegments(state) {
    return (state.segments || []).filter(function (segment) {
      return segment.sourceId === state.activeSourceId;
    });
  }

  function chosenSegments(state, scope) {
    var visible = visibleSegments(state);
    if (scope === "selected") {
      return visible.filter(function (segment) { return segment.id === state.activeSegmentId; });
    }
    if (scope === "all") return visible;
    return visible.filter(function (segment) { return !!state.checked[segment.id]; });
  }

  return {
    normalizeCardSize: normalizeCardSize,
    decorateSegments: decorateSegments,
    replaceSourceSegments: replaceSourceSegments,
    visibleSegments: visibleSegments,
    chosenSegments: chosenSegments
  };
});
