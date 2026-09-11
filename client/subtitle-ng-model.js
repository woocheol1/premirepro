(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSubtitleNgModel = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var SPLIT_MODES = ["semantic", "sentence", "punctuation", "maxChars"];
  var SENTENCE_PUNCTUATION = [".", "?", "!", "。", "？", "！"];
  var DEFAULT_PUNCTUATION = [".", "?", "!", ",", "。", "？", "！", "，"];
  var DEFAULT_SPLIT_SETTINGS = {
    mode: "semantic",
    maxChars: 42,
    punctuation: DEFAULT_PUNCTUATION.slice(),
    timingStartPadding: 0.1,
    timingEndPadding: 0.2,
    fillGaps: false
  };
  var MIN_MAX_CHARS = 8;
  var MAX_MAX_CHARS = 120;
  var SUBTITLE_MIN_DURATION_SECONDS = 0.2;
  var SUBTITLE_MAX_DURATION_SECONDS = 30;
  var SUBTITLE_DURATION_FLOAT_EPSILON = 1e-9;
  var KOREAN_NOUN_PARTICLES = ["으로부터", "로부터", "에게서", "한테서", "에서는", "께서는", "으로", "에게", "한테", "께서", "에서", "까지", "부터", "처럼", "보다", "조차", "마저", "이나", "나", "과", "와", "이", "가", "을", "를", "은", "는", "도", "만", "의", "에", "께", "로"];
  var KOREAN_NON_NOUN_TOKENS = [
    "꼭", "매우", "아주", "정말", "너무", "잘", "빨리", "많이", "조금", "거의", "바로", "다시", "이미", "아직", "함께", "더욱", "가장", "서로", "자주", "늘", "항상", "갑자기", "천천히",
    "이", "그", "저", "새", "이번", "현재", "모든", "각", "어느", "무슨", "나", "너", "우리", "저희", "당신", "그녀", "그들", "이것", "그것", "저것", "고유", "새로운", "필요한", "나은", "된", "드린", "보여", "줍니다", "주셔야", "합니다"
  ];
  var KOREAN_NON_NOUN_NOMINAL_STEMS = ["좋아", "싫어", "필요", "가능", "중요", "유명", "고유", "새로", "보여", "주"];
  var KOREAN_NOMINAL_HADA_ENDINGS = ["합니다", "했습니다", "하였다", "했다", "한다", "하고", "하며", "하면서", "해서", "해요", "해"];

  function trimText(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function has(list, value) {
    return list.indexOf(value) >= 0;
  }

  function normalizeSubtitleSplitSettings(settings) {
    var source = settings && typeof settings === "object" ? settings : {};
    var mode = has(SPLIT_MODES, source.mode) ? source.mode : DEFAULT_SPLIT_SETTINGS.mode;
    var maxChars = Number(source.maxChars);
    var punctuation = Array.isArray(source.punctuation) ? source.punctuation : DEFAULT_SPLIT_SETTINGS.punctuation;
    var timingStartPadding = Number(source.timingStartPadding);
    var timingEndPadding = Number(source.timingEndPadding);
    var fillGaps = source.fillGaps === true;
    var cleaned = [];
    var i;
    var char;
    if (!isFinite(maxChars) || maxChars < MIN_MAX_CHARS || maxChars > MAX_MAX_CHARS) {
      maxChars = DEFAULT_SPLIT_SETTINGS.maxChars;
    }
    for (i = 0; i < punctuation.length; i += 1) {
      char = String(punctuation[i] || "");
      if (has(DEFAULT_PUNCTUATION, char) && !has(cleaned, char)) {
        cleaned.push(char);
      }
    }
    if (!cleaned.length) {
      cleaned = DEFAULT_SPLIT_SETTINGS.punctuation.slice();
    }
    if (!isFinite(timingStartPadding) || timingStartPadding < 0 || timingStartPadding > 1) {
      timingStartPadding = DEFAULT_SPLIT_SETTINGS.timingStartPadding;
    }
    if (!isFinite(timingEndPadding) || timingEndPadding < 0 || timingEndPadding > 1) {
      timingEndPadding = DEFAULT_SPLIT_SETTINGS.timingEndPadding;
    }
    return {
      mode: mode,
      maxChars: Math.round(maxChars),
      punctuation: cleaned,
      timingStartPadding: Math.round(timingStartPadding * 1000) / 1000,
      timingEndPadding: Math.round(timingEndPadding * 1000) / 1000,
      fillGaps: fillGaps
    };
  }

  function srtTimeToSeconds(value) {
    var match = String(value || "").match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
    if (!match) {
      return 0;
    }
    return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
  }

  function pad2(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function pad3(value) {
    if (value < 10) {
      return "00" + value;
    }
    if (value < 100) {
      return "0" + value;
    }
    return String(value);
  }

  function secondsToSrtTime(value) {
    var totalMs = Math.max(0, Math.round(Number(value || 0) * 1000));
    var hours = Math.floor(totalMs / 3600000);
    var minutes = Math.floor((totalMs % 3600000) / 60000);
    var seconds = Math.floor((totalMs % 60000) / 1000);
    var ms = totalMs % 1000;
    return pad2(hours) + ":" + pad2(minutes) + ":" + pad2(seconds) + "," + pad3(ms);
  }

  function parseSrtEntries(text) {
    var blocks = String(text || "").replace(/\r\n/g, "\n").split(/\n\s*\n/);
    var entries = [];
    var i;
    var lines;
    var timeLineIndex;
    var match;
    var body;
    for (i = 0; i < blocks.length; i += 1) {
      lines = blocks[i].split("\n").filter(function (line) {
        return trimText(line);
      });
      if (lines.length < 2) {
        continue;
      }
      timeLineIndex = lines[0].indexOf("-->") >= 0 ? 0 : 1;
      match = String(lines[timeLineIndex] || "").match(/(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/);
      if (!match) {
        continue;
      }
      body = lines.slice(timeLineIndex + 1).join(" ");
      entries.push({
        index: entries.length + 1,
        start: srtTimeToSeconds(match[1]),
        end: srtTimeToSeconds(match[2]),
        text: trimText(body)
      });
    }
    return entries;
  }

  function escapeRegexChar(char) {
    return String(char).replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  }

  function splitByPunctuation(text, punctuation) {
    var value = trimText(text);
    var chars = punctuation && punctuation.length ? punctuation : DEFAULT_PUNCTUATION;
    var charClass = chars.map(escapeRegexChar).join("");
    var pattern = new RegExp("[^" + charClass + "]+[" + charClass + "]?|[" + charClass + "]+", "g");
    var matches = value.match(pattern) || [value];
    var chunks = [];
    var i;
    for (i = 0; i < matches.length; i += 1) {
      if (trimText(matches[i])) {
        chunks.push(trimText(matches[i]));
      }
    }
    return chunks.length ? chunks : (value ? [value] : []);
  }

  function splitByMaxChars(text, maxChars) {
    var limit = Math.max(MIN_MAX_CHARS, Math.min(MAX_MAX_CHARS, Number(maxChars) || DEFAULT_SPLIT_SETTINGS.maxChars));
    var words = trimText(text).split(/\s+/).filter(Boolean);
    var chunks = [];
    var current = "";
    var i;
    var word;
    for (i = 0; i < words.length; i += 1) {
      word = words[i];
      if (word.length > limit) {
        if (current) {
          chunks.push(current);
          current = "";
        }
        while (word.length > limit) {
          chunks.push(word.slice(0, limit));
          word = word.slice(limit);
        }
        current = word;
      } else if (!current) {
        current = word;
      } else if ((current + " " + word).length <= limit) {
        current += " " + word;
      } else {
        chunks.push(current);
        current = word;
      }
    }
    if (current) {
      chunks.push(current);
    }
    return chunks;
  }

  function partLength(parts) {
    return trimText((parts || []).join(" ").replace(/\s+/g, " ")).length;
  }

  function splitLongToken(token, maxChars) {
    var value = trimText(token);
    var limit = Math.max(MIN_MAX_CHARS, Math.min(MAX_MAX_CHARS, Number(maxChars) || DEFAULT_SPLIT_SETTINGS.maxChars));
    var chunks = [];
    while (value.length > limit) {
      chunks.push(value.slice(0, limit));
      value = value.slice(limit);
    }
    if (value) {
      chunks.push(value);
    }
    return chunks;
  }

  function isSemanticBreakText(text) {
    var value = trimText(text);
    if (!value) {
      return false;
    }
    if (/[.?!,;:。？！、，；：]$/.test(value)) {
      return true;
    }
    if (/(고|며|면서|지만|는데|니까|라서|해서|다면|도록)$/.test(value)) {
      return true;
    }
    return false;
  }

  function pushSemanticTextChunk(chunks, parts) {
    var text = trimText((parts || []).join(" ").replace(/\s+/g, " "));
    if (text) {
      chunks.push(text);
    }
  }

  function splitBySemantic(text, maxChars) {
    var value = trimText(text);
    var limit = Math.max(MIN_MAX_CHARS, Math.min(MAX_MAX_CHARS, Number(maxChars) || DEFAULT_SPLIT_SETTINGS.maxChars));
    var tokens = value.split(/\s+/).filter(Boolean);
    var chunks = [];
    var current = [];
    var breakIndex = -1;
    var token;
    var nextLength;
    var remainder;
    var pieces;
    var i;
    var j;
    if (!value) {
      return [];
    }
    if (!tokens.length) {
      return splitLongToken(value, limit);
    }
    for (i = 0; i < tokens.length; i += 1) {
      token = tokens[i];
      if (token.length > limit) {
        if (current.length) {
          pushSemanticTextChunk(chunks, current);
          current = [];
          breakIndex = -1;
        }
        pieces = splitLongToken(token, limit);
        for (j = 0; j < pieces.length; j += 1) {
          chunks.push(pieces[j]);
        }
        continue;
      }
      nextLength = partLength(current.concat([token]));
      if (current.length && nextLength > limit) {
        if (breakIndex >= 0 && breakIndex < current.length - 1) {
          pushSemanticTextChunk(chunks, current.slice(0, breakIndex + 1));
          remainder = current.slice(breakIndex + 1);
          current = remainder;
          breakIndex = -1;
          for (j = 0; j < current.length; j += 1) {
            if (isSemanticBreakText(current[j])) {
              breakIndex = j;
            }
          }
          if (current.length && partLength(current.concat([token])) > limit) {
            pushSemanticTextChunk(chunks, current);
            current = [];
            breakIndex = -1;
          }
        } else {
          pushSemanticTextChunk(chunks, current);
          current = [];
          breakIndex = -1;
        }
      }
      current.push(token);
      if (isSemanticBreakText(token)) {
        breakIndex = current.length - 1;
      }
    }
    if (current.length) {
      pushSemanticTextChunk(chunks, current);
    }
    return chunks.length ? chunks : splitByMaxChars(value, limit);
  }

  function wordText(word) {
    if (!word || typeof word !== "object") {
      return "";
    }
    return trimText(word.word !== undefined ? word.word : word.text);
  }

  function normalizedWord(word) {
    var text = wordText(word);
    var start = Number(word && word.start !== undefined ? word.start : NaN);
    var end = Number(word && word.end !== undefined ? word.end : NaN);
    if (!text) {
      return null;
    }
    start = isFinite(start) ? Number(start.toFixed(3)) : null;
    end = isFinite(end) ? Number(end.toFixed(3)) : null;
    if (start !== null && end !== null && end <= start) {
      start = null;
      end = null;
    }
    return {
      text: text,
      start: start,
      end: end
    };
  }

  function rawWordList(words) {
    var result = [];
    var item;
    var i;
    if (!Array.isArray(words)) {
      return result;
    }
    for (i = 0; i < words.length; i += 1) {
      item = normalizedWord(words[i]);
      if (item) {
        result.push(item);
      }
    }
    return result;
  }

  function compactWordText(value) {
    return trimText(value).replace(/\s+/g, "");
  }

  function endpointWeight(pointIndex, words) {
    var wordIndex;
    if (pointIndex < 0 || pointIndex >= words.length * 2 || pointIndex % 2 === 0) {
      return 0;
    }
    wordIndex = Math.floor(pointIndex / 2);
    return Math.max(1, words[wordIndex].text.length);
  }

  function resolveWordTimes(words, bounds) {
    var lower = Number(bounds && bounds.start);
    var upper = Number(bounds && bounds.end);
    var points = [];
    var result = [];
    var lastAnchor;
    var leftIndex;
    var leftTime;
    var rightIndex;
    var rightTime;
    var totalWeight;
    var cumulativeWeight;
    var weight;
    var duration;
    var minDuration;
    var latestStart;
    var latestEnd;
    var previousEnd;
    var start;
    var end;
    var i;
    var j;
    if (!isFinite(lower)) {
      lower = 0;
    }
    if (!isFinite(upper) || upper <= lower) {
      upper = lower + 0.001;
    }
    for (i = 0; i < words.length; i += 1) {
      points.push(words[i].start === null ? null : Math.max(lower, Math.min(upper, words[i].start)));
      points.push(words[i].end === null ? null : Math.max(lower, Math.min(upper, words[i].end)));
    }
    lastAnchor = lower;
    for (i = 0; i < points.length; i += 1) {
      if (points[i] !== null) {
        if (points[i] < lastAnchor) {
          points[i] = null;
        } else {
          lastAnchor = points[i];
        }
      }
    }
    leftIndex = -1;
    leftTime = lower;
    for (rightIndex = 0; rightIndex <= points.length; rightIndex += 1) {
      rightTime = rightIndex === points.length ? upper : points[rightIndex];
      if (rightTime === null) {
        continue;
      }
      totalWeight = 0;
      for (j = leftIndex + 1; j <= rightIndex; j += 1) {
        totalWeight += endpointWeight(j, words);
      }
      cumulativeWeight = 0;
      for (j = leftIndex + 1; j < rightIndex; j += 1) {
        weight = endpointWeight(j, words);
        cumulativeWeight += totalWeight > 0 ? weight : 1;
        points[j] = leftTime + (rightTime - leftTime) * (
          cumulativeWeight / (totalWeight > 0 ? totalWeight : rightIndex - leftIndex)
        );
      }
      leftIndex = rightIndex;
      leftTime = rightTime;
    }
    duration = upper - lower;
    minDuration = Math.min(0.001, duration / Math.max(1, words.length));
    previousEnd = lower;
    for (i = 0; i < words.length; i += 1) {
      latestStart = upper - minDuration * (words.length - i);
      latestEnd = upper - minDuration * (words.length - i - 1);
      start = Math.max(lower, previousEnd, Number(points[i * 2]));
      start = Math.min(start, latestStart);
      end = Math.max(start + minDuration, Number(points[i * 2 + 1]));
      end = Math.min(end, latestEnd);
      result.push({
        text: words[i].text,
        start: Number(start.toFixed(3)),
        end: Number(end.toFixed(3))
      });
      previousEnd = end;
    }
    return result;
  }

  function alignWordLayout(words, sourceText) {
    var source = trimText(sourceText);
    var positions = [];
    var cursor = 0;
    var position;
    var i;
    if (!source || compactWordText(source) !== compactWordText(words.map(function (word) {
      return word.text;
    }).join(""))) {
      return !source;
    }
    for (i = 0; i < words.length; i += 1) {
      position = source.indexOf(words[i].text, cursor);
      if (position < 0) {
        return false;
      }
      positions.push({
        start: position,
        end: position + words[i].text.length
      });
      cursor = position + words[i].text.length;
    }
    for (i = 0; i < words.length; i += 1) {
      words[i].layout = true;
      words[i].before = i === 0 ? source.slice(0, positions[i].start) : "";
      words[i].after = source.slice(
        positions[i].end,
        i < words.length - 1 ? positions[i + 1].start : source.length
      );
    }
    return true;
  }

  function normalizeWordList(words, bounds, sourceText) {
    var raw = rawWordList(words);
    var resolved;
    if (!raw.length) {
      return [];
    }
    resolved = resolveWordTimes(raw, bounds);
    if (!alignWordLayout(resolved, sourceText)) {
      return [];
    }
    return resolved;
  }

  function composeWordText(words) {
    var parts = [];
    var usesLayout = words && words.length;
    var i;
    for (i = 0; i < (words || []).length; i += 1) {
      if (words[i] && words[i].text) {
        usesLayout = usesLayout && words[i].layout === true;
        parts.push(words[i]);
      }
    }
    if (usesLayout) {
      return trimText(parts.map(function (word, index) {
        return (index === 0 ? word.before || "" : "") + word.text + (word.after || "");
      }).join(""));
    }
    return trimText(parts.map(function (word) {
      return word.text;
    }).join(" ").replace(/\s+/g, " "));
  }

  function wordEndsWithPunctuation(word, punctuation) {
    var text = word && word.text ? trimText(word.text + (word.after || "")) : "";
    var chars = punctuation && punctuation.length ? punctuation : DEFAULT_PUNCTUATION;
    var i;
    for (i = 0; i < chars.length; i += 1) {
      if (chars[i] && text.slice(-String(chars[i]).length) === String(chars[i])) {
        return true;
      }
    }
    return false;
  }

  function isPunctuationOnlyText(text) {
    return /^[.?!,;:。？！、，；：…]+$/.test(trimText(text));
  }

  function mergePunctuationWords(words) {
    var result = [];
    var previous;
    var word;
    var i;
    for (i = 0; i < (words || []).length; i += 1) {
      word = Object.assign({}, words[i]);
      if (result.length && isPunctuationOnlyText(word.text)) {
        previous = result[result.length - 1];
        previous.text += (previous.layout ? previous.after || "" : "") + word.text;
        previous.end = word.end;
        if (previous.layout && word.layout) {
          previous.after = word.after || "";
        }
      } else {
        result.push(word);
      }
    }
    return result;
  }

  function wordListLength(words) {
    return composeWordText(words).length;
  }

  function splitLongTimedWord(word, maxChars) {
    var value = word && word.text ? word.text : "";
    var limit = Math.max(MIN_MAX_CHARS, Math.min(MAX_MAX_CHARS, Number(maxChars) || DEFAULT_SPLIT_SETTINGS.maxChars));
    var duration = Math.max(0.001, Number(word.end || 0) - Number(word.start || 0));
    var result = [];
    var offset = 0;
    var part;
    var take;
    var remainder;
    var start;
    var end;
    if (value.length <= limit) {
      return [word];
    }
    while (offset < value.length) {
      take = Math.min(limit, value.length - offset);
      remainder = value.slice(offset + take);
      if (remainder && isPunctuationOnlyText(remainder) && take > 1) {
        take -= Math.min(remainder.length, take - 1);
      }
      part = value.slice(offset, offset + take);
      start = Number((word.start + duration * (offset / value.length)).toFixed(3));
      end = Number((word.start + duration * ((offset + part.length) / value.length)).toFixed(3));
      result.push(Object.assign({
        text: part,
        start: start,
        end: Math.max(start + 0.001, end)
      }, word.layout ? {
        layout: true,
        before: offset === 0 ? word.before || "" : "",
        after: offset + take >= value.length ? word.after || "" : ""
      } : {}));
      offset += take;
    }
    return result;
  }

  function expandLongTimedWords(words, maxChars) {
    var result = [];
    var pieces;
    var i;
    var j;
    for (i = 0; i < (words || []).length; i += 1) {
      pieces = splitLongTimedWord(words[i], maxChars);
      for (j = 0; j < pieces.length; j += 1) {
        result.push(pieces[j]);
      }
    }
    return result;
  }

  function entryFromWordChunk(sourceEntry, words, index) {
    var first = words && words.length ? words[0] : null;
    var last = words && words.length ? words[words.length - 1] : null;
    var parentStart = Number(sourceEntry.start || 0);
    var parentEnd = Number(sourceEntry.end || parentStart + 0.001);
    var start = first ? first.start : parentStart;
    var end = last ? last.end : parentEnd;
    if (!isFinite(parentStart)) {
      parentStart = 0;
    }
    if (!isFinite(parentEnd) || parentEnd <= parentStart) {
      parentEnd = parentStart + 0.001;
    }
    start = Math.max(parentStart, Math.min(parentEnd, start));
    end = Math.max(start + 0.001, Math.min(parentEnd, end));
    return {
      index: index || 1,
      sourceIndex: sourceEntry.sourceIndex || sourceEntry.index,
      start: Number(start.toFixed(3)),
      end: Number(Math.max(start + 0.001, end).toFixed(3)),
      text: composeWordText(words) || trimText(sourceEntry.text)
    };
  }

  function semanticWordChunksForEntry(entry, words, settings) {
    var normalized = normalizeSubtitleSplitSettings(settings);
    var limit = normalized.maxChars;
    var sourceWords = expandLongTimedWords(mergePunctuationWords(words), limit);
    var chunks = [];
    var current = [];
    var breakIndex = -1;
    var nextLength;
    var word;
    var remainder;
    var i;
    var j;
    for (i = 0; i < sourceWords.length; i += 1) {
      word = sourceWords[i];
      nextLength = wordListLength(current.concat([word]));
      if (current.length && nextLength > limit) {
        if (breakIndex >= 0 && breakIndex < current.length - 1) {
          chunks.push(entryFromWordChunk(entry, current.slice(0, breakIndex + 1), chunks.length + 1));
          remainder = current.slice(breakIndex + 1);
          current = remainder;
          breakIndex = -1;
          for (j = 0; j < current.length; j += 1) {
            if (isSemanticBreakText(current[j].text)) {
              breakIndex = j;
            }
          }
          if (current.length && wordListLength(current.concat([word])) > limit) {
            chunks.push(entryFromWordChunk(entry, current, chunks.length + 1));
            current = [];
            breakIndex = -1;
          }
        } else {
          chunks.push(entryFromWordChunk(entry, current, chunks.length + 1));
          current = [];
          breakIndex = -1;
        }
      }
      current.push(word);
      if (isSemanticBreakText(word.text)) {
        breakIndex = current.length - 1;
      }
    }
    if (current.length) {
      chunks.push(entryFromWordChunk(entry, current, chunks.length + 1));
    }
    return chunks.length ? chunks : [entryFromWordChunk(entry, sourceWords, 1)];
  }

  function appendTimedWordGroup(chunks, entry, words, settings) {
    var parts;
    var i;
    if (!words.length) {
      return;
    }
    parts = wordListLength(words) > settings.maxChars
      ? semanticWordChunksForEntry(entry, words, settings)
      : [entryFromWordChunk(entry, words, 1)];
    for (i = 0; i < parts.length; i += 1) {
      parts[i].index = chunks.length + 1;
      chunks.push(parts[i]);
    }
  }

  function normalizeCaptionTimingSequence(entries, sourceEntry) {
    var lower = Number(sourceEntry && sourceEntry.start);
    var upper = Number(sourceEntry && sourceEntry.end);
    var duration;
    var minDuration;
    var previousEnd;
    var latestStart;
    var latestEnd;
    var start;
    var end;
    var i;
    if (!isFinite(lower)) {
      lower = 0;
    }
    if (!isFinite(upper) || upper <= lower) {
      upper = lower + 0.001;
    }
    duration = upper - lower;
    minDuration = Math.min(0.001, duration / Math.max(1, entries.length));
    previousEnd = lower;
    for (i = 0; i < entries.length; i += 1) {
      latestStart = upper - minDuration * (entries.length - i);
      latestEnd = upper - minDuration * (entries.length - i - 1);
      start = Math.max(lower, previousEnd, Number(entries[i].start));
      start = Math.min(start, latestStart);
      end = Math.max(start + minDuration, Number(entries[i].end));
      end = Math.min(end, latestEnd);
      entries[i].start = Number(start.toFixed(3));
      entries[i].end = Number(end.toFixed(3));
      previousEnd = end;
    }
    return entries;
  }

  function timedWordChunksForEntry(entry, settings) {
    var words = normalizeWordList(entry && entry.words, entry, entry && entry.text);
    var normalized = normalizeSubtitleSplitSettings(settings);
    var punctuation = normalized.mode === "sentence" ? SENTENCE_PUNCTUATION : normalized.punctuation;
    var chunks = [];
    var current = [];
    var word;
    var i;
    if (!words.length) {
      return timedChunksForEntry(entry, settings);
    }
    if (normalized.mode === "semantic" || normalized.mode === "maxChars") {
      return normalizeCaptionTimingSequence(
        semanticWordChunksForEntry(entry, words, normalized),
        entry
      );
    }
    for (i = 0; i < words.length; i += 1) {
      word = words[i];
      current.push(word);
      if ((normalized.mode === "sentence" || normalized.mode === "punctuation") && wordEndsWithPunctuation(word, punctuation)) {
        appendTimedWordGroup(chunks, entry, current, normalized);
        current = [];
      }
    }
    if (current.length) {
      appendTimedWordGroup(chunks, entry, current, normalized);
    }
    return normalizeCaptionTimingSequence(
      chunks.length ? chunks : [entryFromWordChunk(entry, words, 1)],
      entry
    );
  }

  function splitEntryText(text, settings) {
    var normalized = normalizeSubtitleSplitSettings(settings);
    var chunks;
    if (normalized.mode === "semantic") {
      chunks = splitBySemantic(text, normalized.maxChars);
    } else if (normalized.mode === "sentence") {
      chunks = splitByPunctuation(text, SENTENCE_PUNCTUATION);
    } else if (normalized.mode === "punctuation") {
      chunks = splitByPunctuation(text, normalized.punctuation);
    } else {
      chunks = splitBySemantic(text, normalized.maxChars);
    }
    chunks = chunks.filter(Boolean);
    if (normalized.mode === "sentence" || normalized.mode === "punctuation") {
      chunks = chunks.reduce(function (result, chunk) {
        if (chunk.length > normalized.maxChars) {
          return result.concat(splitBySemantic(chunk, normalized.maxChars));
        }
        result.push(chunk);
        return result;
      }, []);
    }
    return chunks.length ? chunks : [trimText(text)];
  }

  function timedChunksForEntry(entry, settings) {
    var chunks = splitEntryText(entry.text, settings);
    var totalChars = chunks.reduce(function (sum, chunk) {
      return sum + Math.max(1, chunk.length);
    }, 0);
    var duration = Math.max(0.001, Number(entry.end || 0) - Number(entry.start || 0));
    var gap = chunks.length > 1 ? 0.001 : 0;
    var usableDuration = Math.max(0.001, duration - gap * (chunks.length - 1));
    var cursor = Number(entry.start || 0);
    var result = [];
    var i;
    var end;
    for (i = 0; i < chunks.length; i += 1) {
      end = i === chunks.length - 1
        ? Number(entry.end || cursor + 0.001)
        : cursor + usableDuration * (Math.max(1, chunks[i].length) / totalChars);
      result.push({
        index: result.length + 1,
        sourceIndex: entry.sourceIndex || entry.index,
        start: Number(cursor.toFixed(3)),
        end: Number(Math.max(cursor + 0.001, end).toFixed(3)),
        text: chunks[i]
      });
      cursor = end + gap;
    }
    return result;
  }

  function reflowSubtitleEntries(entries, settings) {
    var result = [];
    var i;
    var parts;
    var j;
    for (i = 0; i < (entries || []).length; i += 1) {
      parts = entries[i] && entries[i].words && entries[i].words.length
        ? timedWordChunksForEntry(entries[i], settings)
        : timedChunksForEntry(entries[i], settings);
      for (j = 0; j < parts.length; j += 1) {
        parts[j].index = result.length + 1;
        result.push(parts[j]);
      }
    }
    return result;
  }

  function roundedSeconds(value) {
    return Number(Number(value || 0).toFixed(3));
  }

  function numericBound(value, fallback) {
    var parsed = Number(value);
    return isFinite(parsed) ? parsed : fallback;
  }

  function applySubtitleDisplayTiming(entries, settings, bounds) {
    var normalized = normalizeSubtitleSplitSettings(settings);
    var lower = numericBound(bounds && bounds.start, 0);
    var upper = numericBound(bounds && bounds.end, Infinity);
    var result = [];
    var i;
    var entry;
    var rawStart;
    var rawEnd;
    if (!isFinite(upper) || upper <= lower) {
      upper = Infinity;
    }
    for (i = 0; i < (entries || []).length; i += 1) {
      entry = entries[i] || {};
      rawStart = numericBound(entry.start, 0);
      rawEnd = numericBound(entry.end, rawStart + 0.001);
      if (rawEnd <= rawStart) {
        rawEnd = rawStart + 0.001;
      }
      result.push(Object.assign({}, entry, {
        sourceStart: entry.sourceStart !== undefined ? entry.sourceStart : roundedSeconds(rawStart),
        sourceEnd: entry.sourceEnd !== undefined ? entry.sourceEnd : roundedSeconds(rawEnd),
        start: Math.max(lower, roundedSeconds(rawStart - normalized.timingStartPadding)),
        end: Math.min(upper, roundedSeconds(rawEnd + normalized.timingEndPadding))
      }));
    }
    for (i = 1; i < result.length; i += 1) {
      if (result[i].start < result[i - 1].start) {
        result[i].start = roundedSeconds(result[i - 1].start + 0.001);
      }
    }
    for (i = 0; i < result.length; i += 1) {
      if (i < result.length - 1 && result[i].end > result[i + 1].start) {
        result[i].end = result[i + 1].start;
      }
      if (result[i].end <= result[i].start) {
        result[i].end = Math.min(upper, roundedSeconds(result[i].start + 0.001));
      }
      result[i].start = roundedSeconds(result[i].start);
      result[i].end = roundedSeconds(result[i].end);
    }
    return applySubtitleGapFill(result, normalized.fillGaps);
  }

  function applySubtitleGapFill(entries, enabled) {
    return (entries || []).map(function (entry, index) {
      var end = entry.gapFillEnd !== undefined ? Number(entry.gapFillEnd) : Number(entry.end);
      var next = entries[index + 1];
      var result = Object.assign({}, entry, {
        end: enabled && next && end < Number(next.start) ? Number(next.start) : end
      });
      if (enabled || entry.gapFillEnd !== undefined) {
        result.gapFillEnd = end;
      }
      return result;
    });
  }

  function parseWhisperxJsonText(text) {
    var data;
    var segments;
    var entries = [];
    var segment;
    var rawWords;
    var words;
    var start;
    var end;
    var i;
    var j;
    try {
      data = typeof text === "string" ? JSON.parse(text || "{}") : text;
    } catch (_) {
      data = {};
    }
    segments = data && Array.isArray(data.segments) ? data.segments : [];
    for (i = 0; i < segments.length; i += 1) {
      segment = segments[i] || {};
      rawWords = rawWordList(segment.words);
      start = Number(segment.start !== undefined ? segment.start : NaN);
      end = Number(segment.end !== undefined ? segment.end : NaN);
      if (!isFinite(start)) {
        start = 0;
        for (j = 0; j < rawWords.length; j += 1) {
          if (rawWords[j].start !== null) {
            start = rawWords[j].start;
            break;
          }
        }
      }
      if (!isFinite(end) || end <= start) {
        end = start + 0.001;
        for (j = rawWords.length - 1; j >= 0; j -= 1) {
          if (rawWords[j].end !== null && rawWords[j].end > start) {
            end = rawWords[j].end;
            break;
          }
        }
      }
      words = normalizeWordList(rawWords, { start: start, end: end }, segment.text);
      entries.push({
        index: entries.length + 1,
        start: Number(start.toFixed(3)),
        end: Number(end.toFixed(3)),
        text: trimText(segment.text || composeWordText(words)),
        words: words
      });
    }
    return entries;
  }

  function reflowWhisperxJsonText(text, settings) {
    var normalized = normalizeSubtitleSplitSettings(settings);
    var sourceEntries = parseWhisperxJsonText(text);
    var entries = reflowSubtitleEntries(sourceEntries, normalized);
    return {
      settings: normalized,
      sourceEntries: sourceEntries,
      entries: entries,
      srt: formatSrtEntries(entries)
    };
  }

  function formatSrtEntries(entries) {
    var lines = [];
    var i;
    var entry;
    for (i = 0; i < (entries || []).length; i += 1) {
      entry = entries[i];
      lines.push(String(i + 1));
      lines.push(secondsToSrtTime(entry.start) + " --> " + secondsToSrtTime(entry.end));
      lines.push(trimText(entry.text));
      lines.push("");
    }
    return lines.join("\n");
  }

  function roundSubtitleTime(value) {
    return Math.round(Number(value || 0) * 1000) / 1000;
  }

  function normalizeSubtitleDurationSeconds(value) {
    var seconds;
    if (value === null || value === undefined || value === "" || typeof value === "boolean") {
      return null;
    }
    seconds = Number(value);
    if (!isFinite(seconds) || seconds < SUBTITLE_MIN_DURATION_SECONDS || seconds > SUBTITLE_MAX_DURATION_SECONDS) {
      return null;
    }
    return roundSubtitleTime(seconds);
  }

  function subtitleDurationNumber(value) {
    if (value === null || value === undefined || value === "" || typeof value === "boolean") {
      return NaN;
    }
    return Number(value);
  }

  function cloneSubtitleDurationEntry(entry) {
    var source = entry;
    var next = {};
    var key;
    var i;
    var word;
    var clonedWord;
    if (!source || typeof source !== "object") {
      return source;
    }
    for (key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) {
        next[key] = source[key];
      }
    }
    if (Array.isArray(source.words)) {
      next.words = [];
      for (i = 0; i < source.words.length; i += 1) {
        word = source.words[i];
        if (word && typeof word === "object") {
          clonedWord = {};
          for (key in word) {
            if (Object.prototype.hasOwnProperty.call(word, key)) {
              clonedWord[key] = word[key];
            }
          }
          next.words.push(clonedWord);
        } else {
          next.words.push(word);
        }
      }
    }
    return next;
  }

  function cloneSubtitleDurationEntries(entries) {
    var source = Array.isArray(entries) ? entries : [];
    return source.map(function (entry) {
      return cloneSubtitleDurationEntry(entry);
    });
  }

  function subtitleDurationFailure(entries, code, error) {
    return {
      ok: false,
      code: code,
      error: error,
      entries: cloneSubtitleDurationEntries(entries)
    };
  }

  function subtitleDurationError(code) {
    if (code === "INVALID_DURATION") {
      return "Subtitle duration must be between 0.2 and 30 seconds.";
    }
    if (code === "INVALID_INDEX") {
      return "Subtitle entry index is invalid.";
    }
    if (code === "EMPTY_ENTRIES") {
      return "At least one subtitle entry is required.";
    }
    if (code === "INSUFFICIENT_SLOT") {
      return "Requested duration does not fit the available subtitle slot.";
    }
    return "Subtitle timing bounds are invalid.";
  }

  function normalizeSubtitleDurationBounds(bounds) {
    var start;
    var end;
    if (!bounds || typeof bounds !== "object" || Array.isArray(bounds)) {
      return null;
    }
    start = subtitleDurationNumber(bounds.start);
    end = subtitleDurationNumber(bounds.end);
    if (!isFinite(start) || start < 0 || (!isFinite(end) && end !== Infinity) || end <= start) {
      return null;
    }
    return {
      start: start,
      end: end
    };
  }

  function validateSubtitleDurationEntries(entries, bounds) {
    var previousStart = -Infinity;
    var previousEnd = -Infinity;
    var maxEnd = -Infinity;
    var entry;
    var start;
    var end;
    var i;
    if (!Array.isArray(entries) || !entries.length) {
      return { code: "EMPTY_ENTRIES" };
    }
    for (i = 0; i < entries.length; i += 1) {
      entry = entries[i];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return { code: "INVALID_BOUNDS" };
      }
      start = subtitleDurationNumber(entry.start);
      end = subtitleDurationNumber(entry.end);
      if (!isFinite(start) || !isFinite(end) || start < 0 || end <= start) {
        return { code: "INVALID_BOUNDS" };
      }
      if (start < bounds.start || start > bounds.end) {
        return { code: "INVALID_BOUNDS" };
      }
      if (i > 0 && (start <= previousStart || previousEnd > start)) {
        return { code: "INVALID_BOUNDS" };
      }
      previousStart = start;
      previousEnd = end;
      maxEnd = Math.max(maxEnd, end);
    }
    return {
      maxEnd: maxEnd
    };
  }

  function subtitleDurationWordsFit(entry, captionStart, newEnd) {
    var words;
    var word;
    var start;
    var end;
    var i;
    if (!Object.prototype.hasOwnProperty.call(entry, "words")) {
      return true;
    }
    words = entry.words;
    if (!Array.isArray(words)) {
      return false;
    }
    for (i = 0; i < words.length; i += 1) {
      word = words[i];
      start = subtitleDurationNumber(word && word.start);
      end = subtitleDurationNumber(word && word.end);
      if (!word || typeof word !== "object" || !isFinite(start) || !isFinite(end) || end <= start ||
          start < captionStart || end < captionStart || start > newEnd || end > newEnd) {
        return false;
      }
    }
    return true;
  }

  function roundedSubtitleDurationEnd(value, cap) {
    var result = roundSubtitleTime(value);
    if (isFinite(cap) && result > cap) {
      result = Math.floor(cap * 1000) / 1000;
    }
    return result;
  }

  function planSubtitleDurationEnds(entries, indexes, requestedSeconds, bounds, maxEnd) {
    var effectiveEnd = isFinite(bounds.end) ? bounds.end : maxEnd;
    var plans = [];
    var index;
    var entry;
    var start;
    var requestedEnd;
    var nextStart;
    var cap;
    var actualEnd;
    var i;
    for (i = 0; i < indexes.length; i += 1) {
      index = indexes[i];
      entry = entries[index];
      start = subtitleDurationNumber(entry.start);
      requestedEnd = start + requestedSeconds;
      nextStart = index < entries.length - 1 ? subtitleDurationNumber(entries[index + 1].start) : Infinity;
      cap = Math.min(nextStart, effectiveEnd);
      actualEnd = roundedSubtitleDurationEnd(Math.min(requestedEnd, cap), cap);
      if (!isFinite(actualEnd) || actualEnd - start < SUBTITLE_MIN_DURATION_SECONDS - SUBTITLE_DURATION_FLOAT_EPSILON) {
        return {
          code: "INSUFFICIENT_SLOT"
        };
      }
      plans.push({
        index: index,
        start: start,
        requestedEnd: requestedEnd,
        end: actualEnd,
        clamped: actualEnd < requestedEnd - SUBTITLE_DURATION_FLOAT_EPSILON
      });
    }
    return {
      plans: plans
    };
  }

  function applySubtitleDurationEntries(entries, indexes, seconds, bounds) {
    var requestedSeconds;
    var normalizedBounds;
    var validation;
    var plan;
    var resultEntries;
    var entry;
    var i;
    var clampedCount = 0;
    requestedSeconds = normalizeSubtitleDurationSeconds(seconds);
    if (requestedSeconds === null) {
      return subtitleDurationFailure(entries, "INVALID_DURATION", subtitleDurationError("INVALID_DURATION"));
    }
    normalizedBounds = normalizeSubtitleDurationBounds(bounds);
    if (!normalizedBounds) {
      return subtitleDurationFailure(entries, "INVALID_BOUNDS", subtitleDurationError("INVALID_BOUNDS"));
    }
    validation = validateSubtitleDurationEntries(entries, normalizedBounds);
    if (validation.code) {
      return subtitleDurationFailure(entries, validation.code, subtitleDurationError(validation.code));
    }
    plan = planSubtitleDurationEnds(entries, indexes, requestedSeconds, normalizedBounds, validation.maxEnd);
    if (plan.code) {
      return subtitleDurationFailure(entries, plan.code, subtitleDurationError(plan.code));
    }
    resultEntries = cloneSubtitleDurationEntries(entries);
    for (i = 0; i < plan.plans.length; i += 1) {
      entry = resultEntries[plan.plans[i].index];
      entry.end = plan.plans[i].end;
      if (entry.gapFillEnd !== undefined) { entry.gapFillEnd = entry.end; }
      if (!subtitleDurationWordsFit(entries[plan.plans[i].index], plan.plans[i].start, plan.plans[i].end)) {
        delete entry.words;
      }
      if (plan.plans[i].clamped) {
        clampedCount += 1;
      }
    }
    return {
      ok: true,
      entries: resultEntries,
      requestedSeconds: requestedSeconds,
      appliedCount: plan.plans.length,
      clampedCount: clampedCount
    };
  }

  function setSubtitleEntryDuration(entries, index, seconds, bounds) {
    var source = Array.isArray(entries) ? entries : [];
    var numericIndex;
    if (!source.length) {
      return subtitleDurationFailure(source, "EMPTY_ENTRIES", subtitleDurationError("EMPTY_ENTRIES"));
    }
    if (index === null || index === undefined || index === "" || typeof index === "boolean") {
      return subtitleDurationFailure(source, "INVALID_INDEX", subtitleDurationError("INVALID_INDEX"));
    }
    numericIndex = Number(index);
    if (!isFinite(numericIndex) || Math.floor(numericIndex) !== numericIndex || numericIndex < 0 || numericIndex >= source.length) {
      return subtitleDurationFailure(source, "INVALID_INDEX", subtitleDurationError("INVALID_INDEX"));
    }
    return applySubtitleDurationEntries(source, [numericIndex], seconds, bounds);
  }

  function setAllSubtitleDurations(entries, seconds, bounds) {
    var source = Array.isArray(entries) ? entries : [];
    var indexes = [];
    var i;
    if (!source.length) {
      return subtitleDurationFailure(source, "EMPTY_ENTRIES", subtitleDurationError("EMPTY_ENTRIES"));
    }
    for (i = 0; i < source.length; i += 1) {
      indexes.push(i);
    }
    return applySubtitleDurationEntries(source, indexes, seconds, bounds);
  }

  function cloneSubtitleEditEntry(entry, index, start, end, text) {
    var source = entry || {};
    var next = {};
    var key;
    for (key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) {
        next[key] = source[key];
      }
    }
    next.index = index;
    next.start = roundSubtitleTime(start);
    next.end = roundSubtitleTime(end);
    next.text = trimText(text);
    if (source.gapFillEnd !== undefined) {
      next.gapFillEnd = Math.min(next.end, Math.max(next.start + 0.001, Number(source.gapFillEnd)));
    }
    if (Array.isArray(source.words) && source.words.length) {
      next.words = rawWordList(source.words);
    } else {
      delete next.words;
    }
    return next;
  }

  function normalizeSubtitleEditEntries(entries) {
    var result = [];
    var i;
    var entry;
    for (i = 0; i < (entries || []).length; i += 1) {
      entry = entries[i] || {};
      result.push(cloneSubtitleEditEntry(entry, result.length + 1, entry.start, entry.end, entry.text));
    }
    return result;
  }

  function subtitleEditFailure(entries, error) {
    return {
      ok: false,
      error: error,
      entries: normalizeSubtitleEditEntries(entries)
    };
  }

  function splitSubtitleEntryAtOffset(entries, index, offset, options) {
    var source = normalizeSubtitleEditEntries(entries);
    var item = source[Number(index) || 0];
    var text;
    var caret;
    var leftText;
    var rightText;
    var start;
    var end;
    var duration;
    var minDuration;
    var ratio;
    var splitTime;
    var result = [];
    var leftEntry;
    var rightEntry;
    var i;
    if (!item) {
      return subtitleEditFailure(source, "분할할 자막을 찾을 수 없습니다.");
    }
    text = String(item.text || "");
    caret = Math.max(0, Math.min(text.length, Math.round(Number(offset) || 0)));
    leftText = trimText(text.slice(0, caret));
    rightText = trimText(text.slice(caret));
    if (!leftText || !rightText) {
      return subtitleEditFailure(source, "자막을 분할하려면 커서 앞뒤에 텍스트가 있어야 합니다.");
    }
    start = Number(item.start);
    end = Number(item.end);
    if (!isFinite(start) || !isFinite(end) || end <= start) {
      return subtitleEditFailure(source, "시간 정보가 없는 자막은 분할할 수 없습니다.");
    }
    minDuration = options && Number(options.minDuration) > 0 ? Number(options.minDuration) : 0.2;
    duration = end - start;
    if (duration <= minDuration * 2) {
      return subtitleEditFailure(source, "자막 길이가 너무 짧아 안전하게 분할할 수 없습니다.");
    }
    ratio = leftText.length / Math.max(1, leftText.length + rightText.length);
    splitTime = start + duration * ratio;
    splitTime = Math.max(start + minDuration, Math.min(end - minDuration, splitTime));
    splitTime = roundSubtitleTime(splitTime);
    for (i = 0; i < source.length; i += 1) {
      if (i === (Number(index) || 0)) {
        leftEntry = cloneSubtitleEditEntry(item, result.length + 1, start, splitTime, leftText);
        delete leftEntry.words;
        if (item.gapFillEnd !== undefined) { leftEntry.gapFillEnd = splitTime; }
        result.push(leftEntry);
        rightEntry = cloneSubtitleEditEntry(item, result.length + 1, splitTime, end, rightText);
        delete rightEntry.words;
        result.push(rightEntry);
      } else {
        result.push(cloneSubtitleEditEntry(source[i], result.length + 1, source[i].start, source[i].end, source[i].text));
      }
    }
    return {
      ok: true,
      entries: result,
      splitTime: splitTime
    };
  }

  function subtitleWordBoundaryTime(entry, wordBoundary, options) {
    var item = entry || {};
    var words = normalizeWordList(item.words, item, item.text);
    var boundary = Math.round(Number(wordBoundary) || 0);
    var start = Number(item.start);
    var end = Number(item.end);
    var minDuration = options && Number(options.minDuration) > 0 ? Number(options.minDuration) : 0.2;
    var leftEnd;
    var rightStart;
    var splitTime;
    if (!isFinite(start) || !isFinite(end) || end <= start || boundary <= 0 || boundary >= words.length) {
      return null;
    }
    leftEnd = Number(words[boundary - 1].end);
    rightStart = Number(words[boundary].start);
    if (!isFinite(leftEnd) || !isFinite(rightStart)) {
      return null;
    }
    splitTime = leftEnd + Math.max(0, rightStart - leftEnd) / 2;
    if (splitTime < start + minDuration || splitTime > end - minDuration) {
      return null;
    }
    return roundSubtitleTime(splitTime);
  }

  function splitSubtitleEntryAtWordBoundary(entries, index, wordBoundary, options) {
    var source = normalizeSubtitleEditEntries(entries);
    var currentIndex = Number(index) || 0;
    var item = source[currentIndex];
    var words;
    var boundary = Math.round(Number(wordBoundary) || 0);
    var splitTime;
    var minDuration;
    var offset;
    var result;
    if (!item) {
      return subtitleEditFailure(source, "분할할 자막을 찾을 수 없습니다.");
    }
    words = normalizeWordList(item.words, item, item.text);
    if (words.length && boundary > 0 && boundary < words.length) {
      offset = composeWordText(words.slice(0, boundary)).length;
      result = splitSubtitleEntryAtOffset(source, currentIndex, offset, options);
      if (!result.ok) {
        return result;
      }
      splitTime = subtitleWordBoundaryTime(item, boundary, options);
      minDuration = options && Number(options.minDuration) > 0 ? Number(options.minDuration) : 0.2;
      if (splitTime !== null && isFinite(splitTime) && splitTime >= Number(item.start) + minDuration && splitTime <= Number(item.end) - minDuration) {
        result.entries[currentIndex].end = roundSubtitleTime(splitTime);
        if (item.gapFillEnd !== undefined) { result.entries[currentIndex].gapFillEnd = roundSubtitleTime(splitTime); }
        result.entries[currentIndex + 1].start = roundSubtitleTime(splitTime);
        result.splitTime = roundSubtitleTime(splitTime);
        result.entries[currentIndex].words = rawWordList(words.slice(0, boundary));
        result.entries[currentIndex + 1].words = rawWordList(words.slice(boundary));
      }
      return result;
    }
    offset = trimText(item.text).split(/\s+/).slice(0, boundary).join(" ").length;
    return splitSubtitleEntryAtOffset(source, currentIndex, offset, options);
  }

  function isCjkSubtitleMergeChar(char) {
    return /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u3040-\u30FF\u3400-\u9FFF]/.test(String(char || ""));
  }

  function isHangulSubtitleMergeChar(char) {
    return /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/.test(String(char || ""));
  }

  function shouldInsertSubtitleMergeSpace(leftText, rightText) {
    var left = String(leftText || "").slice(-1);
    var right = String(rightText || "").charAt(0);
    if (!left || !right) {
      return false;
    }
    if (/^[,.;:!?%)\]}]/.test(right) || /[(\[{]$/.test(left)) {
      return false;
    }
    if (isHangulSubtitleMergeChar(left) || isHangulSubtitleMergeChar(right)) {
      return true;
    }
    if (isCjkSubtitleMergeChar(left) || isCjkSubtitleMergeChar(right)) {
      return false;
    }
    return /[A-Za-z0-9.!?,;:]$/.test(left) && /^[A-Za-z0-9]/.test(right);
  }

  function mergeSubtitlePreviewText(left, right) {
    var leftText = trimText(left);
    var rightText = trimText(right);
    if (!leftText) {
      return rightText;
    }
    if (!rightText) {
      return leftText;
    }
    return leftText + (shouldInsertSubtitleMergeSpace(leftText, rightText) ? " " : "") + rightText;
  }

  function mergeSubtitleEntryWithNext(entries, index) {
    var source = normalizeSubtitleEditEntries(entries);
    var currentIndex = Number(index) || 0;
    var current = source[currentIndex];
    var next = source[currentIndex + 1];
    var mergedText;
    var mergedWords;
    var mergeTime;
    var result = [];
    var i;
    if (!current) {
      return subtitleEditFailure(source, "병합할 자막을 찾을 수 없습니다.");
    }
    if (!next) {
      return subtitleEditFailure(source, "다음 자막이 없어 병합할 수 없습니다.");
    }
    mergedText = mergeSubtitlePreviewText(current.text, next.text);
    mergedWords = rawWordList((current.words || []).concat(next.words || []));
    mergeTime = roundSubtitleTime((Number(current.end) + Number(next.start)) / 2);
    for (i = 0; i < source.length; i += 1) {
      if (i === currentIndex) {
        current = cloneSubtitleEditEntry(current, result.length + 1, current.start, next.end, mergedText);
        if (current.gapFillEnd !== undefined || next.gapFillEnd !== undefined) {
          current.gapFillEnd = next.gapFillEnd !== undefined ? next.gapFillEnd : next.end;
        }
        if (mergedWords.length) {
          current.words = mergedWords;
        }
        result.push(current);
        i += 1;
      } else {
        result.push(cloneSubtitleEditEntry(source[i], result.length + 1, source[i].start, source[i].end, source[i].text));
      }
    }
    return {
      ok: true,
      entries: result,
      mergeTime: mergeTime
    };
  }

  function reflowSrtText(text, settings) {
    var normalized = normalizeSubtitleSplitSettings(settings);
    var sourceEntries = parseSrtEntries(text);
    var entries = reflowSubtitleEntries(sourceEntries, normalized);
    return {
      settings: normalized,
      sourceEntries: sourceEntries,
      entries: entries,
      srt: formatSrtEntries(entries)
    };
  }

  function comparableSpeechText(text) {
    return trimText(String(text || "").toLowerCase().replace(/[^\w가-힣]+/g, " "));
  }

  function speechSimilarity(a, b) {
    var left = comparableSpeechText(a);
    var right = comparableSpeechText(b);
    var shorter;
    if (!left || !right) {
      return 0;
    }
    if (left === right) {
      return 1;
    }
    shorter = left.length < right.length ? left : right;
    if (left.indexOf(shorter) >= 0 || right.indexOf(shorter) >= 0) {
      return shorter.length / Math.max(left.length, right.length);
    }
    return 0;
  }

  var NG_RETRY_PATTERN = /(아니|다시|잠깐|이게 아니라|죄송|정정|실수|잠시만|처음부터|한 번 더)/;
  var NG_FILLER_PATTERN = /(^|[\s,.!?。？！，])(어|음|아|저|그)(?=$|[\s,.!?。？！，])/;

  function entryDuration(entry) {
    return Math.max(0, Number(entry && entry.end || 0) - Number(entry && entry.start || 0));
  }

  function entryGap(left, right) {
    return Number(right && right.start || 0) - Number(left && left.end || 0);
  }

  function hasRetrySignal(text) {
    return NG_RETRY_PATTERN.test(String(text || ""));
  }

  function hasFillerSignal(entry) {
    return NG_FILLER_PATTERN.test(String(entry && entry.text || "")) && entryDuration(entry) < 1.4;
  }

  function cleanSpeechForRepeat(text) {
    return trimText(comparableSpeechText(text)
      .replace(/(아니|다시|잠깐|이게 아니라|죄송|정정|실수|잠시만|처음부터|한 번 더)/g, " ")
      .replace(/(^|[\s,.!?。？！，])(어|음|아|저|그)(?=$|[\s,.!?。？！，])/g, " ")
      .replace(/\s+/g, " "));
  }

  function repeatSpeechSimilarity(a, b) {
    var left = cleanSpeechForRepeat(a);
    var right = cleanSpeechForRepeat(b);
    var shorter;
    var longer;
    if (!left || !right || left.length < 6 || right.length < 6) {
      return 0;
    }
    if (left === right) {
      return 1;
    }
    shorter = left.length < right.length ? left : right;
    longer = left.length < right.length ? right : left;
    if (shorter.length >= 8 && longer.indexOf(shorter) >= 0) {
      return shorter.length / longer.length;
    }
    return speechSimilarity(left, right);
  }

  function entryLooksCutOff(entry) {
    var text = trimText(entry && entry.text);
    var clean = cleanSpeechForRepeat(text);
    if (!clean) {
      return false;
    }
    if (entryDuration(entry) < 1.15) {
      return true;
    }
    return clean.length < 8 && !/[.!?。？！]$/.test(text);
  }

  function repeatContext(entries, currentIndex, nextIndex) {
    var current = entries[currentIndex];
    var previous = entries[currentIndex - 1];
    var item;
    var i;
    var context = {
      retryCurrent: hasRetrySignal(current && current.text),
      retryPrevious: false,
      retryBetween: false,
      fillerBetween: false,
      cutOff: entryLooksCutOff(current)
    };
    if (previous && entryGap(previous, current) >= 0 && entryGap(previous, current) < 1.8 && hasRetrySignal(previous.text)) {
      context.retryPrevious = true;
    }
    for (i = currentIndex + 1; i < nextIndex; i += 1) {
      item = entries[i];
      if (item && hasRetrySignal(item.text)) {
        context.retryBetween = true;
      }
      if (hasFillerSignal(item)) {
        context.fillerBetween = true;
      }
    }
    context.disposable = context.retryCurrent || context.retryPrevious || context.retryBetween || context.fillerBetween || context.cutOff;
    return context;
  }

  function repeatReason(context, gap, similarity) {
    var percent = Math.round(similarity * 100);
    var seconds = Math.round(Math.max(0, gap) * 10) / 10;
    if (context.retryCurrent) {
      return "재시도 신호가 있는 발화가 " + seconds + "초 뒤 정정본과 " + percent + "% 유사함";
    }
    if (context.retryPrevious) {
      return "직전 재시도 신호 뒤 같은 발화가 " + seconds + "초 뒤 반복됨";
    }
    if (context.retryBetween) {
      return "중간 재시도 신호 뒤 같은 발화를 다시 말함";
    }
    if (context.fillerBetween) {
      return "중간 머뭇거림 뒤 같은 발화를 다시 말함";
    }
    return "짧게 끊긴 발화가 " + seconds + "초 뒤 다시 이어짐";
  }

  function repeatScore(context, similarity) {
    var score = 0.64 + Math.min(0.24, similarity * 0.2);
    if (context.retryCurrent || context.retryPrevious || context.retryBetween) {
      score += 0.05;
    }
    if (context.fillerBetween || context.cutOff) {
      score += 0.03;
    }
    return Math.min(0.93, Math.round(score * 100) / 100);
  }

  var NG_KEYWORDS = [
    "다시 할게", "다시 하겠습니다", "다시", "아니", "잠깐", "실수", "처음부터",
    "어", "음", "sorry", "again", "restart", "mistake", "hold on", "wait"
  ];

  function normalizeNgKeywordText(text) {
    return String(text || "").toLowerCase().replace(/[^\w가-힣]+/g, " ").replace(/\s+/g, " ");
  }

  function exactNgTokenPattern(keyword) {
    return new RegExp("(^|\\s)" + String(keyword).replace(/[\\^$.*+?()[\]{}|]/g, "\\$&") + "(?=$|\\s)");
  }

  function ngKeywordInText(text) {
    var normalized = normalizeNgKeywordText(text);
    var keyword;
    var i;
    for (i = 0; i < NG_KEYWORDS.length; i += 1) {
      keyword = NG_KEYWORDS[i];
      if (keyword.length <= 1) {
        if (exactNgTokenPattern(keyword).test(normalized)) {
          return keyword;
        }
      } else if (normalized.indexOf(keyword) >= 0) {
        return keyword;
      }
    }
    return "";
  }

  function severityFromScore(score) {
    var value = Number(score || 0);
    if (value >= 0.78) {
      return "high";
    }
    if (value >= 0.62) {
      return "medium";
    }
    return "low";
  }

  function candidateContextEntry(entry) {
    return {
      index: entry && entry.index !== undefined ? entry.index : 0,
      start: entry && entry.start !== undefined ? entry.start : 0,
      end: entry && entry.end !== undefined ? entry.end : 0,
      text: entry && entry.text ? entry.text : ""
    };
  }

  function candidateContext(entries, centerIndex, direction) {
    var result = [];
    var index = centerIndex + direction;
    while (index >= 0 && index < (entries || []).length && result.length < 3) {
      result.push(candidateContextEntry(entries[index]));
      index += direction;
    }
    if (direction < 0) {
      result.reverse();
    }
    return result;
  }

  function candidateKeyword(entry, type, fallback) {
    var text = entry && entry.text ? entry.text : "";
    var keyword = fallback || "";
    if (!keyword && type === "repeat") {
      keyword = cleanSpeechForRepeat(text) || trimText(text);
    }
    if (!keyword) {
      keyword = ngKeywordInText(text);
    }
    if (!keyword && type) {
      keyword = type;
    }
    return trimText(keyword);
  }

  function detectNgCandidates(entries) {
    var candidates = [];
    var i;
    var current;
    var next;
    var similarity;
    var lookahead;
    var gap;
    var context;
    function add(entry, type, reason, score, keyword, centerIndex) {
      var captionIndex = entry && entry.index !== undefined ? entry.index : (centerIndex + 1);
      var sourceOffset = isFinite(centerIndex) ? centerIndex : Math.max(0, captionIndex - 1);
      var confidence = Math.max(0, Math.min(1, Math.round(Number(score || 0) * 100) / 100));
      candidates.push({
        id: "ng-" + entry.index + "-" + candidates.length,
        sourceIndex: entry.sourceIndex || entry.index,
        captionIndex: captionIndex,
        start: entry.start,
        end: entry.end,
        type: type,
        reason: reason,
        keyword: candidateKeyword(entry, type, keyword),
        score: confidence,
        confidence: confidence,
        severity: severityFromScore(confidence),
        text: entry.text,
        contextBefore: candidateContext(entries, sourceOffset, -1),
        contextAfter: candidateContext(entries, sourceOffset, 1),
        excluded: false
      });
    }
    for (i = 0; i < (entries || []).length; i += 1) {
      current = entries[i];
      next = entries[i + 1];
      if (!current || !trimText(current.text)) {
        continue;
      }
      if (hasRetrySignal(current.text)) {
        add(current, "retry", "재시도 표현(다시/아니/잠깐 등)이 포함됨", 0.78);
      } else if (ngKeywordInText(current.text)) {
        add(current, "retry", "NG 문맥 단어가 포함된 자막입니다.", 0.7, ngKeywordInText(current.text), i);
      } else if (hasFillerSignal(current)) {
        add(current, "filler", "1.4초 미만의 짧은 머뭇거림 표현이 포함됨", 0.58);
      }
      if (entryDuration(current) < 0.9 && next && entryGap(current, next) >= 0 && entryGap(current, next) < 1.6) {
        add(current, "interruption", "0.9초 미만으로 끊긴 뒤 1.6초 안에 다음 발화가 이어짐", 0.62);
      }
      for (lookahead = i + 1; lookahead < (entries || []).length && lookahead <= i + 3; lookahead += 1) {
        next = entries[lookahead];
        gap = entryGap(current, next);
        if (!next || gap >= 4) {
          break;
        }
        if (gap < 0) {
          continue;
        }
        similarity = repeatSpeechSimilarity(current.text, next.text);
        if (similarity >= 0.82) {
          context = repeatContext(entries, i, lookahead);
          if (!context.disposable) {
            continue;
          }
          add(current, "repeat", repeatReason(context, gap, similarity), repeatScore(context, similarity));
          break;
        }
      }
    }
    return candidates;
  }

  function setNgCandidateExcluded(candidates, id, excluded) {
    return (candidates || []).map(function (candidate) {
      var next = {};
      var key;
      for (key in candidate) {
        if (Object.prototype.hasOwnProperty.call(candidate, key)) {
          next[key] = candidate[key];
        }
      }
      if (String(candidate.id) === String(id)) {
        next.excluded = !!excluded;
      }
      return next;
    });
  }

  function ngCandidatesForPayload(candidates) {
    return (candidates || []).filter(function (candidate) {
      return !!candidate.excluded;
    }).map(function (candidate) {
      return {
        id: candidate.id,
        sourceIndex: candidate.sourceIndex,
        start: candidate.start,
        end: candidate.end,
        type: candidate.type,
        reason: candidate.reason,
        text: candidate.text
      };
    });
  }

  function wordListSourceEntries(source) {
    var entries;
    var text;
    if (Array.isArray(source)) {
      entries = source;
    } else if (source && typeof source === "object") {
      if (Array.isArray(source.processedEntries) && source.processedEntries.length) {
        entries = source.processedEntries;
      } else if (Array.isArray(source.sourceEntries) && source.sourceEntries.length) {
        entries = source.sourceEntries;
      } else {
        text = source.processedSrt || source.rawSrtText || "";
      }
    } else {
      text = String(source || "");
    }
    if (!entries && text && text.indexOf("-->") >= 0) {
      entries = parseSrtEntries(text);
    }
    if (entries) {
      return entries;
    }
    return [{ start: 0, text: String(text || "") }];
  }

  function cleanWordToken(token) {
    return trimText(String(token || "")
      .replace(/^[^A-Za-z0-9가-힣]+|[^A-Za-z0-9가-힣]+$/g, "")
      .toLowerCase());
  }

  function stripKoreanNounParticle(token) {
    var suffix;
    var stem;
    var i;
    for (i = 0; i < KOREAN_NOUN_PARTICLES.length; i += 1) {
      suffix = KOREAN_NOUN_PARTICLES[i];
      if (token.length <= suffix.length || token.slice(-suffix.length) !== suffix) {
        continue;
      }
      stem = token.slice(0, -suffix.length);
      if (stem.length >= 2 || (stem.length && (suffix === "으로" || suffix === "로"))) {
        return stem;
      }
    }
    return token;
  }

  function koreanNominalStemFromPredicate(token) {
    var suffix;
    var stem;
    var i;
    for (i = 0; i < KOREAN_NOMINAL_HADA_ENDINGS.length; i += 1) {
      suffix = KOREAN_NOMINAL_HADA_ENDINGS[i];
      if (token.length <= suffix.length + 1 || token.slice(-suffix.length) !== suffix) {
        continue;
      }
      stem = token.slice(0, -suffix.length);
      if (stem.length >= 2 && !has(KOREAN_NON_NOUN_NOMINAL_STEMS, stem)) {
        return stem;
      }
    }
    return "";
  }

  function isKoreanDescriptivePredicate(token) {
    return /(?:나은|좋은|높은|낮은|많은|적은|작은|긴|짧은|빠른|느린|새로운|필요한|중요한|가능한|유명한|고유한|다른|어려운|쉬운|강한|약한|예쁜|아름다운|행복한|불편한)$/.test(token);
  }

  function normalizeSubtitleNounToken(token) {
    var value = cleanWordToken(token);
    var korean;
    var copulaStem;
    if (!value || value === "-->" || /^\d+(?:[.,]\d+)?$/.test(value) || /^\d{2}:\d{2}:\d{2}/.test(value)) {
      return "";
    }
    korean = /[가-힣]/.test(value);
    if (!korean) {
      if (/ly$/.test(value) || /^(very|really|quite|too|also|just|more|most|less|least|well|again|already|still|always|never)$/.test(value)) {
        return "";
      }
      return value;
    }
    if (has(KOREAN_NON_NOUN_TOKENS, value) || isKoreanDescriptivePredicate(value)) {
      return "";
    }
    copulaStem = koreanNominalStemFromPredicate(value);
    if (copulaStem) {
      return copulaStem;
    }
    copulaStem = value.replace(/(?:입니다|이었다|였다|이다)$/, "");
    if (copulaStem.length >= 2 && copulaStem !== value) {
      return stripKoreanNounParticle(copulaStem);
    }
    value = stripKoreanNounParticle(value);
    if (has(KOREAN_NON_NOUN_TOKENS, value) || isKoreanDescriptivePredicate(value)) {
      return "";
    }
    if (/(하게|스럽게|롭게|빠르게|도록|지만|는데|는다|ㄴ다|린다|한다|된다|있다|없다|좋아한다|좋다|쁘다|르다|겁다|답다|스럽다|했다|됐다|한다면|하는|되는|했던|요|한|른|쁜|운|습니다|ㅂ니다|니다)$/.test(value)) {
      return "";
    }
    return value;
  }

  function buildSubtitleWordList(source, query) {
    var entries = wordListSourceEntries(source);
    var counts = {};
    var starts = {};
    var result = [];
    var entry;
    var tokens;
    var token;
    var key;
    var normalizedQuery = normalizeSubtitleNounToken(query) || cleanWordToken(query);
    var i;
    var j;
    for (i = 0; i < entries.length; i += 1) {
      entry = entries[i] || {};
      tokens = String(entry.text || "").split(/\s+/);
      for (j = 0; j < tokens.length; j += 1) {
        token = normalizeSubtitleNounToken(tokens[j]);
        if (!token) {
          continue;
        }
        counts[token] = (counts[token] || 0) + 1;
        if (starts[token] === undefined) {
          starts[token] = Number(entry.start || 0);
        }
      }
    }
    for (key in counts) {
      if (Object.prototype.hasOwnProperty.call(counts, key)) {
        if (normalizedQuery && key.indexOf(normalizedQuery) < 0) {
          continue;
        }
        result.push({ word: key, count: counts[key], start: starts[key] });
      }
    }
    result.sort(function (a, b) {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.word.localeCompare(b.word, "ko", { numeric: true, sensitivity: "base" });
    });
    return result;
  }

  return {
    SPLIT_MODES: SPLIT_MODES,
    DEFAULT_SPLIT_SETTINGS: DEFAULT_SPLIT_SETTINGS,
    DEFAULT_PUNCTUATION: DEFAULT_PUNCTUATION,
    normalizeSubtitleSplitSettings: normalizeSubtitleSplitSettings,
    parseSrtEntries: parseSrtEntries,
    parseWhisperxJsonText: parseWhisperxJsonText,
    formatSrtEntries: formatSrtEntries,
    applySubtitleDisplayTiming: applySubtitleDisplayTiming,
    applySubtitleGapFill: applySubtitleGapFill,
    reflowSubtitleEntries: reflowSubtitleEntries,
    reflowSrtText: reflowSrtText,
    reflowWhisperxJsonText: reflowWhisperxJsonText,
    splitSubtitleEntryAtOffset: splitSubtitleEntryAtOffset,
    subtitleWordBoundaryTime: subtitleWordBoundaryTime,
    splitSubtitleEntryAtWordBoundary: splitSubtitleEntryAtWordBoundary,
    mergeSubtitleEntryWithNext: mergeSubtitleEntryWithNext,
    normalizeSubtitleDurationSeconds: normalizeSubtitleDurationSeconds,
    setSubtitleEntryDuration: setSubtitleEntryDuration,
    setAllSubtitleDurations: setAllSubtitleDurations,
    detectNgCandidates: detectNgCandidates,
    setNgCandidateExcluded: setNgCandidateExcluded,
    ngCandidatesForPayload: ngCandidatesForPayload,
    buildSubtitleWordList: buildSubtitleWordList,
    normalizeSubtitleNounToken: normalizeSubtitleNounToken,
    srtTimeToSeconds: srtTimeToSeconds,
    secondsToSrtTime: secondsToSrtTime
  };
});
