(function (root, factory) {
  var api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TFAgentCutoutMaskEditor = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function create(doc) {
    var image = doc.getElementById("cutoutOriginalPreview");
    var canvas = doc.getElementById("cutoutMaskCanvas");
    var viewport = doc.getElementById("cutoutEditorViewport");
    var stage = doc.getElementById("cutoutEditorStage");
    var cursor = doc.getElementById("cutoutBrushCursor");
    var brushButton = doc.getElementById("cutoutBrushButton");
    var eraserButton = doc.getElementById("cutoutEraserButton");
    var sizeInput = doc.getElementById("cutoutBrushSizeInput");
    var sizeValue = doc.getElementById("cutoutBrushSizeValue");
    var zoomValue = doc.getElementById("cutoutZoomValue");
    var maskCanvas = doc.createElement("canvas");
    var overlayContext = canvas.getContext("2d");
    var maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });
    var changeHandler = function () {};
    var tool = "brush";
    var brushSize = 40;
    var zoom = 100;
    var drawing = false;
    var disabled = false;
    var selected = false;
    var lastPoint = null;
    var cursorPoint = null;

    function updateCursor() {
      if (!cursorPoint || disabled || !canvas.width) {
        cursor.hidden = true;
        return;
      }
      var bounds = canvas.getBoundingClientRect();
      var scale = bounds.width / canvas.width;
      cursor.style.left = cursorPoint.x * scale + "px";
      cursor.style.top = cursorPoint.y * scale + "px";
      cursor.style.width = brushSize * scale + "px";
      cursor.style.height = brushSize * scale + "px";
      cursor.classList.toggle("eraser", tool === "eraser");
      cursor.hidden = false;
    }

    function hideCursor() {
      cursorPoint = null;
      cursor.hidden = true;
    }

    function updateControls() {
      brushButton.classList.toggle("active", tool === "brush");
      brushButton.setAttribute("aria-pressed", tool === "brush" ? "true" : "false");
      eraserButton.classList.toggle("active", tool === "eraser");
      eraserButton.setAttribute("aria-pressed", tool === "eraser" ? "true" : "false");
      sizeValue.textContent = brushSize + "px";
      zoomValue.textContent = zoom + "%";
      updateCursor();
    }

    function updateStageSize() {
      if (!image.naturalWidth || !viewport.clientWidth) return;
      var availableWidth = Math.max(160, viewport.clientWidth - 24);
      var availableHeight = Math.max(160, viewport.clientHeight - 24);
      var fit = Math.min(1, availableWidth / image.naturalWidth, availableHeight / image.naturalHeight);
      stage.style.width = Math.round(image.naturalWidth * fit * zoom / 100) + "px";
      stage.style.height = Math.round(image.naturalHeight * fit * zoom / 100) + "px";
      updateCursor();
    }

    function setZoom(value) {
      zoom = Math.max(50, Math.min(400, Math.round(value / 25) * 25));
      updateControls();
      updateStageSize();
    }

    function pointFromEvent(event) {
      var bounds = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - bounds.left) * canvas.width / bounds.width,
        y: (event.clientY - bounds.top) * canvas.height / bounds.height
      };
    }

    function configureStroke(context, overlay) {
      context.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
      context.strokeStyle = overlay && tool === "brush" ? "rgb(74, 222, 128)" : "#ffffff";
      context.fillStyle = context.strokeStyle;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = brushSize;
    }

    function drawSegment(from, to) {
      [maskContext, overlayContext].forEach(function (context, index) {
        configureStroke(context, index === 1);
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
      });
    }

    function refreshSelection() {
      var pixels = maskContext.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data;
      selected = false;
      for (var index = 3; index < pixels.length; index += 4) {
        if (pixels[index] > 0) {
          selected = true;
          break;
        }
      }
      changeHandler(selected);
    }

    function stopDrawing(event) {
      if (!drawing) return;
      drawing = false;
      lastPoint = null;
      if (event && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      refreshSelection();
    }

    function clear() {
      overlayContext.clearRect(0, 0, canvas.width, canvas.height);
      maskContext.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
      selected = false;
      changeHandler(false);
    }

    function loadSource(sourceUrl) {
      hideCursor();
      clear();
      zoom = 100;
      return new Promise(function (resolve, reject) {
        image.onload = function () {
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          maskCanvas.width = image.naturalWidth;
          maskCanvas.height = image.naturalHeight;
          viewport.hidden = false;
          image.hidden = false;
          updateControls();
          updateStageSize();
          resolve();
        };
        image.onerror = function () { reject(new Error("원본 이미지를 브러시 편집기에 불러오지 못했습니다.")); };
        image.src = sourceUrl;
      });
    }

    brushButton.addEventListener("click", function () { tool = "brush"; updateControls(); });
    eraserButton.addEventListener("click", function () { tool = "eraser"; updateControls(); });
    sizeInput.addEventListener("input", function () { brushSize = Number(sizeInput.value); updateControls(); });
    doc.getElementById("cutoutZoomOutButton").addEventListener("click", function () { setZoom(zoom - 25); });
    doc.getElementById("cutoutZoomInButton").addEventListener("click", function () { setZoom(zoom + 25); });
    doc.getElementById("clearCutoutMaskButton").addEventListener("click", clear);
    viewport.addEventListener("wheel", function (event) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      setZoom(zoom + (event.deltaY < 0 ? 25 : -25));
    }, { passive: false });
    canvas.addEventListener("pointerdown", function (event) {
      if (disabled || !image.naturalWidth) return;
      cursorPoint = pointFromEvent(event);
      updateCursor();
      drawing = true;
      lastPoint = cursorPoint;
      canvas.setPointerCapture(event.pointerId);
      drawSegment(lastPoint, lastPoint);
    });
    canvas.addEventListener("pointermove", function (event) {
      var point = pointFromEvent(event);
      cursorPoint = point;
      updateCursor();
      if (!drawing || disabled) return;
      drawSegment(lastPoint, point);
      lastPoint = point;
    });
    canvas.addEventListener("pointerenter", function (event) {
      cursorPoint = pointFromEvent(event);
      updateCursor();
    });
    canvas.addEventListener("pointerleave", hideCursor);
    canvas.addEventListener("pointerup", stopDrawing);
    canvas.addEventListener("pointercancel", stopDrawing);
    root.addEventListener("resize", updateStageSize);
    updateControls();

    return {
      loadSource: loadSource,
      clear: clear,
      hasSelection: function () { return selected; },
      exportMaskBase64: function () { return maskCanvas.toDataURL("image/png").split(",")[1]; },
      saveMask: function (fsRef, outputPath, BufferRef) {
        var partialPath = outputPath + ".partial";
        try {
          fsRef.writeFileSync(partialPath, BufferRef.from(maskCanvas.toDataURL("image/png").split(",")[1], "base64"));
          fsRef.renameSync(partialPath, outputPath);
        } finally {
          if (fsRef.existsSync(partialPath)) fsRef.unlinkSync(partialPath);
        }
      },
      setChangeHandler: function (handler) { changeHandler = typeof handler === "function" ? handler : function () {}; },
      setDisabled: function (value) { disabled = !!value; canvas.classList.toggle("disabled", disabled); if (disabled) hideCursor(); }
    };
  }

  return { create: create };
});
