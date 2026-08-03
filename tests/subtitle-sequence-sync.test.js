const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.join(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

test("subtitle guided workbench waits for explicit sequence apply", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");
  const openMatch = js.match(/function openSubtitleWorkflow\(\) \{([\s\S]*?)\n  function openMulticamWorkflow/);

  assert.match(html, /class="subtitle-workflow-stepper"/);
  assert.match(html, /data-subtitle-workflow-step="create"/);
  assert.match(html, /data-subtitle-workflow-step="review"/);
  assert.match(html, /data-subtitle-workflow-step="deliver"/);
  assert.doesNotMatch(html, /data-subtitle-workflow-step="sequence"|data-subtitle-workflow-step="generate"/);
  assert.match(html, /id="subtitleSequenceLink"/);
  assert.match(html, /id="subtitleActiveTimelineName"/);
  assert.match(html, /id="subtitleSequenceSyncStatus"/);
  assert.doesNotMatch(html, /id="syncSubtitleToActiveButton"/);
  assert.match(css, /\.subtitle-workflow-stepper\s*\{/);
  assert.match(css, /\.subtitle-sequence-link\s*\{/);
  assert.match(css, /\.subtitle-sequence-link\.is-conflict\s*\{/);
  assert.ok(openMatch, "openSubtitleWorkflow is missing");
  assert.match(html, /id="subtitleDetail"[^>]*class="[^"]*sequence-workflow-pending[^"]*"/);
  assert.match(css, /#subtitleDetail\.sequence-workflow-pending \.subtitle-workflow-stepper/);
  assert.match(openMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true,\s*preferActive:\s*true\s*\}\)/);
  assert.doesNotMatch(openMatch[1], /syncSubtitleToActiveSequence/);
});

test("subtitle review integrates actions with preview and isolates secondary tabs", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const reviewMatch = html.match(/<section class="subtitle-stage-panel"[^>]*data-subtitle-stage-panel="review"[\s\S]*?<section class="subtitle-stage-panel subtitle-delivery-stage"/);

  assert.ok(reviewMatch, "subtitle review stage markup is missing");
  assert.match(reviewMatch[0], /data-subtitle-subtab="preview"/);
  assert.match(reviewMatch[0], /data-subtitle-subtab="words"/);
  assert.match(reviewMatch[0], /data-subtitle-subtab="insights"/);
  assert.match(reviewMatch[0], /data-subtitle-subtab="history"/);
  assert.doesNotMatch(reviewMatch[0], /data-subtitle-subtab="actions"/);
  assert.doesNotMatch(reviewMatch[0], /data-subtitle-subtab="ngCandidates"/);
  assert.match(reviewMatch[0], /id="subtitlePreviewTab"[^>]*aria-controls="subtitlePreviewPanel subtitleActionsPanel"/);
  assert.match(reviewMatch[0], /id="subtitleActionsPanel"[^>]*data-subtitle-panel="preview">/);
  assert.match(reviewMatch[0], /data-subtitle-panel="history" hidden/);
  assert.doesNotMatch(reviewMatch[0], /id="importSubtitleButton"|id="exportSubtitleSrtButton"/);
  assert.match(js, /\^\(preview\|words\|insights\|history\)\$/);
  assert.doesNotMatch(js, /tab === "ngCandidates"/);
});

test("subtitle delivery stage exclusively exposes caption and file export controls", () => {
  const html = read("client/index.html");
  const deliveryMatch = html.match(/<section class="subtitle-stage-panel subtitle-delivery-stage"[^>]*data-subtitle-stage-panel="deliver"[\s\S]*?<div class="subtitle-command-dock">/);

  assert.ok(deliveryMatch, "subtitle delivery stage markup is missing");
  assert.match(deliveryMatch[0], /class="silence-block subtitle-delivery-panel"/);
  assert.match(deliveryMatch[0], /id="subtitleCaptionVariantInput"/);
  assert.match(deliveryMatch[0], /id="subtitleCaptionModeInput"/);
  assert.match(deliveryMatch[0], /id="importSubtitleButton"/);
  assert.match(deliveryMatch[0], /id="exportSubtitleSrtButton"/);
  assert.match(deliveryMatch[0], /id="exportSubtitleBackupButton"/);
  assert.match(deliveryMatch[0], /id="importSubtitleBackupButton"/);
  assert.doesNotMatch(deliveryMatch[0], /id="correctSubtitleButton"|id="translateSubtitleButton"|id="subtitlePreviewPanel"/);
});

test("subtitle sequence refresh follows a changed active timeline and invalidates stale work", () => {
  const js = read("client/index.js");
  const refreshMatch = js.match(/async function refreshSubtitleSequences\(options\) \{([\s\S]*?)\n  async function openSelectedSubtitleSequenceForRefresh/);
  const syncMatch = js.match(/async function syncSubtitleToActiveSequence\(options\) \{([\s\S]*?)\n  async function openSelectedSubtitleSequenceForRefresh/);

  assert.ok(refreshMatch, "refreshSubtitleSequences is missing");
  assert.ok(syncMatch, "syncSubtitleToActiveSequence is missing");
  assert.match(js, /function refreshSubtitleSequencesFromButton\(\) \{\s*return refreshSubtitleSequences\(\{ preferActive: true \}\);\s*\}/);
  assert.match(refreshMatch[1], /previousCurrentKey/);
  assert.match(refreshMatch[1], /activeChanged/);
  assert.match(refreshMatch[1], /selected = subtitleSequenceOptionByKey\(activeKey/);
  assert.match(refreshMatch[1], /setSubtitleSelectedSequence\(selected\)/);
  assert.match(refreshMatch[1], /clearLoadedSubtitleForSequenceChange\(\)/);
  assert.match(syncMatch[1], /refreshSubtitleSequences\(\{\s*silent:\s*true,\s*preferActive:\s*true\s*\}\)/);
  assert.match(syncMatch[1], /refreshSubtitleSources\(\{\s*force:\s*true,\s*requireActiveSequence:\s*true\s*\}\)/);
  assert.match(
    syncMatch[1],
    /state\.subtitleSequenceSyncBusy\s*=\s*false;[\s\S]*?refreshSubtitleActionAvailability\(\)/,
    "completed timeline sync must release generation controls"
  );
});

test("subtitle range refresh verifies selected, returned, and currently active sequence keys", () => {
  const js = read("client/index.js");
  const refreshMatch = js.match(/async function refreshSubtitleSources\((?:options)?\) \{([\s\S]*?)\n  function renderSubtitleSources/);

  assert.ok(refreshMatch, "refreshSubtitleSources is missing");
  assert.match(refreshMatch[1], /context = await fetchSubtitleProjectContext\(\)/);
  assert.match(refreshMatch[1], /activeKey = subtitleSequenceKeyFromContext\(context\)/);
  assert.match(refreshMatch[1], /sequenceKey !== activeKey/);
  assert.match(refreshMatch[1], /state\.subtitleSelectedSequenceKey !== activeKey/);
  assert.match(refreshMatch[1], /subtitleSequenceChangedError/);
});
