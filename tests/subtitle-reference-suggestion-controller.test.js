"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");
const clientSource = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
const clientHtml = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const clientStyles = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
const subtitleNgModel = require(path.join(repoRoot, "client", "subtitle-ng-model.js"));
const subtitleCodexModel = require(path.join(repoRoot, "client", "subtitle-codex-model.js"));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function extractFunction(source, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(
    "(?:async\\s+)?function\\s+" + escapedName + "\\s*\\([^\\r\\n]*\\)\\s*\\{[\\s\\S]*?\\r?\\n  \\}"
  ));
  assert.ok(match, `source function ${name} is missing`);
  return match[0];
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName || "div").toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = Object.create(null);
    this.className = "";
    this.hidden = false;
    this.disabled = false;
    this.type = "";
    this._textContent = "";
    this.classList = {
      add: (...names) => {
        const values = new Set(this.className.split(/\s+/).filter(Boolean));
        names.forEach((name) => values.add(String(name)));
        this.className = Array.from(values).join(" ");
      },
      toggle: (name, force) => {
        const values = new Set(this.className.split(/\s+/).filter(Boolean));
        const shouldAdd = force === undefined ? !values.has(name) : !!force;
        if (shouldAdd) values.add(name);
        else values.delete(name);
        this.className = Array.from(values).join(" ");
        return shouldAdd;
      }
    };
  }

  get textContent() {
    return this._textContent + this.children.map((child) => child.textContent).join("");
  }

  set textContent(value) {
    this._textContent = String(value == null ? "" : value);
    this.children = [];
  }

  get innerHTML() {
    return "";
  }

  set innerHTML(value) {
    assert.equal(String(value), "", "fixture only permits safe DOM clearing");
    this._textContent = "";
    this.children = [];
  }

  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  setAttribute(name, value) {
    this.attributes[String(name)] = String(value);
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, String(name))
      ? this.attributes[String(name)]
      : null;
  }

  contains(candidate) {
    if (candidate === this) return true;
    return this.children.some((child) => child.contains(candidate));
  }

  closest(selector) {
    if (/^\[[^\]]+\]$/.test(selector)) {
      const attribute = selector.slice(1, -1).split("=")[0];
      if (this.getAttribute(attribute) !== null) return this;
    }
    return this.parentNode ? this.parentNode.closest(selector) : null;
  }
}

function descendants(root) {
  return root.children.reduce((items, child) => items.concat(child, descendants(child)), []);
}

function elementsWithAttribute(root, name, value) {
  return descendants(root).filter((element) => {
    const attributeValue = element.getAttribute(name);
    return attributeValue !== null && (value === undefined || attributeValue === value);
  });
}

function makeEntries() {
  return [
    { index: 1, start: 0, end: 2, text: "Alpha first line." },
    { index: 2, start: 2.2, end: 4, text: "Beta second line." },
    { index: 3, start: 4.3, end: 6, text: "Gamma final line." }
  ];
}

function makeAnalysis() {
  return {
    status: "ready",
    fallbackReason: "",
    suggestions: [
      {
        id: "reference-1-2-5",
        captionIndex: 2,
        entryOffset: 1,
        tokenStart: 12,
        tokenEnd: 16,
        recognized: "line",
        replacement: "lane",
        confidence: "alignment-high",
        numberSensitive: true,
        matchedContext: "Alpha first line … Beta second lane … Gamma final line"
      },
      {
        id: "reference-2-0-8",
        captionIndex: 3,
        entryOffset: 2,
        tokenStart: 0,
        tokenEnd: 5,
        recognized: "Gamma",
        replacement: "Gama",
        confidence: "alignment-medium",
        numberSensitive: false,
        matchedContext: "Beta second lane … Gama final line"
      }
    ]
  };
}

function makeFixture() {
  const capture = {
    commitCalls: [],
    historyWrites: 0,
    historySnapshots: [],
    srtWrites: [],
    statuses: [],
    renderCalls: 0,
    cloneFault: false,
    cloneCallCount: 0,
    analyzerCalls: 0
  };
  const runToken = { cancelled: false };
  const result = {
    splitSettings: { mode: "semantic", maxChars: 42 },
    processedEntries: makeEntries(),
    processedSrt: subtitleNgModel.formatSrtEntries(makeEntries()),
    processedSrtPath: "C:\\Temp\\tf-agent-reflowed.srt",
    srtPath: "C:\\Temp\\tf-agent-reflowed.srt",
    subtitleVariants: {
      processed: {
        kind: "processed",
        entries: makeEntries(),
        srt: subtitleNgModel.formatSrtEntries(makeEntries()),
        path: "C:\\Temp\\tf-agent-reflowed.srt"
      }
    }
  };
  const session = {
    enabled: true,
    text: "PRIVATE_REFERENCE_SENTINEL",
    analysis: makeAnalysis(),
    runToken,
    review: null
  };
  let currentOwner = "id:sequence-a";
  const els = {
    subtitleReferenceSuggestionsPanel: new FakeElement("section"),
    subtitleReferenceSuggestionsSummary: new FakeElement("span"),
    subtitleReferenceSuggestionsGuidance: new FakeElement("p"),
    subtitleReferenceSuggestionList: new FakeElement("div"),
    subtitleResultSummary: new FakeElement("span")
  };
  const state = {
    subtitleResult: result,
    subtitlePreviewVariant: "processed",
    subtitlePreviewDisplayMode: "single",
    subtitleTranslationLanguage: "en",
    subtitleCaptionApplied: false
  };
  const sandbox = {
    Array,
    Boolean,
    Date,
    Error,
    JSON,
    Math,
    Number,
    Object,
    RegExp,
    String,
    console,
    document: { createElement: (tagName) => new FakeElement(tagName) },
    els,
    isFinite,
    node: { available: false, crypto: null },
    state,
    subtitleCodexModel,
    subtitleNgModel,
    window: {},
    __capture: capture,
    subtitleReferenceOwnerKey() {
      return currentOwner;
    },
    subtitleReferenceSessionForOwner(ownerKey) {
      return ownerKey === "id:sequence-a" ? session : null;
    },
    writeProcessedSubtitleSrt(targetResult, srt) {
      capture.srtWrites.push(String(srt));
      return targetResult.processedSrtPath;
    },
    writeSubtitleCodexVariantSrt() {
      throw new Error("reference suggestions must never write a non-processed variant");
    },
    persistCurrentSubtitleHistoryRecord() {
      capture.historyWrites += 1;
      capture.historySnapshots.push(clone(result.processedEntries));
    },
    refreshSubtitleCommandDock() {},
    subtitleSplitSummary(settings, count) {
      return `${settings.mode}:${count}`;
    },
    renderSubtitleWordList() {},
    refreshSubtitleNgCandidates() {},
    renderSubtitlePreviewForSelectedVariant() {
      capture.renderCalls += 1;
    },
    updateSubtitlePreviewActiveRow() {},
    setSubtitleStatus(message, isError) {
      capture.statuses.push({ message: String(message || ""), isError: !!isError });
    },
    errorMessage(error) {
      return String(error && error.message ? error.message : error || "");
    }
  };

  const names = [
    "trimText",
    "isFiniteNumber",
    "normalizeSubtitlePreviewEntries",
    "cloneSubtitleEntries",
    "ensureSubtitleVariants",
    "syncSubtitlePreviewVariantFromEntries",
    "commitSubtitlePreviewEntries",
    "subtitleVariantHasEntries",
    "subtitleEntriesForVariant",
    "subtitlePreferredKoreanVariant",
    "captionEntriesForImport",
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
  const program = [
    names.map((name) => extractFunction(clientSource, name)).join("\n"),
    "var __baseCloneSubtitleEntries = cloneSubtitleEntries;",
    "cloneSubtitleEntries = function (entries) { var cloned = __baseCloneSubtitleEntries(entries); if (__capture.cloneFault) { __capture.cloneCallCount += 1; if (__capture.cloneCallCount === 2 && cloned[0]) { cloned[0].end += 0.25; } } return cloned; };",
    "var __baseCommitSubtitlePreviewEntries = commitSubtitlePreviewEntries;",
    "commitSubtitlePreviewEntries = function (entries, options) { __capture.commitCalls.push({ entries: JSON.parse(JSON.stringify(entries)), options: JSON.parse(JSON.stringify(options || {})) }); return __baseCommitSubtitlePreviewEntries(entries, options); };",
    "controllerApi = { subtitleReferenceEntriesFingerprint, subtitleReferenceEntryInvariant, createSubtitleReferenceReviewState, subtitleReferenceReviewAvailability, applySubtitleReferenceSuggestion, ignoreSubtitleReferenceSuggestion, renderSubtitleReferenceSuggestions, handleSubtitleReferenceSuggestionClick, captionEntriesForImport };"
  ].join("\n");
  vm.runInNewContext(program, sandbox, { filename: "client/index.js#reference-suggestion-fixture" });
  session.review = sandbox.controllerApi.createSubtitleReferenceReviewState(
    "id:sequence-a",
    runToken,
    session.analysis,
    result
  );

  return {
    api: sandbox.controllerApi,
    capture,
    els,
    result,
    runToken,
    sandbox,
    session,
    setCurrentOwner(value) {
      currentOwner = String(value || "");
    }
  };
}

function timingShape(entries) {
  return entries.map((entry) => ({ index: entry.index, start: entry.start, end: entry.end }));
}

function clickEvent(target) {
  return {
    target,
    prevented: false,
    stopped: false,
    preventDefault() { this.prevented = true; },
    stopPropagation() { this.stopped = true; }
  };
}

test("reference suggestion section exposes an accessible processed-review surface", () => {
  assert.match(clientHtml, /id="subtitleReferenceSuggestionsPanel"[^>]*aria-labelledby="subtitleReferenceSuggestionsTitle"[^>]*hidden/);
  assert.match(clientHtml, /<ul id="subtitleReferenceSuggestionList"/);
  assert.match(clientHtml, /<output id="subtitleReferenceSuggestionsGuidance"[^>]*aria-live="polite"/);
  assert.match(clientStyles, /\.subtitle-reference-suggestions/);
  assert.match(clientStyles, /\.subtitle-reference-suggestion-actions\s+button/);
  assert.match(clientStyles, /@media\s*\(max-width:\s*620px\)[\s\S]*\.subtitle-reference-suggestion/);
});

test("processed Apply uses the existing persisted edit path and changes only one token", () => {
  const fixture = makeFixture();
  const { api, capture, els, result, session } = fixture;
  const beforeEntries = clone(result.processedEntries);
  const beforeTiming = timingShape(beforeEntries);

  api.renderSubtitleReferenceSuggestions();
  assert.equal(els.subtitleReferenceSuggestionsPanel.hidden, false);
  assert.equal(els.subtitleReferenceSuggestionList.hidden, false);
  assert.equal(els.subtitleReferenceSuggestionsGuidance.hidden, true);
  assert.equal(els.subtitleReferenceSuggestionList.children.length, 2);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /#2/);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /00:00:02,200/);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /line/);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /lane/);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /alignment-high/);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /number-sensitive/);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /Alpha first line/);

  const applyButton = elementsWithAttribute(
    els.subtitleReferenceSuggestionList,
    "data-subtitle-reference-suggestion-action",
    "apply"
  )[0];
  assert.ok(applyButton);
  assert.equal(applyButton.type, "button");
  assert.match(applyButton.getAttribute("aria-label"), /#2/);
  const event = clickEvent(applyButton);
  api.handleSubtitleReferenceSuggestionClick(event);

  assert.equal(event.prevented, true);
  assert.equal(event.stopped, true);
  assert.equal(capture.commitCalls.length, 1);
  assert.deepEqual(capture.commitCalls[0].options, {
    render: true,
    persist: true,
    source: "reference-suggestion"
  });
  assert.equal(capture.historyWrites, 1);
  assert.equal(capture.historySnapshots[0][1].text, "Beta second lane.");
  assert.deepEqual(clone(timingShape(capture.historySnapshots[0])), beforeTiming);
  assert.equal(capture.srtWrites.length, 1);
  assert.equal(result.processedEntries[1].text, "Beta second lane.");
  assert.deepEqual(clone(timingShape(result.processedEntries)), beforeTiming);
  assert.deepEqual(clone(result.processedEntries.map((entry) => entry.text)), [
    beforeEntries[0].text,
    "Beta second lane.",
    beforeEntries[2].text
  ]);
  assert.deepEqual(clone(session.review.items.map((item) => item.status)), ["applied", "pending"]);
  assert.equal(capture.analyzerCalls, 0, "Apply must not start full reference analysis");
  const captionPayload = api.captionEntriesForImport(result);
  assert.equal(captionPayload[1].text, "Beta second lane.");
  assert.deepEqual(clone(captionPayload.map(({ start, end }, index) => ({
    index: index + 1,
    start,
    end
  }))), beforeTiming);
  assert.match(els.subtitleReferenceSuggestionList.textContent, /적용됨/);

  fixture.sandbox.state.subtitlePreviewVariant = "corrected";
  api.renderSubtitleReferenceSuggestions();
  assert.equal(els.subtitleReferenceSuggestionList.hidden, true);
  assert.equal(els.subtitleReferenceSuggestionsGuidance.hidden, false);
  assert.match(els.subtitleReferenceSuggestionsGuidance.textContent, /원본.*단일 언어/);
  assert.equal(elementsWithAttribute(els.subtitleReferenceSuggestionList, "data-subtitle-reference-suggestion-action").length, 0);

  fixture.sandbox.state.subtitlePreviewVariant = "processed";
  api.renderSubtitleReferenceSuggestions();
  assert.equal(els.subtitleReferenceSuggestionList.hidden, false, "unchanged processed fingerprint restores suggestions");

  const ignoredBefore = clone(result.processedEntries);
  const ignoreButton = elementsWithAttribute(
    els.subtitleReferenceSuggestionList,
    "data-subtitle-reference-suggestion-action",
    "ignore"
  )[0];
  api.handleSubtitleReferenceSuggestionClick(clickEvent(ignoreButton));
  assert.equal(capture.commitCalls.length, 1, "Ignore must not enter the caption commit path");
  assert.equal(capture.historyWrites, 1, "Ignore must not write history");
  assert.deepEqual(clone(result.processedEntries), ignoredBefore, "Ignore must not mutate captions");
  assert.deepEqual(clone(session.review.items.map((item) => item.status)), ["applied", "ignored"]);
});

test("non-processed and bilingual previews show processed-only guidance without Apply", () => {
  for (const variant of ["corrected", "translated"]) {
    const fixture = makeFixture();
    fixture.sandbox.state.subtitlePreviewVariant = variant;
    fixture.api.renderSubtitleReferenceSuggestions();
    assert.equal(fixture.els.subtitleReferenceSuggestionList.hidden, true);
    assert.equal(fixture.els.subtitleReferenceSuggestionsGuidance.hidden, false);
    assert.equal(elementsWithAttribute(fixture.els.subtitleReferenceSuggestionList, "data-subtitle-reference-suggestion-action", "apply").length, 0);
  }

  const bilingual = makeFixture();
  bilingual.sandbox.state.subtitlePreviewDisplayMode = "bilingual";
  bilingual.api.renderSubtitleReferenceSuggestions();
  assert.equal(bilingual.els.subtitleReferenceSuggestionList.hidden, true);
  assert.equal(bilingual.els.subtitleReferenceSuggestionsGuidance.hidden, false);
  assert.equal(elementsWithAttribute(bilingual.els.subtitleReferenceSuggestionList, "data-subtitle-reference-suggestion-action", "apply").length, 0);
});

test("stale edit, owner, run, result, caption, original text, and invariant mismatch reject before commit", () => {
  const cases = [
    {
      name: "processed fingerprint changed by manual edit",
      mutate(fixture) {
        fixture.result.processedEntries[1].text = "Manual edit wins.";
        fixture.result.subtitleVariants.processed.entries[1].text = "Manual edit wins.";
      }
    },
    {
      name: "owner switched",
      mutate(fixture) {
        fixture.setCurrentOwner("id:sequence-b");
      }
    },
    {
      name: "run superseded",
      mutate(fixture) {
        fixture.session.runToken = { cancelled: false };
      }
    },
    {
      name: "result replaced",
      mutate(fixture) {
        fixture.sandbox.state.subtitleResult = clone(fixture.result);
      }
    },
    {
      name: "caption missing",
      mutate(fixture) {
        fixture.result.processedEntries = [fixture.result.processedEntries[0]];
        fixture.result.subtitleVariants.processed.entries = [fixture.result.subtitleVariants.processed.entries[0]];
        fixture.session.review.entriesFingerprint = fixture.api.subtitleReferenceEntriesFingerprint(fixture.result.processedEntries);
      }
    },
    {
      name: "original text mismatched",
      mutate(fixture) {
        fixture.result.processedEntries[1].text = "Manual edit wins.";
        fixture.result.subtitleVariants.processed.entries[1].text = "Manual edit wins.";
        fixture.session.review.entriesFingerprint = fixture.api.subtitleReferenceEntriesFingerprint(fixture.result.processedEntries);
      }
    },
    {
      name: "candidate clone changes timing invariant",
      mutate(fixture) {
        fixture.capture.cloneFault = true;
        fixture.capture.cloneCallCount = 0;
      }
    }
  ];

  for (const scenario of cases) {
    const fixture = makeFixture();
    const before = clone(fixture.result.processedEntries);
    scenario.mutate(fixture);
    const beforeAttempt = clone(fixture.sandbox.state.subtitleResult && fixture.sandbox.state.subtitleResult.processedEntries);
    assert.equal(fixture.api.applySubtitleReferenceSuggestion(0), false, scenario.name);
    assert.equal(fixture.capture.commitCalls.length, 0, `${scenario.name}: commit must not run`);
    assert.equal(fixture.capture.historyWrites, 0, `${scenario.name}: history must not run`);
    assert.deepEqual(
      clone(fixture.sandbox.state.subtitleResult && fixture.sandbox.state.subtitleResult.processedEntries),
      beforeAttempt,
      `${scenario.name}: rejected action must preserve current captions`
    );
    assert.notEqual(fixture.session.review.items[0].status, "applied", scenario.name);
    assert.ok(fixture.capture.statuses.some((status) => status.isError), `${scenario.name}: rejection must be announced`);
    assert.ok(before.length > 0);
  }
});
