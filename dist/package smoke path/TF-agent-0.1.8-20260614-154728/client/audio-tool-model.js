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

  function pitchRatioForSpeed(speedPercent) {
    var speed = normalizeSpeedPercent(speedPercent);
    return Math.round((DEFAULT_SPEED_PERCENT / speed) * 100) / 100;
  }

  function buildAudioSpeedPitchPayload(options) {
    var speedPercent = normalizeSpeedPercent(options && options.speedPercent);
    var pitchRatio = options && typeof options.pitchRatio === "number"
      ? options.pitchRatio
      : pitchRatioForSpeed(speedPercent);
    pitchRatio = Math.round(Number(pitchRatio || 1) * 100) / 100;
    return {
      type: "applyAudioSpeedPitch",
      selectedOnly: true,
      speedPercent: speedPercent,
      pitchRatio: pitchRatio,
      pitchParamValue: pitchRatio,
      pitchEffectName: options && options.pitchEffectName ? String(options.pitchEffectName) : "Pitch Shifter"
    };
  }

  function formatPitchRatio(value) {
    return Number(value || 1).toFixed(2);
  }

  function buildAudioPitchDisplayGuide(options) {
    var speedPercent = normalizeSpeedPercent(options && options.speedPercent);
    var pitchRatio = options && typeof options.pitchRatio === "number"
      ? Math.round(Number(options.pitchRatio || 1) * 100) / 100
      : pitchRatioForSpeed(speedPercent);
    var effectName = "Pitch Shifter";
    var effectPath = "Effects > Audio Effects > Pitch Shifter";
    var pitchDisplay = formatPitchRatio(pitchRatio);
    var speedDisplay = speedPercent + "%";
    var koreanGuide = "Premiere Pro에서 오디오 클립을 선택한 뒤 Effects > Audio Effects > Pitch Shifter 효과를 적용하세요. Pitch 값을 위에 표시된 값으로 조정하면 됩니다.";
    var englishGuide = "Select the audio clip in Premiere Pro, then apply Effects > Audio Effects > Pitch Shifter. Set Pitch to the value shown above.";
    return {
      speedPercent: speedPercent,
      speedDisplay: speedDisplay,
      pitchRatio: pitchRatio,
      pitchDisplay: pitchDisplay,
      effectName: effectName,
      effectPath: effectPath,
      koreanGuide: koreanGuide,
      englishGuide: englishGuide,
      copyText: [
        "Speed: " + speedDisplay,
        "Pitch: " + pitchDisplay,
        "Effect: " + effectName,
        "Path: " + effectPath
      ].join("\n")
    };
  }

  return {
    DEFAULT_SPEED_PERCENT: DEFAULT_SPEED_PERCENT,
    MIN_SPEED_PERCENT: MIN_SPEED_PERCENT,
    MAX_SPEED_PERCENT: MAX_SPEED_PERCENT,
    normalizeSpeedPercent: normalizeSpeedPercent,
    pitchRatioForSpeed: pitchRatioForSpeed,
    buildAudioSpeedPitchPayload: buildAudioSpeedPitchPayload,
    buildAudioPitchDisplayGuide: buildAudioPitchDisplayGuide
  };
}));
