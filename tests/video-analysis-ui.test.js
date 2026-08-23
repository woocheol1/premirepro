const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");
const controller = fs.readFileSync(path.join(root, "client", "video-analysis-controller.js"), "utf8");
const sceneSplitController = fs.readFileSync(path.join(root, "client", "video-scene-split-controller.js"), "utf8");
const sceneSplitView = fs.readFileSync(path.join(root, "client", "video-scene-split-view.js"), "utf8");
const design = fs.readFileSync(path.join(root, "DESIGN.md"), "utf8");
const i18n = require("../client/i18n.js");
const model = require("../client/video-analysis-model.js");

test("analysis tool is ordered between Library and Project Media", () => {
  // Given
  const libraryIndex = html.indexOf('id="libraryToolButton"');
  const analysisIndex = html.indexOf('id="videoAnalysisToolButton"');
  const projectMediaIndex = html.indexOf('id="projectMediaToolButton"');

  // When / Then
  assert.ok(libraryIndex >= 0);
  assert.ok(analysisIndex > libraryIndex);
  assert.ok(projectMediaIndex > analysisIndex);
  assert.match(html, /id="videoAnalysisToolButton"[^>]*data-i18n-description="nav\.videoAnalysis\.description"/);
  assert.match(html, /<strong[^>]*data-i18n="nav\.videoAnalysis\.title"[^>]*>분석<\/strong>/);
});

test("analysis surface exposes source, player, timeline and status contracts", () => {
  // Given
  const requiredIds = [
    "videoAnalysisDetail",
    "videoAnalysisFileInput",
    "addVideoAnalysisFilesButton",
    "addVideoAnalysisFolderButton",
    "videoAnalysisFolderInput",
    "startVideoAnalysisButton",
    "videoAnalysisSourceList",
    "toggleAllVideoAnalysisSources",
    "videoAnalysisSourceSort",
    "videoAnalysisPlayer",
    "videoAnalysisSceneInspector",
    "videoAnalysisSceneDetailTab",
    "videoAnalysisSceneListTab",
    "videoAnalysisSceneList",
    "videoAnalysisTimeline",
    "videoAnalysisTracks",
    "videoAnalysisStatusDock",
    "cancelVideoAnalysisButton",
    "exportVideoAnalysisButton"
  ];

  // When / Then
  requiredIds.forEach((id) => assert.match(html, new RegExp(`id="${id}"`), id));
  assert.match(html, /분석 타임라인/);
  assert.match(html, /클릭·드래그 탐색/);
  assert.match(html, /id="videoAnalysisFileInput"[^>]*multiple/);
  assert.match(html, /id="videoAnalysisFolderInput"[^>]*(?:webkitdirectory[^>]*directory|directory[^>]*webkitdirectory)/);
  assert.doesNotMatch(html, /id="addVideoAnalysisFileButton"/);
  assert.match(html, /id="videoAnalysisPlayer"[^>]*preload="metadata"/);
});

test("video analysis modules load before the panel controller", () => {
  // Given
  const modelIndex = html.indexOf("video-analysis-model.js");
  const runtimeIndex = html.indexOf("video-analysis-runtime.js");
  const controllerIndex = html.indexOf("video-analysis-controller.js");
  const indexIndex = html.indexOf('src="./index.js"');

  // When / Then
  assert.ok(modelIndex >= 0);
  assert.ok(runtimeIndex > modelIndex);
  assert.ok(controllerIndex > runtimeIndex);
  assert.ok(indexIndex > controllerIndex);
});

test("file picker advertises every video extension accepted by the analysis model", () => {
  // Given
  const input = html.match(/id="videoAnalysisFileInput"[^>]*accept="([^"]+)"/);

  // When / Then
  assert.ok(input, "analysis file picker accept contract is missing");
  model.VIDEO_EXTENSIONS.forEach((extension) => {
    assert.ok(input[1].split(",").includes(`.${extension}`), `missing .${extension}`);
  });
});

test("all supported locales include analysis navigation labels", () => {
  // Given
  const expectations = {
    ko: ["분석", "영상 의미"],
    en: ["Analysis", "Video meaning"],
    ja: ["分析", "動画の意味"]
  };

  // When / Then
  Object.entries(expectations).forEach(([locale, values]) => {
    assert.equal(i18n.translate("nav.videoAnalysis.title", locale), values[0]);
    assert.equal(i18n.translate("nav.videoAnalysis.subtitle", locale), values[1]);
    assert.notEqual(i18n.translate("nav.videoAnalysis.description", locale), "nav.videoAnalysis.description");
  });
});

test("analysis layout uses scoped token-driven responsive styles", () => {
  // Given
  const sectionStart = css.indexOf(".video-analysis-detail");
  const section = sectionStart >= 0 ? css.slice(sectionStart) : "";

  // When / Then
  assert.match(section, /\.video-analysis-source-strip/);
  assert.match(section, /\.video-analysis-track\[data-track="scenes"\]/);
  assert.match(section, /@media all and \(max-width:\s*980px\)/);
  assert.match(section, /@media all and \(max-width:\s*620px\)/);
  assert.doesNotMatch(section, /#[0-9a-f]{3,8}/i);
});

test("analysis uses a compact two-stage layout in wide short panels", () => {
  // Given
  const sectionStart = css.indexOf(".video-analysis-detail");
  const section = sectionStart >= 0 ? css.slice(sectionStart) : "";

  // When / Then
  assert.match(section, /@media all and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-workspace\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) auto/);
  assert.match(section, /@media all and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-title-block\s*\{[\s\S]*?display:\s*none/);
  assert.match(section, /@media all and \(min-width:\s*981px\) and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-scroll-body\s*\{[\s\S]*?display:\s*grid/);
  assert.match(section, /@media all and \(min-width:\s*981px\) and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-source-panel\s*\{[\s\S]*?grid-column:\s*1/);
  assert.match(section, /@media all and \(min-width:\s*981px\) and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-preview-grid\s*\{[\s\S]*?grid-column:\s*2/);
  assert.match(section, /@media all and \(min-width:\s*981px\) and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-timeline\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1/);
  assert.match(section, /--video-analysis-short-preview-min-height:\s*280px/);
  assert.match(section, /--video-analysis-short-timeline-min-height:\s*124px/);
  assert.match(section, /--video-analysis-short-timeline-empty-height:\s*84px/);
  assert.match(section, /@media all and \(min-width:\s*981px\) and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-scroll-body\s*\{[\s\S]*?grid-template-rows:\s*auto minmax\(var\(--video-analysis-short-preview-min-height\),\s*1fr\) auto[\s\S]*?overflow-y:\s*auto/);
  assert.match(section, /@media all and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-player-panel\s*\{[\s\S]*?display:\s*grid[\s\S]*?grid-template-rows:\s*auto minmax\(0,\s*1fr\) auto/);
  assert.match(section, /@media all and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-player-shell\s*\{[\s\S]*?height:\s*auto[\s\S]*?max-height:\s*none/);
  assert.match(section, /@media all and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-player-shell video\s*\{[\s\S]*?position:\s*absolute[\s\S]*?inset:\s*0[\s\S]*?max-height:\s*100%/);
  assert.match(section, /@media all and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-scroll-body > \.video-analysis-timeline\s*\{[\s\S]*?min-height:\s*var\(--video-analysis-short-timeline-min-height\)/);
  assert.match(section, /@media all and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-tracks\.empty\s*\{[\s\S]*?min-height:\s*var\(--video-analysis-short-timeline-empty-height\)/);
  assert.match(section, /@media all and \(min-width:\s*981px\) and \(max-width:\s*1800px\) and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-section-heading\s*\{[\s\S]*?flex-direction:\s*column/);
  assert.match(section, /@media all and \(min-width:\s*981px\) and \(max-width:\s*1800px\) and \(max-height:\s*700px\)[\s\S]*?\.video-analysis-source-tools button[\s\S]*?white-space:\s*nowrap/);
  assert.match(css, /\.video-analysis-source-empty,[\s\S]*?word-break:\s*keep-all/);
});

test("scene list is the primary inspector view and timeline labels can wrap", () => {
  // Given
  const sectionStart = css.indexOf(".video-analysis-detail");
  const section = sectionStart >= 0 ? css.slice(sectionStart) : "";
  const narrowStart = section.lastIndexOf("@media all and (max-width: 620px)");
  const narrowSection = narrowStart >= 0 ? section.slice(narrowStart) : "";

  // When / Then
  assert.match(html, /id="videoAnalysisSceneDetailTab"[^>]*aria-selected="false"/);
  assert.match(html, /id="videoAnalysisSceneDetailPanel"[^>]*hidden/);
  assert.match(html, /id="videoAnalysisSceneListTab"[^>]*aria-selected="true"/);
  assert.match(html, /id="videoAnalysisSceneListPanel"(?![^>]*hidden)/);
  assert.match(section, /\.video-analysis-scene-block\s*\{[\s\S]*?white-space:\s*normal/);
  assert.match(controller, /video-analysis-scene-index/);
  assert.match(controller, /video-analysis-scene-title/);
  assert.match(section, /\.video-analysis-scene-index\s*\{/);
  assert.match(section, /\.video-analysis-scene-title\s*\{[\s\S]*?-webkit-line-clamp:\s*2/);
  assert.match(section, /@media all and \(max-width:\s*980px\)[\s\S]*?\.video-analysis-scene-inspector\s*\{[\s\S]*?order:\s*-1/);
  assert.match(narrowSection, /\.video-analysis-scene-list-item\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(narrowSection, /\.video-analysis-selected-scene-row\s*\{[\s\S]*?display:\s*grid/);
  assert.match(narrowSection, /\.video-analysis-ruler-mark span\s*\{[\s\S]*?display:\s*none/);
});

test("analysis numeric decisions are centralized as component tokens", () => {
  // Given
  const sectionStart = css.indexOf(".video-analysis-detail");
  const section = sectionStart >= 0 ? css.slice(sectionStart) : "";

  // When / Then
  [
    "--video-analysis-space-1",
    "--video-analysis-space-2",
    "--video-analysis-space-3",
    "--video-analysis-control-height",
    "--video-analysis-radius-control",
    "--video-analysis-radius-panel",
    "--video-analysis-font-caption",
    "--video-analysis-font-control",
    "--video-analysis-motion-fast",
    "--video-analysis-ease-out"
  ].forEach((token) => assert.match(section, new RegExp(token)));
  assert.match(design, /Analysis component numeric tokens/);
});

test("DESIGN documents the interactive analysis timeline contract", () => {
  // Given / When / Then
  assert.match(design, /\.video-analysis-\*/);
  assert.match(design, /V1 프레임/);
  assert.match(design, /AI 장면/);
  assert.match(design, /A1 음성/);
  assert.match(design, /clicking or pointer-dragging/);
  assert.match(design, /장면 목록/);
});

test("analysis keeps semantic work and scene splitting in separate accessible tabs", () => {
  // Given
  const requiredIds = [
    "videoAnalysisSemanticTab",
    "videoSceneSplitTab",
    "videoSceneSplitPanel",
    "videoSceneSplitFileInput",
    "detectVideoScenesButton",
    "videoSceneSplitProgress",
    "videoSceneSplitProgressLabel",
    "videoSceneSplitSourceList",
    "videoSceneSplitList",
    "videoSceneCardSizeRange",
    "addSelectedVideoSceneButton",
    "addCheckedVideoScenesButton",
    "addAllVideoScenesButton"
  ];

  // When / Then
  requiredIds.forEach((id) => assert.match(html, new RegExp(`id="${id}"`)));
  assert.match(html, /class="video-analysis-mode-tabs" role="tablist"/);
  assert.match(html, /id="videoSceneSplitFileInput"[^>]*multiple/);
  assert.doesNotMatch(html, /id="videoSceneSplitPlayer"/);
  assert.match(html, /video-scene-split-controller\.js/);
  assert.match(html, /video-scene-split-view\.js/);
  assert.match(html, /video-scene-split-model\.js/);
  assert.match(sceneSplitController, /insertSceneSplitSegments/);
});

test("scene split progress and card playback preserve visible feedback", () => {
  // Given
  const cardFn = sceneSplitView.match(/function createSceneCard\(segment\) \{([\s\S]*?)\n    function mountNextBatch/);

  // When / Then
  assert.ok(cardFn, "scene card renderer is missing");
  assert.match(html, /id="videoSceneSplitProgress"[^>]*max="100"/);
  assert.match(sceneSplitView, /element\("videoSceneSplitProgress"\)/);
  assert.ok(cardFn[1].indexOf('append(visual, "img", "video-scene-card-image")') < cardFn[1].indexOf("if (active)"));
  assert.match(cardFn[1], /video\.poster\s*=\s*fileUrl\(segment\.thumbnailPath\)/);
  assert.match(cardFn[1], /image\.addEventListener\("error"[\s\S]*segment\.sourcePosterPath/);
  assert.match(cardFn[1], /segment\.sourceSceneIndex\s*<\s*12\s*\?\s*"eager"\s*:\s*"lazy"/);
  assert.match(css, /\.video-scene-card-video:not\(\.is-ready\)\s*\{[\s\S]*opacity:\s*0/);
});

test("scene play hover keeps the first frame visible under analysis-wide button styling", () => {
  // Given
  const analysisSection = css.slice(css.indexOf(".video-analysis-detail"));
  const finePointerSection = analysisSection.match(/@media \(hover:\s*hover\) and \(pointer:\s*fine\) \{([\s\S]*?)\n\}/);

  // When / Then
  assert.ok(finePointerSection, "fine-pointer interaction styles are missing");
  assert.match(
    finePointerSection[1],
    /\.video-analysis-detail button\.video-scene-card-play:not\(:disabled\):hover\s*\{[\s\S]*?background-color:\s*transparent/,
    "the full-card play target must stay transparent instead of covering the first frame"
  );
});

test("completed inline scenes can restart from their exact in point", () => {
  // Given / When / Then
  assert.match(sceneSplitView, /data-scene-replay/);
  assert.match(sceneSplitView, /classList\.add\("is-ended"\)/);
  assert.match(sceneSplitView, /video\.addEventListener\("seeked",\s*playRange,\s*\{ once:\s*true \}\)[\s\S]*video\.currentTime\s*=\s*segment\.startSeconds/);
  assert.match(sceneSplitView, /function markEnded\(\)[\s\S]*video\.currentTime\s*>=\s*segment\.endSeconds/);
  assert.match(sceneSplitView, /replay[\s\S]*handlers\.selectSegment\(replay\.getAttribute\("data-scene-replay"\), true\)/);
});

test("scene cards omit repeated filenames and show large n-total time metadata", () => {
  // Given
  const cardFn = sceneSplitView.match(/function createSceneCard\(segment\) \{([\s\S]*?)\n    function mountNextBatch/);

  // When / Then
  assert.ok(cardFn, "scene card renderer is missing");
  assert.doesNotMatch(cardFn[1], /append\(info,\s*"strong",\s*"",\s*segment\.sourceName\)/);
  assert.match(cardFn[1], /"장면 "\s*\+\s*String\(segment\.sourceSceneIndex\s*\+\s*1\)\s*\+\s*"\/"\s*\+\s*String\(currentSegments\.length\)/);
  assert.match(css, /\.video-scene-card-index\s*\{[\s\S]*font-size:\s*var\(--video-scene-card-index-font\)/);
  assert.match(css, /\.video-scene-card-range\s*\{[\s\S]*font-size:\s*var\(--video-scene-card-time-font\)/);
});

test("scene splitting and readable semantic timelines use scoped design tokens", () => {
  // Given
  const sectionStart = css.indexOf(".video-analysis-detail");
  const section = sectionStart >= 0 ? css.slice(sectionStart) : "";

  // When / Then
  assert.match(section, /--video-analysis-readable-scene-width/);
  assert.match(section, /--video-scene-card-width/);
  assert.match(section, /\.video-scene-split-grid/);
  assert.match(section, /\.video-scene-card:hover \.video-scene-card-actions/);
  assert.match(section, /content-visibility:\s*auto/);
  assert.match(controller, /var\(--video-analysis-readable-scene-width\)/);
  assert.match(design, /Analysis mode tabs separate/);
});

test("scene cards mount progressively and avoid rebuilding for checkbox or size changes", () => {
  // Given / When / Then
  assert.match(sceneSplitView, /CARD_BATCH_SIZE\s*=\s*72/);
  assert.match(sceneSplitView, /image\.loading\s*=\s*segment\.sourceSceneIndex\s*<\s*12\s*\?\s*"eager"\s*:\s*"lazy"/);
  assert.match(sceneSplitView, /image\.decoding\s*=\s*"async"/);
  assert.match(sceneSplitController, /function setChecked[\s\S]*?view\.updateControls\(state, busy\)/);
  assert.match(sceneSplitController, /function setCardSize[\s\S]*?view\.setCardSize\(state\.cardSize\)/);
});
