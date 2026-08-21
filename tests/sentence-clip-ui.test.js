"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const css = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");

test("Given the media tool, When sentence search opens, Then only the direct finder controls are present", () => {
  assert.match(html, /id="mediaSentenceWorkspaceTab"[^>]*>문장 클립 찾기</);
  assert.match(html, /id="sentenceClipSearchInput"[^>]*inputmode="search"/);
  assert.match(html, /id="searchSentenceClipsButton"[^>]*>최대 검색</);
  assert.match(html, /data-sentence-clip-type="photo"/);
  assert.match(html, /data-sentence-clip-type="video"/);
  assert.match(html, /id="sentenceClipProviderFilter"/);
  assert.match(html, /id="sentenceClipCapacity"/);
  assert.match(html, /id="sentenceClipResultList"/);
  assert.doesNotMatch(html, /media-script-model\.js|media-script-scene-model\.js/);
  assert.doesNotMatch(html, /대본 클립 찾기|장면 추천|문장별 찾기|문장 분석|분석 및 클립 찾기/);
});

test("Given a sentence, When maximum search runs, Then each enabled provider is requested once at its own maximum", () => {
  assert.match(js, /async function searchSentenceClips\(/);
  assert.match(js, /mediaSearchModel\.providerMaxPerPage\(provider\)/);
  assert.match(js, /searchProviderMedia\(provider, searchType, sentence, 1, providerLimit\)/);
  assert.match(js, /Promise\.all\(enabledProviders\.map/);
  assert.match(js, /on\(els\.searchSentenceClipsButton, "click", searchSentenceClips\);/);
  assert.match(js, /wireImeSafeSearchInput\(els\.sentenceClipSearchInput/);
  assert.doesNotMatch(js, /mediaScriptModel|mediaScriptSceneModel|analyzeMediaScript|rankMediaScriptCandidates/);
});

test("Given hundreds of results, When the sentence finder renders, Then it uses one lazy flat list with existing clip actions", () => {
  assert.match(js, /function renderSentenceClipResults\(/);
  assert.match(js, /image\.loading = "lazy"/);
  assert.match(js, /시퀀스에 추가/);
  assert.match(js, /보관함 추가/);
  assert.match(js, /편집하기/);
  assert.match(js, /출처/);
  assert.match(css, /\.sentence-clip-result-list/);
  assert.match(css, /\.sentence-clip-result-row/);
  assert.match(css, /content-visibility:\s*auto/);
  assert.match(css, /@media\s+(?:screen and\s+)?\(max-width:\s*620px\)[\s\S]*?\.sentence-clip-result-row/);
});
