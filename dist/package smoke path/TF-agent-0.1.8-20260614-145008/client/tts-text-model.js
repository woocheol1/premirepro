(function (root, factory) {
  "use strict";

  var api = factory();
  if (root) {
    root.TFAgentTtsTextModel = api;
  }
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var SOFT_LIMIT = 34;
  var HARD_LIMIT = 46;

  function compactLine(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function hasTerminalPunctuation(value) {
    return /[.!?。！？…]$/.test(String(value || "").trim());
  }

  function hasAnySentencePunctuation(value) {
    return /[,.!?;:，、。！？…]/.test(String(value || ""));
  }

  function finishLine(line) {
    var text = compactLine(line);
    if (!text) {
      return "";
    }
    return hasTerminalPunctuation(text) ? text : text + ".";
  }

  function bestSplitIndex(text) {
    var limit = Math.min(HARD_LIMIT, text.length);
    var softStart = Math.min(SOFT_LIMIT, limit);
    var candidates = [];
    var i;
    for (i = limit; i >= 12; i -= 1) {
      if (/\s/.test(text.charAt(i))) {
        candidates.push(i);
      }
    }
    for (i = 0; i < candidates.length; i += 1) {
      if (candidates[i] <= limit && candidates[i] >= softStart - 10) {
        return candidates[i];
      }
    }
    return limit;
  }

  function splitBreathSegments(line) {
    var text = compactLine(line);
    var segments = [];
    var index;
    var segment;
    while (text.length > HARD_LIMIT) {
      index = bestSplitIndex(text);
      segment = compactLine(text.slice(0, index));
      if (segment) {
        segments.push(segment);
      }
      text = compactLine(text.slice(index));
    }
    if (text) {
      segments.push(text);
    }
    return segments;
  }

  function normalizePlainLine(line) {
    var text = compactLine(line);
    var segments;
    if (!text) {
      return "";
    }
    if (hasAnySentencePunctuation(text)) {
      return finishLine(text);
    }
    segments = splitBreathSegments(text);
    if (segments.length <= 1) {
      return finishLine(segments[0] || text);
    }
    return segments.slice(0, -1).join(", ") + ", " + finishLine(segments[segments.length - 1]);
  }

  function normalizeTtsScript(text, options) {
    var enabled = !options || options.enabled !== false;
    var source = String(text || "").replace(/\r\n?/g, "\n").trim();
    var lines;
    var normalized = [];
    var i;
    if (!source || !enabled) {
      return source;
    }
    lines = source.split(/\n+/);
    for (i = 0; i < lines.length; i += 1) {
      if (compactLine(lines[i])) {
        normalized.push(normalizePlainLine(lines[i]));
      }
    }
    return normalized.join("\n");
  }

  return {
    normalizeTtsScript: normalizeTtsScript
  };
});
