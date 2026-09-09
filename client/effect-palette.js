(function () {
  "use strict";

  var FAVORITES_STORAGE_KEY = "premiereAgent.effectFavorites";
  var CLOSE_AFTER_APPLY_STORAGE_KEY = "premiereAgent.effectCloseAfterApply";
  var OPEN_REQUEST_FILE_NAME = "effect-palette-open-request.json";
  var HOST_ACTION_TIMEOUT_MS = 12 * 60 * 1000;
  var EFFECT_PALETTE_REQUEST_POLL_INTERVAL_MS = 120;
  var EFFECT_PALETTE_STARTUP_POLL_COUNT = 8;
  var EFFECT_PALETTE_WINDOW_WIDTH = 520;
  var EFFECT_PALETTE_WINDOW_HEIGHT = 640;
  var EFFECT_PALETTE_PREWARM_SOURCE = "effectPalettePrewarm";
  var EFFECT_PALETTE_PREWARM_SCREEN_X = -10000;
  var EFFECT_PALETTE_PREWARM_SCREEN_Y = -10000;
  var cs = createCSInterface();
  var node = loadNode();
  var state = {
    effects: [],
    filtered: [],
    selectedIndex: 0,
    busy: false,
    favoritesOnly: false,
    expandedEffectRoots: {},
    expandedEffectFolders: {},
    closeAfterApply: true,
    favoriteEffectIds: {},
    selectedEffectIds: {},
    listMeta: null,
    targetPreviewKey: "",
    targetPreviewToken: 0,
    targetPreviewTimer: null,
    lastTargetAutoRefreshAt: 0,
    applyLogEntries: [],
    searchComposing: false,
    lastCompositionEndAt: 0,
    lastOpenRequestId: "",
    shellReadyAt: "",
    requestPollTimer: null,
    requestStartupPollTimer: null
  };
  var els = {};

  document.addEventListener("DOMContentLoaded", function () {
    state.shellReadyAt = new Date().toISOString();
    document.documentElement.setAttribute("data-effect-palette-shell", "ready");
    cacheElements();
    setPaletteMode();
    state.favoriteEffectIds = loadFavoriteEffectIds();
    state.closeAfterApply = loadCloseAfterApplySetting();
    updateCloseAfterApplyControl();
    wireEvents();
    applyOpenRequest(readOpenRequest(), true);
    startOpenRequestPolling();
    loadEffects();
    focusSearch();
  });

  window.addEventListener("beforeunload", function () {
    if (state.requestPollTimer) {
      clearInterval(state.requestPollTimer);
      state.requestPollTimer = null;
    }
    if (state.requestStartupPollTimer) {
      clearTimeout(state.requestStartupPollTimer);
      state.requestStartupPollTimer = null;
    }
    if (state.targetPreviewTimer) {
      clearTimeout(state.targetPreviewTimer);
      state.targetPreviewTimer = null;
    }
  });

  window.TFAgentEffectPaletteFrame = {
    focusSearch: focusSearch,
    refreshEffects: loadEffects,
    refreshTargets: function () {
      refreshTargetPreview(true);
    },
    applyOpenRequest: function (request) {
      applyOpenRequest(request, true);
    }
  };

  function createCSInterface() {
    try {
      if (typeof CSInterface === "function") {
        return new CSInterface();
      }
    } catch (_) {}
    return {
      evalScript: function (_, callback) {
        if (callback) {
          callback(JSON.stringify({ ok: false, error: "CEP host bridge is unavailable." }));
        }
      }
    };
  }

  function loadNode() {
    if (typeof require !== "function") {
      return { available: false };
    }
    try {
      return {
        available: true,
        fs: require("fs"),
        path: require("path"),
        os: require("os")
      };
    } catch (_) {
      return { available: false };
    }
  }

  function cacheElements() {
    [
      "effectPaletteSearch",
      "effectPaletteList",
      "effectPaletteStatus",
      "effectPaletteEmpty",
      "effectPaletteFavoriteFilter",
      "effectPaletteSelectionStatus",
      "effectPaletteApplySelectedButton",
      "effectPaletteClearSelectionButton",
      "effectPaletteTargetStatus",
      "effectPaletteApiStatus",
      "effectPaletteRefreshTargetsButton",
      "effectPaletteApplyLog",
      "effectPaletteCloseAfterApply",
      "effectPaletteCloseButton"
    ].forEach(function (id) {
      els[id] = document.getElementById(id);
    });
  }

  function wireEvents() {
    on(els.effectPaletteSearch, "input", function () {
      state.selectedIndex = 0;
      renderEffectPalette();
    });
    on(els.effectPaletteSearch, "compositionstart", function () {
      state.searchComposing = true;
    });
    on(els.effectPaletteSearch, "compositionend", function () {
      state.searchComposing = false;
      state.lastCompositionEndAt = Date.now ? Date.now() : new Date().getTime();
    });
    on(els.effectPaletteFavoriteFilter, "click", function () {
      state.favoritesOnly = !state.favoritesOnly;
      state.selectedIndex = 0;
      renderEffectPalette();
    });
    on(els.effectPaletteApplySelectedButton, "click", applySelectedEffects);
    on(els.effectPaletteClearSelectionButton, "click", function () {
      clearEffectSelection(true);
    });
    on(els.effectPaletteRefreshTargetsButton, "click", function () {
      refreshTargetPreview(true);
    });
    on(els.effectPaletteCloseAfterApply, "change", function () {
      state.closeAfterApply = !!els.effectPaletteCloseAfterApply.checked;
      saveCloseAfterApplySetting(state.closeAfterApply);
    });
    on(els.effectPaletteCloseButton, "click", closeWindow);
    on(els.effectPaletteList, "click", handleListClick);
    on(els.effectPaletteList, "dblclick", handleListDoubleClick);
    on(document, "keydown", handleKeydown);
    on(window, "focus", refreshTargetAfterTimelineReturn);
    on(document, "pointerenter", refreshTargetAfterTimelineReturn);
  }

  function on(element, eventName, handler) {
    if (element && element.addEventListener) {
      element.addEventListener(eventName, handler);
    }
  }

  function agentLocalRoot() {
    if (!node.available || !node.path || !node.os) {
      return "";
    }
    if (typeof process !== "undefined" && process.platform === "win32" && process.env && process.env.LOCALAPPDATA) {
      return node.path.join(process.env.LOCALAPPDATA, "TFAgent");
    }
    if (typeof process !== "undefined" && process.platform === "darwin") {
      return node.path.join(node.os.homedir(), "Library", "Application Support", "TFAgent");
    }
    return node.path.join(node.os.homedir(), ".local", "share", "TFAgent");
  }

  function openRequestPath() {
    var root = agentLocalRoot();
    return root && node.path ? node.path.join(root, OPEN_REQUEST_FILE_NAME) : "";
  }

  function openerBridge() {
    try {
      if (window.opener && !window.opener.closed && window.opener.TFAgentEffectPaletteBridge) {
        return window.opener.TFAgentEffectPaletteBridge;
      }
    } catch (_) {}
    return null;
  }

  function parentBridge() {
    try {
      if (window.parent && window.parent !== window && window.parent.TFAgentEffectPaletteBridge) {
        return window.parent.TFAgentEffectPaletteBridge;
      }
    } catch (_) {}
    return null;
  }

  function hostBridge() {
    return openerBridge() || parentBridge();
  }

  function readOpenRequest() {
    var bridge = hostBridge();
    var filePath = openRequestPath();
    if (bridge && typeof bridge.readOpenRequest === "function") {
      try {
        return bridge.readOpenRequest();
      } catch (_) {}
    }
    if (!filePath || !node.available || !node.fs || !node.fs.existsSync(filePath)) {
      return null;
    }
    try {
      return JSON.parse(node.fs.readFileSync(filePath, "utf8"));
    } catch (_) {
      return null;
    }
  }

  function applyOpenRequest(request, force) {
    if (!request || (!force && request.requestId && request.requestId === state.lastOpenRequestId)) {
      return;
    }
    state.lastOpenRequestId = request.requestId || state.lastOpenRequestId;
    if (isPrewarmOpenRequest(request)) {
      positionOffscreenForPrewarm();
      markOpenRequestConsumed(request, "modeless-prewarm");
      return;
    }
    try {
      window.focus();
    } catch (_) {}
    if (!isEmbeddedPaletteWindow() && !isTabPaletteWindow()) {
      positionNearMouse(request);
    }
    resetSearch();
    focusSearch();
    markOpenRequestConsumed(request, isEmbeddedPaletteWindow() ? "embedded" : "");
  }

  function markOpenRequestConsumed(request, openMode) {
    var bridge = hostBridge();
    var filePath = openRequestPath();
    var next;
    if (bridge && typeof bridge.markOpenRequestConsumed === "function") {
      try {
        if (bridge.markOpenRequestConsumed(request, {
          shellReadyAt: state.shellReadyAt || new Date().toISOString(),
          windowReadyAt: new Date().toISOString(),
          openMode: openMode || (isEmbeddedPaletteWindow() ? "embedded" : "popup")
        })) {
          return;
        }
      } catch (_) {}
    }
    if (!filePath || !node.available || !node.fs || !request) {
      return;
    }
    next = {
      requestId: request.requestId || "",
      openSequence: request.openSequence,
      requestedAt: request.requestedAt || "",
      source: request.source || "",
      screenX: request.screenX,
      screenY: request.screenY,
      prewarm: !!request.prewarm,
      consumedAt: new Date().toISOString(),
      shellReadyAt: state.shellReadyAt || new Date().toISOString(),
      windowReadyAt: new Date().toISOString(),
      openMode: openMode || (isEmbeddedPaletteWindow() ? "embedded" : "modeless")
    };
    try {
      node.fs.writeFileSync(filePath, JSON.stringify(next), "utf8");
    } catch (_) {}
  }

  function startOpenRequestPolling() {
    var startupPolls = 0;
    function pollStartupRequest() {
      applyOpenRequest(readOpenRequest(), false);
      startupPolls += 1;
      if (startupPolls < EFFECT_PALETTE_STARTUP_POLL_COUNT) {
        state.requestStartupPollTimer = setTimeout(pollStartupRequest, EFFECT_PALETTE_REQUEST_POLL_INTERVAL_MS);
      }
    }
    if (state.requestPollTimer) {
      clearInterval(state.requestPollTimer);
    }
    state.requestPollTimer = setInterval(function () {
      applyOpenRequest(readOpenRequest(), false);
    }, EFFECT_PALETTE_REQUEST_POLL_INTERVAL_MS);
    state.requestStartupPollTimer = setTimeout(pollStartupRequest, 0);
  }

  function isPrewarmOpenRequest(request) {
    return !!(request && (request.prewarm || request.source === EFFECT_PALETTE_PREWARM_SOURCE));
  }

  function positionOffscreenForPrewarm() {
    if (isEmbeddedPaletteWindow() || isTabPaletteWindow()) {
      return;
    }
    try {
      window.resizeTo(EFFECT_PALETTE_WINDOW_WIDTH, EFFECT_PALETTE_WINDOW_HEIGHT);
    } catch (_) {}
    try {
      window.moveTo(EFFECT_PALETTE_PREWARM_SCREEN_X, EFFECT_PALETTE_PREWARM_SCREEN_Y);
    } catch (_) {}
  }

  function positionNearMouse(request) {
    var width = EFFECT_PALETTE_WINDOW_WIDTH;
    var height = EFFECT_PALETTE_WINDOW_HEIGHT;
    var gap = 14;
    var x = Number(request && request.screenX);
    var y = Number(request && request.screenY);
    var maxX = screen && screen.availWidth ? screen.availWidth - width - gap : x;
    var maxY = screen && screen.availHeight ? screen.availHeight - height - gap : y;
    if (isEmbeddedPaletteWindow()) {
      return;
    }
    if (isNaN(x) || isNaN(y)) {
      return;
    }
    x += gap;
    y += gap;
    if (!isNaN(maxX)) {
      x = Math.max(gap, Math.min(maxX, x));
    }
    if (!isNaN(maxY)) {
      y = Math.max(gap, Math.min(maxY, y));
    }
    try {
      window.resizeTo(width, height);
    } catch (_) {}
    try {
      window.moveTo(Math.round(x), Math.round(y));
    } catch (_) {}
  }

  function focusSearch() {
    setTimeout(function () {
      try {
        if (els.effectPaletteSearch) {
          els.effectPaletteSearch.focus();
          els.effectPaletteSearch.select();
        }
      } catch (_) {}
    }, 0);
  }

  function resetSearch() {
    if (els.effectPaletteSearch) {
      els.effectPaletteSearch.value = "";
    }
    state.selectedIndex = 0;
    clearEffectSelection(false);
    renderEffectPalette();
  }

  function paletteQueryFlag(name) {
    try {
      return new RegExp("[?&]" + name + "=1(?:&|$)").test(String(window.location && window.location.search || ""));
    } catch (_) {
      return false;
    }
  }

  function isTabPaletteWindow() {
    return paletteQueryFlag("tab");
  }

  function paletteMode() {
    if (isTabPaletteWindow()) {
      return "tab";
    }
    if (paletteQueryFlag("embedded") || parentBridge()) {
      return "embedded";
    }
    if (paletteQueryFlag("popup") || openerBridge()) {
      return "popup";
    }
    return "modeless";
  }

  function setPaletteMode() {
    var mode = paletteMode();
    var closeAfterApplyControl = els.effectPaletteCloseAfterApply && els.effectPaletteCloseAfterApply.parentNode;
    document.documentElement.setAttribute("data-effect-palette-mode", mode);
    document.documentElement.setAttribute("data-effect-palette-tab", mode === "tab" ? "1" : "0");
    if (mode === "tab") {
      if (els.effectPaletteCloseButton) {
        els.effectPaletteCloseButton.hidden = true;
      }
      if (closeAfterApplyControl) {
        closeAfterApplyControl.hidden = true;
      }
    }
  }

  function isEmbeddedPaletteWindow() {
    if (isTabPaletteWindow()) {
      return false;
    }
    try {
      if (window.location && String(window.location.search || "").indexOf("embedded=1") >= 0) {
        return true;
      }
    } catch (_) {}
    return !!parentBridge();
  }

  function isPopupPaletteWindow() {
    if (isTabPaletteWindow()) {
      return false;
    }
    try {
      if (window.location && String(window.location.search || "").indexOf("popup=1") >= 0) {
        return true;
      }
    } catch (_) {}
    return !!openerBridge();
  }

  function closeWindow() {
    var bridge;
    if (isTabPaletteWindow()) {
      return;
    }
    if (isEmbeddedPaletteWindow()) {
      bridge = parentBridge();
      if (bridge && typeof bridge.closeEmbeddedPalette === "function") {
        try {
          bridge.closeEmbeddedPalette();
          return;
        } catch (_) {}
      }
    }
    if (!isPopupPaletteWindow()) {
      positionOffscreenForPrewarm();
      return;
    }
    try {
      window.close();
    } catch (_) {}
  }

  function parseHostResult(raw) {
    try {
      return JSON.parse(raw);
    } catch (_) {
      return { ok: false, error: "Premiere response could not be parsed." };
    }
  }

  function openerHostJsonCall(name, payload, timeoutMs) {
    var bridge = hostBridge();
    if (bridge && typeof bridge.hostJsonCall === "function") {
      try {
        return bridge.hostJsonCall(name, payload, timeoutMs);
      } catch (_) {}
    }
    return null;
  }

  function hostJsonCall(name, payload, timeoutMs) {
    return window.TFAgentLicenseFeatureGuard.host(name, function () {
      return authorizedHostJsonCall(name, payload, timeoutMs);
    });
  }

  function authorizedHostJsonCall(name, payload, timeoutMs) {
    var openerCall = openerHostJsonCall(name, payload, timeoutMs);
    if (openerCall) {
      return Promise.resolve(openerCall);
    }
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) {
          return;
        }
        done = true;
        reject(new Error("Premiere host response timed out."));
      }, timeoutMs || HOST_ACTION_TIMEOUT_MS);
      try {
        cs.evalScript("PremiereAgent." + name + "(" + JSON.stringify(JSON.stringify(payload || {})) + ")", function (result) {
          if (done) {
            return;
          }
          done = true;
          clearTimeout(timer);
          resolve(result);
        });
      } catch (error) {
        if (!done) {
          done = true;
          clearTimeout(timer);
          reject(error);
        }
      }
    });
  }

  function trimText(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function lowerText(value) {
    return trimText(value).toLowerCase();
  }

  var EFFECT_SEARCH_EQUIVALENTS = [
    ["color", "색상", "컬러"],
    ["blur", "흐림"],
    ["crop", "자르기"],
    ["noise", "노이즈"],
    ["sharpen", "선명"],
    ["transform", "변형"],
    ["distort", "왜곡"],
    ["transition", "전환"],
    ["audio", "오디오"],
    ["video", "비디오"],
    ["effect", "효과"],
    ["balance", "균형"],
    ["brightness", "밝기"],
    ["contrast", "대비"]
  ];

  function effectSearchTokenMatches(matchText, token) {
    var group;
    var alias;
    var i;
    var j;
    if (matchText.indexOf(token) >= 0) {
      return true;
    }
    for (i = 0; i < EFFECT_SEARCH_EQUIVALENTS.length; i += 1) {
      group = EFFECT_SEARCH_EQUIVALENTS[i];
      if (group.indexOf(token) < 0) {
        continue;
      }
      for (j = 0; j < group.length; j += 1) {
        alias = group[j];
        if (matchText.indexOf(alias) >= 0) {
          return true;
        }
      }
    }
    return false;
  }

  function effectMatchesQuery(item, query) {
    var tokens;
    var i;
    if (!query || item.matchText.indexOf(query) >= 0) {
      return true;
    }
    tokens = query.split(/\s+/);
    for (i = 0; i < tokens.length; i += 1) {
      if (tokens[i] && !effectSearchTokenMatches(item.matchText, tokens[i])) {
        return false;
      }
    }
    return true;
  }

  function errorMessage(error) {
    return error && error.message ? error.message : String(error);
  }

  function noSelectionMessage() {
    return "타임라인에서 클립을 선택한 뒤 효과를 적용하세요.";
  }

  function isPresetItem(item) {
    return lowerText(item && item.itemType) === "preset";
  }

  function presetApplyUnavailable(error) {
    var message = lowerText(errorMessage(error));
    return message.indexOf("premiere preset apply is unavailable") >= 0 ||
      message.indexOf("does not expose a supported preset apply api") >= 0 ||
      message.indexOf("supported preset apply api") >= 0;
  }

  function presetApplyUnavailableMessage(item, error) {
    var name = item && item.name ? item.name : "프리셋";
    var raw = errorMessage(error);
    return "프리셋 \"" + name + "\"은 현재 자동 적용할 수 없습니다.\n" +
      "이 항목은 개인 .prfpset 파일에서 이름을 읽은 프리셋이거나, 현재 Premiere CEP/QE 세션에서 직접 적용 메서드를 노출하지 않는 프리셋입니다.\n" +
      "TF agent는 노출된 QE preset apply/addPreset 계열 메서드가 있으면 자동 적용을 시도하지만, 이번 호출에서는 지원 경로를 찾지 못했습니다.\n" +
      "수동 적용: Effects > Presets 패널에서 \"" + name + "\"을 선택 클립에 직접 드래그하세요.\n" +
      "호스트 진단:\n" + raw;
  }

  function presetApplyUnavailableSummary(item) {
    var name = item && item.name ? item.name : "프리셋";
    return "프리셋 \"" + name + "\"은 현재 자동 적용할 수 없습니다.";
  }

  function applyFailureSummary(item, error) {
    if (isPresetItem(item) && presetApplyUnavailable(error)) {
      return presetApplyUnavailableSummary(item);
    }
    return (item && item.name ? item.name : "Effect") + " apply failed: " + errorMessage(error);
  }

  function applyFailureDetail(item, error) {
    if (isPresetItem(item) && presetApplyUnavailable(error)) {
      return presetApplyUnavailableMessage(item, error);
    }
    return "";
  }

  function userFacingApplyError(item, error) {
    if (isPresetItem(item) && presetApplyUnavailable(error)) {
      return presetApplyUnavailableSummary(item);
    }
    return errorMessage(error);
  }

  function effectIdentity(item) {
    var stableId = trimText(item && item.id);
    var hostRef = trimText(item && (item.hostRef || item.matchName));
    var fallback = (item && item.itemType || "effect") + ":" +
      (item && item.effectType || "video") + ":" +
      (item && item.category || "Effect") + ":" +
      (item && item.name || "");
    if (stableId) {
      return "id:" + lowerText(stableId);
    }
    if (hostRef) {
      return "host:" + lowerText(hostRef);
    }
    return "fallback:" + lowerText(fallback);
  }

  function effectKey(item) {
    return trimText(item && item.identityKey) || effectIdentity(item);
  }

  function isEffectSelected(item) {
    return !!(item && state.selectedEffectIds[effectKey(item)]);
  }

  function effectKindLabel(item) {
    return lowerText(item && item.itemType) === "preset" ? "Preset" : "Effect";
  }

  function effectCanApply(item) {
    return !(item && item.applySupported === false);
  }

  function effectCanAttemptApply(item) {
    return effectCanApply(item);
  }

  function effectApplyUnsupportedMessage(item) {
    var name = item && item.name ? item.name : "This preset";
    if (isPresetItem(item)) {
      return "프리셋 \"" + name + "\"은 공식 CEP/ExtendScript 적용 API가 없습니다. TF agent는 현재 Premiere 세션에 QE preset apply/import 메서드가 노출된 경우에만 적용을 시도합니다.";
    }
    return name + " cannot be applied from this Premiere session.";
  }

  function effectApplyButtonLabel(item) {
    if (effectCanAttemptApply(item)) {
      return "적용";
    }
    return "수동";
  }

  function normalizeEffect(item, index) {
    var name = trimText(item && (item.name || item.displayName || item.label));
    var itemType = lowerText(item && item.itemType) === "preset" ? "preset" : "effect";
    var category = trimText(item && (item.category || item.group || item.type)) || (itemType === "preset" ? "Presets" : "Effect");
    var effectType = lowerText(item && (item.effectType || item.mediaType)) === "audio" ? "audio" : "video";
    var presetPath = trimText(item && (item.presetPath || item.filePath || item.path));
    var presetName = trimText(item && item.presetName) || (itemType === "preset" ? name : "");
    var rawCategoryPath = item && (item.categoryPath || item.folderPath);
    var categoryPath = [];
    var categoryParts;
    var categoryPart;
    var normalized;
    if (!name) {
      name = "Effect " + String(index + 1);
    }
    if (Array.isArray(rawCategoryPath)) {
      categoryParts = rawCategoryPath;
    } else if (rawCategoryPath) {
      categoryParts = String(rawCategoryPath).replace(/\\/g, "/").replace(/\s*>\s*/g, "/").split("/");
    } else {
      categoryParts = [];
    }
    for (var categoryIndex = 0; categoryIndex < categoryParts.length; categoryIndex += 1) {
      categoryPart = trimText(categoryParts[categoryIndex]);
      if (categoryPart && lowerText(categoryPart) !== "root" && lowerText(categoryPart) !== "presets") {
        categoryPath.push(categoryPart);
      }
    }
    if (!categoryPath.length && category && lowerText(category) !== "effect" && lowerText(category) !== "presets") {
      categoryPath.push(category);
    }
    normalized = {
      id: trimText(item && (item.id || item.hostRef || item.matchName)) || itemType + ":" + effectType + ":" + lowerText(category + ":" + name),
      hostRef: trimText(item && (item.hostRef || item.matchName)),
      name: name,
      category: category,
      categoryPath: categoryPath,
      effectType: effectType,
      itemType: itemType,
      applySupported: item && item.applySupported !== undefined ? !!item.applySupported : itemType === "effect",
      presetPath: presetPath,
      presetName: presetName,
      index: index,
      source: trimText(item && item.source),
      fallback: !!(item && item.fallback)
    };
    normalized.identityKey = trimText(item && item.identityKey) || effectIdentity(item || normalized);
    normalized.matchText = lowerText(item && item.matchText ? item.matchText : [name, category, categoryPath.join(" "), effectType, itemType, effectKindLabel(normalized), normalized.source, normalized.presetName, normalized.hostRef].join(" "));
    normalized.favorite = !!state.favoriteEffectIds[effectKey(normalized)];
    normalized.selectionKey = effectKey(normalized);
    normalized.selected = isEffectSelected(normalized);
    return normalized;
  }

  function loadFavoriteEffectIds() {
    var ids = {};
    var values;
    var i;
    try {
      values = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]");
    } catch (_) {
      values = [];
    }
    if (!Array.isArray(values)) {
      values = [];
    }
    for (i = 0; i < values.length; i += 1) {
      ids[String(values[i])] = true;
    }
    return ids;
  }

  function saveFavoriteEffectIds() {
    var values = [];
    var key;
    for (key in state.favoriteEffectIds) {
      if (state.favoriteEffectIds.hasOwnProperty(key) && state.favoriteEffectIds[key]) {
        values.push(key);
      }
    }
    values.sort();
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(values));
  }

  function loadCloseAfterApplySetting() {
    var value;
    try {
      value = localStorage.getItem(CLOSE_AFTER_APPLY_STORAGE_KEY);
      return value !== "false";
    } catch (_) {
      return true;
    }
  }

  function saveCloseAfterApplySetting(value) {
    try {
      localStorage.setItem(CLOSE_AFTER_APPLY_STORAGE_KEY, value ? "true" : "false");
    } catch (_) {}
  }

  function updateCloseAfterApplyControl() {
    var control;
    if (els.effectPaletteCloseAfterApply) {
      els.effectPaletteCloseAfterApply.checked = !!state.closeAfterApply;
      control = els.effectPaletteCloseAfterApply.parentNode;
      if (control) {
        control.hidden = isTabPaletteWindow();
      }
    }
  }

  function toggleEffectFavorite(item) {
    var key = effectKey(item);
    if (state.favoriteEffectIds[key]) {
      delete state.favoriteEffectIds[key];
    } else {
      state.favoriteEffectIds[key] = true;
    }
    saveFavoriteEffectIds();
    renderEffectPalette();
  }

  function toggleEffectSelection(item) {
    var key = effectKey(item);
    if (!key) {
      return;
    }
    if (state.selectedEffectIds[key]) {
      delete state.selectedEffectIds[key];
    } else {
      state.selectedEffectIds[key] = true;
    }
    renderEffectPalette();
  }

  function clearEffectSelection(renderNow) {
    state.selectedEffectIds = {};
    if (renderNow) {
      renderEffectPalette();
    }
  }

  function selectedEffectCount() {
    var count = 0;
    var key;
    for (key in state.selectedEffectIds) {
      if (state.selectedEffectIds.hasOwnProperty(key) && state.selectedEffectIds[key]) {
        count += 1;
      }
    }
    return count;
  }

  function selectedEffectItems(includeUnsupported) {
    var result = [];
    var item;
    var i;
    for (i = 0; i < state.effects.length; i += 1) {
      item = normalizeEffect(state.effects[i], i);
      if (item.selected && (includeUnsupported || effectCanAttemptApply(item))) {
        result.push(item);
      }
    }
    return result;
  }

  function updateSelectionControls() {
    var count = selectedEffectCount();
    var applicable = selectedEffectItems(false).length;
    if (els.effectPaletteSelectionStatus) {
      els.effectPaletteSelectionStatus.textContent = String(count) + " selected";
    }
    if (els.effectPaletteApplySelectedButton) {
      els.effectPaletteApplySelectedButton.disabled = state.busy || applicable < 1;
    }
    if (els.effectPaletteClearSelectionButton) {
      els.effectPaletteClearSelectionButton.disabled = state.busy || count < 1;
    }
  }

  function selectedPaletteItem() {
    return state.filtered && state.filtered[state.selectedIndex] ? state.filtered[state.selectedIndex] : null;
  }

  function updateApiStatus() {
    var capabilities = state.listMeta && state.listMeta.capabilities ? state.listMeta.capabilities : null;
    var limitations = state.listMeta && state.listMeta.limitations ? state.listMeta.limitations : [];
    var text = capabilities
      ? "API: " + capabilities.extensionRuntime + " / apply " + capabilities.effectApplyApi
      : "API: waiting for Premiere bridge";
    if (capabilities && capabilities.requiresUnsupportedQeDom) {
      text += " / QE required";
    }
    if (capabilities && capabilities.presetApplyApi === "unsupported") {
      text += " / presets: manual";
    }
    if (els.effectPaletteApiStatus) {
      els.effectPaletteApiStatus.textContent = text;
      els.effectPaletteApiStatus.title = limitations && limitations.length ? limitations.join("\n") : text;
      els.effectPaletteApiStatus.classList.toggle("warning-text", !!(capabilities && capabilities.requiresUnsupportedQeDom));
    }
  }

  function setTargetStatus(message, isError) {
    if (!els.effectPaletteTargetStatus) {
      return;
    }
    els.effectPaletteTargetStatus.textContent = message || "";
    els.effectPaletteTargetStatus.classList.toggle("error-text", !!isError);
  }

  function targetNames(targets) {
    var names = [];
    var target;
    var i;
    for (i = 0; targets && i < targets.length && names.length < 2; i += 1) {
      target = targets[i] || {};
      names.push(target.clipName || target.name || ("Clip " + String(i + 1)));
    }
    return names.join(", ");
  }

  function targetMediaLabel(effectType) {
    return effectType === "audio" ? "오디오" : "비디오";
  }

  function refreshTargetAfterTimelineReturn() {
    var now = Date.now ? Date.now() : new Date().getTime();
    if (state.busy || !selectedPaletteItem() || now - state.lastTargetAutoRefreshAt < 500) {
      return;
    }
    state.lastTargetAutoRefreshAt = now;
    refreshTargetPreview(true);
  }

  async function requestTargetPreview(item) {
    var raw = await hostJsonCall("previewPremiereEffectTargets", { effect: item }, 15000);
    var result = parseHostResult(raw);
    if (!result.ok) {
      throw new Error(result.error || "Target check failed.");
    }
    return result.data || {};
  }

  function scheduleTargetPreview() {
    var item = selectedPaletteItem();
    var key = item ? effectKey(item) : "";
    if (state.busy || key === state.targetPreviewKey) {
      updateApiStatus();
      return;
    }
    state.targetPreviewKey = key;
    if (state.targetPreviewTimer) {
      clearTimeout(state.targetPreviewTimer);
      state.targetPreviewTimer = null;
    }
    state.targetPreviewTimer = setTimeout(function () {
      state.targetPreviewTimer = null;
      refreshTargetPreview(false);
    }, 160);
  }

  async function refreshTargetPreview(force) {
    var item = selectedPaletteItem();
    var token;
    var raw;
    var data;
    var names;
    if (!item) {
      state.targetPreviewKey = "";
      setTargetStatus("Target: no effect selected.", false);
      return;
    }
    if (force) {
      state.targetPreviewKey = effectKey(item);
    }
    token = state.targetPreviewToken + 1;
    state.targetPreviewToken = token;
    setTargetStatus("Target: checking selected " + item.effectType + " clips...", false);
    try {
      raw = await requestTargetPreview(item);
      if (token !== state.targetPreviewToken) {
        return null;
      }
      data = raw;
      names = targetNames(data.targets || []);
      if (Number(data.selectedCount || 0) < 1) {
        setTargetStatus("Target: 선택된 " + targetMediaLabel(data.effectType || item.effectType) + " 클립이 없습니다. 타임라인 클립에 흰색 선택 테두리가 보이도록 클릭하세요.", true);
        return data;
      }
      setTargetStatus("Target: " + targetMediaLabel(data.effectType || item.effectType) + " 클립 " + String(data.selectedCount) + "개 선택됨" + (names ? " / " + names : ""), false);
      return data;
    } catch (error) {
      setTargetStatus("Target check failed: " + errorMessage(error), true);
      return null;
    }
  }

  function renderApplyLog() {
    var i;
    var row;
    var entry;
    var details;
    var summary;
    var detail;
    if (!els.effectPaletteApplyLog) {
      return;
    }
    while (els.effectPaletteApplyLog.firstChild) {
      els.effectPaletteApplyLog.removeChild(els.effectPaletteApplyLog.firstChild);
    }
    els.effectPaletteApplyLog.hidden = state.applyLogEntries.length < 1;
    for (i = 0; i < state.applyLogEntries.length; i += 1) {
      entry = state.applyLogEntries[i];
      row = document.createElement("div");
      row.className = entry.isError ? "error-text" : "";
      if (entry.detail) {
        details = document.createElement("details");
        details.open = !!entry.isError;
        summary = document.createElement("summary");
        summary.textContent = entry.message;
        detail = document.createElement("div");
        detail.className = "apply-log-detail";
        detail.textContent = entry.detail;
        details.appendChild(summary);
        details.appendChild(detail);
        row.appendChild(details);
      } else {
        row.textContent = entry.message;
      }
      els.effectPaletteApplyLog.appendChild(row);
    }
  }

  function appendApplyLog(message, isError, detail) {
    if (!message) {
      return;
    }
    state.applyLogEntries.unshift({
      message: message,
      detail: detail || "",
      isError: !!isError
    });
    if (state.applyLogEntries.length > 8) {
      state.applyLogEntries.length = 8;
    }
    renderApplyLog();
  }

  async function loadEffects() {
    var raw;
    var result;
    var effects;
    state.targetPreviewKey = "";
    state.targetPreviewToken += 1;
    state.busy = true;
    setStatus("Loading Premiere effects...", false);
    renderEffectPalette();
    try {
      raw = await hostJsonCall("listPremiereEffects", {}, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result.ok) {
        throw new Error(result.error || "Effect list failed.");
      }
      effects = result.data && Array.isArray(result.data.effects) ? result.data.effects : [];
      state.effects = effects.map(normalizeEffect);
      clearEffectSelection(false);
      state.listMeta = result.data || null;
      setStatus(formatEffectListStatus(state.listMeta, state.effects.length), false);
    } catch (error) {
      state.effects = [];
      state.listMeta = null;
      setStatus("Effect list failed: " + errorMessage(error), true);
    } finally {
      state.busy = false;
      renderEffectPalette();
    }
  }

  function queryText() {
    return lowerText(els.effectPaletteSearch ? els.effectPaletteSearch.value : "");
  }

  function filteredEffects() {
    var query = queryText();
    var result = [];
    var item;
    var i;
    for (i = 0; i < state.effects.length; i += 1) {
      item = normalizeEffect(state.effects[i], i);
      if (state.favoritesOnly && !item.favorite) {
        continue;
      }
      if (effectMatchesQuery(item, query)) {
        result.push(item);
      }
    }
    result.sort(function (a, b) {
      if (a.favorite !== b.favorite) {
        return a.favorite ? -1 : 1;
      }
      return a.index - b.index;
    });
    return result;
  }

  function effectRootKey(item) {
    if (isPresetItem(item)) {
      return "presets";
    }
    return item && item.effectType === "audio" ? "audio-effects" : "video-effects";
  }

  function effectRootLabel(key) {
    if (key === "audio-effects") {
      return "오디오 효과";
    }
    if (key === "presets") {
      return "프리셋";
    }
    return "비디오 효과";
  }

  function effectFolderLabel(item) {
    var label = trimText(item && item.category);
    var bracket;
    var initial;
    var code;
    var consonant;
    if (label && lowerText(label) !== "effect" && lowerText(label) !== "presets") {
      return label;
    }
    if (isPresetItem(item)) {
      bracket = trimText(item && item.name).match(/^\[([^\]]+)\]/);
      return bracket ? "[" + bracket[1] + "]" : "기타 프리셋";
    }
    initial = trimText(item && item.name).charAt(0).toUpperCase();
    if (/^[A-F]$/.test(initial)) {
      return "이름순 A–F";
    }
    if (/^[G-L]$/.test(initial)) {
      return "이름순 G–L";
    }
    if (/^[M-R]$/.test(initial)) {
      return "이름순 M–R";
    }
    if (/^[S-Z]$/.test(initial)) {
      return "이름순 S–Z";
    }
    if (/^[0-9]$/.test(initial)) {
      return "이름순 0–9";
    }
    code = initial.charCodeAt(0);
    if (code >= 44032 && code <= 55203) {
      consonant = Math.floor((code - 44032) / 588);
      if (consonant <= 5) {
        return "이름순 ㄱ–ㄹ";
      }
      if (consonant <= 9) {
        return "이름순 ㅁ–ㅅ";
      }
      if (consonant <= 14) {
        return "이름순 ㅇ–ㅊ";
      }
      return "이름순 ㅋ–ㅎ";
    }
    return "이름순 기타";
  }

  function effectFolderPath(item) {
    var path = item && Array.isArray(item.categoryPath) ? item.categoryPath.slice(0) : [];
    if (!path.length) {
      path.push(effectFolderLabel(item));
    }
    return path;
  }

  function createEffectFolder(parentKey, label, level) {
    return {
      key: parentKey + ":" + lowerText(label),
      label: label,
      level: level,
      count: 0,
      folders: [],
      foldersByLabel: {},
      items: []
    };
  }

  function groupedEffects(items) {
    var order = ["video-effects", "audio-effects", "presets"];
    var roots = {};
    var root;
    var folder;
    var rootKey;
    var path;
    var labelKey;
    var result = [];
    var item;
    var i;
    var j;
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      rootKey = effectRootKey(item);
      root = roots[rootKey];
      if (!root) {
        root = { key: rootKey, label: effectRootLabel(rootKey), count: 0, folders: [], foldersByKey: {} };
        roots[rootKey] = root;
      }
      path = effectFolderPath(item);
      folder = root;
      for (j = 0; j < path.length; j += 1) {
        labelKey = lowerText(path[j]);
        if (!folder.foldersByLabel) {
          folder.foldersByLabel = {};
        }
        if (!folder.foldersByLabel[labelKey]) {
          folder.foldersByLabel[labelKey] = createEffectFolder(folder.key, path[j], j + 2);
          folder.folders.push(folder.foldersByLabel[labelKey]);
        }
        folder = folder.foldersByLabel[labelKey];
        folder.count += 1;
      }
      folder.items.push(item);
      root.count += 1;
    }
    for (i = 0; i < order.length; i += 1) {
      if (roots[order[i]]) {
        result.push(roots[order[i]]);
      }
    }
    return result;
  }

  function rootIsExpanded(rootKey, searchActive) {
    return searchActive || !!state.expandedEffectRoots[rootKey];
  }

  function folderIsExpanded(folderKey, searchActive) {
    return searchActive || !!state.expandedEffectFolders[folderKey];
  }

  function visibleGroupedEffects(groups, searchActive) {
    var visible = [];
    var root;
    var i;
    function appendVisibleFolder(folder) {
      var j;
      if (!folderIsExpanded(folder.key, searchActive)) {
        return;
      }
      for (j = 0; j < folder.folders.length; j += 1) {
        appendVisibleFolder(folder.folders[j]);
      }
      for (j = 0; j < folder.items.length; j += 1) {
        visible.push(folder.items[j]);
      }
    }
    for (i = 0; i < groups.length; i += 1) {
      root = groups[i];
      if (!rootIsExpanded(root.key, searchActive)) {
        continue;
      }
      for (var rootFolderIndex = 0; rootFolderIndex < root.folders.length; rootFolderIndex += 1) {
        appendVisibleFolder(root.folders[rootFolderIndex]);
      }
    }
    return visible;
  }

  function setStatus(message, isError) {
    if (!els.effectPaletteStatus) {
      return;
    }
    els.effectPaletteStatus.textContent = message || "";
    els.effectPaletteStatus.classList.toggle("error-text", !!isError);
  }

  function formatEffectListStatus(meta, itemCount) {
    var count = Number(itemCount || 0);
    var presetCount = meta && Number(meta.presetCount || 0);
    var presetFileCount = meta && Number(meta.presetFileCount || 0);
    if (meta && meta.fallbackOnly) {
      return "Fallback effects only. Premiere effect API returned no usable rows.";
    }
    if (presetCount > 0) {
      return String(count) + " items ready · " + String(presetCount) + " presets";
    }
    if (meta && meta.presetApiLimited) {
      if (presetFileCount > 0) {
        return String(count) + " items ready · preset files found, no preset names parsed";
      }
      return String(count) + " items ready · Presets API/file scan found no presets";
    }
    return meta && meta.message ? meta.message : String(count) + " items ready.";
  }

  function clearList() {
    if (!els.effectPaletteList) {
      return;
    }
    while (els.effectPaletteList.firstChild) {
      els.effectPaletteList.removeChild(els.effectPaletteList.firstChild);
    }
  }

  function effectInitial(name) {
    var match = trimText(name || "FX").match(/[A-Za-z0-9]/);
    return match ? match[0].toUpperCase() : "FX";
  }

  function appendFolderButton(options) {
    var button = document.createElement("button");
    var marker = document.createElement("span");
    var label = document.createElement("strong");
    var count = document.createElement("span");
    button.type = "button";
    button.className = "effect-folder-row" + (options.level === 1 ? " is-root" : " is-category");
    button.setAttribute(options.level === 1 ? "data-effect-root" : "data-effect-folder", options.key);
    button.setAttribute("role", "treeitem");
    button.setAttribute("aria-level", String(options.level));
    button.setAttribute("data-effect-level", String(Math.min(options.level, 6)));
    button.setAttribute("aria-expanded", options.expanded ? "true" : "false");
    marker.className = "effect-folder-marker";
    marker.setAttribute("aria-hidden", "true");
    label.textContent = options.label;
    count.className = "effect-folder-count";
    count.textContent = String(options.count);
    button.appendChild(marker);
    button.appendChild(label);
    button.appendChild(count);
    els.effectPaletteList.appendChild(button);
  }

  function appendRow(item, index, parent, level) {
    var row = document.createElement("div");
    var badge = document.createElement("button");
    var copy = document.createElement("span");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var kind = document.createElement("span");
    var applyButton = document.createElement("button");
    var favorite = document.createElement("button");
    row.className = "effect-row" + (index === state.selectedIndex ? " is-selected" : "") + (item.selected ? " is-queued" : "");
    row.setAttribute("role", "treeitem");
    row.setAttribute("aria-level", String(level));
    row.setAttribute("aria-selected", item.selected ? "true" : "false");
    row.setAttribute("aria-current", index === state.selectedIndex ? "true" : "false");
    row.setAttribute("data-effect-index", String(index));
    row.setAttribute("data-item-type", item.itemType || "effect");
    row.setAttribute("data-apply-supported", effectCanApply(item) ? "true" : "false");
    row.setAttribute("data-apply-attemptable", effectCanAttemptApply(item) ? "true" : "false");
    row.tabIndex = -1;
    badge.type = "button";
    badge.className = "effect-badge effect-select-toggle" + (item.selected ? " is-selected" : "");
    badge.setAttribute("data-select-index", String(index));
    badge.setAttribute("aria-pressed", item.selected ? "true" : "false");
    badge.setAttribute("aria-label", (item.selected ? "Remove from selected: " : "Add to selected: ") + item.name);
    badge.title = item.selected ? "Selected for batch apply" : "Select for batch apply";
    badge.textContent = item.selected ? "ON" : (item.itemType === "preset" ? "P" : effectInitial(item.name));
    copy.className = "effect-copy";
    title.textContent = item.name;
    meta.className = "effect-meta";
    meta.appendChild(document.createTextNode(item.category + " / " + item.effectType + " "));
    kind.className = "effect-kind";
    kind.textContent = effectKindLabel(item);
    meta.appendChild(kind);
    applyButton.type = "button";
    applyButton.className = "apply-effect-button";
    applyButton.setAttribute("data-apply-index", String(index));
    applyButton.disabled = !effectCanApply(item);
    applyButton.setAttribute("aria-label", effectCanApply(item) ? item.name + " " + effectApplyButtonLabel(item) : item.name + " manual apply required");
    applyButton.title = effectCanApply(item) ? "" : effectApplyUnsupportedMessage(item);
    applyButton.textContent = effectApplyButtonLabel(item);
    favorite.type = "button";
    favorite.className = "favorite-toggle" + (item.favorite ? " is-favorite" : "");
    favorite.setAttribute("data-favorite-index", String(index));
    favorite.setAttribute("aria-label", item.favorite ? "해제" : "즐겨찾기");
    favorite.title = item.favorite ? "즐겨찾기 해제" : "즐겨찾기";
    favorite.textContent = item.favorite ? "★" : "☆";
    copy.appendChild(title);
    copy.appendChild(meta);
    row.appendChild(badge);
    row.appendChild(copy);
    row.appendChild(applyButton);
    row.appendChild(favorite);
    parent.appendChild(row);
  }

  function appendEffectGrid(folder, visibleIndexRef) {
    var grid = document.createElement("div");
    var i;
    grid.className = "effect-item-grid";
    grid.setAttribute("role", "group");
    grid.setAttribute("data-effect-level", String(Math.min(folder.level, 6)));
    for (i = 0; i < folder.items.length; i += 1) {
      appendRow(folder.items[i], visibleIndexRef.value, grid, folder.level + 1);
      visibleIndexRef.value += 1;
    }
    els.effectPaletteList.appendChild(grid);
  }

  function appendEffectFolderTree(folder, searchActive, visibleIndexRef) {
    var expanded = folderIsExpanded(folder.key, searchActive);
    var i;
    appendFolderButton({ key: folder.key, label: folder.label, count: folder.count, level: folder.level, expanded: expanded });
    if (!expanded) {
      return;
    }
    for (i = 0; i < folder.folders.length; i += 1) {
      appendEffectFolderTree(folder.folders[i], searchActive, visibleIndexRef);
    }
    if (folder.items.length) {
      appendEffectGrid(folder, visibleIndexRef);
    }
  }

  function renderEffectPalette() {
    var items = filteredEffects();
    var searchActive = !!queryText();
    var groups = groupedEffects(items);
    var visibleItems = visibleGroupedEffects(groups, searchActive);
    var root;
    var rootExpanded;
    var visibleIndexRef = { value: 0 };
    var i;
    var j;
    state.filtered = visibleItems;
    if (state.selectedIndex >= visibleItems.length) {
      state.selectedIndex = Math.max(0, visibleItems.length - 1);
    }
    if (state.selectedIndex < 0) {
      state.selectedIndex = 0;
    }
    if (els.effectPaletteFavoriteFilter) {
      els.effectPaletteFavoriteFilter.setAttribute("aria-pressed", state.favoritesOnly ? "true" : "false");
    }
    clearList();
    for (i = 0; i < groups.length; i += 1) {
      root = groups[i];
      rootExpanded = rootIsExpanded(root.key, searchActive);
      appendFolderButton({ key: root.key, label: root.label, count: root.count, level: 1, expanded: rootExpanded });
      if (!rootExpanded) {
        continue;
      }
      for (j = 0; j < root.folders.length; j += 1) {
        appendEffectFolderTree(root.folders[j], searchActive, visibleIndexRef);
      }
    }
    if (els.effectPaletteEmpty) {
      els.effectPaletteEmpty.hidden = state.busy || items.length > 0;
      els.effectPaletteEmpty.textContent = state.favoritesOnly ? "No favorite effects match." : "No matching effects.";
    }
    if (!state.busy && items.length) {
      setStatus(state.favoritesOnly ? String(items.length) + " items in favorites." : formatEffectListStatus(state.listMeta, items.length), false);
    }
    updateSelectionControls();
    updateApiStatus();
    renderApplyLog();
    scheduleTargetPreview();
  }

  function handleListClick(event) {
    var rootButton = event.target && event.target.closest ? event.target.closest("[data-effect-root]") : null;
    var folderButton = event.target && event.target.closest ? event.target.closest("[data-effect-folder]") : null;
    var applyButton = event.target && event.target.closest ? event.target.closest("[data-apply-index]") : null;
    var favorite = event.target && event.target.closest ? event.target.closest("[data-favorite-index]") : null;
    var selectButton = event.target && event.target.closest ? event.target.closest("[data-select-index]") : null;
    var row;
    var index;
    var key;
    if (rootButton) {
      key = rootButton.getAttribute("data-effect-root");
      state.expandedEffectRoots[key] = !state.expandedEffectRoots[key];
      state.selectedIndex = 0;
      renderEffectPalette();
      return;
    }
    if (folderButton) {
      key = folderButton.getAttribute("data-effect-folder");
      state.expandedEffectFolders[key] = !state.expandedEffectFolders[key];
      state.selectedIndex = 0;
      renderEffectPalette();
      return;
    }
    if (selectButton) {
      index = Number(selectButton.getAttribute("data-select-index"));
      if (!isNaN(index) && state.filtered[index]) {
        event.preventDefault();
        event.stopPropagation();
        state.selectedIndex = index;
        toggleEffectSelection(state.filtered[index]);
      }
      return;
    }
    if (applyButton) {
      index = Number(applyButton.getAttribute("data-apply-index"));
      if (!isNaN(index) && state.filtered[index]) {
        event.preventDefault();
        event.stopPropagation();
        applyEffectAtIndex(index);
      }
      return;
    }
    if (favorite) {
      index = Number(favorite.getAttribute("data-favorite-index"));
      if (!isNaN(index) && state.filtered[index]) {
        event.preventDefault();
        event.stopPropagation();
        toggleEffectFavorite(state.filtered[index]);
      }
      return;
    }
    row = event.target && event.target.closest ? event.target.closest("[data-effect-index]") : null;
    if (!row) {
      return;
    }
    index = Number(row.getAttribute("data-effect-index"));
    if (!isNaN(index)) {
      state.selectedIndex = index;
      renderEffectPalette();
    }
  }

  function handleListDoubleClick(event) {
    var action = event.target && event.target.closest ? event.target.closest("[data-apply-index], [data-favorite-index], [data-select-index]") : null;
    var row;
    var index;
    if (action) {
      return;
    }
    row = event.target && event.target.closest ? event.target.closest("[data-effect-index]") : null;
    if (!row) {
      return;
    }
    index = Number(row.getAttribute("data-effect-index"));
    if (!isNaN(index) && state.filtered[index]) {
      event.preventDefault();
      event.stopPropagation();
      applyEffectAtIndex(index);
    }
  }

  function applyEffectAtIndex(index) {
    if (isNaN(index) || !state.filtered[index]) {
      return;
    }
    state.selectedIndex = index;
    renderEffectPalette();
    if (!effectCanApply(state.filtered[index])) {
      setStatus(effectApplyUnsupportedMessage(state.filtered[index]), true);
      return;
    }
    applySelectedEffect();
  }

  function moveSelection(delta) {
    var length = state.filtered.length;
    if (!length) {
      state.selectedIndex = 0;
      return;
    }
    state.selectedIndex = (state.selectedIndex + delta + length) % length;
    renderEffectPalette();
  }

  function eventTargetIsSearchInput(event) {
    return !!(event && event.target && els.effectPaletteSearch && event.target === els.effectPaletteSearch);
  }

  function eventTargetIsInteractiveControl(event) {
    var target = event && event.target;
    var tagName = target && target.tagName ? lowerText(target.tagName) : "";
    return tagName === "button" || tagName === "select" || tagName === "textarea" ||
      (tagName === "input" && !eventTargetIsSearchInput(event)) ||
      !!(target && target.isContentEditable);
  }

  function eventIsComposingText(event) {
    var now = Date.now ? Date.now() : new Date().getTime();
    return !!(event && (event.isComposing || event.keyCode === 229 || state.searchComposing || (eventTargetIsSearchInput(event) && now - state.lastCompositionEndAt < 160)));
  }

  function handleKeydown(event) {
    if (eventIsComposingText(event)) {
      return;
    }
    if (event.key === "Tab") {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      closeWindow();
      return;
    }
    if (eventTargetIsInteractiveControl(event)) {
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        applySelectedEffects();
        return;
      }
      applySelectedEffect();
      return;
    }
    if (event.key === " " && !eventTargetIsSearchInput(event)) {
      event.preventDefault();
      if (state.filtered[state.selectedIndex]) {
        toggleEffectSelection(state.filtered[state.selectedIndex]);
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveSelection(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveSelection(-1);
      return;
    }
  }

  async function applyEffectItem(item) {
    var raw;
    var result;
    var targetData = await requestTargetPreview(item);
    var names = targetNames(targetData.targets || []);
    if (Number(targetData.selectedCount || 0) < 1) {
      throw new Error(noSelectionMessage());
    }
    setTargetStatus("Target: " + targetMediaLabel(targetData.effectType || item.effectType) + " 클립 " + String(targetData.selectedCount) + "개 선택됨" + (names ? " / " + names : ""), false);
    raw = await hostJsonCall("applyPremiereEffectToSelection", { effect: item }, HOST_ACTION_TIMEOUT_MS);
    result = parseHostResult(raw);
    if (!result.ok) {
      throw new Error(result.error || item.name + " apply failed.");
    }
    return result.data || {};
  }

  function partialApplySummary(item, data) {
    var applied = Number(data && data.applied ? data.applied : 0);
    var skipped = Number(data && data.skipped ? data.skipped : 0);
    return item.name + " " + effectKindLabel(item).toLowerCase() + " partially applied to " +
      String(applied) + " clip target" + (applied === 1 ? "" : "s") + "; " +
      String(skipped) + " clip target" + (skipped === 1 ? "" : "s") + " skipped.";
  }

  function applyWarnings(data) {
    return data && data.warnings && data.warnings.length ? data.warnings.join(" / ") : "";
  }

  async function applySelectedEffect() {
    var item = state.filtered[state.selectedIndex];
    var shouldCloseAfterApply = state.closeAfterApply && !isTabPaletteWindow();
    var appliedStatus = "";
    var appliedStatusIsError = false;
    var data;
    var summary;
    var detail;
    if (state.busy || !item) {
      return;
    }
    if (!effectCanApply(item)) {
      setStatus(effectApplyUnsupportedMessage(item), true);
      return;
    }
    state.busy = true;
    setStatus("Applying " + effectKindLabel(item).toLowerCase() + " " + item.name + "...", false);
    try {
      data = await applyEffectItem(item);
      appliedStatusIsError = Number(data && data.skipped ? data.skipped : 0) > 0;
      appliedStatus = appliedStatusIsError ? partialApplySummary(item, data) : item.name + " " + effectKindLabel(item).toLowerCase() + " applied.";
      setStatus(appliedStatus, appliedStatusIsError);
      appendApplyLog(appliedStatus, appliedStatusIsError, applyWarnings(data));
      if (shouldCloseAfterApply && !appliedStatusIsError) {
        setTimeout(closeWindow, 120);
      }
    } catch (error) {
      if (errorMessage(error).indexOf(noSelectionMessage()) >= 0) {
        setStatus(noSelectionMessage(), true);
        appendApplyLog(noSelectionMessage(), true);
      } else {
        summary = applyFailureSummary(item, error);
        detail = applyFailureDetail(item, error);
        setStatus(summary, true);
        appendApplyLog(summary, true, detail);
      }
    } finally {
      state.busy = false;
      renderEffectPalette();
      if (appliedStatus && !shouldCloseAfterApply) {
        setStatus(appliedStatus, appliedStatusIsError);
        focusSearch();
      }
    }
  }

  async function applySelectedEffects() {
    var selected = selectedEffectItems(true);
    var applicable = selectedEffectItems(false);
    var shouldCloseAfterApply = state.closeAfterApply && !isTabPaletteWindow();
    var selectedCount = selected.length;
    var skippedManual = selectedCount - applicable.length;
    var appliedItems = 0;
    var appliedTargets = 0;
    var failedItems = 0;
    var skippedTargets = 0;
    var messages = [];
    var summary = "";
    var item;
    var data;
    var i;
    if (state.busy) {
      return;
    }
    if (!selectedCount) {
      applySelectedEffect();
      return;
    }
    if (!applicable.length) {
      setStatus("Selected items cannot be applied from this Premiere session.", true);
      return;
    }
    state.busy = true;
    setStatus("Applying " + String(applicable.length) + " selected items...", false);
    try {
      for (i = 0; i < applicable.length; i += 1) {
        item = applicable[i];
        try {
          data = await applyEffectItem(item);
          appliedItems += 1;
          appliedTargets += Number(data && data.applied ? data.applied : 0);
          skippedTargets += Number(data && data.skipped ? data.skipped : 0);
          if (Number(data && data.skipped ? data.skipped : 0) > 0) {
            appendApplyLog(partialApplySummary(item, data), true, applyWarnings(data));
          } else {
            appendApplyLog(item.name + " applied to " + String(Number(data && data.applied ? data.applied : 0)) + " target(s).", false);
          }
          if (data && data.warnings && data.warnings.length) {
            messages.push(item.name + ": " + data.warnings.join(" / "));
          }
        } catch (error) {
          failedItems += 1;
          summary = applyFailureSummary(item, error);
          messages.push(summary);
          appendApplyLog(summary, true, applyFailureDetail(item, error));
        }
      }
      if (!appliedItems) {
        throw new Error(messages.length ? messages.join(" / ") : "Selected effects could not be applied.");
      }
      summary = String(appliedItems) + " selected item" + (appliedItems === 1 ? "" : "s") + " applied";
      if (appliedTargets > 0) {
        summary += " to " + String(appliedTargets) + " clip target" + (appliedTargets === 1 ? "" : "s");
      }
      summary += ".";
      if (skippedManual > 0) {
        summary += " " + String(skippedManual) + " unsupported item" + (skippedManual === 1 ? "" : "s") + " skipped.";
      }
      if (failedItems > 0) {
        summary += " " + String(failedItems) + " item" + (failedItems === 1 ? "" : "s") + " failed.";
      }
      if (skippedTargets > 0) {
        summary += " " + String(skippedTargets) + " clip target" + (skippedTargets === 1 ? "" : "s") + " skipped.";
      }
      setStatus(summary, failedItems > 0 || skippedTargets > 0);
      appendApplyLog(summary, failedItems > 0 || skippedTargets > 0, messages.join(" / "));
      if (shouldCloseAfterApply && failedItems < 1 && skippedTargets < 1) {
        setTimeout(closeWindow, 120);
      }
    } catch (error) {
      if (errorMessage(error).indexOf(noSelectionMessage()) >= 0) {
        summary = noSelectionMessage();
      } else {
        summary = "Batch apply failed: " + errorMessage(error);
      }
      setStatus(summary, true);
      appendApplyLog(summary, true);
    } finally {
      state.busy = false;
      renderEffectPalette();
      if (summary && (!shouldCloseAfterApply || failedItems > 0 || skippedTargets > 0)) {
        setStatus(summary, failedItems > 0 || skippedTargets > 0 || summary === noSelectionMessage() || summary.indexOf("failed") >= 0);
        focusSearch();
      }
    }
  }
})();
