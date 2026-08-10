(function () {

  function extractFunction(source, name) {
    var escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var match = source.match(new RegExp(
      "(?:async\\s+)?function\\s+" + escapedName + "\\s*\\([^\\r\\n]*\\)\\s*\\{[\\s\\S]*?\\r?\\n  \\}"
    ));
    if (!match) {
      throw new Error("QA fixture could not extract " + name);
    }
    return match[0];
  }

  return fetch("./index.js").then(function (response) {
    if (!response.ok) {
      throw new Error("QA fixture could not load the live controller");
    }
    return response.text();
  }).then(function (controllerSource) {
  var livePanel = document.getElementById("subtitleReferenceSuggestionsPanel");
  var panel = livePanel.cloneNode(true);
  var title = document.createElement("h1");
  var preview = document.createElement("section");
  var previewLabel = document.createElement("strong");
  var previewText = document.createElement("p");
  var status = document.createElement("output");
  var shell = document.createElement("main");
  var capture = {
    commitCalls: [],
    historyWrites: 0,
    srtWrites: 0,
    statuses: [],
    analyzerCalls: 0
  };
  var runToken = { cancelled: false };
  var originalEntries = [
    { index: 1, start: 0, end: 2, text: "Opening QA context." },
    { index: 2, start: 2.2, end: 4, text: "QA_NAME_A stays visible." },
    { index: 3, start: 4.3, end: 6, text: "Closing QA context." }
  ];
  var result = {
    splitSettings: { mode: "semantic", maxChars: 42 },
    processedEntries: JSON.parse(JSON.stringify(originalEntries)),
    processedSrt: "",
    processedSrtPath: "QA_ONLY.srt",
    srtPath: "QA_ONLY.srt",
    subtitleVariants: {
      processed: {
        kind: "processed",
        entries: JSON.parse(JSON.stringify(originalEntries)),
        srt: "",
        path: "QA_ONLY.srt"
      }
    }
  };
  var analysis = {
    status: "ready",
    fallbackReason: "",
    suggestions: [
      {
        id: "qa-reference-1",
        captionIndex: 2,
        entryOffset: 1,
        tokenStart: 0,
        tokenEnd: 9,
        recognized: "QA_NAME_A",
        replacement: "QA_NAME_B",
        confidence: "alignment-high",
        numberSensitive: true,
        matchedContext: "Opening QA context · QA_NAME_B · Closing QA context"
      },
      {
        id: "qa-reference-2",
        captionIndex: 3,
        entryOffset: 2,
        tokenStart: 0,
        tokenEnd: 7,
        recognized: "Closing",
        replacement: "Ending",
        confidence: "alignment-medium",
        numberSensitive: false,
        matchedContext: "QA_NAME_B · Ending QA context"
      }
    ]
  };
  var session = {
    enabled: true,
    text: "QA_FIXED_REFERENCE_SENTINEL",
    analysis: analysis,
    runToken: runToken,
    review: null
  };
  var currentOwner = "id:qa-sequence";
  var state = {
    subtitleResult: result,
    subtitlePreviewVariant: "processed",
    subtitlePreviewDisplayMode: "single",
    subtitleTranslationLanguage: "en",
    subtitleCaptionApplied: false
  };
  var els;
  var node = { available: false, crypto: null };
  var subtitleNgModel = window.TFAgentSubtitleNgModel;
  var subtitleCodexModel = window.TFAgentSubtitleCodexModel;

  document.body.innerHTML = "";
  document.body.style.margin = "0";
  document.body.style.padding = "24px";
  document.body.style.background = "#111415";
  document.body.style.color = "#f4f1e8";
  shell.style.maxWidth = "920px";
  shell.style.margin = "0 auto";
  title.textContent = "Reference suggestion QA";
  title.style.fontSize = "18px";
  title.style.margin = "0 0 12px";
  panel.hidden = true;
  preview.style.marginTop = "12px";
  preview.style.padding = "12px";
  preview.style.border = "1px solid rgba(255,255,255,.12)";
  preview.style.borderRadius = "6px";
  previewLabel.textContent = "Processed caption #2";
  previewText.id = "qaProcessedCaption";
  previewText.textContent = result.processedEntries[1].text;
  status.id = "qaStatus";
  status.setAttribute("aria-live", "polite");
  status.style.display = "block";
  status.style.marginTop = "12px";
  preview.appendChild(previewLabel);
  preview.appendChild(previewText);
  shell.appendChild(title);
  shell.appendChild(panel);
  shell.appendChild(preview);
  shell.appendChild(status);
  document.body.appendChild(shell);

  els = {
    subtitleReferenceSuggestionsPanel: panel,
    subtitleReferenceSuggestionsSummary: panel.querySelector("#subtitleReferenceSuggestionsSummary"),
    subtitleReferenceSuggestionsGuidance: panel.querySelector("#subtitleReferenceSuggestionsGuidance"),
    subtitleReferenceSuggestionList: panel.querySelector("#subtitleReferenceSuggestionList"),
    subtitleResultSummary: document.createElement("span")
  };

  function subtitleReferenceOwnerKey() {
    return currentOwner;
  }

  function subtitleReferenceSessionForOwner(ownerKey) {
    return ownerKey === "id:qa-sequence" ? session : null;
  }

  function writeProcessedSubtitleSrt() {
    capture.srtWrites += 1;
    return "QA_ONLY.srt";
  }

  function writeSubtitleCodexVariantSrt() {
    throw new Error("QA fixture must stay on the processed variant");
  }

  function persistCurrentSubtitleHistoryRecord() {
    capture.historyWrites += 1;
  }

  function refreshSubtitleCommandDock() {}

  function subtitleSplitSummary(settings, count) {
    return String(settings.mode) + ":" + String(count);
  }

  function renderSubtitleWordList() {}
  function refreshSubtitleNgCandidates() {}
  function updateSubtitlePreviewActiveRow() {}

  function renderSubtitlePreviewForSelectedVariant() {
    previewText.textContent = result.processedEntries[1].text;
  }

  function setSubtitleStatus(message, isError) {
    capture.statuses.push({ error: !!isError });
    status.textContent = String(message || "");
    status.style.color = isError ? "#ff9b90" : "#92d7e1";
  }

  function errorMessage(error) {
    return String(error && error.message ? error.message : error || "");
  }

  var names = [
    "trimText",
    "isFiniteNumber",
    "normalizeSubtitlePreviewEntries",
    "cloneSubtitleEntries",
    "ensureSubtitleVariants",
    "syncSubtitlePreviewVariantFromEntries",
    "commitSubtitlePreviewEntries",
    "subtitlePreviewTimecode",
    "subtitlePreviewTime",
    "subtitleReferenceProcessedEntries",
    "subtitleReferenceEntriesFingerprint",
    "subtitleReferenceEntryInvariant",
    "createSubtitleReferenceReviewState",
    "subtitleReferenceReviewAvailability",
    "subtitleReferenceRejectSuggestion",
    "advanceSubtitleReferenceReviewAfterApply",
    "applySubtitleReferenceSuggestion",
    "ignoreSubtitleReferenceSuggestion",
    "subtitleReferenceSuggestionUiText",
    "renderSubtitleReferenceSuggestions",
    "handleSubtitleReferenceSuggestionClick"
  ];
  eval(names.map(function (name) {
    return extractFunction(controllerSource, name);
  }).join("\n"));

  var baseCommitSubtitlePreviewEntries = commitSubtitlePreviewEntries;
  commitSubtitlePreviewEntries = function (entries, options) {
    capture.commitCalls.push({
      entryCount: entries.length,
      options: JSON.parse(JSON.stringify(options || {}))
    });
    return baseCommitSubtitlePreviewEntries(entries, options);
  };
  session.review = createSubtitleReferenceReviewState(
    currentOwner,
    runToken,
    analysis,
    result
  );
  els.subtitleReferenceSuggestionList.addEventListener("click", handleSubtitleReferenceSuggestionClick);
  renderSubtitleReferenceSuggestions();

  window.__subtitleReferenceQa = {
    snapshot: function () {
      return {
        panelVisible: panel.hidden === false,
        listVisible: els.subtitleReferenceSuggestionList.hidden === false,
        guidanceVisible: els.subtitleReferenceSuggestionsGuidance.hidden === false,
        suggestionRows: els.subtitleReferenceSuggestionList.children.length,
        applyButtons: els.subtitleReferenceSuggestionList.querySelectorAll("[data-subtitle-reference-suggestion-action='apply']").length,
        ignoreButtons: els.subtitleReferenceSuggestionList.querySelectorAll("[data-subtitle-reference-suggestion-action='ignore']").length,
        itemStatuses: session.review.items.map(function (item) { return item.status; }),
        captionCount: result.processedEntries.length,
        timing: result.processedEntries.map(function (entry) {
          return [entry.index, entry.start, entry.end];
        }),
        expectedTokenApplied: result.processedEntries[1].text.indexOf("QA_NAME_B") === 0,
        manualEditPreserved: result.processedEntries[1].text === "QA_MANUAL_EDIT",
        historyWrites: capture.historyWrites,
        srtWrites: capture.srtWrites,
        analyzerCalls: capture.analyzerCalls,
        commitCalls: capture.commitCalls,
        lastStatusWasError: capture.statuses.length
          ? capture.statuses[capture.statuses.length - 1].error
          : false
      };
    },
    setPreview: function (variant, displayMode) {
      state.subtitlePreviewVariant = String(variant || "processed");
      state.subtitlePreviewDisplayMode = String(displayMode || "single");
      renderSubtitleReferenceSuggestions();
      return this.snapshot();
    },
    prepareStaleManualEdit: function () {
      result.processedEntries[1].text = "QA_MANUAL_EDIT";
      result.subtitleVariants.processed.entries[1].text = "QA_MANUAL_EDIT";
      previewText.textContent = "QA_MANUAL_EDIT";
      return this.snapshot();
    }
  };

    return window.__subtitleReferenceQa.snapshot();
  });
}())
