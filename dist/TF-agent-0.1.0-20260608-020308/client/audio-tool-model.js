(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TFAgentAudioToolModel = factory();
  }
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULT_SPEED_PERCENT = 100;
  var MIN_SPEED_PERCENT = 50;
  var MAX_SPEED_PERCENT = 200;

  function normalizeSpeedPercent(value) {
    var number = Number(value);
    if (!isFinite(number) || number <= 0) {
      return DEFAULT_SPEED_PERCENT;
    }
    return Math.max(MIN_SPEED_PERCENT, Math.min(MAX_SPEED_PERCENT, Math.round(number * 100) / 100));
  }

  function pitchSemitonesForSpeed(speedPercent) {
    var speed = normalizeSpeedPercent(speedPercent);
    if (speed === DEFAULT_SPEED_PERCENT) {
      return 0;
    }
    return Math.round((-12 * (Math.log(speed / DEFAULT_SPEED_PERCENT) / Math.log(2))) * 1000) / 1000;
  }

  function buildAudioSpeedPitchPayload(options) {
    var speedPercent = normalizeSpeedPercent(options && options.speedPercent);
    var pitchSemitones = options && typeof options.pitchSemitones === "number"
      ? options.pitchSemitones
      : pitchSemitonesForSpeed(speedPercent);
    return {
      type: "applyAudioSpeedPitch",
      selectedOnly: true,
      speedPercent: speedPercent,
      pitchSemitones: Math.round(Number(pitchSemitones || 0) * 1000) / 1000,
      pitchEffectName: options && options.pitchEffectName ? String(options.pitchEffectName) : "Pitch Shifter"
    };
  }

  return {
    DEFAULT_SPEED_PERCENT: DEFAULT_SPEED_PERCENT,
    MIN_SPEED_PERCENT: MIN_SPEED_PERCENT,
    MAX_SPEED_PERCENT: MAX_SPEED_PERCENT,
    normalizeSpeedPercent: normalizeSpeedPercent,
    pitchSemitonesForSpeed: pitchSemitonesForSpeed,
    buildAudioSpeedPitchPayload: buildAudioSpeedPitchPayload
  };
}));
