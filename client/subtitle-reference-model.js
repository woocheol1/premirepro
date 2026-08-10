(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentSubtitleReferenceModel = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var REFERENCE_LIMITS = Object.freeze({
    maxCodePoints: 50000,
    maxTokenGap: 64,
    maxDpCells: 65536,
    minAnchorCoverage: 0.35,
    maxAnchorDistance: 8,
    maxContextCodePoints: 2000
  });
  var SHINGLE_SIZE = 3;
  var KEY_SEPARATOR = "\u0001";

  function isFiniteNumber(value) {
    return typeof value === "number" && isFinite(value);
  }

  function codePointRecords(value) {
    var text = String(value || "");
    var records = [];
    var code;
    var first;
    var second;
    var width;
    var index = 0;
    while (index < text.length) {
      first = text.charCodeAt(index);
      second = text.charCodeAt(index + 1);
      width = first >= 0xD800 && first <= 0xDBFF && second >= 0xDC00 && second <= 0xDFFF ? 2 : 1;
      code = width === 2
        ? ((first - 0xD800) * 0x400) + (second - 0xDC00) + 0x10000
        : first;
      records.push({
        text: text.slice(index, index + width),
        code: code,
        offset: records.length
      });
      index += width;
    }
    return records;
  }

  function codePointCount(value) {
    return codePointRecords(value).length;
  }

  function sliceCodePoints(value, maximum) {
    var records = codePointRecords(value);
    var result = "";
    var i;
    for (i = 0; i < records.length && i < maximum; i += 1) {
      result += records[i].text;
    }
    return result;
  }

  function nfc(value) {
    if (value && typeof value.normalize === "function") {
      return value.normalize("NFC");
    }
    return value;
  }

  function normalizeReferenceScript(value) {
    var count;
    var text;
    if (typeof value !== "string") {
      return {
        ok: false,
        text: "",
        codePointCount: 0,
        fallbackReason: "invalid-reference"
      };
    }
    count = codePointCount(value);
    if (count > REFERENCE_LIMITS.maxCodePoints) {
      return {
        ok: false,
        text: "",
        codePointCount: count,
        fallbackReason: "reference-too-long"
      };
    }
    text = value.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    text = nfc(text).replace(/^\s+|\s+$/g, "");
    if (!text) {
      return {
        ok: false,
        text: "",
        codePointCount: count,
        fallbackReason: "empty-reference"
      };
    }
    return {
      ok: true,
      text: text,
      codePointCount: count,
      fallbackReason: ""
    };
  }

  function isHangul(code) {
    return (code >= 0x1100 && code <= 0x11FF)
      || (code >= 0x3130 && code <= 0x318F)
      || (code >= 0xA960 && code <= 0xA97F)
      || (code >= 0xAC00 && code <= 0xD7A3)
      || (code >= 0xD7B0 && code <= 0xD7FF);
  }

  function isCjk(code) {
    return (code >= 0x3040 && code <= 0x30FF)
      || (code >= 0x31F0 && code <= 0x31FF)
      || (code >= 0x3400 && code <= 0x4DBF)
      || (code >= 0x4E00 && code <= 0x9FFF)
      || (code >= 0xF900 && code <= 0xFAFF)
      || (code >= 0xFF66 && code <= 0xFF9D)
      || (code >= 0x20000 && code <= 0x2FA1F);
  }

  function isLatinOrDigit(code) {
    return (code >= 0x30 && code <= 0x39)
      || (code >= 0x41 && code <= 0x5A)
      || (code >= 0x61 && code <= 0x7A)
      || (code >= 0xC0 && code <= 0x24F)
      || (code >= 0x1E00 && code <= 0x1EFF)
      || (code >= 0xFF10 && code <= 0xFF19);
  }

  function isLatinJoiner(record) {
    return record && (record.text === "-" || record.text === "'" || record.text === "’" || record.text === "+" || record.text === "_");
  }

  function tokenKey(text) {
    return nfc(String(text || "")).toLowerCase();
  }

  function tokenizeNormalizedText(text) {
    var records = codePointRecords(text);
    var tokens = [];
    var current;
    var end;
    var kind;
    var start;
    var value;
    var i = 0;
    while (i < records.length) {
      current = records[i];
      if (isHangul(current.code)) {
        start = i;
        value = "";
        while (i < records.length && isHangul(records[i].code)) {
          value += records[i].text;
          i += 1;
        }
        kind = "hangul";
        end = i;
      } else if (isCjk(current.code)) {
        start = i;
        value = current.text;
        kind = "cjk";
        i += 1;
        end = i;
      } else if (isLatinOrDigit(current.code)) {
        start = i;
        value = "";
        while (i < records.length) {
          if (isLatinOrDigit(records[i].code)) {
            value += records[i].text;
            i += 1;
          } else if (isLatinJoiner(records[i]) && i + 1 < records.length && isLatinOrDigit(records[i + 1].code)) {
            value += records[i].text;
            i += 1;
          } else {
            break;
          }
        }
        kind = "latin";
        end = i;
      } else {
        i += 1;
        continue;
      }
      tokens.push({
        text: value,
        normalized: tokenKey(value),
        start: records[start].offset,
        end: end,
        kind: kind
      });
    }
    return tokens;
  }

  function tokenizeReferenceScript(value) {
    var normalized;
    if (value && typeof value === "object" && typeof value.ok === "boolean") {
      if (!value.ok || typeof value.text !== "string") {
        return [];
      }
      normalized = value;
    } else {
      normalized = normalizeReferenceScript(value);
    }
    if (!normalized.ok) {
      return [];
    }
    return tokenizeNormalizedText(normalized.text);
  }

  function scoreValue(value) {
    var number = Number(value);
    if (value === null || value === undefined || value === "" || !isFinite(number) || number < 0 || number > 1) {
      return null;
    }
    return number;
  }

  function readReferenceWordSidecar(source) {
    var parsed = source;
    var sourceWords = [];
    var result = [];
    var segments;
    var segment;
    var word;
    var i;
    var j;
    try {
      if (typeof parsed === "string") {
        parsed = JSON.parse(parsed);
      }
    } catch (error) {
      return { ok: false, words: [], fallbackReason: "invalid-word-sidecar" };
    }
    if (Array.isArray(parsed)) {
      sourceWords = parsed;
    } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.words)) {
      sourceWords = parsed.words;
    } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.segments)) {
      segments = parsed.segments;
      for (i = 0; i < segments.length; i += 1) {
        segment = segments[i];
        if (!segment || !Array.isArray(segment.words)) {
          continue;
        }
        for (j = 0; j < segment.words.length; j += 1) {
          sourceWords.push(segment.words[j]);
        }
      }
    } else {
      return { ok: false, words: [], fallbackReason: "invalid-word-sidecar" };
    }
    for (i = 0; i < sourceWords.length; i += 1) {
      word = sourceWords[i];
      if (!word || typeof word.word !== "string" || !word.word) {
        continue;
      }
      result.push({
        index: result.length,
        word: word.word,
        start: isFiniteNumber(word.start) ? word.start : null,
        end: isFiniteNumber(word.end) ? word.end : null,
        score: scoreValue(word.score)
      });
    }
    return { ok: true, words: result, fallbackReason: "" };
  }

  function sidecarTokenScores(sidecar) {
    var source;
    var scores = [];
    var tokens;
    var i;
    var j;
    if (!sidecar) {
      return scores;
    }
    source = sidecar && sidecar.ok === true && Array.isArray(sidecar.words)
      ? sidecar
      : readReferenceWordSidecar(sidecar);
    if (!source.ok) {
      return scores;
    }
    for (i = 0; i < source.words.length; i += 1) {
      tokens = tokenizeNormalizedText(nfc(String(source.words[i].word || "")).replace(/^\s+|\s+$/g, ""));
      for (j = 0; j < tokens.length; j += 1) {
        scores.push({ normalized: tokens[j].normalized, score: source.words[i].score });
      }
    }
    return scores;
  }

  function transcriptTokens(entries, sidecar) {
    var scores = sidecarTokenScores(sidecar);
    var result = [];
    var entry;
    var tokens;
    var token;
    var i;
    var j;
    for (i = 0; i < entries.length; i += 1) {
      entry = entries[i];
      if (!entry || typeof entry !== "object") {
        continue;
      }
      tokens = tokenizeNormalizedText(nfc(String(entry.text || "")).replace(/\r\n?/g, "\n").replace(/^\s+|\s+$/g, ""));
      for (j = 0; j < tokens.length; j += 1) {
        token = tokens[j];
        result.push({
          text: token.text,
          normalized: token.normalized,
          start: token.start,
          end: token.end,
          kind: token.kind,
          transcriptIndex: result.length,
          entryOffset: i,
          entryTokenIndex: j,
          captionIndex: entry.index !== undefined ? entry.index : i + 1,
          captionStart: entry.start,
          captionEnd: entry.end,
          asrScore: null
        });
      }
    }
    if (scores.length === result.length) {
      for (i = 0; i < result.length; i += 1) {
        if (scores[i].normalized === result[i].normalized) {
          result[i].asrScore = scores[i].score;
        }
      }
    }
    return result;
  }

  function countKeys(tokens, size) {
    var counts = Object.create(null);
    var indices = Object.create(null);
    var parts;
    var key;
    var i;
    var j;
    if (size > tokens.length) {
      return { counts: counts, indices: indices };
    }
    for (i = 0; i <= tokens.length - size; i += 1) {
      parts = [];
      for (j = 0; j < size; j += 1) {
        parts.push(tokens[i + j].normalized);
      }
      key = "$" + parts.join(KEY_SEPARATOR);
      counts[key] = (counts[key] || 0) + 1;
      indices[key] = i;
    }
    return { counts: counts, indices: indices };
  }

  function isLongAnchorToken(token) {
    var length = codePointCount(token.normalized);
    if (token.kind === "hangul") {
      return length >= 2;
    }
    if (token.kind === "latin") {
      return length >= 4;
    }
    return false;
  }

  function addAnchorPair(pairs, seen, transcriptIndex, referenceIndex, kind) {
    var key = transcriptIndex + ":" + referenceIndex;
    if (!seen[key]) {
      seen[key] = true;
      pairs.push({ transcriptIndex: transcriptIndex, referenceIndex: referenceIndex, kind: kind });
    } else if (kind === "shingle") {
      for (var i = 0; i < pairs.length; i += 1) {
        if (pairs[i].transcriptIndex === transcriptIndex && pairs[i].referenceIndex === referenceIndex) {
          pairs[i].kind = "shingle";
          break;
        }
      }
    }
  }

  function candidateAnchors(transcript, reference) {
    var transcriptShingles = countKeys(transcript, SHINGLE_SIZE);
    var referenceShingles = countKeys(reference, SHINGLE_SIZE);
    var transcriptSingles = countKeys(transcript, 1);
    var referenceSingles = countKeys(reference, 1);
    var pairs = [];
    var seen = Object.create(null);
    var transcriptMappingCount = Object.create(null);
    var referenceMappingCount = Object.create(null);
    var filtered = [];
    var transcriptIndex;
    var referenceIndex;
    var key;
    var i;
    var j;
    for (key in transcriptShingles.counts) {
      if (Object.prototype.hasOwnProperty.call(transcriptShingles.counts, key)
          && transcriptShingles.counts[key] === 1
          && referenceShingles.counts[key] === 1) {
        transcriptIndex = transcriptShingles.indices[key];
        referenceIndex = referenceShingles.indices[key];
        for (j = 0; j < SHINGLE_SIZE; j += 1) {
          addAnchorPair(pairs, seen, transcriptIndex + j, referenceIndex + j, "shingle");
        }
      }
    }
    for (key in transcriptSingles.counts) {
      if (Object.prototype.hasOwnProperty.call(transcriptSingles.counts, key)
          && transcriptSingles.counts[key] === 1
          && referenceSingles.counts[key] === 1) {
        transcriptIndex = transcriptSingles.indices[key];
        referenceIndex = referenceSingles.indices[key];
        if (isLongAnchorToken(transcript[transcriptIndex])) {
          addAnchorPair(pairs, seen, transcriptIndex, referenceIndex, "long-token");
        }
      }
    }
    for (i = 0; i < pairs.length; i += 1) {
      transcriptMappingCount[pairs[i].transcriptIndex] = (transcriptMappingCount[pairs[i].transcriptIndex] || 0) + 1;
      referenceMappingCount[pairs[i].referenceIndex] = (referenceMappingCount[pairs[i].referenceIndex] || 0) + 1;
    }
    for (i = 0; i < pairs.length; i += 1) {
      if (transcriptMappingCount[pairs[i].transcriptIndex] === 1
          && referenceMappingCount[pairs[i].referenceIndex] === 1) {
        filtered.push(pairs[i]);
      }
    }
    filtered.sort(function (left, right) {
      if (left.transcriptIndex !== right.transcriptIndex) {
        return left.transcriptIndex - right.transcriptIndex;
      }
      return left.referenceIndex - right.referenceIndex;
    });
    return filtered;
  }

  function monotonicAnchorPath(candidates) {
    var tailValues = [];
    var tailIndices = [];
    var previous = [];
    var result = [];
    var low;
    var high;
    var middle;
    var position;
    var cursor;
    var value;
    var i;
    for (i = 0; i < candidates.length; i += 1) {
      value = candidates[i].referenceIndex;
      low = 0;
      high = tailValues.length;
      while (low < high) {
        middle = Math.floor((low + high) / 2);
        if (tailValues[middle] < value) {
          low = middle + 1;
        } else {
          high = middle;
        }
      }
      position = low;
      previous[i] = position > 0 ? tailIndices[position - 1] : -1;
      tailValues[position] = value;
      tailIndices[position] = i;
    }
    if (!tailIndices.length) {
      return result;
    }
    cursor = tailIndices[tailIndices.length - 1];
    while (cursor >= 0) {
      result.push(candidates[cursor]);
      cursor = previous[cursor];
    }
    result.reverse();
    return result;
  }

  function alignTokenGap(transcript, reference, transcriptOffset, referenceOffset) {
    var rows = [];
    var steps = [];
    var operations = [];
    var diagonal;
    var deletion;
    var insertion;
    var best;
    var i;
    var j;
    for (i = 0; i <= transcript.length; i += 1) {
      rows[i] = [];
      steps[i] = [];
      rows[i][0] = i;
      steps[i][0] = i ? "delete" : "";
    }
    for (j = 0; j <= reference.length; j += 1) {
      rows[0][j] = j;
      steps[0][j] = j ? "insert" : "";
    }
    for (i = 1; i <= transcript.length; i += 1) {
      for (j = 1; j <= reference.length; j += 1) {
        if (transcript[i - 1].normalized === reference[j - 1].normalized) {
          rows[i][j] = rows[i - 1][j - 1];
          steps[i][j] = "match";
          continue;
        }
        diagonal = rows[i - 1][j - 1] + 1;
        deletion = rows[i - 1][j] + 1;
        insertion = rows[i][j - 1] + 1;
        best = Math.min(diagonal, deletion, insertion);
        rows[i][j] = best;
        steps[i][j] = diagonal === best ? "substitute" : (deletion === best ? "delete" : "insert");
      }
    }
    i = transcript.length;
    j = reference.length;
    while (i > 0 || j > 0) {
      best = steps[i][j];
      if (best === "match" || best === "substitute") {
        operations.push({
          type: best,
          transcriptIndex: transcriptOffset + i - 1,
          referenceIndex: referenceOffset + j - 1
        });
        i -= 1;
        j -= 1;
      } else if (best === "delete") {
        operations.push({ type: "delete", transcriptIndex: transcriptOffset + i - 1, referenceIndex: null });
        i -= 1;
      } else {
        operations.push({ type: "insert", transcriptIndex: null, referenceIndex: referenceOffset + j - 1 });
        j -= 1;
      }
    }
    operations.reverse();
    return operations;
  }

  function isReorderOnly(operations, transcript, reference) {
    var left = [];
    var right = [];
    var i;
    for (i = 0; i < operations.length; i += 1) {
      if (operations[i].type === "substitute") {
        left.push(transcript[operations[i].transcriptIndex].normalized);
        right.push(reference[operations[i].referenceIndex].normalized);
      }
    }
    if (left.length < 2 || left.length !== right.length) {
      return false;
    }
    left.sort();
    right.sort();
    return left.join(KEY_SEPARATOR) === right.join(KEY_SEPARATOR);
  }

  function hasShiftedSubstitution(operations, transcript, reference, transcriptStart, transcriptEnd, referenceStart, referenceEnd) {
    var transcriptCounts = Object.create(null);
    var referenceCounts = Object.create(null);
    var operation;
    var sourceKey;
    var targetKey;
    var i;
    for (i = transcriptStart; i < transcriptEnd; i += 1) {
      sourceKey = "$" + transcript[i].normalized;
      transcriptCounts[sourceKey] = (transcriptCounts[sourceKey] || 0) + 1;
    }
    for (i = referenceStart; i < referenceEnd; i += 1) {
      targetKey = "$" + reference[i].normalized;
      referenceCounts[targetKey] = (referenceCounts[targetKey] || 0) + 1;
    }
    for (i = 0; i < operations.length; i += 1) {
      operation = operations[i];
      if (operation.type !== "substitute") {
        continue;
      }
      sourceKey = "$" + transcript[operation.transcriptIndex].normalized;
      targetKey = "$" + reference[operation.referenceIndex].normalized;
      if (referenceCounts[sourceKey] || transcriptCounts[targetKey]) {
        return true;
      }
    }
    return false;
  }

  function dedupeMatches(matches) {
    var seen = Object.create(null);
    var result = [];
    var key;
    var i;
    for (i = 0; i < matches.length; i += 1) {
      key = matches[i].transcriptIndex + ":" + matches[i].referenceIndex;
      if (!seen[key]) {
        seen[key] = true;
        result.push(matches[i]);
      }
    }
    result.sort(function (left, right) {
      return left.transcriptIndex - right.transcriptIndex;
    });
    return result;
  }

  function unroundedAnchorCoverage(transcript, reference, matches) {
    return matches.length / Math.max(1, transcript.length, reference.length);
  }

  function alignmentResult(reason, transcript, reference, anchors, matches, substitutions, stats) {
    var coverage = unroundedAnchorCoverage(transcript, reference, matches);
    return {
      ok: !reason,
      fallbackReason: reason || "",
      anchorCoverage: Math.round(coverage * 10000) / 10000,
      anchors: anchors.slice(),
      matches: matches.slice(),
      substitutions: substitutions.slice(),
      transcriptTokens: transcript.slice(),
      referenceTokens: reference.slice(),
      stats: {
        transcriptTokens: transcript.length,
        referenceTokens: reference.length,
        candidateAnchors: stats.candidateAnchors,
        selectedAnchors: anchors.length,
        dpCells: stats.dpCells
      }
    };
  }

  function anchorDistance(candidate, matches, direction) {
    var match;
    var transcriptDistance;
    var referenceDistance;
    var best = Infinity;
    var i;
    for (i = 0; i < matches.length; i += 1) {
      match = matches[i];
      if (direction < 0 && match.transcriptIndex < candidate.transcriptIndex && match.referenceIndex < candidate.referenceIndex) {
        transcriptDistance = candidate.transcriptIndex - match.transcriptIndex;
        referenceDistance = candidate.referenceIndex - match.referenceIndex;
      } else if (direction > 0 && match.transcriptIndex > candidate.transcriptIndex && match.referenceIndex > candidate.referenceIndex) {
        transcriptDistance = match.transcriptIndex - candidate.transcriptIndex;
        referenceDistance = match.referenceIndex - candidate.referenceIndex;
      } else {
        continue;
      }
      best = Math.min(best, Math.max(transcriptDistance, referenceDistance));
    }
    return best;
  }

  function alignReferenceToTranscript(entries, referenceScript, sidecar) {
    var normalizedReference;
    var reference;
    var transcript;
    var candidates;
    var anchors;
    var matches = [];
    var provisional = [];
    var substitutions = [];
    var operations;
    var localSubstitutions;
    var hasStructural;
    var localReorderDetected = false;
    var transcriptGap;
    var referenceGap;
    var projectedCells;
    var stats = { candidateAnchors: 0, dpCells: 0 };
    var leftDistance;
    var rightDistance;
    var i;
    var j;
    if (!Array.isArray(entries)) {
      return alignmentResult("invalid-transcript", [], [], [], [], [], stats);
    }
    normalizedReference = normalizeReferenceScript(referenceScript);
    if (!normalizedReference.ok) {
      return alignmentResult(normalizedReference.fallbackReason, [], [], [], [], [], stats);
    }
    transcript = transcriptTokens(entries, sidecar);
    reference = tokenizeReferenceScript(normalizedReference);
    if (!transcript.length) {
      return alignmentResult("empty-transcript", transcript, reference, [], [], [], stats);
    }
    if (!reference.length) {
      return alignmentResult("empty-reference", transcript, reference, [], [], [], stats);
    }
    candidates = candidateAnchors(transcript, reference);
    stats.candidateAnchors = candidates.length;
    anchors = monotonicAnchorPath(candidates);
    if (anchors.length < candidates.length) {
      return alignmentResult("reordered-reference", transcript, reference, anchors, [], [], stats);
    }
    for (i = 0; i < anchors.length; i += 1) {
      matches.push({
        transcriptIndex: anchors[i].transcriptIndex,
        referenceIndex: anchors[i].referenceIndex,
        kind: "anchor"
      });
    }
    for (i = 0; i + 1 < anchors.length; i += 1) {
      transcriptGap = anchors[i + 1].transcriptIndex - anchors[i].transcriptIndex - 1;
      referenceGap = anchors[i + 1].referenceIndex - anchors[i].referenceIndex - 1;
      if (transcriptGap > REFERENCE_LIMITS.maxTokenGap || referenceGap > REFERENCE_LIMITS.maxTokenGap) {
        matches = dedupeMatches(matches);
        return alignmentResult("token-gap-limit", transcript, reference, anchors, matches, [], stats);
      }
      if (!transcriptGap && !referenceGap) {
        continue;
      }
      projectedCells = (transcriptGap + 1) * (referenceGap + 1);
      if (stats.dpCells + projectedCells > REFERENCE_LIMITS.maxDpCells) {
        matches = dedupeMatches(matches);
        return alignmentResult("dp-cell-limit", transcript, reference, anchors, matches, [], stats);
      }
      stats.dpCells += projectedCells;
      operations = alignTokenGap(
        transcript.slice(anchors[i].transcriptIndex + 1, anchors[i + 1].transcriptIndex),
        reference.slice(anchors[i].referenceIndex + 1, anchors[i + 1].referenceIndex),
        anchors[i].transcriptIndex + 1,
        anchors[i].referenceIndex + 1
      );
      localSubstitutions = [];
      hasStructural = false;
      for (j = 0; j < operations.length; j += 1) {
        if (operations[j].type === "match") {
          matches.push({
            transcriptIndex: operations[j].transcriptIndex,
            referenceIndex: operations[j].referenceIndex,
            kind: "exact"
          });
        } else if (operations[j].type === "substitute") {
          localSubstitutions.push(operations[j]);
        } else {
          hasStructural = true;
        }
      }
      if (!hasStructural
          && (isReorderOnly(operations, transcript, reference)
            || hasShiftedSubstitution(
              operations,
              transcript,
              reference,
              anchors[i].transcriptIndex + 1,
              anchors[i + 1].transcriptIndex,
              anchors[i].referenceIndex + 1,
              anchors[i + 1].referenceIndex
            ))) {
        localReorderDetected = true;
      } else if (!hasStructural) {
        for (j = 0; j < localSubstitutions.length; j += 1) {
          provisional.push(localSubstitutions[j]);
        }
      }
    }
    matches = dedupeMatches(matches);
    if (localReorderDetected) {
      return alignmentResult("reordered-reference", transcript, reference, anchors, matches, [], stats);
    }
    if (unroundedAnchorCoverage(transcript, reference, matches) < REFERENCE_LIMITS.minAnchorCoverage) {
      return alignmentResult("low-anchor-coverage", transcript, reference, anchors, matches, [], stats);
    }
    for (i = 0; i < provisional.length; i += 1) {
      leftDistance = anchorDistance(provisional[i], anchors, -1);
      rightDistance = anchorDistance(provisional[i], anchors, 1);
      if (leftDistance <= REFERENCE_LIMITS.maxAnchorDistance && rightDistance <= REFERENCE_LIMITS.maxAnchorDistance) {
        substitutions.push({
          transcriptIndex: provisional[i].transcriptIndex,
          referenceIndex: provisional[i].referenceIndex,
          leftAnchorDistance: leftDistance,
          rightAnchorDistance: rightDistance
        });
      }
    }
    return alignmentResult("", transcript, reference, anchors, matches, substitutions, stats);
  }

  function isNumberToken(token) {
    var value = String(token && token.normalized || "");
    return /[0-9０-９〇零一二三四五六七八九十百千万億兆]/.test(value)
      || /^(zero|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열)$/.test(value);
  }

  var NUMBER_ADJACENT_UNITS = {
    mm: true, millimeter: true, millimeters: true, millimetre: true, millimetres: true,
    cm: true, centimeter: true, centimeters: true, centimetre: true, centimetres: true,
    m: true, meter: true, meters: true, metre: true, metres: true,
    km: true, kilometer: true, kilometers: true, kilometre: true, kilometres: true,
    "in": true, inch: true, inches: true,
    ft: true, foot: true, feet: true,
    yd: true, yard: true, yards: true,
    mi: true, mile: true, miles: true,
    mg: true, milligram: true, milligrams: true,
    g: true, gram: true, grams: true,
    kg: true, kilogram: true, kilograms: true,
    lb: true, lbs: true, pound: true, pounds: true,
    oz: true, ounce: true, ounces: true,
    ml: true, milliliter: true, milliliters: true, millilitre: true, millilitres: true,
    l: true, liter: true, liters: true, litre: true, litres: true,
    ms: true, millisecond: true, milliseconds: true,
    s: true, sec: true, secs: true, second: true, seconds: true,
    min: true, mins: true, minute: true, minutes: true,
    h: true, hr: true, hrs: true, hour: true, hours: true,
    kph: true, mph: true,
    c: true, celsius: true, f: true, fahrenheit: true,
    pct: true, percent: true, percentage: true,
    킬로미터: true, 키로미터: true, 미터: true, 센티미터: true, 밀리미터: true,
    킬로그램: true, 키로그램: true, 그램: true, 리터: true, 밀리리터: true,
    초: true, 분: true, 시간: true
  };

  function isNumberAdjacentUnit(token) {
    return !!NUMBER_ADJACENT_UNITS[String(token && token.normalized || "")];
  }

  function hasSameAdjacentNumber(alignment, substitution, direction) {
    var transcript = alignment.transcriptTokens[substitution.transcriptIndex + direction];
    var reference = alignment.referenceTokens[substitution.referenceIndex + direction];
    return !!transcript
      && !!reference
      && isNumberToken(transcript)
      && isNumberToken(reference)
      && transcript.normalized === reference.normalized;
  }

  function isNumberAdjacentUnitMismatch(alignment, substitution, transcript, reference) {
    return isNumberAdjacentUnit(transcript)
      && isNumberAdjacentUnit(reference)
      && (hasSameAdjacentNumber(alignment, substitution, -1)
        || hasSameAdjacentNumber(alignment, substitution, 1));
  }

  function confidenceFor(alignment, substitution) {
    if (unroundedAnchorCoverage(alignment.transcriptTokens, alignment.referenceTokens, alignment.matches) >= 0.6
        && substitution.leftAnchorDistance <= 3
        && substitution.rightAnchorDistance <= 3) {
      return "alignment-high";
    }
    return "alignment-medium";
  }

  function buildReferenceSuggestions(alignment) {
    var suggestions = [];
    var transcript;
    var reference;
    var substitution;
    var numberSensitive;
    var context;
    var i;
    if (!alignment || alignment.fallbackReason || !Array.isArray(alignment.substitutions)) {
      return suggestions;
    }
    context = matchedReferenceContext(alignment);
    for (i = 0; i < alignment.substitutions.length; i += 1) {
      substitution = alignment.substitutions[i];
      transcript = alignment.transcriptTokens[substitution.transcriptIndex];
      reference = alignment.referenceTokens[substitution.referenceIndex];
      if (!transcript || !reference || transcript.normalized === reference.normalized) {
        continue;
      }
      numberSensitive = isNumberToken(transcript)
        || isNumberToken(reference)
        || isNumberAdjacentUnitMismatch(alignment, substitution, transcript, reference);
      suggestions.push({
        id: "reference-" + transcript.entryOffset + "-" + transcript.entryTokenIndex + "-" + substitution.referenceIndex,
        captionIndex: transcript.captionIndex,
        entryOffset: transcript.entryOffset,
        transcriptTokenIndex: substitution.transcriptIndex,
        referenceTokenIndex: substitution.referenceIndex,
        tokenStart: transcript.start,
        tokenEnd: transcript.end,
        start: transcript.captionStart,
        end: transcript.captionEnd,
        recognized: transcript.text,
        replacement: reference.text,
        confidence: confidenceFor(alignment, substitution),
        reviewOnly: true,
        automatic: false,
        evidenceBasis: "text-alignment-only",
        asrScore: transcript.asrScore,
        numberSensitive: numberSensitive,
        flags: numberSensitive ? ["number-sensitive"] : [],
        matchedContext: context
      });
    }
    return suggestions;
  }

  function appendContextToken(result, token, consecutive, previousToken) {
    if (!result) {
      return token.text;
    }
    if (!consecutive) {
      return result + " … " + token.text;
    }
    if (token.kind === "cjk" && previousToken && previousToken.kind === "cjk") {
      return result + token.text;
    }
    return result + " " + token.text;
  }

  function matchedReferenceContext(alignment, requestedMaximum) {
    var maximum = Number(requestedMaximum);
    var indices = [];
    var seen = Object.create(null);
    var result = "";
    var previousIndex = -2;
    var previousToken = null;
    var token;
    var index;
    var i;
    if (!alignment || alignment.fallbackReason || !Array.isArray(alignment.referenceTokens)) {
      return "";
    }
    if (!isFinite(maximum) || maximum <= 0) {
      maximum = REFERENCE_LIMITS.maxContextCodePoints;
    }
    maximum = Math.min(Math.floor(maximum), REFERENCE_LIMITS.maxContextCodePoints);
    for (i = 0; i < (alignment.matches || []).length; i += 1) {
      index = alignment.matches[i].referenceIndex;
      if (!seen[index]) {
        seen[index] = true;
        indices.push(index);
      }
    }
    for (i = 0; i < (alignment.substitutions || []).length; i += 1) {
      index = alignment.substitutions[i].referenceIndex;
      if (!seen[index]) {
        seen[index] = true;
        indices.push(index);
      }
    }
    indices.sort(function (left, right) { return left - right; });
    for (i = 0; i < indices.length; i += 1) {
      token = alignment.referenceTokens[indices[i]];
      if (!token) {
        continue;
      }
      result = appendContextToken(result, token, indices[i] === previousIndex + 1, previousToken);
      previousIndex = indices[i];
      previousToken = token;
      if (codePointCount(result) >= maximum) {
        result = sliceCodePoints(result, maximum).replace(/\s+$/g, "");
        break;
      }
    }
    return result;
  }

  return {
    REFERENCE_LIMITS: REFERENCE_LIMITS,
    normalizeReferenceScript: normalizeReferenceScript,
    tokenizeReferenceScript: tokenizeReferenceScript,
    readReferenceWordSidecar: readReferenceWordSidecar,
    alignReferenceToTranscript: alignReferenceToTranscript,
    buildReferenceSuggestions: buildReferenceSuggestions,
    matchedReferenceContext: matchedReferenceContext
  };
});
