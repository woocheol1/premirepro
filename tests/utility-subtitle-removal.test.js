const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const modelPath = path.join(repoRoot, "client", "utility-subtitle-removal-model.js");

test("utility subtitle removal model builds a single delogo filter", () => {
  const model = require(modelPath);
  const filter = model.buildDelogoFilter({
    mode: "delogo",
    x: 220,
    y: 820,
    width: 1480,
    height: 160,
    showArea: false
  }, { width: 1920, height: 1080 });

  assert.equal(filter, "delogo=x=220:y=820:w=1480:h=160:show=0");
});

test("utility subtitle removal model uses show=1 for area preview", () => {
  const model = require(modelPath);
  const filter = model.buildDelogoFilter({
    mode: "delogo",
    x: 220,
    y: 820,
    width: 1480,
    height: 160,
    showArea: true
  }, { width: 1920, height: 1080 });

  assert.equal(filter, "delogo=x=220:y=820:w=1480:h=160:show=1");
});

test("utility subtitle removal model prefers segment delogo filters over a single box", () => {
  const model = require(modelPath);
  const filter = model.buildDelogoFilter({
    mode: "delogo",
    x: 1,
    y: 1,
    width: 10,
    height: 10,
    segments: [
      { start: 0, end: 30, x: 220, y: 840, width: 1480, height: 120 },
      { start: 30, end: 90, x: 180, y: 800, width: 1560, height: 180 }
    ]
  }, { width: 1920, height: 1080 });

  assert.equal(
    filter,
    "delogo=x=220:y=840:w=1480:h=120:show=0:enable='between(t,0,30)',delogo=x=180:y=800:w=1560:h=180:show=0:enable='between(t,30,90)'"
  );
});

test("utility subtitle removal model merges with existing vf filters and adds preview duration", () => {
  const model = require(modelPath);
  const args = model.buildFfmpegDelogoArgs({
    inputPath: "C:\\in\\clip.mp4",
    outputPath: "C:\\out\\clip-delogo.mp4",
    existingVideoFilter: "scale=1920:-2",
    previewOnly: true,
    delogo: {
      mode: "delogo",
      x: 220,
      y: 820,
      width: 1480,
      height: 160
    },
    resolution: { width: 1920, height: 1080 }
  });

  assert.deepEqual(args.slice(0, 3), ["-y", "-i", "C:\\in\\clip.mp4"]);
  assert.equal(args[args.indexOf("-vf") + 1], "scale=1920:-2,delogo=x=220:y=820:w=1480:h=160:show=0");
  assert.equal(args[args.indexOf("-t") + 1], "10");
  assert.match(args.join(" "), /-c:v libx264 -crf 23 -preset fast -c:a copy/);
});

test("utility subtitle removal model rejects boxes outside the video bounds", () => {
  const model = require(modelPath);

  assert.throws(() => {
    model.buildDelogoFilter({
      mode: "delogo",
      x: 1800,
      y: 900,
      width: 200,
      height: 240
    }, { width: 1920, height: 1080 });
  }, /outside video bounds/);
});

test("utility subtitle removal model creates unique non-overwriting output paths", () => {
  const model = require(modelPath);
  const target = model.uniqueSubtitleRemovalOutputPath("C:\\media\\clip.mp4", {
    outputDir: "C:\\tf-agent\\subtitle-removal",
    previewOnly: false,
    exists: (candidate) => /clip-delogo\.mp4$/i.test(candidate)
  });

  assert.equal(target, "C:\\tf-agent\\subtitle-removal\\clip-delogo-2.mp4");
});

test("utility subtitle removal model keeps Codex unresolved clips without fallback boxes", () => {
  const model = require(modelPath);
  const reviewed = model.validateCodexAnalysis({
    clips: [
      { clipId: "clip-1", enabled: false },
      { clipId: "clip-2", enabled: true }
    ]
  }, [
    { id: "clip-1", resolution: { width: 1920, height: 1080 } },
    { id: "clip-2", resolution: { width: 1920, height: 1080 } }
  ]);

  assert.deepEqual(reviewed, [
    { clipId: "clip-1", enabled: false, mode: "delogo", areaStatus: "unresolved", areaSource: "codex" },
    { clipId: "clip-2", enabled: false, mode: "delogo", areaStatus: "unresolved", areaSource: "codex" }
  ]);
});

test("utility subtitle removal model refuses unresolved clips before ffmpeg args", () => {
  const model = require(modelPath);

  assert.throws(() => {
    model.resolvedDelogoConfigForClip({
      id: "clip-1",
      enabled: true,
      areaStatus: "unresolved",
      areaSource: "unresolved",
      resolution: { width: 1920, height: 1080 }
    }, { previewOnly: true });
  }, /unresolved subtitle removal area/i);
});

test("utility subtitle removal model allows manual areas after explicit confirmation", () => {
  const model = require(modelPath);
  const config = model.resolvedDelogoConfigForClip({
    id: "clip-1",
    enabled: true,
    areaStatus: "resolved",
    areaSource: "manual",
    x: 220,
    y: 820,
    width: 1480,
    height: 160,
    resolution: { width: 1920, height: 1080 }
  }, { previewOnly: true, showArea: true });

  assert.equal(config.areaSource, "manual");
  assert.equal(config.previewOnly, true);
  assert.equal(model.buildDelogoFilter(config, { width: 1920, height: 1080 }), "delogo=x=220:y=820:w=1480:h=160:show=1");
});

test("utility subtitle removal stays disabled while its source remains archived", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const host = fs.readFileSync(path.join(repoRoot, "host", "index.jsx"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const archivedHtml = fs.readFileSync(path.join(repoRoot, "client", "utility-subtitle-removal.disabled.html"), "utf8");
  const archivedJs = fs.readFileSync(path.join(repoRoot, "client", "utility-subtitle-removal.disabled.js"), "utf8");
  const archivedHost = fs.readFileSync(path.join(repoRoot, "host", "utility-subtitle-removal.disabled.jsx"), "utf8");
  const archivedCss = fs.readFileSync(path.join(repoRoot, "client", "utility-subtitle-removal.disabled.css"), "utf8");
  const layoutRule = archivedCss.match(/(?:^|\n)\.utility-subtitle-removal-grid\s*\{([\s\S]*?)\}/);
  const optionsRule = archivedCss.match(/(?:^|\n)\.utility-subtitle-removal-options\s*\{([\s\S]*?)\}/);
  const detailRule = archivedCss.match(/(?:^|\n)\.utility-subtitle-removal-detail\s*\{([\s\S]*?)\}/);
  const clipListRule = archivedCss.match(/(?:^|\n)\.utility-subtitle-clip-list\s*\{([\s\S]*?)\}/);
  const resultListRule = archivedCss.match(/(?:^|\n)\.utility-subtitle-result-list\s*\{([\s\S]*?)\}/);
  const progressStepsRule = archivedCss.match(/(?:^|\n)\.utility-subtitle-progress-steps\s*\{([\s\S]*?)\}/);

  assert.doesNotMatch(html, /utilitySubtitleRemovalTabButton/);
  assert.doesNotMatch(html, /utilitySubtitleRemovalPanel|utility-subtitle-removal-model\.js/);
  assert.match(archivedHtml, /utilitySubtitleRemovalPanel/);
  assert.match(archivedHtml, /scanUtilitySubtitleRemovalClipsButton/);
  assert.match(archivedHtml, /analyzeUtilitySubtitleAreasButton/);
  assert.match(archivedHtml, /previewUtilitySubtitleRemovalButton/);
  assert.match(archivedHtml, /applyUtilitySubtitleRemovalButton/);
  assert.match(archivedHtml, /applyUtilitySubtitleManualAreaButton/);
  assert.match(archivedHtml, /utilitySubtitleRemovalProgress/);
  assert.match(archivedHtml, /utilitySubtitleRemovalProgressBar/);
  assert.match(archivedHtml, /utilitySubtitleRemovalProgressStage/);
  assert.match(archivedHtml, /utilitySubtitleRemovalProgressText/);
  assert.match(archivedHtml, /utilitySubtitleRemovalClipList/);
  assert.match(archivedHtml, /utilitySubtitleRemovalResultList/);
  assert.doesNotMatch(archivedHtml, /id="utilitySubtitleXInput"[^>]*value=/);
  assert.doesNotMatch(archivedHtml, /id="utilitySubtitleYInput"[^>]*value=/);
  assert.doesNotMatch(archivedHtml, /id="utilitySubtitleWidthInput"[^>]*value=/);
  assert.doesNotMatch(archivedHtml, /id="utilitySubtitleHeightInput"[^>]*value=/);

  assert.doesNotMatch(js, /TFAgentUtilitySubtitleRemovalModel|utilitySubtitleRemoval/);
  assert.doesNotMatch(js, /"utilitySubtitleRemovalTabButton"/);
  assert.doesNotMatch(js, /on\(els\.utilitySubtitleRemovalTabButton,\s*"click"/);
  assert.match(archivedJs, /hostJsonCall\("scanUtilitySubtitleRemovalClips"/);
  assert.match(archivedJs, /buildDelogoFilter/);
  assert.match(archivedJs, /buildFfmpegDelogoArgs/);
  assert.match(archivedJs, /resolvedDelogoConfigForClip/);
  assert.match(archivedJs, /runUtilitySubtitleRemovalFfmpeg/);
  assert.match(archivedJs, /setUtilitySubtitleRemovalProgress\("frameSamples"/);
  assert.match(archivedJs, /setUtilitySubtitleRemovalProgress\("codex"/);
  assert.match(archivedJs, /setUtilitySubtitleRemovalProgress\("render"/);
  assert.match(archivedJs, /String\(i \+ 1\) \+ "\/" \+ String\(tasks\.length\)/);
  assert.match(archivedJs, /hostJsonCall\("importUtilitySubtitleRemovalAsset"/);
  assert.match(archivedJs, /hostJsonCall\("addUtilitySubtitleRemovalAssetToTimeline"/);

  assert.doesNotMatch(host, /scanUtilitySubtitleRemovalClips|importUtilitySubtitleRemovalAsset|addUtilitySubtitleRemovalAssetToTimeline/);
  assert.match(archivedHost, /function scanUtilitySubtitleRemovalClips\(payload\)/);
  assert.match(archivedHost, /function importUtilitySubtitleRemovalAsset\(jsonString\)/);
  assert.match(archivedHost, /function addUtilitySubtitleRemovalAssetToTimeline\(jsonString\)/);

  assert.doesNotMatch(css, /\.utility-subtitle/);
  assert.match(archivedCss, /\.utility-subtitle-removal-panel/);
  assert.match(archivedCss, /\.utility-subtitle-removal-grid/);
  assert.match(archivedCss, /\.utility-subtitle-clip-list/);
  assert.match(archivedCss, /\.utility-subtitle-result-list/);
  assert.match(archivedCss, /\.utility-subtitle-progress/);
  assert.match(archivedCss, /\.utility-subtitle-progress-track/);
  assert.ok(layoutRule, "subtitle removal layout CSS is missing");
  assert.match(layoutRule[1], /grid-template-columns:\s*minmax\(420px,\s*1\.28fr\)\s+minmax\(300px,\s*0\.72fr\);/);
  assert.match(layoutRule[1], /align-items:\s*start;/);
  assert.match(layoutRule[1], /height:\s*100%;/);
  assert.match(layoutRule[1], /overflow:\s*auto;/);
  assert.ok(optionsRule, "subtitle removal options layout CSS is missing");
  assert.match(optionsRule[1], /grid-template-rows:\s*auto auto auto auto minmax\(0,\s*1fr\);/);
  assert.match(optionsRule[1], /overflow:\s*hidden;/);
  assert.ok(detailRule, "subtitle removal detail layout CSS is missing");
  assert.match(detailRule[1], /align-content:\s*start;/);
  assert.match(detailRule[1], /overflow:\s*visible;/);
  assert.ok(clipListRule, "subtitle clip list sizing CSS is missing");
  assert.match(clipListRule[1], /max-height:\s*min\(42vh,\s*420px\);/);
  assert.match(clipListRule[1], /overflow:\s*auto;/);
  assert.ok(resultListRule, "subtitle result list sizing CSS is missing");
  assert.match(resultListRule[1], /max-height:\s*min\(34vh,\s*320px\);/);
  assert.match(resultListRule[1], /overflow:\s*auto;/);
  assert.ok(progressStepsRule, "subtitle progress steps CSS is missing");
  assert.match(progressStepsRule[1], /flex-wrap:\s*nowrap;/);
  assert.match(progressStepsRule[1], /overflow-x:\s*auto;/);
});
