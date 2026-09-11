(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TFAgentSilenceCaptionContext = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Context describes speech adjacent to a cut, not the last caption anywhere in a sequence.
  var MAX_CONTEXT_GAP_SECONDS = 5;

  function forRange(result, range) {
    var entries = result && Array.isArray(result.processedEntries) ? result.processedEntries : [];
    var offset = Number(result && result.target && result.target.timelineStart || 0);
    var rangeStart = Number(range && range.timelineStart);
    var rangeEnd = Number(range && range.timelineEnd);
    var found = { hasSubtitles: false, previous: null, next: null };
    var previousGap = Infinity;
    var nextGap = Infinity;
    entries.forEach(function (entry) {
      var start = Number(entry && entry.start) + offset;
      var end = Number(entry && entry.end) + offset;
      var text = String(entry && entry.text || "").replace(/\s+/g, " ").trim();
      if (!text || !isFinite(start) || !isFinite(end) || end <= start) return;
      found.hasSubtitles = true;
      if (!isFinite(rangeStart) || !isFinite(rangeEnd) || rangeEnd < rangeStart) return;
      var candidate = { entry: entry, text: text, timelineStart: start, timelineEnd: end };
      var beforeGap = Math.max(0, rangeStart - end);
      var afterGap = Math.max(0, start - rangeEnd);
      if (start < rangeStart && beforeGap <= MAX_CONTEXT_GAP_SECONDS &&
          (beforeGap < previousGap || (beforeGap === previousGap && start > found.previous.timelineStart))) {
        found.previous = candidate;
        previousGap = beforeGap;
      }
      if (end > rangeEnd && afterGap <= MAX_CONTEXT_GAP_SECONDS &&
          (afterGap < nextGap || (afterGap === nextGap && end < found.next.timelineEnd))) {
        found.next = candidate;
        nextGap = afterGap;
      }
    });
    return found;
  }

  return { forRange: forRange };
}));
