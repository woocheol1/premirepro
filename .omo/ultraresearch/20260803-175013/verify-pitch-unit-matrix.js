"use strict";

const speeds = [50, 80, 90, 100, 110, 120, 150, 200];

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

const rows = speeds.map((speedPercent) => {
  const ratio = 100 / speedPercent;
  return {
    speedPercent,
    currentRawWrite: round(ratio, 2),
    ratio: round(ratio, 4),
    semitones: round(12 * Math.log2(ratio), 2),
    cents: round(1200 * Math.log2(ratio), 1),
  };
});

console.log(JSON.stringify(rows, null, 2));
console.log("current-110-semitone-error", round(rows[4].currentRawWrite - rows[4].semitones, 2));
console.log("current-110-cent-error", round(rows[4].currentRawWrite - rows[4].cents, 1));
