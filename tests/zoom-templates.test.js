const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("Zoom template library starts empty in a fresh environment", () => {
  const model = require(path.join(root, "client", "zoom-template-model.js"));

  const library = model.parseLibrary("");

  assert.deepEqual(library, { version: 1, categories: [], templates: [] });
});

test("Zoom template library manages categories and editable transform templates", () => {
  const model = require(path.join(root, "client", "zoom-template-model.js"));
  let library = model.emptyLibrary();

  library = model.addCategory(library, { id: "people", name: "인물" });
  library = model.addCategory(library, { id: "product", name: "제품" });
  library = model.saveTemplate(library, {
    id: "close-up",
    categoryId: "people",
    name: "얼굴 클로즈업",
    selection: { x: 0.58, y: 0.1, width: 0.32, height: 0.32 },
    mode: "out",
    zoomInDurationSeconds: 0.8,
    holdDurationSeconds: 1.2,
    zoomOutDurationSeconds: 0.6,
    interpolationMode: "bezier",
    keyframeEngine: "keyframes",
    existingKeyframes: "replace-range",
    shutterAngle: 225,
    maxScale: 150
  });
  library = model.saveTemplate(library, {
    id: "close-up",
    categoryId: "product",
    name: "제품 클로즈업",
    selection: { x: 0.2, y: 0.2, width: 0.4, height: 0.4 },
    mode: "in",
    zoomInDurationSeconds: 0.5,
    holdDurationSeconds: 1,
    zoomOutDurationSeconds: 0.5,
    interpolationMode: "ease",
    keyframeEngine: "native",
    existingKeyframes: "replace-all",
    shutterAngle: 180,
    maxScale: 175
  });

  assert.equal(model.templatesForCategory(library, "people").length, 0);
  assert.equal(model.templatesForCategory(library, "product")[0].name, "제품 클로즈업");
  assert.equal(model.templatesForCategory(library, "product")[0].maxScale, 175);
  assert.equal(model.templatesForCategory(library, "product")[0].interpolationMode, "ease");
  assert.equal(model.templatesForCategory(library, "product")[0].keyframeEngine, "native");
  assert.equal(model.templatesForCategory(library, "product")[0].existingKeyframes, "replace-all");

  library = model.removeCategory(library, "product");
  assert.deepEqual(library.categories.map((category) => category.id), ["people"]);
  assert.deepEqual(library.templates, []);
});

test("Zoom template drawer keeps categories left and exposes the template catalog over the right frame area", () => {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const styles = read("client/styles.css");

  assert.match(html, /id="zoomTemplateModeButton"/);
  assert.match(html, /id="zoomTemplateBrowser"[^>]*hidden/);
  assert.match(html, /id="zoomTemplateCategoryList"/);
  assert.match(html, /id="zoomTemplateList"/);
  assert.match(html, /id="addZoomTemplateCategoryButton"/);
  assert.match(html, /id="saveZoomTemplateButton"[^>]*>현재 화면 값 저장<\/button>/);
  assert.match(html, /id="deleteSelectedZoomTemplateButton"/);
  assert.match(html, /id="zoomTemplateModeButton"[^>]*aria-controls="zoomTemplateBrowser"[^>]*aria-expanded="false"/);
  assert.match(client, /tf-agent\.zoom-templates\.v1/);
  assert.match(styles, /\.zoom-template-browser\s*\{[\s\S]*?position:\s*absolute/);
  assert.match(styles, /\.zoom-template-browser\s*\{[\s\S]*?grid-template-columns:\s*minmax\(190px,/);
  assert.match(styles, /\.zoom-template-list\s*\{[\s\S]*?repeat\(auto-fill,/);
  assert.doesNotMatch(styles, /template-mode\s*>[\s\S]*?display:\s*none/);
  assert.doesNotMatch(client, /얼굴 클로즈업|제품 클로즈업/);
});
