(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteLifecycle = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var OPEN_REQUEST_FILE = "effect-palette-open-request.json";
  var PALETTE_WIDTH = 520;
  var PALETTE_HEIGHT = 640;
  var EDGE_MARGIN = 12;
  var HIDDEN_POSITION = -32000;

  function clampPalettePosition(request, bounds) {
    var left = Number(bounds.left || 0);
    var top = Number(bounds.top || 0);
    var width = Number(bounds.width || 0);
    var height = Number(bounds.height || 0);
    var paletteWidth = Number(bounds.paletteWidth || PALETTE_WIDTH);
    var paletteHeight = Number(bounds.paletteHeight || PALETTE_HEIGHT);
    var minX = left + EDGE_MARGIN;
    var minY = top + EDGE_MARGIN;
    var maxX = Math.max(minX, left + width - paletteWidth - EDGE_MARGIN);
    var maxY = Math.max(minY, top + height - paletteHeight - EDGE_MARGIN);
    var desiredX = Number(request.screenX || left) + EDGE_MARGIN;
    var desiredY = Number(request.screenY || top) + EDGE_MARGIN;
    return {
      x: Math.round(Math.max(minX, Math.min(maxX, desiredX))),
      y: Math.round(Math.max(minY, Math.min(maxY, desiredY)))
    };
  }

  function create(options) {
    var lastRequestId = "";

    function openRequestPath() {
      var root = process.platform === "win32" && process.env.LOCALAPPDATA
        ? process.env.LOCALAPPDATA : options.node.os.homedir();
      return options.node.path.join(root, "TFAgent", OPEN_REQUEST_FILE);
    }

    function hidePalette() {
      document.body.classList.add("is-concealed");
      try { window.moveTo(HIDDEN_POSITION, HIDDEN_POSITION); } catch (_) {}
    }

    function concealPalette() {
      hidePalette();
    }

    function revealPalette(request) {
      var position;
      try { window.resizeTo(PALETTE_WIDTH, PALETTE_HEIGHT); } catch (_) {}
      position = clampPalettePosition(request, {
        left: screen.availLeft,
        top: screen.availTop,
        width: screen.availWidth,
        height: screen.availHeight,
        paletteWidth: window.outerWidth,
        paletteHeight: window.outerHeight
      });
      try { window.moveTo(position.x, position.y); } catch (_) {}
      document.body.classList.remove("is-concealed");
      try { window.focus(); } catch (_) {}
      options.search.value = "";
      options.resetQuery();
      options.resetSelection();
      options.render();
      options.focus();
      options.loadCatalog();
    }

    function freshOpenRequest(request) {
      var requestedAt = Date.parse(String(request && request.requestedAt || ""));
      var age = Date.now() - requestedAt;
      return !!(request && request.requestId && !isNaN(requestedAt) && age >= -5000 && age < 10000);
    }

    function start() {
      var request;
      hidePalette();
      try {
        request = JSON.parse(options.node.fs.readFileSync(openRequestPath(), "utf8"));
        lastRequestId = request.requestId || "";
      } catch (_) {}
      if (freshOpenRequest(request)) { revealPalette(request); }
      setInterval(function () {
        var request;
        try { request = JSON.parse(options.node.fs.readFileSync(openRequestPath(), "utf8")); }
        catch (_) { return; }
        if (!request.requestId || request.requestId === lastRequestId) { return; }
        lastRequestId = request.requestId;
        try { window.focus(); } catch (_) {}
        revealPalette(request);
      }, 140);
    }

    return { start: start, conceal: concealPalette };
  }

  return { create: create, clampPalettePosition: clampPalettePosition };
}));
