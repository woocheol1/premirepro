const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const scriptPath = path.join(repoRoot, "after-effects", "typomotion-mogrt-generator.jsx");
const readmePath = path.join(repoRoot, "after-effects", "README.md");

test("After Effects typomotion generator script exists without a UTF-8 BOM", () => {
  assert.equal(fs.existsSync(scriptPath), true, "typomotion generator script is missing");
  const bytes = fs.readFileSync(scriptPath);
  const hasBom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;

  assert.equal(hasBom, false, "typomotion generator script starts with a UTF-8 BOM");
});

test("typomotion generator defines at least ten MOGRT-ready presets", () => {
  const text = fs.readFileSync(scriptPath, "utf8");
  const presetMatches = text.match(/id:\s*"[^"]+"/g) || [];

  assert.ok(presetMatches.length >= 10, "expected at least 10 preset definitions");
  for (const name of [
    "KeywordPop",
    "ShortsPunch",
    "LowerThird",
    "BigWordHit",
    "Typewriter",
    "MaskReveal",
    "LineSwipe",
    "NumberPrice",
    "WarningBanner",
    "LetterBounce"
  ]) {
    assert.match(text, new RegExp(name), `${name} preset is missing`);
  }
});

test("typomotion generator exposes editable Essential Graphics controls", () => {
  const text = fs.readFileSync(scriptPath, "utf8");

  assert.match(text, /addToMotionGraphicsTemplateAs/);
  assert.match(text, /canAddToMotionGraphicsTemplate/);
  assert.match(text, /exportAsMotionGraphicsTemplate/);
  for (const controlName of [
    "Main Text",
    "Sub Text",
    "Main Color",
    "Accent Color",
    "Background Color",
    "Background Opacity",
    "Font Size",
    "Position Offset",
    "Animation Strength",
    "Box On/Off",
    "Alignment",
    "In/Out Speed"
  ]) {
    assert.match(text, new RegExp(controlName.replace(/[\/]/g, "\\/")), `${controlName} control is missing`);
  }
});

test("typomotion generator avoids destructive project and filesystem operations", () => {
  const text = fs.readFileSync(scriptPath, "utf8");

  assert.doesNotMatch(text, /\.remove\s*\(/, "script must not delete existing project items");
  assert.doesNotMatch(text, /\.removeFolder\s*\(/, "script must not delete folders");
  assert.doesNotMatch(text, /File\.remove|Folder\.remove/, "script must not delete filesystem entries");
  assert.match(text, /uniqueName/);
  assert.match(text, /TF_Typo_/);
});

test("typomotion generator uses AE-compatible project item lookup", () => {
  const text = fs.readFileSync(scriptPath, "utf8");

  assert.doesNotMatch(text, /itemByName\s*\(/, "After Effects ExtendScript does not reliably expose app.project.itemByName()");
  assert.doesNotMatch(text, /instanceof\s+FolderItem/, "After Effects object wrappers can fail instanceof FolderItem checks");
  assert.match(text, /function projectItemExists/);
  assert.match(text, /function isProjectFolderItem/);
  assert.match(text, /app\.project\.numItems/);
  assert.match(text, /app\.project\.item\(i\)/);
});

test("After Effects typomotion README documents install, export, editable controls, and limits", () => {
  assert.equal(fs.existsSync(readmePath), true, "after-effects README is missing");
  const text = fs.readFileSync(readmePath, "utf8");

  assert.match(text, /# TF Typo Motion MOGRT Generator/);
  assert.match(text, /File > Scripts > Run Script File/);
  assert.match(text, /Random/);
  assert.match(text, /Export Motion Graphics Template/);
  assert.match(text, /TF agent/);
  assert.match(text, /Main Text/);
  assert.match(text, /Background Opacity/);
  assert.match(text, /automatic export/i);
  assert.match(text, /After Effects version/i);
});
