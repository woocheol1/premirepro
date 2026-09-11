(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentSubtitleWordNavigation = api; }
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function signature(entries) {
    return JSON.stringify(entries.map(function (entry) {
      return [entry.start, entry.end, entry.text, (entry.words || []).map(function (word) {
        return [word.start, word.end, word.word, word.text];
      })];
    }));
  }

  function create(options) {
    var sourceOwner;
    var sourceVariant;
    var sourceEntries = [];
    var sourceSignature;
    var generation = {};
    var cursors = Object.create(null);

    function noun(text) {
      var words = options.buildWordList([{ text: text, start: 0 }]);
      return words.length === 1 ? words[0].word : "";
    }

    function reset() {
      generation = {};
      sourceSignature = undefined;
      cursors = Object.create(null);
    }

    function next(request) {
      var entries = request.entries || [];
      var fingerprint = signature(entries);
      var word = String(request.word || "");
      var hits = [];
      var index;
      if (request.owner !== sourceOwner || request.variant !== sourceVariant || fingerprint !== sourceSignature) {
        reset();
        sourceOwner = request.owner;
        sourceVariant = request.variant;
        sourceSignature = fingerprint;
      }
      sourceEntries = entries;
      if (!word) { return null; }
      entries.forEach(function (entry, entryIndex) {
        var tokens = String(entry.text || "").trim().split(/\s+/);
        var timedWords = entry.words || [];
        var matches = timedWords.length === tokens.length && tokens.every(function (token, tokenIndex) {
          var timedText = String(timedWords[tokenIndex].word !== undefined
            ? timedWords[tokenIndex].word : timedWords[tokenIndex].text || "").trim();
          return (noun(token) || token.toLowerCase()) === (noun(timedText) || timedText.toLowerCase());
        });
        tokens.forEach(function (token, tokenIndex) {
          var start = Number(entry.start || 0);
          var timedStart = matches ? timedWords[tokenIndex].start : undefined;
          if (noun(token) !== word) { return; }
          if (timedStart !== undefined && timedStart !== null && isFinite(Number(timedStart)) &&
              Number(timedStart) >= start && (entry.end === undefined || Number(timedStart) <= Number(entry.end))) {
            start = Number(timedStart);
          }
          hits.push({ word: word, start: start, entryIndex: entryIndex, tokenIndex: tokenIndex });
        });
      });
      hits.sort(function (a, b) {
        return a.start - b.start || a.entryIndex - b.entryIndex || a.tokenIndex - b.tokenIndex;
      });
      if (!hits.length) { return null; }
      index = (cursors[word] || 0) % hits.length;
      return Object.assign({}, hits[index], { occurrenceIndex: index, total: hits.length, generation: generation });
    }

    function commit(hit) {
      if (!hit || hit.generation !== generation || signature(sourceEntries) !== sourceSignature) { return false; }
      if ((cursors[hit.word] || 0) !== hit.occurrenceIndex) { return false; }
      cursors[hit.word] = (hit.occurrenceIndex + 1) % hit.total;
      return true;
    }

    return { next: next, commit: commit, reset: reset };
  }

  return { create: create };
}));
