(function (root, factory) {
  var api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TFAgentCutoutEdgeRefiner = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function computeDistanceMap(pixels, width, height) {
    var distances = new Uint8Array(width * height);
    var xPosition;
    var yPosition;
    var index;
    var nearest;
    for (index = 0; index < distances.length; index += 1) distances[index] = pixels[index * 4 + 3] > 8 ? 255 : 0;
    for (yPosition = 0; yPosition < height; yPosition += 1) {
      for (xPosition = 0; xPosition < width; xPosition += 1) {
        index = yPosition * width + xPosition;
        if (!distances[index]) continue;
        nearest = xPosition === 0 || yPosition === 0 ? 0 : 255;
        if (xPosition > 0) nearest = Math.min(nearest, distances[index - 1]);
        if (yPosition > 0) nearest = Math.min(nearest, distances[index - width]);
        if (xPosition > 0 && yPosition > 0) nearest = Math.min(nearest, distances[index - width - 1]);
        if (xPosition + 1 < width && yPosition > 0) nearest = Math.min(nearest, distances[index - width + 1]);
        distances[index] = Math.min(255, nearest + 1);
      }
    }
    for (yPosition = height - 1; yPosition >= 0; yPosition -= 1) {
      for (xPosition = width - 1; xPosition >= 0; xPosition -= 1) {
        index = yPosition * width + xPosition;
        if (!distances[index]) continue;
        nearest = xPosition + 1 === width || yPosition + 1 === height ? 0 : distances[index];
        if (xPosition + 1 < width) nearest = Math.min(nearest, distances[index + 1]);
        if (yPosition + 1 < height) nearest = Math.min(nearest, distances[index + width]);
        if (xPosition + 1 < width && yPosition + 1 < height) nearest = Math.min(nearest, distances[index + width + 1]);
        if (xPosition > 0 && yPosition + 1 < height) nearest = Math.min(nearest, distances[index + width - 1]);
        distances[index] = Math.min(distances[index], Math.min(255, nearest + 1));
      }
    }
    return distances;
  }

  function applyEdgeShrink(originalPixels, distances, amount) {
    var output = new Uint8ClampedArray(originalPixels);
    var shrink = Math.max(0, Math.min(20, Number(amount) || 0));
    if (!shrink) return output;
    for (var index = 0; index < distances.length; index += 1) {
      var alphaIndex = index * 4 + 3;
      if (distances[index] <= shrink) output[alphaIndex] = 0;
      else if (distances[index] === shrink + 1) output[alphaIndex] = Math.round(output[alphaIndex] * 0.72);
    }
    return output;
  }

  function create(doc) {
    var canvas = doc.getElementById("cutoutResultCanvas");
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var controls = doc.getElementById("cutoutEdgeControls");
    var input = doc.getElementById("cutoutEdgeInput");
    var valueOutput = doc.getElementById("cutoutEdgeValue");
    var warning = doc.getElementById("cutoutEdgeWarning");
    var originalImageData = null;
    var distances = null;
    var frame = 0;

    function render() {
      frame = 0;
      if (!originalImageData || !distances) return;
      var refined = applyEdgeShrink(originalImageData.data, distances, input.value);
      var imageData = context.createImageData(originalImageData.width, originalImageData.height);
      imageData.data.set(refined);
      context.putImageData(imageData, 0, 0);
    }

    function scheduleRender() {
      valueOutput.textContent = input.value + "px";
      warning.hidden = Number(input.value) < 8;
      if (!frame) frame = root.requestAnimationFrame(render);
    }

    function clear() {
      if (frame) root.cancelAnimationFrame(frame);
      frame = 0;
      originalImageData = null;
      distances = null;
      input.value = "0";
      valueOutput.textContent = "0px";
      warning.hidden = true;
      controls.hidden = true;
      canvas.hidden = true;
      context.clearRect(0, 0, canvas.width, canvas.height);
    }

    function loadResult(dataUrl) {
      return new Promise(function (resolve, reject) {
        var image = new root.Image();
        image.onload = function () {
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          context.drawImage(image, 0, 0);
          originalImageData = context.getImageData(0, 0, canvas.width, canvas.height);
          distances = computeDistanceMap(originalImageData.data, canvas.width, canvas.height);
          input.value = "0";
          controls.hidden = false;
          canvas.hidden = false;
          scheduleRender();
          resolve();
        };
        image.onerror = function () { reject(new Error("누끼 결과를 외곽 편집기에 불러오지 못했습니다.")); };
        image.src = dataUrl;
      });
    }

    function save(fsRef, outputPath, BufferRef) {
      var partialPath = outputPath + ".partial";
      var base64 = canvas.toDataURL("image/png").split(",")[1];
      try {
        fsRef.writeFileSync(partialPath, BufferRef.from(base64, "base64"));
        fsRef.renameSync(partialPath, outputPath);
      } finally {
        if (fsRef.existsSync(partialPath)) fsRef.unlinkSync(partialPath);
      }
      return outputPath;
    }

    input.addEventListener("input", scheduleRender);
    return {
      loadResult: loadResult,
      clear: clear,
      save: save,
      value: function () { return Number(input.value) || 0; },
      setDisabled: function (value) { input.disabled = !!value; }
    };
  }

  return { computeDistanceMap: computeDistanceMap, applyEdgeShrink: applyEdgeShrink, create: create };
});
