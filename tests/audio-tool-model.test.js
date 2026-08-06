const test = require("node:test");
const assert = require("node:assert/strict");

const audioToolModel = require("../client/audio-tool-model.js");

test("audio speed model uses 100 percent as the original baseline", () => {
  assert.equal(audioToolModel.DEFAULT_SPEED_PERCENT, 100);
  assert.equal(audioToolModel.normalizeSpeedPercent(undefined), 100);
  assert.equal(audioToolModel.normalizeSpeedPercent(0), 100);
  assert.equal(audioToolModel.normalizeSpeedPercent(20), 50);
  assert.equal(audioToolModel.normalizeSpeedPercent(250), 200);
});

test("audio pitch compensation uses Premiere pitch ratio values", () => {
  assert.equal(audioToolModel.pitchRatioForSpeed(100), 1);
  assert.equal(audioToolModel.pitchRatioForSpeed(110), 0.91);
  assert.equal(audioToolModel.pitchRatioForSpeed(200), 0.5);
  assert.equal(audioToolModel.pitchRatioForSpeed(50), 2);
});

test("audio pitch payload sends only the requested ratio", () => {
  const payload = audioToolModel.buildAudioSpeedPitchPayload({ speedPercent: 120 });

  assert.equal(payload.pitchParamValue, 0.83);
  assert.equal(Object.hasOwn(payload, "semitones"), false);
  assert.equal(Object.hasOwn(payload, "cents"), false);
});

test("audio speed pitch payload includes speed and pitch values", () => {
  const payload = audioToolModel.buildAudioSpeedPitchPayload({ speedPercent: 110 });

  assert.equal(payload.type, "applyAudioSpeedPitch");
  assert.equal(payload.selectedOnly, true);
  assert.equal(payload.speedPercent, 110);
  assert.equal(payload.pitchRatio, 0.91);
  assert.equal(payload.pitchParamValue, 0.91);
  assert.equal(payload.pitchEffectName, "Pitch Shifter");
});

test("audio pitch display guide explains automatic application to selected clips", () => {
  const guide = audioToolModel.buildAudioPitchDisplayGuide({ speedPercent: 110 });

  assert.equal(guide.speedPercent, 110);
  assert.equal(guide.speedDisplay, "110%");
  assert.equal(guide.pitchRatio, 0.91);
  assert.equal(guide.pitchDisplay, "0.91");
  assert.equal(guide.effectName, "Pitch Shifter");
  assert.equal(guide.effectPath, "Effects > Audio Effects > Pitch Shifter");
  assert.match(guide.koreanGuide, /Pitch Shifter/);
  assert.match(guide.koreanGuide, /선택 클립에 적용/);
  assert.match(guide.koreanGuide, /자동으로 반영/);
  assert.match(guide.englishGuide, /Apply to selected clips/);
  assert.equal(guide.copyText.includes("Speed: 110%"), true);
  assert.equal(guide.copyText.includes("Pitch: 0.91"), true);
  assert.equal(guide.copyText.includes("Effect: Pitch Shifter"), true);
  assert.equal(guide.copyText.includes("Path: Effects > Audio Effects > Pitch Shifter"), true);
});
