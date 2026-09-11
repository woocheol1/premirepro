(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TFAgentUtilityZoomModel = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  function clamp(value, min, max) { return Math.max(min, Math.min(max, Number(value))); }
  function maximumOffset(target) {
    return typeof target.maxOffsetSeconds === "number" ? target.maxOffsetSeconds : Math.max(0, target.clipEnd - target.clipStart - 1 / target.frameRate);
  }
  function normalize(draft, target) {
    var scale = clamp(draft.scale, 50, 200);
    var x = clamp(draft.positionX, -2, 3);
    var y = clamp(draft.positionY, -2, 3);
    var width = Number(target.guardCoverageWidth || target.coverageWidth);
    var height = Number(target.guardCoverageHeight || target.coverageHeight);
    var error = "";
    if (![scale, x, y].every(isFinite)) throw new Error("배율과 위치에 숫자를 입력하세요.");
    if (draft.preventMargins) {
      if (!(width > 0 && height > 0)) error = "원본 크기를 확인할 수 없어 여백 방지를 계산할 수 없습니다.";
      else if (Math.max(100 / width, 100 / height) > 200 + 0.000001) error = "200% 안에서는 화면을 채울 수 없습니다. 여백 방지를 끄거나 더 큰 원본을 선택하세요.";
      else {
        scale = Math.max(scale, 100 / width, 100 / height);
        x = clamp(x, 1 - width * scale / 200, width * scale / 200);
        y = clamp(y, 1 - height * scale / 200, height * scale / 200);
      }
    }
    return { scale: scale, positionX: x, positionY: y, preventMargins: !!draft.preventMargins, error: error };
  }
  function move(draft, target) {
    var next = { scale: draft.scale, positionX: draft.positionX, positionY: draft.positionY, preventMargins: draft.preventMargins };
    if (draft.preventMargins) next.scale = Math.min(200, Math.max(draft.scale,
      200 * Math.max(draft.positionX, 1 - draft.positionX) / (target.guardCoverageWidth || target.coverageWidth),
      200 * Math.max(draft.positionY, 1 - draft.positionY) / (target.guardCoverageHeight || target.coverageHeight)));
    return normalize(next, target);
  }
  function resize(draft, gesture, target) {
    var dx = gesture.point.x - draft.positionX;
    var dy = gesture.point.y - draft.positionY;
    var horizontal = /[ew]/.test(gesture.handle) ? Math.abs(dx) * 200 / target.coverageWidth : 0;
    var vertical = /[ns]/.test(gesture.handle) ? Math.abs(dy) * 200 / target.coverageHeight : 0;
    var minimum = draft.preventMargins ? Math.max(
      200 * Math.max(draft.positionX, 1 - draft.positionX) / (target.guardCoverageWidth || target.coverageWidth),
      200 * Math.max(draft.positionY, 1 - draft.positionY) / (target.guardCoverageHeight || target.coverageHeight)) : 50;
    return normalize({scale: Math.max(minimum, horizontal, vertical), positionX: draft.positionX,
      positionY: draft.positionY, preventMargins: draft.preventMargins}, target);
  }
  return { clamp: clamp, maximumOffset: maximumOffset, normalize: normalize, move: move, resize: resize };
});
