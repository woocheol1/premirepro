const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const js = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const css = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");

test("library audio cards expose a decoded waveform and bounded hover playback", () => {
  const card = js.match(/function createLibraryAudioCardPreview\(card, thumb, asset\)[\s\S]*?\n  function libraryCardAudioDuration/);
  const media = js.match(/function ensureLibraryCardAudioMedia\(card, asset\)[\s\S]*?\n  function playLibraryCardAudio/);

  assert.ok(card, "audio card preview renderer is missing");
  assert.ok(media, "audio card media lifecycle is missing");
  assert.match(card[0], /asset-audio-waveform/);
  assert.match(card[0], /mouseenter[\s\S]*?startLibraryCardAudioPreview\(card, asset, false\)/);
  assert.match(card[0], /mouseleave[\s\S]*?stopLibraryCardAudioPreview\(card\)/);
  assert.match(card[0], /seekLibraryCardAudio/);
  assert.match(card[0], /startLibraryCardAudioPreview\(card, asset, true\)/);
  assert.match(media[0], /media\.loop = false/);
  assert.match(media[0], /media\.addEventListener\("ended"[\s\S]*?audio-preview-complete/);
  assert.doesNotMatch(media[0], /media\.loop = true/);
});

test("library audio hover resumes saved position, restarts completed audio, and never overlaps another card", () => {
  const start = js.match(/function startLibraryCardAudioPreview\(card, asset, restart\)[\s\S]*?\n  function seekLibraryCardAudio/);
  const stopAll = js.match(/function stopAllLibraryCardAudioPreviews\(exceptCard\)[\s\S]*?\n  function isLibraryRasterPreviewExtension/);

  assert.ok(start, "audio hover start lifecycle is missing");
  assert.ok(stopAll, "audio singleton playback guard is missing");
  assert.match(start[0], /stopAllLibraryCardAudioPreviews\(card\)/);
  assert.match(start[0], /restart \? 0 : libraryCardAudioPosition\(card, asset\)/);
  assert.match(start[0], /position >= duration - 0\.04[\s\S]*?position = 0/);
  assert.doesNotMatch(start[0], /position >= duration - 0\.04[\s\S]*?return/);
  assert.match(stopAll[0], /cards\[i\] !== exceptCard[\s\S]*?stopLibraryCardAudioPreview\(cards\[i\]\)/);
});

test("library audio waveforms hydrate lazily and use design-system tokens", () => {
  assert.match(js, /hydrateLibraryAudioWaveforms\(pageAssets\)/);
  assert.match(js, /new IntersectionObserver[\s\S]*?root: els\.libraryAssetGrid/);
  assert.match(js, /LIBRARY_AUDIO_WAVEFORM_CONCURRENCY = 2/);
  assert.match(css, /\.asset-card\[data-kind="audio"\] \.asset-thumb\s*\{[\s\S]*?--library-audio-wave-idle: var\(--cyan\)[\s\S]*?--library-audio-wave-active: var\(--cyan\)/);
  assert.match(css, /\.asset-grid\.view-list \.asset-card\[data-kind="audio"\]\s*\{[\s\S]*?grid-template-columns: clamp\(144px, 30%, 280px\)/);
  assert.match(css, /@media \(max-width: 980px\)[\s\S]*?\.asset-grid\.view-list \.asset-card\[data-kind="audio"\]\s*\{[\s\S]*?grid-template-columns: clamp\(120px, 34%, 220px\)/);
  assert.match(css, /\.asset-audio-replay-button:focus-visible/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.waveform-loading/);
});
