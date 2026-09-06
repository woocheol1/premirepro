"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const css = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");
const virtualListPath = path.join(root, "client", "sentence-clip-virtual-list.js");

test("Given the media tool, When sentence search opens, Then only the direct finder controls are present", () => {
  assert.match(html, /id="mediaSentenceWorkspaceTab"[^>]*>문장 클립 찾기</);
  assert.match(html, /id="sentenceClipSearchInput"[^>]*inputmode="search"/);
  assert.match(html, /id="searchSentenceClipsButton"[^>]*>최대 검색</);
  assert.match(html, /data-sentence-clip-type="photo"/);
  assert.match(html, /data-sentence-clip-type="video"/);
  assert.match(html, /id="mediaOrientationFilter"/);
  assert.match(html, /id="sentenceClipProviderFilter"/);
  assert.match(html, /id="sentenceClipOrientationFilter"/);
  assert.match(html, /id="sentenceClipCapacity"/);
  assert.match(html, /id="sentenceClipResultList"[^>]*view-card/);
  assert.match(html, /id="sentenceClipCardViewButton"[^>]*aria-pressed="true"[^>]*>카드형/);
  assert.match(html, /id="sentenceClipListViewButton"[^>]*aria-pressed="false"[^>]*>리스트형/);
  assert.doesNotMatch(html, /media-script-model\.js|media-script-scene-model\.js/);
  assert.doesNotMatch(html, /대본 클립 찾기|장면 추천|문장별 찾기|문장 분석|분석 및 클립 찾기/);
});

test("Given either media search tab, When direction is chosen, Then visible check buttons expose the selected state", () => {
  assert.match(html, /<fieldset id="mediaOrientationFilter"[^>]*>[\s\S]*?<legend>화면 방향<\/legend>/);
  assert.match(html, /data-media-orientation-choice="all"[^>]*aria-pressed="false"[^>]*>전체<\/button>/);
  assert.match(html, /data-media-orientation-choice="landscape"[^>]*aria-pressed="true"[^>]*>가로형<\/button>/);
  assert.match(html, /data-media-orientation-choice="portrait"[^>]*aria-pressed="false"[^>]*>세로형<\/button>/);
  assert.match(html, /<fieldset id="sentenceClipOrientationFilter"[^>]*>[\s\S]*?<legend>화면 방향<\/legend>/);
  assert.match(html, /data-sentence-clip-orientation-choice="landscape"[^>]*aria-pressed="true"[^>]*>가로형<\/button>/);
  assert.match(html, /data-sentence-clip-orientation-choice="portrait"[^>]*aria-pressed="false"[^>]*>세로형<\/button>/);
  assert.doesNotMatch(html, /<select id="(?:media|sentenceClip)OrientationFilter"/);
  assert.match(js, /wireMediaOrientationButtons\(\)/);
  assert.match(js, /wireSentenceClipOrientationButtons\(\)/);
  assert.match(css, /\.media-orientation-switch\s*\{/);
  assert.match(css, /\.media-orientation-switch button\[aria-pressed="true"\]/);
});

test("Given a fresh media workspace, When cards render, Then landscape is default and portrait frames align to nine by sixteen", () => {
  assert.match(html, /data-media-orientation-choice="all"[^>]*aria-pressed="false"/);
  assert.match(html, /data-media-orientation-choice="landscape"[^>]*aria-pressed="true"/);
  assert.match(html, /data-sentence-clip-orientation-choice="all"[^>]*aria-pressed="false"/);
  assert.match(html, /data-sentence-clip-orientation-choice="landscape"[^>]*aria-pressed="true"/);
  assert.match(js, /mediaOrientation:\s*"landscape"/);
  assert.match(js, /sentenceClipOrientation:\s*"landscape"/);
  assert.match(js, /state\.sentenceClipOrientation === "portrait"\s*\?\s*9\s*\/\s*16/);
  assert.match(css, /\.media-result-grid\.view-card\.orientation-portrait \.media-card-thumb,[\s\S]*?\.sentence-clip-result-list\.view-card\.orientation-portrait \.media-card-thumb\s*\{[\s\S]*?aspect-ratio:\s*9\s*\/\s*16;/);
});

test("Given a sentence, When maximum search runs, Then each enabled provider is requested once at its own maximum", () => {
  assert.match(js, /async function searchSentenceClips\(/);
  assert.match(js, /mediaSearchModel\.providerMaxPerPage\(provider\)/);
  assert.match(js, /searchProviderMedia\(\{[\s\S]*?provider:\s*provider,[\s\S]*?orientation:\s*state\.sentenceClipOrientation/);
  assert.match(js, /Promise\.all\(enabledProviders\.map/);
  assert.match(js, /on\(els\.searchSentenceClipsButton, "click", searchSentenceClips\);/);
  assert.match(js, /wireImeSafeSearchInput\(els\.sentenceClipSearchInput/);
  assert.doesNotMatch(js, /mediaScriptModel|mediaScriptSceneModel|analyzeMediaScript|rankMediaScriptCandidates/);
});

test("Given hundreds of results, When the sentence finder renders, Then it virtualizes card or list batches with existing clip actions", () => {
  assert.match(html, /<script defer src="\.\/sentence-clip-virtual-list\.js"><\/script>/);
  assert.equal(fs.existsSync(virtualListPath), true, "sentence clip virtual list module should exist");
  const virtualListSource = fs.readFileSync(virtualListPath, "utf8");
  const virtualList = require(virtualListPath);

  assert.deepEqual(virtualList.createBatchRanges(53, 24), [
    { start: 0, end: 24 },
    { start: 24, end: 48 },
    { start: 48, end: 53 },
  ]);
  assert.match(js, /function renderSentenceClipResults\(/);
  assert.match(js, /sentenceClipVirtualList\.create\(/);
  assert.match(js, /function setSentenceClipLayoutMode\(/);
  assert.match(js, /state\.mediaWorkspaceMode === "sentence" \|\| state\.mediaView === "search"/);
  assert.match(virtualListSource, /new IntersectionObserver\(/);
  assert.match(virtualListSource, /function unmountBatch\(/);
  assert.match(js, /image\.loading = "lazy"/);
  assert.match(js, /data-media-orientation/);
  assert.match(js, /--media-aspect-ratio/);
  assert.match(js, /시퀀스에 추가/);
  assert.match(js, /보관함 추가/);
  assert.match(js, /편집하기/);
  assert.match(js, /출처/);
  assert.match(css, /\.sentence-clip-result-list/);
  assert.match(css, /\.sentence-clip-virtual-batch/);
  assert.match(css, /\.sentence-clip-result-row/);
  assert.match(css, /aspect-ratio:\s*var\(--media-aspect-ratio/);
  assert.match(css, /\.media-card-thumb img[\s\S]*?object-fit:\s*contain/);
  assert.match(css, /\.media-card-actions button[\s\S]*?white-space:\s*nowrap/);
  assert.match(css, /@media\s+(?:screen and\s+)?\(max-width:\s*620px\)[\s\S]*?\.sentence-clip-result-list\.view-list/);
});

test("Given sentence results, When the shared size slider changes, Then cards and virtual batches resize", () => {
  const vm = require("node:vm");
  const functions = ["normalizeMediaCardSize", "mediaCardSizeStageLabel", "updateMediaCardSize", "resetMediaCardSize", "applySentenceClipDisplaySettings", "sentenceClipBatchHeight"];
  const properties = {};
  const slider = { value: "320", setAttribute() {} };
  const context = {
    state: { mediaCardSize: 184, sentenceClipLayoutMode: "card", sentenceClipOrientation: "all", sentenceClipResults: Array.from({ length: 24 }, () => ({ width: 640, height: 360 })) },
    els: { sentenceClipCardSizeRange: slider, sentenceClipResultList: { classList: { toggle() {} }, style: { setProperty(key, value) { properties[key] = value; } } } },
    window: { innerWidth: 1280 },
    clampNumberValue: (value, fallback, min, max) => Math.max(min, Math.min(max, Number(value) || fallback)),
    mediaOrientationCardWidth: size => size,
    applyMediaOrientationLayout: (list, orientation, size) => list.style.setProperty("--media-card-min", size + "px"),
    saveMediaDisplaySettings() {},
    applyMediaDisplaySettings() { context.applySentenceClipDisplaySettings(); },
    sentenceClipVirtualController: { refreshEstimates() {} },
  };
  vm.createContext(context);
  for (const name of functions) {
    const start = js.indexOf("  function " + name + "(");
    const end = js.indexOf("\n  }", start) + 4;
    vm.runInContext(js.slice(start, end), context);
  }
  context.updateMediaCardSize({ currentTarget: slider });
  assert.equal(context.state.mediaCardSize, 320);
  assert.equal(properties["--media-card-min"], "320px");
  assert.equal(context.sentenceClipBatchHeight(0, 24, { clientWidth: 700 }), 3952);
  context.resetMediaCardSize();
  assert.equal(context.state.mediaCardSize, 184);
});
