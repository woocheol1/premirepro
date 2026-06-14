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

test("audio speed pitch payload includes speed and pitch values", () => {
  const payload = audioToolModel.buildAudioSpeedPitchPayload({ speedPercent: 110 });

  assert.equal(payload.type, "applyAudioSpeedPitch");
  assert.equal(payload.selectedOnly, true);
  assert.equal(payload.speedPercent, 110);
  assert.equal(payload.pitchRatio, 0.91);
  assert.equal(payload.pitchParamValue, 0.91);
  assert.equal(payload.pitchEffectName, "Pitch Shifter");
});

test("audio pitch display guide separates shown values from automatic apply", () => {
  const guide = audioToolModel.buildAudioPitchDisplayGuide({ speedPercent: 110 });

  assert.equal(guide.speedPercent, 110);
  assert.equal(guide.speedDisplay, "110%");
  assert.equal(guide.pitchRatio, 0.91);
  assert.equal(guide.pitchDisplay, "0.91");
  assert.equal(guide.effectName, "Pitch Shifter");
  assert.equal(guide.effectPath, "Effects > Audio Effects > Pitch Shifter");
  assert.match(guide.koreanGuide, /Pitch Shifter/);
  assert.match(guide.koreanGuide, /Pitch 값을 위에 표시된 값/);
  assert.match(guide.englishGuide, /Select the audio clip in Premiere Pro/);
  assert.equal(guide.copyText.includes("Speed: 110%"), true);
  assert.equal(guide.copyText.includes("Pitch: 0.91"), true);
  assert.equal(guide.copyText.includes("Effect: Pitch Shifter"), true);
  assert.equal(guide.copyText.includes("Path: Effects > Audio Effects > Pitch Shifter"), true);
});
