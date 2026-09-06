const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
const i18n = fs.readFileSync(path.join(repoRoot, "client", "i18n.js"), "utf8");
const indexJs = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");

function requireMarkupId(markup, id) {
  assert.match(markup, new RegExp('id="' + id + '"'), `${id} is missing`);
}

function createStageMarkup() {
  const start = html.indexOf('<section class="subtitle-stage-panel active"');
  const end = html.indexOf('<section class="subtitle-stage-panel"', start + 1);
  assert.ok(start >= 0 && end > start, "subtitle create-stage boundary is missing");
  return html.slice(start, end);
}

test("subtitle create stage preserves generation controls while timeline captions live in review", () => {
  const markup = createStageMarkup();
  const ids = [
    "subtitleSetupGrid",
    "subtitleLanguageInput",
    "subtitleModelInput",
    "subtitleSplitModeInput",
    "subtitleMaxCharsInput",
    "subtitleFillGapsCheck",
    "subtitleGenerateActions",
    "generateSubtitleButton",
    "cancelSubtitleGenerationButton",
    "subtitleProgress"
  ];
  ids.forEach((id) => requireMarkupId(markup, id));

  const generateIndex = markup.indexOf('id="generateSubtitleButton"');
  const cancelIndex = markup.indexOf('id="cancelSubtitleGenerationButton"');
  const progressIndex = markup.indexOf('id="subtitleProgress"');
  assert.ok(generateIndex < cancelIndex && cancelIndex < progressIndex, "existing generate/cancel/progress order changed");
  assert.match(markup, /id="generateSubtitleButton"[^>]*class="primary-action"[^>]*type="button"/);
  assert.match(markup, /id="cancelSubtitleGenerationButton"[^>]*class="danger-outline-action"[^>]*type="button"/);
  assert.doesNotMatch(markup, /id="recognizeSequenceCaptionsButton"/);
  assert.match(html, /id="subtitleReviewSourceSwitch"[\s\S]*data-subtitle-review-source="timeline"/);
});

test("subtitle reference script is an unchecked opt-in immediately before generation", () => {
  const markup = createStageMarkup();
  const optInIndex = markup.indexOf('id="subtitleReferenceScriptEnabled"');
  const actionsIndex = markup.indexOf('id="subtitleGenerateActions"');
  assert.ok(optInIndex >= 0, "reference-script checkbox is missing");
  assert.ok(optInIndex < actionsIndex, "reference-script opt-in must precede generation actions");

  const checkboxTag = markup.match(/<input[^>]*id="subtitleReferenceScriptEnabled"[^>]*>/);
  assert.ok(checkboxTag, "reference-script checkbox input is missing");
  assert.match(checkboxTag[0], /type="checkbox"/);
  assert.doesNotMatch(checkboxTag[0], /(?:^|\s)checked(?:\s|=|\/?>)/, "reference-script opt-in must default off");
  assert.match(checkboxTag[0], /aria-controls="subtitleReferenceScriptPanel"/);
  assert.match(checkboxTag[0], /aria-expanded="false"/);
});

test("reference script dependent controls start hidden or disabled with stable accessible hooks", () => {
  const markup = createStageMarkup();
  const panelStart = markup.indexOf('id="subtitleReferenceScriptPanel"');
  const actionsIndex = markup.indexOf('id="subtitleGenerateActions"');
  assert.ok(panelStart >= 0 && panelStart < actionsIndex, "reference-script panel must be before generation actions");

  const panelTag = markup.match(/<[^>]*id="subtitleReferenceScriptPanel"[^>]*>/);
  assert.ok(panelTag, "reference-script panel is missing");
  assert.match(panelTag[0], /\bhidden\b/);
  assert.match(panelTag[0], /aria-hidden="true"/);

  for (const id of [
    "subtitleReferenceScriptInput",
    "subtitleReferenceScriptHelp",
    "subtitleReferenceScriptCount",
    "subtitleReferenceScriptStatus",
    "clearSubtitleReferenceScriptButton"
  ]) {
    requireMarkupId(markup, id);
  }
  assert.match(markup, /<textarea[^>]*id="subtitleReferenceScriptInput"[^>]*disabled/);
  assert.match(markup, /<textarea[^>]*id="subtitleReferenceScriptInput"[^>]*aria-describedby="[^"]*subtitleReferenceScriptHelp[^"]*subtitleReferenceScriptCount[^"]*"/);
  assert.match(markup, /id="subtitleReferenceScriptHelp"[^>]*hidden/);
  assert.match(markup, /id="subtitleReferenceScriptCount"[^>]*hidden/);
  assert.match(markup, /id="subtitleReferenceScriptStatus"[^>]*hidden[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(markup, /id="clearSubtitleReferenceScriptButton"[^>]*disabled/);
  assert.doesNotMatch(markup, /onpaste\s*=/i, "pasting must not auto-check the opt-in");
  assert.doesNotMatch(markup, /<input[^>]+type="file"/i, "reference text must not add a file input");
  assert.doesNotMatch(markup, /drop[- ]?zone/i, "reference text must not add a drop zone");
});

test("reference script opt-in has a UI-only enable and clear binding", () => {
  [
    "subtitleReferenceScriptEnabled",
    "subtitleReferenceScriptPanel",
    "subtitleReferenceScriptInput",
    "subtitleReferenceScriptHelp",
    "subtitleReferenceScriptCount",
    "subtitleReferenceScriptStatus",
    "clearSubtitleReferenceScriptButton"
  ].forEach((id) => {
    assert.match(indexJs, new RegExp('"' + id + '"'), `${id} is missing from the controller DOM registry`);
  });
  assert.match(indexJs, /function syncSubtitleReferenceScriptUi\(\)/);
  assert.match(indexJs, /panel\.hidden\s*=\s*!enabled/);
  assert.match(indexJs, /input\.disabled\s*=\s*!enabled/);
  assert.match(indexJs, /on\(els\.subtitleReferenceScriptEnabled,\s*"change",\s*syncSubtitleReferenceScriptUi\)/);
  assert.match(indexJs, /on\(els\.clearSubtitleReferenceScriptButton,\s*"click",\s*clearSubtitleReferenceScript\)/);
  assert.match(indexJs, /els\.subtitleReferenceScriptInput\.value\s*=\s*""/);
  assert.match(indexJs, /els\.subtitleReferenceScriptEnabled\.checked\s*=\s*false/);
  assert.match(indexJs, /syncSubtitleReferenceScriptUi\(\);/);
});

test("subtitle reference model is loaded before the controller without disturbing script order", () => {
  const modelIndex = html.indexOf('<script defer src="./subtitle-reference-model.js"></script>');
  const controllerIndex = html.indexOf('<script defer src="./index.js"></script>');
  assert.ok(modelIndex >= 0, "subtitle reference model script tag is missing");
  assert.ok(controllerIndex >= 0, "subtitle controller script tag is missing");
  assert.ok(modelIndex < controllerIndex, "reference model must load before index.js");
  assert.equal((html.match(/<script defer src="\.\/subtitle-reference-model\.js"><\/script>/g) || []).length, 1);
});

test("subtitle reference copy has ko/en/ja translations for the opt-in lifecycle", () => {
  const rows = [
    ["subtitle.referenceScript.label", "참고 스크립트 사용", "Use reference script", "参照スクリプトを使う"],
    ["subtitle.referenceScript.help", "선택한 스크립트는 음성 인식 후 제안에만 사용됩니다.", "The selected script is used only for suggestions after transcription.", "選択したスクリプトは文字起こし後の提案にのみ使われます。"],
    ["subtitle.referenceScript.placeholder", "참고 스크립트를 붙여넣으세요", "Paste a reference script", "参照スクリプトを貼り付けてください"],
    ["subtitle.referenceScript.empty", "참고 스크립트를 입력하면 제안을 확인할 수 있습니다.", "Enter a reference script to see suggestions.", "参照スクリプトを入力すると提案を確認できます。"],
    ["subtitle.referenceScript.oversize", "참고 스크립트가 글자 수 제한을 초과했습니다.", "The reference script exceeds the character limit.", "参照スクリプトが文字数制限を超えています。"],
    ["subtitle.referenceScript.analyzerWarning", "참고 스크립트 분석을 건너뛰고 음성 인식 결과를 유지합니다.", "Reference analysis was skipped; audio-derived subtitles are unchanged.", "参照分析をスキップし、音声由来の字幕を維持します。"],
    ["subtitle.referenceScript.suggestion", "참고 스크립트 제안", "Reference script suggestions", "参照スクリプトの提案"],
    ["subtitle.referenceScript.apply", "적용", "Apply", "適用"],
    ["subtitle.referenceScript.ignore", "무시", "Ignore", "無視"],
    ["subtitle.referenceScript.clear", "비우기", "Clear", "クリア"]
  ];
  rows.forEach(([key, ko, en, ja]) => {
    assert.match(i18n, new RegExp('\\["' + key.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&") + '",\\s*"' + ko + '",\\s*"' + en + '",\\s*"' + ja + '"\\]'));
  });
  assert.match(createStageMarkup(), /data-i18n="subtitle\.referenceScript\.label"/);
  assert.match(createStageMarkup(), /data-i18n-placeholder="subtitle\.referenceScript\.placeholder"/);
});

test("subtitle reference styles are scoped and responsive without introducing overflow", () => {
  const start = css.indexOf(".subtitle-reference-script");
  assert.ok(start >= 0, "reference-script styles are missing");
  const rules = css.slice(start);
  assert.match(rules, /min-width:\s*0/);
  assert.match(rules, /overflow-wrap:\s*anywhere/);
  assert.match(rules, /\.subtitle-reference-script-panel\[hidden\]/);
  assert.match(rules, /\.subtitle-reference-script-panel\[hidden\][\s\S]*?display:\s*none/s);
  assert.match(rules, /@media\s*\(max-width:\s*760px\)[\s\S]*?\.subtitle-reference-script/);
});
