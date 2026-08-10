"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const repoRoot = path.resolve(__dirname, "..");

test("library raster cards hydrate bounded cached thumbnails instead of original images", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const cardFn = js.match(/function libraryAssetButton\(asset\)[\s\S]*?\n  function libraryCardHoverPreviewEnabled/);
  const ensureFn = js.match(/function ensureLibraryImageThumbnail\(asset\)[\s\S]*?\n  function updateLibraryImagePreviewNode/);
  const hydrateFn = js.match(/function hydrateLibraryImagePreviews\(assets\)[\s\S]*?\n  function startLibraryCardGifPreview/);

  assert.ok(cardFn, "library card renderer is missing");
  assert.ok(ensureFn, "image thumbnail cache generator is missing");
  assert.ok(hydrateFn, "image thumbnail visibility hydrator is missing");
  assert.doesNotMatch(cardFn[0], /thumbImage\.src\s*=\s*localFileUrl\(asset\.path\)/);
  assert.match(cardFn[0], /libraryImageThumbReady\(asset\)/);
  assert.match(js, /LIBRARY_IMAGE_THUMBNAIL_CONCURRENCY\s*=\s*2/);
  assert.match(js, /LIBRARY_IMAGE_PROXY_DIR_NAME\s*=\s*"library-proxies\/image-thumbnails"/);
  assert.match(ensureFn[0], /"-vf", LIBRARY_IMAGE_THUMBNAIL_FILTER/);
  assert.match(hydrateFn[0], /IntersectionObserver/);
  assert.match(hydrateFn[0], /rootMargin:\s*"320px 0px"/);
});

test("visible folder cards resolve one child image through the same thumbnail cache", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const folderFn = js.match(/function findLibraryFolderPreviewAsset\(folderAsset\)[\s\S]*?\n  function queueLibraryImageThumbnail/);
  const scheduleFn = js.match(/function scheduleLibraryImagePreview\(runner,\s*asset\)[\s\S]*?\n  function hydrateLibraryImagePreviews/);

  assert.ok(folderFn, "folder preview resolver is missing");
  assert.ok(scheduleFn, "folder preview scheduler is missing");
  assert.match(folderFn[0], /node\.fs\.readdir\(folderAsset\.path/);
  assert.match(folderFn[0], /isLibraryRasterPreviewExtension\(libraryExtension\(name\)\)/);
  assert.match(scheduleFn[0], /asset\.kind !== "folder"/);
  assert.match(scheduleFn[0], /queueLibraryImageThumbnail\(runner,\s*asset\.path,\s*previewAsset,\s*true\)/);
  assert.match(css, /\.asset-thumb \.asset-folder-preview\s*\{/);
  assert.match(css, /\.asset-card\.folder-previewing \.asset-folder-icon\s*\{/);
});

test("Library image cards follow each source aspect ratio without padded proxies", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const narrow = css.match(/@media screen and \(max-width: 980px\)\s*\{[\s\S]*?\n\}\s*\n\s*@media screen and \(max-width: 620px\)/);

  assert.match(js, /LIBRARY_IMAGE_THUMBNAIL_VERSION\s*=\s*"v4-aspect-proxy"/);
  assert.match(js, /LIBRARY_IMAGE_THUMBNAIL_FILTER\s*=\s*"scale=512:512:force_original_aspect_ratio=decrease"/);
  assert.doesNotMatch(js, /LIBRARY_IMAGE_THUMBNAIL_FILTER[^;]*pad=/);
  assert.doesNotMatch(css, /--library-preview-scale/);
  assert.match(css, /\.library-catalog-view \.asset-grid\.preview-fit-contain:not\(\.view-list\):not\(\.view-compact\) \.asset-card\[data-kind="image"\][\s\S]*?grid-template-rows:\s*auto[\s\S]*?align-self:\s*start[\s\S]*?min-height:\s*0/);
  assert.match(css, /\.library-catalog-view \.asset-grid\.preview-fit-contain:not\(\.view-list\):not\(\.view-compact\) \.asset-card\[data-kind="image"\] \.asset-thumb\.has-frame[\s\S]*?height:\s*auto[\s\S]*?max-height:\s*calc\(var\(--asset-thumb-h[^)]*\) \* 2\)/);
  assert.match(css, /\.library-catalog-view \.asset-grid\.preview-fit-contain:not\(\.view-list\):not\(\.view-compact\) \.asset-thumb \.asset-image-preview[\s\S]*?width:\s*auto[\s\S]*?max-width:\s*100%[\s\S]*?height:\s*auto[\s\S]*?max-height:\s*calc\(var\(--asset-thumb-h[^)]*\) \* 2\)[\s\S]*?object-fit:\s*contain/);
  assert.ok(narrow, "Library narrow breakpoint is missing");
  assert.match(narrow[0], /\.timeline-add-label-full\s*\{[\s\S]*?display:\s*none/);
  assert.match(narrow[0], /\.timeline-add-label-short\s*\{[\s\S]*?display:\s*inline/);
});

test("library image and video cards persist an optional contain or cover mode", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");

  assert.match(html, /id="libraryContainPreviewButton"[^>]*aria-pressed="true"[^>]*>전체</);
  assert.match(html, /id="libraryCoverPreviewButton"[^>]*aria-pressed="false"[^>]*>채움</);
  assert.match(js, /libraryPreviewFit:\s*"contain"/);
  assert.match(js, /state\.libraryPreviewFit\s*=\s*stored\s*&&\s*stored\.previewFit\s*===\s*"cover"\s*\?\s*"cover"\s*:\s*"contain"/);
  assert.match(js, /previewFit:\s*state\.libraryPreviewFit/);
  assert.match(js, /function setLibraryPreviewFit\(mode\)/);
  assert.match(js, /grid\.classList\.toggle\("preview-fit-contain",\s*state\.libraryPreviewFit\s*===\s*"contain"\)/);
  assert.match(js, /thumbImage\.className\s*=\s*"asset-video-preview"/);
  assert.match(css, /\.preview-fit-contain[\s\S]*?\.asset-card\[data-kind="video"\][\s\S]*?grid-template-rows:\s*auto/);
  assert.match(css, /\.preview-fit-contain[\s\S]*?\.asset-video-preview[\s\S]*?object-fit:\s*contain/);
  assert.match(css, /\.preview-fit-contain[\s\S]*?\.asset-hover-video[\s\S]*?object-fit:\s*contain/);
  assert.match(css, /\.preview-fit-cover[\s\S]*?\.asset-image-preview[\s\S]*?\.asset-video-preview[\s\S]*?object-fit:\s*cover/);
});

test("production video posters preserve ultra-wide and ultra-tall source ratios", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const dimensionsSource = js.match(/function videoThumbnailDimensions\(sourceWidth, sourceHeight\)\s*\{[\s\S]*?\n  \}/);
  const captureSource = js.match(/function captureVideoThumbnail\(asset\)[\s\S]*?\n  function videoThumbCandidates/);

  assert.ok(dimensionsSource, "video poster dimension helper is missing");
  assert.ok(captureSource, "video poster capture function is missing");
  const dimensions = vm.runInNewContext("(" + dimensionsSource[0] + ")");
  const wide = dimensions(1000, 100);
  const tall = dimensions(100, 1000);
  assert.equal(wide.width, 360);
  assert.equal(wide.height, 36);
  assert.equal(tall.width, 36);
  assert.equal(tall.height, 360);
  assert.equal(wide.width / wide.height, 10);
  assert.equal(tall.width / tall.height, 0.1);
  assert.match(captureSource[0], /videoThumbnailDimensions\(video\.videoWidth, video\.videoHeight\)/);
});

test("library folder transitions show centered loading and empty states", () => {
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const refreshFn = js.match(/async function refreshLibraryAssets\(\)[\s\S]*?\n  function scanLibraryFolder/);
  const renderFn = js.match(/function renderLibraryAssets\(\)[\s\S]*?\n  function filteredLibraryAssets/);
  const stateFn = js.match(/function appendLibraryGridState\(grid,\s*kind,\s*title,\s*description\)[\s\S]*?\n  function renderLibraryAssets/);

  assert.ok(refreshFn, "library refresh flow is missing");
  assert.ok(renderFn, "library asset renderer is missing");
  assert.ok(stateFn, "library centered-state renderer is missing");
  assert.match(refreshFn[0], /state\.libraryBusy = true;[\s\S]*?renderLibraryAssets\(\);[\s\S]*?await waitForLibraryUiPaint\(\)/);
  assert.match(stateFn[0], /library-grid-state-spinner/);
  assert.match(stateFn[0], /role",\s*"status"/);
  assert.match(renderFn[0], /폴더 내용을 불러오는 중입니다/);
  assert.match(renderFn[0], /하위 폴더와 지원 파일을 확인하고 있습니다/);
  assert.match(renderFn[0], /이 폴더는 비어 있습니다/);
  assert.match(renderFn[0], /표시할 하위 폴더나 지원 파일이 없습니다/);
  assert.match(renderFn[0], /assets\[i\]\.kind !== "parent"/);
  assert.match(css, /\.library-grid-state\s*\{[\s\S]*?place-content:\s*center/);
  assert.match(css, /@keyframes library-grid-state-spin/);
});
