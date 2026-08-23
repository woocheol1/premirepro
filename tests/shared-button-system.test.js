const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
const design = fs.readFileSync(path.join(repoRoot, "DESIGN.md"), "utf8");
const buttonCssPath = path.join(repoRoot, "client", "button-system.css");

function assertButtonClasses(id, classes) {
  const match = html.match(new RegExp(`id="${id}"[^>]*class="([^"]*)"`));
  assert.ok(match, `${id} button class contract is missing`);
  for (const className of classes) {
    assert.ok(match[1].split(/\s+/).includes(className), `${id} is missing ${className}`);
  }
}

test("shared dense button stylesheet exposes token-backed roles", () => {
  assert.equal(fs.existsSync(buttonCssPath), true);
  const css = fs.readFileSync(buttonCssPath, "utf8");
  assert.match(html, /button-system\.css\?v=20260823-1/);
  assert.match(css, /--tf-button-height:\s*30px/);
  assert.match(css, /--tf-button-compact-height:\s*28px/);
  assert.match(css, /--tf-button-motion-fast:\s*140ms/);
  for (const role of ["segment", "input", "input-primary", "primary", "followup", "secondary", "danger", "icon"]) {
    assert.match(css, new RegExp(`\\.tf-button-${role}`));
  }
  assert.match(css, /\.tf-button:focus-visible/);
  assert.match(design, /Shared dense command buttons/);
});

test("folder and audio commands opt into semantic button roles", () => {
  assertButtonClasses("openUtilityOrganizationMethodButton", ["tf-button", "tf-button-secondary"]);
  assertButtonClasses("scanUtilityProjectButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("utilityFolderCriteriaTabButton", ["tf-button", "tf-button-segment"]);
  assertButtonClasses("previewUtilityOrganizationButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("applyUtilityOrganizationButton", ["tf-button", "tf-button-danger"]);
  assertButtonClasses("refreshAudioSequencesButton", ["tf-button", "tf-button-secondary"]);
  assertButtonClasses("applyAudioSequenceButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("applyAudioSpeedPitchButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("toggleAudioPitchGuideButton", ["tf-button", "tf-button-secondary"]);
});

test("Frame AI, media, and Paste commands use shared roles without flattening cards", () => {
  assertButtonClasses("addFrameAiReferenceButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("generateFrameAiImageButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("captureFrameAiSourceButton", ["tf-button", "tf-button-input-primary"]);
  assertButtonClasses("addFrameAiImageButton", ["tf-button", "tf-button-followup"]);
  assertButtonClasses("mediaManualWorkspaceTab", ["tf-button", "tf-button-segment"]);
  assertButtonClasses("searchMediaButton", ["tf-button", "tf-button-primary"]);
  assertButtonClasses("mediaCardViewButton", ["tf-button", "tf-button-segment"]);
  assertButtonClasses("refreshPasteImageCandidatesButton", ["tf-button", "tf-button-input"]);
  assertButtonClasses("addSelectedPasteImageButton", ["tf-button", "tf-button-primary"]);
  assert.match(js, /frame-ai-reference-remove tf-button tf-button-secondary tf-button-icon/);
  assert.match(js, /paste-image-candidate-preview tf-button tf-button-secondary tf-button-compact/);
  assert.match(js, /media-archive-add-button tf-button tf-button-followup/);
  assert.match(js, /tf-button tf-button-input tf-button-input-primary/);
  assert.doesNotMatch(js, /frame-ai-result-option tf-button/);
});
