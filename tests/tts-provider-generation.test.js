"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const js = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");

test("remote generation includes provider identity and the complete supported option contract", () => {
  assert.match(js, /function buildRemoteTtsGenerationPayload\(/);
  ["voice_id", "voice_name", "source", "public_owner_id", "emotion_type", "emotion_preset",
    "emotion_intensity", "split_max_chars", "stability", "similarity", "style", "speed",
    "speaker_boost", "normalization", "model", "output_format"
  ].forEach((field) => assert.match(js, new RegExp(`payload\\.${field}\\s*=`), field));
  ["ttsTypecastEmotionTypeInput", "ttsTypecastEmotionIntensityInput", "ttsTypecastSplitCharsInput",
    "ttsElevenStyleInput", "ttsElevenSpeedInput", "ttsElevenNormalizationInput", "ttsElevenModelInput",
    "ttsElevenOutputFormatInput"
  ].forEach((id) => assert.match(html, new RegExp(`id=["']${id}["']`), id));
});

test("shared ElevenLabs generation exposes an inline explicit save action and retries exactly once", () => {
  const match = js.match(/async function generateRemoteProviderWithExplicitSave\([\s\S]*?\n  }/);
  const resume = js.match(/async function resumeTtsAfterExplicitSharedSave\([\s\S]*?\n  }/);
  assert.ok(match, "explicit shared-voice save helper is missing");
  assert.ok(resume, "inline shared-voice save action is missing");
  assert.match(match[0], /SHARED_VOICE_SAVE_REQUIRED/);
  assert.doesNotMatch(match[0], /window\.confirm/);
  assert.match(match[0], /ttsPendingSharedSave = \{ voice: voice, payload: payload \}/);
  assert.match(html, /id="ttsSaveSharedVoiceButton"[^>]*hidden[^>]*aria-describedby="ttsStatus"/);
  assert.equal((resume[0].match(/\.saveShared\(/g) || []).length, 1);
  assert.equal((resume[0].match(/generateRemoteTtsFromInput\(/g) || []).length, 1);
  assert.match(resume[0], /clearTtsPendingSharedSave\(\)/);
  assert.match(resume[0], /buildSavedSharedVoiceRetry\(pending, saved\.result\.voice_id\)/);
});

test("saved shared voice retry copies frozen catalog data instead of mutating it", () => {
  const helperSource = js.match(/function buildSavedSharedVoiceRetry\(pending, savedVoiceId\) \{[\s\S]*?\n  \}/);
  assert.ok(helperSource, "immutable shared voice retry builder is missing");
  const buildRetry = Function(`"use strict"; return (${helperSource[0]});`)();
  const voice = Object.freeze({ id: "shared-id", source: "shared", publicOwnerId: "owner", label: "Voice" });
  const payload = Object.freeze({ voice_id: "shared-id", source: "shared", public_owner_id: "owner", text: "hello", speed: 1 });

  const retry = buildRetry({ voice, payload }, "saved-id");

  assert.deepEqual(retry.voice, { id: "saved-id", source: "saved", publicOwnerId: null, label: "Voice" });
  assert.deepEqual(retry.payload, { voice_id: "saved-id", source: "saved", public_owner_id: null, text: "hello", speed: 1 });
  assert.equal(voice.id, "shared-id");
  assert.equal(payload.voice_id, "shared-id");
});

test("shared voice save action stays reachable from the visible generate panel and clears with its context", () => {
  const generateStart = html.indexOf('data-tts-panel="generate"');
  const resultsStart = html.indexOf('data-tts-panel="results"');
  const actionIndex = html.indexOf('id="ttsSaveSharedVoiceButton"');
  const providerSwitch = js.match(/function setTtsProvider\(provider\) \{([\s\S]*?)\n  \}/);
  const busyState = js.match(/function setTtsBusy\(isBusy\) \{([\s\S]*?)\n  \}/);
  const explicitSave = js.match(/async function generateRemoteProviderWithExplicitSave\([\s\S]*?\n  \}/);
  const resume = js.match(/async function resumeTtsAfterExplicitSharedSave\([\s\S]*?\n  \}/);

  assert.ok(generateStart >= 0 && resultsStart > generateStart, "generate panel boundaries are missing");
  assert.ok(actionIndex > generateStart && actionIndex < resultsStart,
    "save action must not remain inside the hidden voice panel");
  assert.ok(providerSwitch, "provider switch handler is missing");
  assert.match(providerSwitch[1], /clearTtsPendingSharedSave\(\)/);
  assert.ok(busyState, "TTS busy state handler is missing");
  assert.match(busyState[1], /canSaveSharedVoice = !isBusy && !!state\.ttsPendingSharedSave/);
  assert.match(busyState[1], /ttsSaveSharedVoiceButton\.hidden = !canSaveSharedVoice/);
  assert.match(busyState[1], /ttsSaveSharedVoiceButton\.disabled = !canSaveSharedVoice/);
  assert.match(busyState[1], /if \(canSaveSharedVoice\)[\s\S]*?ttsSaveSharedVoiceButton\.focus\(\)/);
  assert.ok(explicitSave, "explicit save requirement handler is missing");
  assert.match(explicitSave[0], /setTtsSubtab\("generate"\)/);
  assert.doesNotMatch(explicitSave[0], /ttsSaveSharedVoiceButton\.hidden = false/);
  assert.ok(resume, "shared save resume handler is missing");
  assert.match(resume[0], /clearTtsPendingSharedSave\(\)/);
});

test("provider result is validated before entering the existing result and Premiere import path", () => {
  assert.match(js, /function validateRemoteTtsGenerationResult\(/);
  assert.match(js, /isUsableRemoteTtsOutputFile\(/);
  assert.match(js, /validateRemoteTtsGenerationResult\(provider, envelope\)/);
  assert.match(js, /saveTtsResults\(\);[\s\S]*?renderTtsResults\(\);[\s\S]*?previewTtsResult\(result\)/);
  assert.match(js, /extension:\s*result\.extension\s*\|\|\s*\(\/\\\.mp3\$\/i/);
});

test("Supertonic exposes inline speed and quality values and passes selected settings to synthesis", () => {
  ["ttsSupertonicSpeedInput", "ttsSupertonicSpeedValue", "ttsSupertonicQualityInput", "ttsSupertonicQualityValue", "ttsLanguageInput"].forEach((id) =>
    assert.match(html, new RegExp(`id=["']${id}["']`), id));
  assert.match(html, /id="ttsSupertonicSpeedInput"[^>]*min="0\.7"[^>]*max="1\.2"[^>]*step="0\.05"/);
  assert.match(html, /id="ttsSupertonicQualityInput"[^>]*min="5"[^>]*max="12"[^>]*step="1"[^>]*value="8"/);
  assert.match(html, /class="tts-range-control"[\s\S]*?id="ttsSupertonicSpeedInput"[\s\S]*?id="ttsSupertonicSpeedValue"/);
  assert.match(html, /class="tts-range-control"[\s\S]*?id="ttsSupertonicQualityInput"[\s\S]*?id="ttsSupertonicQualityValue"/);
  assert.doesNotMatch(html, /class="tts-fixed-settings"/);
  assert.doesNotMatch(html, /id="ttsNormalizedPreview"/);
  assert.match(html, /id="ttsLanguageInput"[\s\S]*?<option value="na">자동 감지<\/option>[\s\S]*?<option value="ja">日本語<\/option>/);
  assert.match(js, /speed\s*=\s*float\(settings\.get\('speed'\)/);
  assert.match(js, /steps\s*=\s*int\(settings\.get\('steps'\)/);
  assert.match(js, /language\s*=\s*payload\.get\('language'\)/);
  assert.match(js, /total_steps=steps, speed=speed, lang=language/);
});

test("Supertonic generation exposes semantic split metrics and produces timed segment audio", () => {
  ["ttsWordCount", "ttsSplitCount", "ttsSplitModeInput", "ttsSplitMaxCharsInput", "ttsPauseDurationInput"].forEach((id) =>
    assert.match(html, new RegExp(`id=["']${id}["']`), id));
  assert.match(html, /id="ttsSplitModeInput"[\s\S]*?<option value="punctuation"[\s\S]*?<option value="chars"/);
  assert.match(html, /id="ttsSplitMaxCharsInput"[^>]*min="10"[^>]*max="60"/);
  assert.match(js, /ttsTextModel\.splitTtsSegments/);
  assert.match(js, /payload\.get\('segments'\)/);
  assert.match(js, /for index, segment in enumerate\(segments\)/);
  assert.match(js, /segment_audio_paths/);
  assert.match(js, /np\.concatenate\(merged_audio/);
  assert.match(js, /'segments': timed_segments/);
  assert.match(js, /buildTtsSrt/);
});

test("TTS results expose sentence editing, language selection, and regeneration in the project workspace", () => {
  assert.match(html, /src="\.\/tts-project-model\.js"/);
  assert.match(js, /async function ensureTtsProjectWorkspace\(/);
  assert.match(js, /hostJsonCall\("getContext"/);
  assert.match(js, /function regenerateTtsResult\(/);
  assert.match(js, /data-tts-result-sentence/);
  assert.match(js, /data-tts-result-language/);
  assert.match(js, /수정 내용으로 재생성/);
  assert.match(js, /item\.segments/);
  assert.match(js, /data-tts-result-timecode/);
  assert.match(js, /구간 재생성/);
});

test("TTS sequence insertion can add the generated SRT as a Premiere caption track at the audio start", () => {
  assert.match(js, /data-tts-result-captions/);
  assert.match(js, /includeCaptions/);
  assert.match(js, /subtitlePath/);
  assert.match(js, /음성\+캡션 추가/);
});
