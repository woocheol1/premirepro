(function (root) {
  "use strict";
  function create(options) {
    var doc = options.document;
    var model = root.TFAgentUtilityZoomModel;
    var panel = doc.getElementById("utilityZoomPanel");
    var els = {};
    Array.prototype.forEach.call(panel.querySelectorAll("[id]"), function (el) { els[el.id] = el; });
    var current;
    var drag = null;
    function render(state) {
      current = state;
      var target = state.target;
      var ready = !!target && !state.busy && !state.seeking;
      var draft = state.draft;
      panel.setAttribute("aria-busy", String(state.busy || state.seeking));
      ["uzScale", "uzX", "uzY", "uzCenter", "uzCapture"].forEach(function (id) { els[id].disabled = !ready; });
      els.uzProtect.disabled = state.busy || state.seeking;
      els.uzSequence.disabled = state.busy || state.seeking;
      els.uzRefreshSequences.disabled = state.busy || state.seeking;
      els.uzUseSequence.disabled = state.busy || state.seeking || !els.uzSequence.value;
      els.uzRefreshClip.disabled = !state.sequenceID || state.busy || state.seeking;
      els.uzApply.disabled = !ready || !!draft.error;
      els.uzSeek.disabled = !target || state.busy;
      els.uzFrame.hidden = !target;
      els.uzEmpty.hidden = !!target;
      els.uzRectangle.tabIndex = ready ? 0 : -1;
      els.uzRectangle.setAttribute("aria-disabled", String(!ready));
      els.uzScale.value = draft.scale;
      els.uzScaleValue.textContent = Number(draft.scale.toFixed(2)) + "%";
      Array.prototype.forEach.call(panel.querySelectorAll("[data-uz-scale]"), function (button) {
        button.disabled = !ready;
        button.setAttribute("aria-pressed", String(Math.abs(Number(button.dataset.uzScale) - draft.scale) < .001));
      });
      els.uzClip.textContent = target ? target.clipName + " · " + (target.clipEnd - target.clipStart).toFixed(2) + "초" : "선택 클립 없음";
      if (!target) { els.uzFormat.textContent = "시퀀스 연결 전"; return; }
      els.uzFormat.textContent = target.frameWidth + " × " + target.frameHeight;
      els.uzX.value = Math.round(draft.positionX * target.frameWidth);
      els.uzY.value = Math.round(draft.positionY * target.frameHeight);
      els.uzSeek.max = model.maximumOffset(target);
      els.uzSeek.step = 1 / target.frameRate;
      els.uzSeek.value = state.offset;
      els.uzSeekValue.textContent = state.offset.toFixed(2) + " / " + (target.clipEnd - target.clipStart).toFixed(2) + "초";
      var ratio = target.frameWidth * (target.sequencePixelAspectRatio || 1) / target.frameHeight;
      var coverageX = target.coverageWidth || 1;
      var coverageY = target.coverageHeight || 1;
      var available = els.uzStage.getBoundingClientRect();
      var perimeter = parseFloat(root.getComputedStyle(panel).getPropertyValue("--uz-perimeter"));
      var unit = Math.min((available.width - perimeter) / (2 * ratio),
        (available.height - perimeter) / 2);
      els.uzFrame.style.width = unit * ratio + "px";
      els.uzFrame.style.height = unit + "px";
      els.uzRectangle.style.width = coverageX * draft.scale + "%";
      els.uzRectangle.style.height = coverageY * draft.scale + "%";
      els.uzRectangle.style.left = (draft.positionX * 100 - coverageX * draft.scale / 2) + "%";
      els.uzRectangle.style.top = (draft.positionY * 100 - coverageY * draft.scale / 2) + "%";
    }
    function point(event) {
      var box = els.uzFrame.getBoundingClientRect();
      return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    }
    els.uzRectangle.addEventListener("pointerdown", function (event) {
      if (!current.target || current.busy || current.seeking || event.button !== 0) return;
      event.preventDefault();
      els.uzRectangle.focus();
      drag = { start: point(event), draft: Object.assign({}, current.draft), handle: event.target.getAttribute("data-handle") };
      els.uzRectangle.setPointerCapture(event.pointerId);
    });
    els.uzRectangle.addEventListener("pointermove", function (event) {
      if (!drag) return;
      var next = point(event);
      if (drag.handle) options.change(model.resize(drag.draft, { handle: drag.handle, point: next }, current.target));
      else options.change(model.move(Object.assign({}, drag.draft, {
        positionX: drag.draft.positionX + next.x - drag.start.x,
        positionY: drag.draft.positionY + next.y - drag.start.y
      }), current.target));
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (name) {
      els.uzRectangle.addEventListener(name, function () { drag = null; });
    });
    els.uzRectangle.addEventListener("keydown", function (event) {
      if (!current.target || current.busy || current.seeking || !/^Arrow/.test(event.key)) return;
      event.preventDefault();
      var step = event.shiftKey ? 10 : 1;
      options.change(model.move(Object.assign({}, current.draft, {
        positionX: current.draft.positionX + (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0) / current.target.frameWidth,
        positionY: current.draft.positionY + (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0) / current.target.frameHeight
      }), current.target));
    });
    if (root.ResizeObserver) new root.ResizeObserver(function () { if (current) render(current); }).observe(els.uzStage);
    else root.addEventListener("resize", function () { if (current) render(current); });
    return { els: els, panel: panel, render: render, cancelDrag: function () { drag = null; } };
  }
  root.TFAgentUtilityZoomView = { create: create };
})(window);
