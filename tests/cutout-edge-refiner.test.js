const test = require("node:test");
const assert = require("node:assert/strict");

const refiner = require("../client/cutout-edge-refiner.js");

function squareFixture(size, inset) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let yPosition = inset; yPosition < size - inset; yPosition += 1) {
    for (let xPosition = inset; xPosition < size - inset; xPosition += 1) {
      const offset = (yPosition * size + xPosition) * 4;
      pixels[offset] = 80;
      pixels[offset + 1] = 160;
      pixels[offset + 2] = 220;
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

function alphaArea(pixels) {
  let count = 0;
  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index] > 0) count += 1;
  }
  return count;
}

test("zero-pixel edge refinement preserves the original RGBA bytes", () => {
  const original = squareFixture(64, 4);
  const distances = refiner.computeDistanceMap(original, 64, 64);

  assert.deepEqual(refiner.applyEdgeShrink(original, distances, 0), original);
});

test("edge refinement removes progressively more alpha pixels", () => {
  const original = squareFixture(64, 4);
  const distances = refiner.computeDistanceMap(original, 64, 64);
  const onePixel = refiner.applyEdgeShrink(original, distances, 1);
  const eightPixels = refiner.applyEdgeShrink(original, distances, 8);
  const twentyPixels = refiner.applyEdgeShrink(original, distances, 20);

  assert.ok(alphaArea(original) > alphaArea(onePixel));
  assert.ok(alphaArea(onePixel) > alphaArea(eightPixels));
  assert.ok(alphaArea(eightPixels) > alphaArea(twentyPixels));
  assert.equal(twentyPixels[(32 * 64 + 32) * 4 + 3], 255);
});
