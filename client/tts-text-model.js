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
  var SUPERTONIC_LANGUAGES = Object.freeze([
    "na", "ar", "bg", "hr", "cs", "da", "nl", "en", "et", "fi", "fr", "de", "el", "hi", "hu", "id",
    "it", "ja", "ko", "lv", "lt", "pl", "pt", "ro", "ru", "sk", "sl", "es", "sv", "tr", "uk", "vi"
  ]);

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

  function splitEditableSentences(text) {
    var lines = String(text || "").replace(/\r\n?/g, "\n").split(/\n+/);
    var sentences = [];
    var matches;
    var i;
    var j;
    for (i = 0; i < lines.length; i += 1) {
      matches = compactLine(lines[i]).match(/[^.!?。！？…]+(?:[.!?。！？…]+|$)/g) || [];
      for (j = 0; j < matches.length; j += 1) {
        if (compactLine(matches[j])) {
          sentences.push(compactLine(matches[j]));
        }
      }
    }
    return sentences;
  }

  function joinEditableSentences(sentences) {
    return (Array.isArray(sentences) ? sentences : []).map(compactLine).filter(Boolean).join("\n");
  }

  function readableCharacterCount(value) {
    return compactLine(value).replace(/\s/g, "").length;
  }

  function countTtsWords(value) {
    var text = compactLine(value);
    return text ? text.split(/\s+/).filter(Boolean).length : 0;
  }

  function splitTerminalSentences(value) {
    var lines = String(value || "").replace(/\r\n?/g, "\n").split(/\n+/);
    var result = [];
    var matches;
    var i;
    var j;
    for (i = 0; i < lines.length; i += 1) {
      matches = compactLine(lines[i]).match(/[^.!?。！？…]+(?:[.!?。！？…]+|$)/g) || [];
      for (j = 0; j < matches.length; j += 1) {
        if (compactLine(matches[j])) {
          result.push(compactLine(matches[j]));
        }
      }
    }
    return result;
  }

  function splitLongSegmentByWords(value, maxChars) {
    var text = compactLine(value);
    var words = text ? text.split(/\s+/).filter(Boolean) : [];
    var result = [];
    var current = "";
    var candidate;
    var word;
    var offset;
    var i;
    if (!words.length) {
      return [];
    }
    for (i = 0; i < words.length; i += 1) {
      word = words[i];
      candidate = current ? current + " " + word : word;
      if (current && readableCharacterCount(candidate) > maxChars) {
        result.push(current);
        current = "";
      }
      if (readableCharacterCount(word) > maxChars) {
        if (current) {
          result.push(current);
          current = "";
        }
        for (offset = 0; offset < word.length; offset += maxChars) {
          if (offset + maxChars < word.length) {
            result.push(word.slice(offset, offset + maxChars));
          } else {
            current = word.slice(offset);
          }
        }
      } else {
        current = current ? current + " " + word : word;
      }
    }
    if (current) {
      result.push(current);
    }
    return result;
  }

  function splitLongSegment(value, maxChars) {
    var text = compactLine(value);
    var clauses;
    var result = [];
    var i;
    if (readableCharacterCount(text) <= maxChars) {
      return text ? [text] : [];
    }
    clauses = text.match(/[^,，、;:；：]+(?:[,，、;:；：]+|$)/g) || [text];
    if (clauses.length <= 1) {
      return splitLongSegmentByWords(text, maxChars);
    }
    for (i = 0; i < clauses.length; i += 1) {
      if (readableCharacterCount(clauses[i]) <= maxChars) {
        result.push(compactLine(clauses[i]));
      } else {
        result = result.concat(splitLongSegmentByWords(clauses[i], maxChars));
      }
    }
    return result.filter(Boolean);
  }

  function mergeShortTtsSegments(segments, minChars, preferredMaxChars, hardMaxChars) {
    var source = (Array.isArray(segments) ? segments : []).map(compactLine).filter(Boolean);
    var result = [];
    var current;
    var previous;
    var next;
    var previousMerged;
    var nextMerged;
    var previousFits;
    var nextFits;
    var i;
    for (i = 0; i < source.length; i += 1) {
      current = source[i];
      if (readableCharacterCount(current) >= minChars || source.length === 1) {
        result.push(current);
        continue;
      }
      previous = result.length ? result[result.length - 1] : "";
      next = i + 1 < source.length ? source[i + 1] : "";
      previousMerged = previous ? compactLine(previous + " " + current) : "";
      nextMerged = next ? compactLine(current + " " + next) : "";
      previousFits = previousMerged && readableCharacterCount(previousMerged) <= hardMaxChars;
      nextFits = nextMerged && readableCharacterCount(nextMerged) <= hardMaxChars;
      if (previousFits && (!nextFits || readableCharacterCount(previousMerged) <= preferredMaxChars)) {
        result[result.length - 1] = previousMerged;
      } else if (nextFits) {
        result.push(nextMerged);
        i += 1;
      } else {
        result.push(current);
      }
    }
    return result;
  }

  function normalizeTtsSplitMaxChars(value) {
    var maxChars = Math.round(Number(value));
    if (!isFinite(maxChars)) {
      maxChars = 32;
    }
    return Math.max(10, Math.min(60, maxChars));
  }

  function normalizeTtsPauseDuration(value) {
    var seconds = Number(value);
    if (!isFinite(seconds)) {
      seconds = 0.3;
    }
    return Math.round(Math.max(0, Math.min(1, seconds)) * 100) / 100;
  }

  function splitTtsSegments(text, options) {
    var settings = options || {};
    var mode = settings.mode === "chars" ? "chars" : "punctuation";
    var maxChars = normalizeTtsSplitMaxChars(settings.maxChars);
    var minChars = Math.max(1, Math.round(Number(settings.minChars) || 10));
    var hardMaxChars = Math.max(maxChars, Math.round(Number(settings.hardMaxChars) || Math.min(60, maxChars + 16)));
    var sentences = splitTerminalSentences(text);
    var chunks = [];
    var targetMax = mode === "chars" ? maxChars : maxChars;
    var i;
    if (!sentences.length && compactLine(text)) {
      sentences = [compactLine(text)];
    }
    for (i = 0; i < sentences.length; i += 1) {
      chunks = chunks.concat(splitLongSegment(sentences[i], targetMax));
    }
    chunks = mergeShortTtsSegments(chunks, minChars, maxChars, hardMaxChars);
    for (i = 0; i < chunks.length; i += 1) {
      if (readableCharacterCount(chunks[i]) > hardMaxChars) {
        chunks.splice.apply(chunks, [i, 1].concat(splitLongSegmentByWords(chunks[i], hardMaxChars)));
      }
    }
    return chunks.map(compactLine).filter(Boolean);
  }

  function roundedTime(value) {
    return Math.round(Math.max(0, Number(value) || 0) * 1000) / 1000;
  }

  function buildTimedTtsSegments(segments, pauseDuration) {
    var source = Array.isArray(segments) ? segments : [];
    var pause = normalizeTtsPauseDuration(pauseDuration);
    var result = [];
    var cursor = 0;
    var item;
    var duration;
    var timed;
    var i;
    for (i = 0; i < source.length; i += 1) {
      item = source[i] || {};
      duration = roundedTime(item.duration);
      timed = {
        index: i,
        text: compactLine(item.text),
        start: roundedTime(cursor),
        end: roundedTime(cursor + duration),
        duration: duration
      };
      if (item.audioPath) {
        timed.audioPath = item.audioPath;
      }
      if (item.cachePath) {
        timed.cachePath = item.cachePath;
      }
      result.push(timed);
      cursor += duration;
      if (i < source.length - 1) {
        cursor += pause;
      }
    }
    return result;
  }

  function srtPad(value, width) {
    var text = String(Math.floor(value));
    while (text.length < width) {
      text = "0" + text;
    }
    return text;
  }

  function formatTtsTimecode(seconds) {
    var totalMs = Math.max(0, Math.round(Number(seconds || 0) * 1000));
    var ms = totalMs % 1000;
    var totalSeconds = Math.floor(totalMs / 1000);
    var second = totalSeconds % 60;
    var totalMinutes = Math.floor(totalSeconds / 60);
    var minute = totalMinutes % 60;
    var hour = Math.floor(totalMinutes / 60);
    return srtPad(hour, 2) + ":" + srtPad(minute, 2) + ":" + srtPad(second, 2) + "," + srtPad(ms, 3);
  }

  function buildTtsSrt(segments) {
    var source = Array.isArray(segments) ? segments : [];
    var lines = [];
    var item;
    var i;
    for (i = 0; i < source.length; i += 1) {
      item = source[i] || {};
      lines.push(String(i + 1));
      lines.push(formatTtsTimecode(item.start) + " --> " + formatTtsTimecode(item.end));
      lines.push(String(item.text || "").replace(/\r\n?/g, "\n").trim());
      lines.push("");
    }
    return lines.join("\r\n");
  }

  function normalizeTtsLanguage(value) {
    var language = compactLine(value).toLowerCase();
    var aliases = { korean: "ko", english: "en", japanese: "ja", multilingual: "na" };
    if (aliases[language]) {
      language = aliases[language];
    }
    if (language === "unknown" || !language) {
      return "na";
    }
    return SUPERTONIC_LANGUAGES.indexOf(language) >= 0 ? language : "ko";
  }

  function normalizeTtsSpeed(value) {
    var speed = Number(value);
    if (!isFinite(speed)) {
      speed = 1;
    }
    return Math.round(Math.max(0.7, Math.min(1.2, speed)) * 100) / 100;
  }

  function normalizeTtsQualitySteps(value) {
    var steps = Math.round(Number(value));
    if (!isFinite(steps)) {
      steps = 8;
    }
    return Math.max(5, Math.min(12, steps));
  }

  return {
    SUPERTONIC_LANGUAGES: SUPERTONIC_LANGUAGES,
    normalizeTtsScript: normalizeTtsScript,
    splitEditableSentences: splitEditableSentences,
    joinEditableSentences: joinEditableSentences,
    readableCharacterCount: readableCharacterCount,
    countTtsWords: countTtsWords,
    splitTtsSegments: splitTtsSegments,
    normalizeTtsSplitMaxChars: normalizeTtsSplitMaxChars,
    normalizeTtsPauseDuration: normalizeTtsPauseDuration,
    buildTimedTtsSegments: buildTimedTtsSegments,
    formatTtsTimecode: formatTtsTimecode,
    buildTtsSrt: buildTtsSrt,
    normalizeTtsLanguage: normalizeTtsLanguage,
    normalizeTtsSpeed: normalizeTtsSpeed,
    normalizeTtsQualitySteps: normalizeTtsQualitySteps
  };
});
