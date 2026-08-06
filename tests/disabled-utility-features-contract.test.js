const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("hidden utility features stay outside production startup paths", () => {
  const html = read("client/index.html");
  const client = read("client/index.js");
  const styles = read("client/styles.css");
  const host = read("host/index.jsx");

  assert.doesNotMatch(html, /utility-subtitle-removal-model\.js/);
  assert.doesNotMatch(html, /id="utilityChapterPanel"/);
  assert.doesNotMatch(html, /id="utilitySubtitleRemovalPanel"/);
  assert.match(html, /Disabled utility features are stored in client\/utility-(?:chapter|subtitle-removal)\.disabled\./);

  assert.doesNotMatch(client, /utilityChapter|UtilityChapter|utilitySubtitleRemoval|UtilitySubtitleRemoval/);
  assert.match(client, /Disabled utility client implementations are stored in client\/utility-(?:chapter|subtitle-removal)\.disabled\.js/);
  assert.doesNotMatch(styles, /\.utility-chapter|\.utility-subtitle/);

  assert.doesNotMatch(host, /scanUtilityCaptionMarkers|previewUtilityChapterMarkers|applyUtilityChapterMarkers/);
  assert.doesNotMatch(host, /scanUtilitySubtitleRemovalClips|importUtilitySubtitleRemovalAsset|addUtilitySubtitleRemovalAssetToTimeline/);
  assert.match(host, /Disabled utility host implementations are stored in host\/utility-(?:chapter|subtitle-removal)\.disabled\.jsx/);

  [
    "client/utility-chapter.disabled.html",
    "client/utility-chapter.disabled.js",
    "client/utility-chapter.disabled.css",
    "client/utility-subtitle-removal.disabled.html",
    "client/utility-subtitle-removal.disabled.js",
    "client/utility-subtitle-removal.disabled.css",
    "host/utility-chapter.disabled.jsx",
    "host/utility-subtitle-removal.disabled.jsx"
  ].forEach((relativePath) => {
    assert.equal(fs.existsSync(path.join(root, relativePath)), true, `${relativePath} should preserve the disabled implementation`);
  });

  assert.match(html, /id="utilityFolderPanel"/);
  assert.match(html, /id="utilityAudioPanel"/);
  assert.match(client, /setUtilitySubtab\("folder"\)/);
  assert.match(client, /setUtilitySubtab\("audio"\)/);
});
