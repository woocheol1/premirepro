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
    var grid = stage.closest(".cutout-preview-grid");
    var cursor = doc.getElementById("cutoutBrushCursor");
    var brushButton = doc.getElementById("cutoutBrushButton");
    var eraserButton = doc.getElementById("cutoutEraserButton");
    var sizeInput = doc.getElementById("cutoutBrushSizeInput");
    var sizeValue = doc.getElementById("cutoutBrushSizeValue");
    var zoomValue = doc.getElementById("cutoutZoomValue");
    var expandButton = doc.getElementById("cutoutExpandEditorButton");
    var maskCanvas = doc.createElement("canvas");
    var overlayContext = canvas.getContext("2d");
    var maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });
    var changeHandler = function () {};
    var tool = "brush";
    var brushSize = 40;
    var zoom = 100;
    var drawing = false;
    var disabled = false;
    var expanded = false;
    var selected = false;
    var selectionEnabled = true;
    var brushRegions = [];
    var activeBrushRegion = null;
    var lastPoint = null;
    var cursorPoint = null;

    function updateCursor() {
      if (!cursorPoint || disabled || !selectionEnabled || !canvas.width) {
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
      var brushDisabled = disabled || !selectionEnabled;
      brushButton.classList.toggle("active", tool === "brush");
      brushButton.setAttribute("aria-pressed", tool === "brush" ? "true" : "false");
      eraserButton.classList.toggle("active", tool === "eraser");
      eraserButton.setAttribute("aria-pressed", tool === "eraser" ? "true" : "false");
      sizeValue.textContent = brushSize + "px";
      zoomValue.textContent = zoom + "%";
      brushButton.disabled = brushDisabled;
      eraserButton.disabled = brushDisabled;
      sizeInput.disabled = brushDisabled;
      doc.getElementById("clearCutoutMaskButton").disabled = brushDisabled;
      doc.getElementById("cutoutZoomOutButton").disabled = disabled;
      doc.getElementById("cutoutZoomInButton").disabled = disabled;
      expandButton.disabled = disabled || !image.naturalWidth;
      expandButton.classList.toggle("active", expanded);
      expandButton.setAttribute("aria-pressed", expanded ? "true" : "false");
      expandButton.textContent = expanded ? "원래 크기" : "크게 보기";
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

    function setExpanded(value) {
      if (!image.naturalWidth) return;
      expanded = !!value;
      grid.classList.toggle("editor-expanded", expanded);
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

    function includeBrushPoint(point) {
      if (!activeBrushRegion) return;
      var radius = brushSize / 2;
      activeBrushRegion.left = Math.min(activeBrushRegion.left, point.x - radius);
      activeBrushRegion.top = Math.min(activeBrushRegion.top, point.y - radius);
      activeBrushRegion.right = Math.max(activeBrushRegion.right, point.x + radius);
      activeBrushRegion.bottom = Math.max(activeBrushRegion.bottom, point.y + radius);
    }

    function stopDrawing(event) {
      if (!drawing) return;
      drawing = false;
      activeBrushRegion = null;
      lastPoint = null;
      if (event && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      refreshSelection();
    }

    function clear() {
      overlayContext.clearRect(0, 0, canvas.width, canvas.height);
      maskContext.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
      brushRegions = [];
      activeBrushRegion = null;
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
    expandButton.addEventListener("click", function () { setExpanded(!expanded); });
    doc.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || !expanded) return;
      setExpanded(false);
      expandButton.focus();
    });
    viewport.addEventListener("wheel", function (event) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      setZoom(zoom + (event.deltaY < 0 ? 25 : -25));
    }, { passive: false });
    canvas.addEventListener("pointerdown", function (event) {
      if (disabled || !selectionEnabled || !image.naturalWidth) return;
      cursorPoint = pointFromEvent(event);
      updateCursor();
      drawing = true;
      if (tool === "brush") {
        activeBrushRegion = { left: cursorPoint.x, top: cursorPoint.y, right: cursorPoint.x, bottom: cursorPoint.y, point: { x: cursorPoint.x, y: cursorPoint.y } };
        brushRegions.push(activeBrushRegion);
        includeBrushPoint(cursorPoint);
      }
      lastPoint = cursorPoint;
      canvas.setPointerCapture(event.pointerId);
      drawSegment(lastPoint, lastPoint);
    });
    canvas.addEventListener("pointermove", function (event) {
      var point = pointFromEvent(event);
      cursorPoint = point;
      updateCursor();
      if (!drawing || disabled || !selectionEnabled) return;
      drawSegment(lastPoint, point);
      includeBrushPoint(point);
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
      saveMask: function (fsRef, outputPath, BufferRef, regionsPath) {
        var partialPath = outputPath + ".partial";
        var regionsPartialPath = regionsPath ? regionsPath + ".partial" : "";
        try {
          fsRef.writeFileSync(partialPath, BufferRef.from(maskCanvas.toDataURL("image/png").split(",")[1], "base64"));
          if (regionsPath) {
            var regions = brushRegions.map(function (region) {
              var bounds = [
                Math.max(0, Math.floor(region.left)),
                Math.max(0, Math.floor(region.top)),
                Math.min(maskCanvas.width, Math.ceil(region.right)),
                Math.min(maskCanvas.height, Math.ceil(region.bottom))
              ];
              var width = bounds[2] - bounds[0];
              var height = bounds[3] - bounds[1];
              if (width <= 0 || height <= 0) return null;
              var pixels = maskContext.getImageData(bounds[0], bounds[1], width, height).data;
              var markedPixels = 0;
              var firstPoint = null;
              for (var pixelIndex = 3; pixelIndex < pixels.length; pixelIndex += 4) {
                if (pixels[pixelIndex] <= 0) continue;
                markedPixels += 1;
                if (!firstPoint) {
                  var sourceIndex = (pixelIndex - 3) / 4;
                  firstPoint = { x: bounds[0] + sourceIndex % width, y: bounds[1] + Math.floor(sourceIndex / width) };
                }
              }
              if (!markedPixels || !firstPoint) return null;
              var pointX = Math.max(0, Math.min(maskCanvas.width - 1, Math.round(region.point.x)));
              var pointY = Math.max(0, Math.min(maskCanvas.height - 1, Math.round(region.point.y)));
              if (maskContext.getImageData(pointX, pointY, 1, 1).data[3] <= 0) region.point = firstPoint;
              return { bounds: bounds, point: [Math.round(region.point.x), Math.round(region.point.y)], markedPixels: markedPixels };
            }).filter(Boolean);
            fsRef.writeFileSync(regionsPartialPath, JSON.stringify({ version: 2, width: maskCanvas.width, height: maskCanvas.height, regions: regions }), "utf8");
            fsRef.renameSync(regionsPartialPath, regionsPath);
          }
          fsRef.renameSync(partialPath, outputPath);
        } finally {
          if (fsRef.existsSync(partialPath)) fsRef.unlinkSync(partialPath);
          if (regionsPartialPath && fsRef.existsSync(regionsPartialPath)) fsRef.unlinkSync(regionsPartialPath);
        }
      },
      setChangeHandler: function (handler) { changeHandler = typeof handler === "function" ? handler : function () {}; },
      setDisabled: function (value) { disabled = !!value; canvas.classList.toggle("disabled", disabled); if (disabled) hideCursor(); updateControls(); },
      setSelectionEnabled: function (value) { selectionEnabled = !!value; canvas.classList.toggle("selection-disabled", !selectionEnabled); if (!selectionEnabled) { drawing = false; hideCursor(); } updateControls(); }
    };
  }

  return { create: create };
});
