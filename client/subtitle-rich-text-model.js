(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.subtitleRichTextModel = api;
}(this, function () {
  "use strict";

  var FONT_FAMILIES = [
    "Bahnschrift",
    "Segoe UI",
    "맑은 고딕",
    "Noto Sans KR",
    "Arial",
    "Times New Roman",
    "Consolas"
  ];
  var FONT_SCALES = [0.8, 1, 1.2, 1.5, 2];

  function finiteNumber(value) {
    return typeof value === "number" && isFinite(value);
  }

  function boundedOffset(value, length) {
    var number = finiteNumber(Number(value)) ? Math.round(Number(value)) : 0;
    return Math.max(0, Math.min(length, number));
  }

  function hasOwn(source, key) {
    return !!source && Object.prototype.hasOwnProperty.call(source, key);
  }

  function allowedFont(value) {
    var family = String(value || "");
    return FONT_FAMILIES.indexOf(family) >= 0 ? family : "";
  }

  function allowedScale(value) {
    var scale = Number(value);
    return FONT_SCALES.indexOf(scale) >= 0 ? scale : 1;
  }

  function cloneStyle(style) {
    var result = {};
    if (style && style.bold === true) {
      result.bold = true;
    }
    if (style && style.italic === true) {
      result.italic = true;
    }
    if (style && allowedFont(style.fontFamily)) {
      result.fontFamily = allowedFont(style.fontFamily);
    }
    if (style && allowedScale(style.fontScale) !== 1) {
      result.fontScale = allowedScale(style.fontScale);
    }
    return result;
  }

  function sameStyle(left, right) {
    return !!left && !!right &&
      !!left.bold === !!right.bold &&
      !!left.italic === !!right.italic &&
      String(left.fontFamily || "") === String(right.fontFamily || "") &&
      Number(left.fontScale || 1) === Number(right.fontScale || 1);
  }

  function emptyStyle(style) {
    return !style || (!style.bold && !style.italic && !style.fontFamily && Number(style.fontScale || 1) === 1);
  }

  function applyAttribute(style, source, key) {
    var family;
    var scale;
    if (!hasOwn(source, key)) {
      return;
    }
    if (key === "bold" || key === "italic") {
      if (source[key] === true) {
        style[key] = true;
      } else {
        delete style[key];
      }
      return;
    }
    if (key === "fontFamily") {
      family = allowedFont(source[key]);
      if (family) {
        style.fontFamily = family;
      } else {
        delete style.fontFamily;
      }
      return;
    }
    scale = allowedScale(source[key]);
    if (scale !== 1) {
      style.fontScale = scale;
    } else {
      delete style.fontScale;
    }
  }

  function slotsForText(text, runs) {
    var length = String(text || "").length;
    var slots = [];
    var run;
    var start;
    var end;
    var i;
    var j;
    for (i = 0; i < length; i += 1) {
      slots.push({});
    }
    for (i = 0; i < (runs || []).length; i += 1) {
      run = runs[i] || {};
      start = boundedOffset(run.start, length);
      end = boundedOffset(run.end, length);
      if (end <= start) {
        continue;
      }
      for (j = start; j < end; j += 1) {
        applyAttribute(slots[j], run, "bold");
        applyAttribute(slots[j], run, "italic");
        applyAttribute(slots[j], run, "fontFamily");
        applyAttribute(slots[j], run, "fontScale");
      }
    }
    return slots;
  }

  function runsFromSlots(slots) {
    var result = [];
    var start = 0;
    var style;
    var next;
    var run;
    var i;
    while (start < slots.length) {
      style = cloneStyle(slots[start]);
      i = start + 1;
      while (i < slots.length) {
        next = cloneStyle(slots[i]);
        if (!sameStyle(style, next)) {
          break;
        }
        i += 1;
      }
      if (!emptyStyle(style)) {
        run = { start: start, end: i };
        if (style.bold) {
          run.bold = true;
        }
        if (style.italic) {
          run.italic = true;
        }
        if (style.fontFamily) {
          run.fontFamily = style.fontFamily;
        }
        if (style.fontScale) {
          run.fontScale = style.fontScale;
        }
        result.push(run);
      }
      start = i;
    }
    return result;
  }

  function normalizeRuns(text, runs) {
    return runsFromSlots(slotsForText(text, runs));
  }

  function applyStyle(text, runs, start, end, patch) {
    var value = String(text || "");
    var slots = slotsForText(value, runs);
    var from = boundedOffset(start, value.length);
    var to = boundedOffset(end, value.length);
    var i;
    if (to <= from) {
      return runsFromSlots(slots);
    }
    for (i = from; i < to; i += 1) {
      applyAttribute(slots[i], patch, "bold");
      applyAttribute(slots[i], patch, "italic");
      applyAttribute(slots[i], patch, "fontFamily");
      applyAttribute(slots[i], patch, "fontScale");
    }
    return runsFromSlots(slots);
  }

  function clearStyle(text, runs, start, end) {
    var value = String(text || "");
    var slots = slotsForText(value, runs);
    var from = boundedOffset(start, value.length);
    var to = boundedOffset(end, value.length);
    var i;
    for (i = from; i < to; i += 1) {
      slots[i] = {};
    }
    return runsFromSlots(slots);
  }

  function commonValue(slots, start, end, key, fallback) {
    var value = hasOwn(slots[start], key) ? slots[start][key] : fallback;
    var next;
    var i;
    for (i = start + 1; i < end; i += 1) {
      next = hasOwn(slots[i], key) ? slots[i][key] : fallback;
      if (next !== value) {
        return "mixed";
      }
    }
    return value;
  }

  function styleAtRange(text, runs, start, end) {
    var value = String(text || "");
    var slots = slotsForText(value, runs);
    var from = boundedOffset(start, value.length);
    var to = boundedOffset(end, value.length);
    if (to <= from) {
      return { bold: false, italic: false, fontFamily: "", fontScale: 1 };
    }
    return {
      bold: commonValue(slots, from, to, "bold", false),
      italic: commonValue(slots, from, to, "italic", false),
      fontFamily: commonValue(slots, from, to, "fontFamily", ""),
      fontScale: commonValue(slots, from, to, "fontScale", 1)
    };
  }

  function splitRuns(text, runs, offset) {
    var value = String(text || "");
    var point = boundedOffset(offset, value.length);
    var normalized = normalizeRuns(value, runs);
    var left = [];
    var right = [];
    var run;
    var part;
    var i;
    for (i = 0; i < normalized.length; i += 1) {
      run = normalized[i];
      if (run.start < point) {
        part = cloneStyle(run);
        part.start = run.start;
        part.end = Math.min(run.end, point);
        left.push(part);
      }
      if (run.end > point) {
        part = cloneStyle(run);
        part.start = Math.max(run.start, point) - point;
        part.end = run.end - point;
        right.push(part);
      }
    }
    return { left: normalizeRuns(value.slice(0, point), left), right: normalizeRuns(value.slice(point), right) };
  }

  function mergeRuns(leftText, leftRuns, rightText, rightRuns, separator) {
    var left = String(leftText || "");
    var right = String(rightText || "");
    var joiner = separator === undefined ? " " : String(separator);
    var offset = left.length + joiner.length;
    var combined = normalizeRuns(left, leftRuns).slice();
    var normalizedRight = normalizeRuns(right, rightRuns);
    var shifted;
    var i;
    for (i = 0; i < normalizedRight.length; i += 1) {
      shifted = cloneStyle(normalizedRight[i]);
      shifted.start = normalizedRight[i].start + offset;
      shifted.end = normalizedRight[i].end + offset;
      combined.push(shifted);
    }
    return normalizeRuns(left + joiner + right, combined);
  }

  function segmentsForText(text, runs) {
    var value = String(text || "");
    var normalized = normalizeRuns(value, runs);
    var result = [];
    var cursor = 0;
    var run;
    var i;
    for (i = 0; i < normalized.length; i += 1) {
      run = normalized[i];
      if (run.start > cursor) {
        result.push({ start: cursor, end: run.start, text: value.slice(cursor, run.start), style: {} });
      }
      result.push({ start: run.start, end: run.end, text: value.slice(run.start, run.end), style: cloneStyle(run) });
      cursor = run.end;
    }
    if (cursor < value.length) {
      result.push({ start: cursor, end: value.length, text: value.slice(cursor), style: {} });
    }
    return result;
  }

  return {
    fontFamilies: FONT_FAMILIES.slice(),
    fontScales: FONT_SCALES.slice(),
    normalizeRuns: normalizeRuns,
    applyStyle: applyStyle,
    clearStyle: clearStyle,
    styleAtRange: styleAtRange,
    splitRuns: splitRuns,
    mergeRuns: mergeRuns,
    segmentsForText: segmentsForText
  };
}));
