"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

test("Given the subtitle review stage When it renders Then generated and timeline sources are distinct", () => {
  // Given
  const html = read("client/index.html");

  // When
  const review = html.slice(
    html.indexOf('data-subtitle-stage-panel="review"'),
    html.indexOf('data-subtitle-stage-panel="deliver"')
  );

  // Then
  assert.match(html, /subtitle-source-model\.js/);
  assert.match(html, /subtitle-managed-srt\.js/);
  assert.match(review, /id="subtitleReviewSourceSwitch"/);
  assert.match(review, /data-subtitle-review-source="generated"[\s\S]*?분석 생성 자막/);
  assert.match(review, /data-subtitle-review-source="timeline"[\s\S]*?타임라인 캡션/);
  assert.match(review, /id="subtitleTimelineTrackSelect"/);
  assert.match(review, /id="refreshTimelineCaptionsButton"/);
  assert.match(review, /data-subtitle-subtab="preview"[^>]*>자막 미리보기</);
  assert.match(html, /id="subtitleTimelineSrtModal"/);
  assert.match(html, /id="subtitleTimelineSrtPath"/);
  assert.match(html, /id="loadExistingSubtitleTimelineSrtButton"/);
  assert.match(html, /id="waitSubtitleTimelineSrtButton"/);
  assert.match(html, /id="cancelSubtitleTimelineSrtWaitButton"/);
  assert.doesNotMatch(review, /subtitleHistoryTab|subtitleHistoryPanel|data-subtitle-subtab="history"/);
  assert.doesNotMatch(html, /id="recognizeSequenceCaptionsButton"/);
});

test("Given timeline captions When they load Then selected track is cached without reflow or history persistence", () => {
  // Given
  const js = read("client/index.js");

  // When
  const load = js.match(/async function loadTimelineCaptionSource\(options\) \{([\s\S]*?)\n  function handleTimelineCaptionTrackChange/);

  // Then
  assert.ok(load, "timeline caption source loader is missing");
  assert.match(load[1], /formatSubtitleTimelineSrtTime\(snapshot\.signature\.mtimeMs\)/);
  assert.match(load[1], /resolveSubtitleTimelineManagedSnapshot/);
  assert.match(load[1], /node\.fs\.readFileSync/);
  assert.match(load[1], /subtitleManagedSrt\.normalizeSrtText/);
  assert.match(load[1], /subtitleNgModel\.parseSrtEntries/);
  assert.match(load[1], /captionResultFromSequence/);
  assert.match(load[1], /rememberTimeline/);
  assert.doesNotMatch(load[1], /readSequenceCaptions|applySubtitleReflowToResult|saveSubtitleHistoryRecord/);
});

test("Given source controls When they are wired Then source switching and track selection reuse the current editor", () => {
  // Given
  const js = read("client/index.js");
  assert.match(js, /function formatSubtitleTimelineSrtElapsed\(startedAt\)/);
  assert.match(js, /setInterval\(renderSubtitleTimelineSrtModal,\s*1000\)/);
  assert.match(js, /formatSubtitleTimelineSrtTime\(snapshot\.signature && snapshot\.signature\.mtimeMs\)/);
  const css = read("client/styles.css");

  assert.match(js, /function openSubtitleTimelineSrtModal\(snapshot\)/);
  assert.match(js, /function startSubtitleTimelineSrtWait\(snapshot\)/);
  assert.match(js, /function cancelSubtitleTimelineSrtWait\(/);
  // When / Then
  assert.match(js, /function activateSubtitleReviewSource\(source/);
  assert.match(js, /on\(els\.subtitleReviewSourceSwitch,\s*"click",\s*handleSubtitleReviewSourceClick\)/);
  assert.match(js, /on\(els\.subtitleTimelineTrackSelect,\s*"change",\s*handleTimelineCaptionTrackChange\)/);
  assert.match(js, /on\(els\.refreshTimelineCaptionsButton,\s*"click",\s*refreshTimelineCaptionsImmediately\)/);
  assert.match(js, /setAttribute\("inert",\s*""\)/);
  assert.match(js, /event\.key !== "Tab"/);
  assert.match(js, /event\.shiftKey/);
  assert.match(js, /last\.focus\(\)/);
  assert.match(js, /renderSubtitlePreviewForSelectedVariant\(\)/);
  assert.match(css, /\.subtitle-review-source-panel\s*\{/);
  assert.match(css, /\.subtitle-review-source-switch button\.active\s*\{/);
  assert.match(css, /@media \(max-width:\s*620px\)/);
});

test("Given a timeline review result When correction completes Then generated history is not overwritten", () => {
  // Given
  const js = read("client/index.js");

  // When
  const persist = js.match(/function persistCurrentSubtitleHistoryRecord\(\) \{([\s\S]*?)\n  function/);

  // Then
  assert.ok(persist, "subtitle history persistence helper is missing");
  assert.match(persist[1], /state\.subtitleReviewSource === "timeline"/);
});

test("Given an edited timeline caption source When it is applied Then the source fingerprint is rechecked and a named copy is created", () => {
  // Given
  const js = read("client/index.js");

  // When
  const verify = js.match(/async function verifyTimelineCaptionSourceUnchanged\(result\) \{([\s\S]*?)\n  async function createCaptionTrackFromSubtitleResult/);
  const name = js.match(/function subtitleCaptionTrackName\(result, mode\) \{([\s\S]*?)\n  async function/);

  // Then
  assert.ok(verify, "timeline caption fingerprint verifier is missing");
  assert.match(verify[1], /node\.fs\.statSync/);
  assert.match(verify[1], /subtitleManagedSrt\.fileSignature/);
  assert.match(verify[1], /subtitleManagedSrt\.signatureChanged/);
  assert.match(verify[1], /관리 SRT가 변경/);
  assert.doesNotMatch(verify[1], /readSequenceCaptions/);
  assert.match(js, /await verifyTimelineCaptionSourceUnchanged\(result\)/);
  assert.ok(name, "caption track naming helper is missing");
  assert.match(name[1], /timelineCaptionSource/);
  assert.match(name[1], /수정본/);
});

test("Given subtitle text edit mode When text is selected Then partial formatting controls are available", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");
  const review = html.slice(
    html.indexOf('data-subtitle-stage-panel="review"'),
    html.indexOf('data-subtitle-stage-panel="deliver"')
  );

  assert.match(html, /subtitle-rich-text-model\.js/);
  assert.match(review, /id="subtitleTextFormatToolbar"[^>]*hidden/);
  assert.match(review, /id="subtitleFormatBoldButton"/);
  assert.match(review, /id="subtitleFormatItalicButton"/);
  assert.match(review, /id="subtitleFormatFontInput"/);
  assert.match(review, /id="subtitleFormatSizeInput"/);
  assert.match(review, /id="clearSubtitleFormatButton"/);
  assert.match(js, /function captureSubtitleTextSelection\(\)/);
  assert.match(js, /function applySubtitleTextFormat\(patch\)/);
  assert.match(js, /selectionchange/);
  assert.match(js, /한 자막 안에서 글자를 선택하세요/);
  assert.match(css, /\.subtitle-text-format-toolbar\s*\{/);
});

test("Given styled subtitle text When rows split or merge Then style ranges move with their text", () => {
  const source = read("client/index.js");

  assert.match(source, /function preserveSubtitleSplitStyles\(sourceEntries, resultEntries, index, rightText\)/);
  assert.match(source, /preserveSubtitleSplitStyles\(sourceEntries, result\.entries, index, result\.entries\[targetIndex\]\.text\)/);
  assert.match(source, /function preserveSubtitleMergeStyles\(sourceEntries, resultEntries, index\)/);
  assert.match(source, /preserveSubtitleMergeStyles\(sourceEntries, result\.entries, index\)/);
  assert.match(source, /targetIndex = [^;]+;\s*preserveSubtitleSplitStyles\([^)]+\);\s*state\.activeSubtitlePreviewIndex/);
  assert.match(source, /preserveSubtitleMergeStyles\(sourceEntries, result\.entries, index\);\s*state\.activeSubtitlePreviewIndex/);
  assert.match(source, /clone\.styleRuns = subtitleRichTextModel\.normalizeRuns\(clone\.text, entry\.styleRuns\)/);
});

test("Given partial subtitle styles When delivery opens Then styled graphics can be applied separately", () => {
  const html = read("client/index.html");
  const source = read("client/index.js");
  const deliver = html.slice(html.indexOf('data-subtitle-stage-panel="deliver"'), html.indexOf('id="subtitleCommandDock"'));

  assert.match(html, /subtitle-rich-text-renderer\.js/);
  assert.match(deliver, /id="applySubtitleGraphicButton"[^>]*>서식 그래픽 적용<\/button>/);
  assert.match(source, /function subtitleResultHasRichText\(result\)/);
  assert.match(source, /function renderSubtitleGraphicFiles\(result, context\)/);
  assert.match(source, /async function applyStyledSubtitleGraphics\(\)/);
  assert.match(source, /type:\s*"createSubtitleGraphicTrack"/);
  assert.match(source, /await verifyTimelineCaptionSourceUnchanged\(state\.subtitleResult\)/);
  assert.match(source, /node\.fs\.writeFileSync\(filePath, node\.Buffer\.from\(base64, "base64"\)\)/);
});
