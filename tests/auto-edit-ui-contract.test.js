const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
const harness = fs.readFileSync(path.join(repoRoot, "tests", "auto_edit_ui_harness.py"), "utf8");

function autoEditMarkup() {
  const start = html.indexOf('<div id="autoEditDetail"');
  const end = html.indexOf('<div id="utilityDetail"', start);
  assert.ok(start >= 0 && end > start, "auto-edit detail boundary is missing");
  return html.slice(start, end);
}

function requireId(markup, id) {
  assert.match(markup, new RegExp('id="' + id + '"'), id + " is missing");
}

test("auto edit exposes only the current active sequence and transcript-free metrics", () => {
  const markup = autoEditMarkup();

  for (const id of [
    "autoEditActiveSequenceName",
    "autoEditSequenceGate",
    "autoEditSequenceGateMessage",
    "refreshAutoEditSequencesButton",
    "scanAutoEditSequenceButton",
    "autoEditClipMetric",
    "autoEditActionMetric",
    "autoEditOriginalDurationMetric",
    "autoEditExpectedDurationMetric",
    "autoEditRemovedDurationMetric",
    "autoEditAppliedDurationMetric"
  ]) {
    requireId(markup, id);
  }
  assert.match(markup, /id="autoEditSequenceGate"[^>]*aria-live="polite"/);
  assert.match(markup, /id="refreshAutoEditSequencesButton"[^>]*aria-label="[^"]+"/);
  assert.doesNotMatch(markup, /<select\b|autoEditSequenceSelect|reviewMarkers|rangeMarkers/);
  assert.doesNotMatch(markup, /caption|transcript|자막|전사/i);
});

test("auto edit direction keeps IME input and three machine-readable strategies", () => {
  const markup = autoEditMarkup();

  requireId(markup, "autoEditInstructionInput");
  requireId(markup, "autoEditInstructionCount");
  requireId(markup, "generateAutoEditProposalButton");
  assert.match(markup, /<label[^>]*for="autoEditInstructionInput"/);
  assert.match(markup, /<textarea[^>]*id="autoEditInstructionInput"[^>]*maxlength="300"[^>]*data-ime-safe="true"/);
  assert.match(markup, /role="radiogroup"[^>]*aria-label="[^"]+"/);
  assert.equal((markup.match(/name="autoEditStrategy"/g) || []).length, 3);
  for (const value of ["natural", "fast", "essential"]) {
    assert.match(markup, new RegExp('value="' + value + '"'));
  }
  assert.doesNotMatch(html + css, /auto-edit-tab-concept\.png/i);
});

test("auto edit exposes three manually gated stage tabs with one visible panel", () => {
  const markup = autoEditMarkup();

  for (const id of [
    "autoEditStageTabs",
    "autoEditAnalysisTabButton",
    "autoEditProposalTabButton",
    "autoEditApplyTabButton",
    "autoEditAnalysisTabPanel",
    "autoEditProposalTabPanel",
    "autoEditApplyTabPanel",
    "autoEditStatusStrip",
    "autoEditGoToProposalButton",
    "autoEditGoToApplyButton"
  ]) {
    requireId(markup, id);
  }
  assert.match(markup, /id="autoEditStageTabs"[^>]*role="tablist"/);
  assert.match(markup, /id="autoEditAnalysisTabButton"[^>]*role="tab"[^>]*aria-selected="true"[^>]*aria-controls="autoEditAnalysisTabPanel"/);
  assert.match(markup, /id="autoEditProposalTabButton"[^>]*role="tab"[^>]*aria-disabled="true"[^>]*aria-controls="autoEditProposalTabPanel"/);
  assert.match(markup, /id="autoEditApplyTabButton"[^>]*role="tab"[^>]*aria-disabled="true"[^>]*aria-controls="autoEditApplyTabPanel"/);
  assert.match(markup, /id="autoEditAnalysisTabPanel"[^>]*role="tabpanel"/);
  assert.match(markup, /id="autoEditProposalTabPanel"[^>]*role="tabpanel"[^>]*hidden/);
  assert.match(markup, /id="autoEditApplyTabPanel"[^>]*role="tabpanel"[^>]*hidden/);
  assert.ok(markup.indexOf('id="autoEditAnalysisTabPanel"') < markup.indexOf('id="autoEditStatusStrip"'));
});

test("auto edit preview, recovery, and explicit confirmation have accessible hooks", () => {
  const markup = autoEditMarkup();

  for (const id of [
    "autoEditTimelinePreview",
    "autoEditTimelineTracks",
    "autoEditActionList",
    "autoEditWarningPanel",
    "autoEditOriginalDuration",
    "autoEditExpectedDuration",
    "autoEditRemovedDuration",
    "autoEditAppliedDuration",
    "autoEditOriginalPreservedStatus",
    "autoEditStatus",
    "cancelAutoEditAnalysisButton",
    "retryAutoEditButton",
    "stopAutoEditApplyButton",
    "openAutoEditConfirmButton",
    "autoEditConfirmModal",
    "cancelAutoEditConfirmButton",
    "applyAutoEditProposalButton"
  ]) {
    requireId(markup, id);
  }
  assert.match(markup, /id="autoEditTimelinePreview"[^>]*aria-labelledby="autoEditPreviewTitle"/);
  assert.match(markup, /id="autoEditActionList"[^>]*aria-live="polite"/);
  assert.match(markup, /id="autoEditStatus"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(markup, /id="openAutoEditConfirmButton"[^>]*aria-controls="autoEditConfirmModal"[^>]*disabled/);
  assert.match(markup, /id="autoEditConfirmModal"[^>]*hidden/);
  assert.match(markup, /role="dialog"[^>]*aria-modal="true"[^>]*data-focus-trap="true"[^>]*data-return-focus="#openAutoEditConfirmButton"/);
  assert.match(markup, /id="applyAutoEditProposalButton"[^>]*disabled/);
  assert.match(markup, /data-auto-edit-state="empty"/);
});

test("auto edit CSS is scoped, token-driven, responsive, and motion-safe", () => {
  const start = css.indexOf(".auto-edit-detail {");
  const end = css.indexOf(".danger-outline-action", start);

  assert.ok(start >= 0 && end > start, "scoped auto-edit CSS boundary is missing");
  const rules = css.slice(start, end);
  const selectorLines = css.split(/\r?\n/).filter((line) => line.includes(".auto-edit-"));
  selectorLines.forEach((line) => {
    assert.match(line.trim(), /^\.auto-edit-detail(?:\b|[.#[:])/,
      "auto-edit selector escaped #autoEditDetail scope: " + line.trim());
  });
  assert.doesNotMatch(rules, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  assert.doesNotMatch(rules, /var\(--(?:border|panel)\)/);
  assert.match(rules, /\.auto-edit-detail \[hidden\]\s*\{[^}]*display:\s*none\s*!important;/s);
  assert.match(rules, /position:\s*sticky;/);
  assert.match(rules, /overflow-y:\s*auto;/);
  assert.match(rules, /min-height:\s*0;/);
  assert.match(rules, /:focus-visible/);
  assert.match(rules, /@media \(max-width:\s*760px\)/);
  assert.match(rules, /@media all and \(max-width:\s*620px\)/);
  assert.match(rules, /@media \(max-height:\s*620px\)/);
  assert.match(rules, /@media \(prefers-reduced-motion:\s*reduce\)/);
  for (const state of ["loading", "error", "applying", "stopping", "success"]) {
    assert.match(rules, new RegExp('data-auto-edit-state="' + state + '"'));
  }
});

test("auto edit owns one active-pane scroll path with Korean-safe status and apply copy", () => {
  const markup = autoEditMarkup();
  const start = css.indexOf(".auto-edit-detail {");
  const end = css.indexOf(".danger-outline-action", start);
  const rules = css.slice(start, end);

  assert.match(rules, /\.auto-edit-detail\.active\s*\{[^}]*grid-template-rows:\s*minmax\(0,\s*1fr\)/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-workspace\s*\{[^}]*grid-template-rows:\s*auto auto minmax\(0,\s*1fr\)/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-scroll-body\s*\{[^}]*grid-template-rows:[^;]+[^}]*overflow-y:\s*auto/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-panel\s*\{[^}]*overflow:\s*visible/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-action-list\s*\{[^}]*max-height:\s*none[^}]*overflow-y:\s*visible/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-stage-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-status-strip\s*\{[^}]*border-left:\s*2px solid var\(--line-strong\)/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-apply-copy strong\s*\{[^}]*word-break:\s*keep-all[^}]*overflow-wrap:\s*normal/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-apply-copy span\s*\{[^}]*word-break:\s*keep-all[^}]*overflow-wrap:\s*normal/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-analysis-safety\s*\{[^}]*word-break:\s*keep-all/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-instruction-field textarea\s*\{[^}]*overflow-wrap:\s*normal[^}]*word-break:\s*keep-all[^}]*overflow-x:\s*auto/s);
  assert.match(harness, /koreanWordSplits/);
  assert.match(harness, /getClientRects/);
  assert.match(harness, /querySelectorAll\('textarea'\)/);
  assert.ok(markup.indexOf('id="autoEditApplyTabPanel"') < markup.indexOf('class="auto-edit-apply-footer"'));
});

test("wide auto edit keeps concept emphasis and fail-closed rendered evidence hooks", () => {
  const markup = autoEditMarkup();
  const start = css.indexOf(".auto-edit-detail {");
  const end = css.indexOf(".danger-outline-action", start);
  const rules = css.slice(start, end);

  requireId(markup, "autoEditRemovedDurationMetric");
  assert.match(markup, /class="auto-edit-distribution"/);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-proposal-command button:last-child\s*\{[^}]*width:\s*100%/s);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-track-lock\b/);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-waveform\b/);
  assert.match(rules, /\.auto-edit-detail \.auto-edit-ruler-ticks\b/);
  assert.match(harness, /Viewport\("reference-971x1619",\s*971,\s*1619\)/);
  assert.match(harness, /scrollIntoView/);
  assert.match(harness, /clippingAncestors/);
  assert.match(harness, /long-warning capture matches preview/);
});
