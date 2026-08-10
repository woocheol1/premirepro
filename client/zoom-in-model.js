(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TFAgentZoomInModel = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  var MIN_SIZE = 0.08;

  function clamp(value, min, max) {
    var number = Number(value);
    if (!isFinite(number)) {
      number = min;
    }
    return Math.max(min, Math.min(max, number));
  }

  function normalizeSelection(value) {
    var source = value || {};
    var width = clamp(source.width, MIN_SIZE, 1);
    var height = clamp(source.height, MIN_SIZE, 1);
    var x = clamp(source.x, 0, 1 - width);
    var y = clamp(source.y, 0, 1 - height);
    return { x: x, y: y, width: width, height: height };
  }

  function squareSelectionFromDrag(start, end) {
    var x1 = clamp(start && start.x, 0, 1);
    var y1 = clamp(start && start.y, 0, 1);
    var x2 = clamp(end && end.x, 0, 1);
    var y2 = clamp(end && end.y, 0, 1);
    var size = Math.max(MIN_SIZE, Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)));
    var x = x2 >= x1 ? x1 : x1 - size;
    var y = y2 >= y1 ? y1 : y1 - size;
    if (x + size > 1) {
      x = 1 - size;
    }
    if (y + size > 1) {
      y = 1 - size;
    }
    return normalizeSelection({ x: x, y: y, width: size, height: size });
  }

  function moveSelection(selection, deltaX, deltaY) {
    var current = normalizeSelection(selection);
    return normalizeSelection({
      x: current.x + Number(deltaX || 0),
      y: current.y + Number(deltaY || 0),
      width: current.width,
      height: current.height
    });
  }

  function resizeSelection(selection, handle, point) {
    var current = normalizeSelection(selection);
    var opposite = {
      nw: { x: current.x + current.width, y: current.y + current.height },
      ne: { x: current.x, y: current.y + current.height },
      sw: { x: current.x + current.width, y: current.y },
      se: { x: current.x, y: current.y }
    }[handle] || { x: current.x, y: current.y };
    return squareSelectionFromDrag(opposite, point || opposite);
  }

  function contains(selection, point) {
    var current = normalizeSelection(selection);
    var x = Number(point && point.x);
    var y = Number(point && point.y);
    return isFinite(x) && isFinite(y) && x >= current.x && x <= current.x + current.width &&
      y >= current.y && y <= current.y + current.height;
  }

  function targetTransform(selection, maxScale) {
    var current = normalizeSelection(selection);
    var centerX = current.x + current.width / 2;
    var centerY = current.y + current.height / 2;
    var scale = clamp(100 / Math.min(current.width, current.height), 100, clamp(maxScale, 100, 2000));
    var factor = scale / 100;
    var minimumPosition = 1 - factor / 2;
    var maximumPosition = factor / 2;
    return {
      scale: Math.round(scale * 1000) / 1000,
      centerX: centerX,
      centerY: centerY,
      positionX: clamp(0.5 + factor * (0.5 - centerX), minimumPosition, maximumPosition),
      positionY: clamp(0.5 + factor * (0.5 - centerY), minimumPosition, maximumPosition)
    };
  }

  function presetSelection(name) {
    var presets = {
      center: { x: 0.3, y: 0.3, width: 0.4, height: 0.4 },
      person: { x: 0.12, y: 0.18, width: 0.46, height: 0.46 },
      upperRight: { x: 0.58, y: 0.1, width: 0.32, height: 0.32 }
    };
    return normalizeSelection(presets[name] || presets.center);
  }

  return {
    MIN_SIZE: MIN_SIZE,
    normalizeSelection: normalizeSelection,
    squareSelectionFromDrag: squareSelectionFromDrag,
    moveSelection: moveSelection,
    resizeSelection: resizeSelection,
    contains: contains,
    targetTransform: targetTransform,
    presetSelection: presetSelection
  };
});
