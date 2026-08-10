"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");
const controller = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");

test("current Supertonic TTS controls remain a compatibility boundary", () => {
  ["ttsDetail", "ttsEngineStatus", "refreshTtsEngineButton", "installTtsEngineButton",
    "ttsVoiceInput", "ttsVoiceList", "ttsSelectedVoiceSummary", "ttsSelectedVoiceInline",
    "ttsPreviewAudio", "ttsScriptInput", "generateTtsButton", "ttsResultList", "ttsStatus"
  ].forEach((id) => assert.match(html, new RegExp(`id=["']${id}["']`), id));
  assert.match(html, /data-tts-panel="voice"/);
  assert.match(html, /class="silence-block tts-current-voice-panel tts-selected-voice-strip"/);
  ["ttsSelectedVoiceCode", "ttsSelectedVoiceName", "ttsSelectedVoiceMeta", "ttsLocalVoiceFilters"].forEach((id) =>
    assert.match(html, new RegExp(`id=["']${id}["']`), id));
  assert.match(css, /\.tts-voice-list\s*\{/);
  assert.match(css, /\.tts-voice-card\s*\{/);
});

test("provider shell loads catalog modules before the panel controller", () => {
  const model = html.indexOf('src="./tts-voice-catalog-model.js"');
  const api = html.indexOf('src="./tts-provider-api.js"');
  const controller = html.indexOf('src="./index.js"');
  assert.ok(model >= 0 && api > model && controller > api);
});

test("voice tab exposes three providers and remote catalog controls", () => {
  ["supertonic", "typecast", "elevenlabs"].forEach((provider) =>
    assert.match(html, new RegExp(`data-tts-provider=["']${provider}["']`)));
  ["ttsProviderCards", "ttsRemoteCatalog", "ttsVoiceSearchInput", "ttsLanguageFilter",
    "ttsGenderFilter", "ttsAgeFilter", "ttsUseCaseFilter", "ttsFavoriteOnlyInput",
    "ttsCatalogCount", "ttsCatalogStatus", "ttsVoicePager"
  ].forEach((id) => assert.match(html, new RegExp(`id=["']${id}["']`), id));
  ["all", "korean", "english", "multilingual", "unknown"].forEach((value) =>
    assert.match(html, new RegExp(`<option value=["']${value}["']`), value));
  assert.match(html, /id="ttsCatalogStatus"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="ttsVoiceList"[^>]*role="listbox"/);
  assert.match(html, /id="ttsVoiceCardTemplate"/);
  assert.match(html, /<details id="ttsRemoteCatalog"/);
  assert.match(html, /role="option"/);
  assert.match(html, /data-tts-voice-action="preview"/);
  assert.match(html, /data-tts-voice-action="favorite"/);
  assert.match(html, /data-tts-selected-check/);
  assert.match(html, /id="ttsVoicePager"[^>]*aria-label=/);
});

test("provider selector keeps all three engines on one row in narrow panels", () => {
  assert.match(css, /\.tts-provider-cards\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  const catalogCss = css.match(/\/\* TTS provider catalog \*\/[\s\S]*?\/\* End TTS provider catalog \*\//)?.[0] || "";
  const narrowRules = catalogCss.slice(catalogCss.indexOf("@media (max-width: 639px)"));
  assert.doesNotMatch(narrowRules, /\.tts-provider-cards/);
  assert.match(narrowRules, /\.tts-provider-card\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(narrowRules, /\.tts-provider-card small\s*\{\s*display:\s*none/);
});

test("provider option panels are conditional and Supertonic keeps fixed settings without favorites", () => {
  ["ttsSupertonicOptions", "ttsTypecastOptions", "ttsElevenLabsOptions"].forEach((id) =>
    assert.match(html, new RegExp(`id=["']${id}["']`), id));
  assert.match(html, /id="ttsTypecastOptions"[^>]*hidden/);
  assert.match(html, /id="ttsElevenLabsOptions"[^>]*hidden/);
  const supertonicProvider = html.match(/<button[^>]+data-tts-provider="supertonic"[\s\S]*?<\/button>/)?.[0] || "";
  assert.doesNotMatch(supertonicProvider, /favorite/i);
});

test("catalog CSS defines token-based responsive 1/2-column cards, overflow guards, and visible focus", () => {
  assert.match(css, /\.tts-catalog-grid\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /@media\s*\(min-width:\s*640px\)[\s\S]*?\.tts-catalog-grid\s*\{[\s\S]*?repeat\(2,/);
  assert.match(css, /@media\s*\(min-width:\s*1024px\)[\s\S]*?\.tts-catalog-grid\s*\{[\s\S]*?repeat\(2,/);
  assert.match(css, /\.tts-catalog-shell\s*\{[\s\S]*?overflow-x:\s*hidden/);
  assert.match(css, /\.tts-catalog-card[^}]*:focus-visible[\s\S]*?outline:/);
  assert.doesNotMatch(css.match(/\/\* TTS provider catalog \*\/[\s\S]*?\/\* End TTS provider catalog \*\//)?.[0] || "", /#[0-9a-f]{3,8}\b/i);
});

test("catalog grid wins the complete cascade at production viewport widths", () => {
  const legacy = css.lastIndexOf(".tts-voice-list {");
  const boundary = css.lastIndexOf("/* Catalog cascade boundary");
  assert.ok(boundary > legacy, "catalog boundary must follow legacy voice-list rules");
  const winning = css.slice(boundary);
  assert.match(winning, /\.tts-voice-list\.tts-catalog-grid\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(winning, /@media\s*\(min-width:\s*640px\)[\s\S]*?\.tts-voice-list\.tts-catalog-grid\s*\{\s*grid-template-columns:\s*repeat\(2,/);
  assert.match(winning, /@media\s*\(min-width:\s*1024px\)[\s\S]*?\.tts-voice-list\.tts-catalog-grid\s*\{\s*grid-template-columns:\s*repeat\(2,/);
});

test("medium catalog widths reflow the toolbar instead of clipping favorite controls", () => {
  const boundary = css.slice(css.lastIndexOf("/* Catalog cascade boundary"));
  assert.match(boundary, /@media\s*\(max-width:\s*900px\)[\s\S]*?\.tts-detail \.tts-catalog-toolbar\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(boundary, /\.tts-detail \.tts-favorite-filter\s*\{[\s\S]*?max-width:\s*100%/);
});

test("catalog cards use the compact hybrid spacing while preserving wrapped metadata", () => {
  const boundary = css.slice(css.lastIndexOf("/* Catalog cascade boundary"));
  const hybridStart = boundary.indexOf(".tts-detail .tts-selected-voice-strip {");
  const hybrid = hybridStart >= 0 ? boundary.slice(hybridStart, boundary.indexOf(".library-catalog-view", hybridStart)) : "";
  assert.ok(hybridStart >= 0, "compact TTS hybrid cascade is missing");
  assert.match(hybrid, /\.tts-detail \.tts-voice-list\.tts-catalog-grid\s*\{[\s\S]*?grid-auto-rows:\s*minmax\(62px,\s*auto\)/);
  assert.match(hybrid, /\.tts-detail \.tts-voice-list\.tts-catalog-grid\s*\{[\s\S]*?max-height:\s*min\(410px,\s*46vh\)[\s\S]*?overflow-y:\s*auto/);
  assert.match(hybrid, /\.tts-detail \.tts-voice-list \.tts-catalog-card\s*\{[\s\S]*?min-height:\s*70px/);
});

test("remote selected cards render a visible check without adding another click target", () => {
  const renderer = controller.match(/function renderRemoteTtsVoices\(\) \{[\s\S]*?\n  async function previewRemoteTtsVoice/)?.[0] || "";
  assert.match(renderer, /selectedCheck\.className\s*=\s*["']tts-selected-check["']/);
  assert.match(renderer, /selectedCheck\.setAttribute\(["']aria-hidden["'],\s*["']true["']\)/);
  assert.match(renderer, /selectedCheck\.textContent\s*=\s*["']✓["']/);
  assert.match(renderer, /card\.appendChild\(selectedCheck\)/);
  assert.doesNotMatch(renderer, /selectedCheck\.addEventListener/);
  assert.match(css, /\.tts-catalog-card:not\(\.active\) \.tts-selected-check\s*\{\s*display:\s*none/);
});

test("remote cards localize canonical metadata and expose a visible non-emoji gender badge", () => {
  const renderer = controller.match(/function renderRemoteTtsVoices\(\) \{[\s\S]*?\n  async function previewRemoteTtsVoice/)?.[0] || "";
  assert.match(controller, /TTS_REMOTE_GENDER_LABELS\s*=\s*\{\s*female:\s*"여성",\s*male:\s*"남성",\s*neutral:\s*"중성"\s*\}/);
  assert.match(controller, /TTS_REMOTE_AGE_LABELS\s*=\s*\{[^}]*child:\s*"아동"[^}]*teenager:\s*"청소년"[^}]*young_adult:\s*"청년"[^}]*middle_age:\s*"중년"[^}]*elder:\s*"시니어"/);
  assert.match(controller, /TTS_REMOTE_LANGUAGE_LABELS\s*=\s*\{\s*korean:\s*"한국어",\s*english:\s*"영어",\s*multilingual:\s*"다국어"\s*\}/);
  assert.match(controller, /function remoteTtsLabel\([^)]+\)\s*\{[\s\S]*?\|\|\s*"미분류"/);
  assert.match(controller, /function remoteTtsUseCaseLabel\([^)]+\)\s*\{[\s\S]*?TTS_REMOTE_USE_CASE_LABELS\[value\]\s*\|\|\s*value/);
  assert.match(renderer, /genderBadge\.className\s*=\s*"tts-gender-badge tts-gender-badge--"/);
  assert.match(renderer, /genderBadge\.textContent\s*=\s*remoteTtsLabel\(TTS_REMOTE_GENDER_LABELS,\s*voice\.gender\)/);
  assert.match(renderer, /appendRemoteTtsMetadata\(meta,\s*\[/);
  assert.doesNotMatch(renderer, /meta\.textContent\s*=\s*\[voice\.gender/);
  assert.doesNotMatch(renderer, /genderBadge\.textContent\s*=\s*["'][^여남중미]/);
  assert.match(css, /\.tts-catalog-card-heading\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto/);
  ["female", "male", "neutral", "unknown"].forEach((id) =>
    assert.match(css, new RegExp(`\\.tts-gender-badge--${id}\\s*\\{`)));
  const badgeCss = css.match(/\.tts-gender-badge\s*\{[\s\S]*?\n\}/)?.[0] || "";
  assert.match(badgeCss, /white-space:\s*nowrap/);
  assert.doesNotMatch(badgeCss, /#[0-9a-f]{3,8}\b/i);
});

test("switching remote providers starts the destination catalog on page one", () => {
  const providerSwitch = controller.match(/function setTtsProvider\(provider\) \{[\s\S]*?\n  \}/)?.[0] || "";
  assert.match(providerSwitch, /state\.ttsProvider = provider;[\s\S]*?state\.ttsRemoteFilters\.page = 1;[\s\S]*?loadRemoteTtsCatalog\(provider\)/);
});
