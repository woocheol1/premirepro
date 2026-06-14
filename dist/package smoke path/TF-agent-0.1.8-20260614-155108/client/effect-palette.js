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
  var EFFECT_PALETTE_PREWARM_SOURCE = "premiereGlobalHotkeyPrewarm";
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
    closeAfterApply: true,
    favoriteEffectIds: {},
    listMeta: null,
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
  });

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
    on(els.effectPaletteFavoriteFilter, "click", function () {
      state.favoritesOnly = !state.favoritesOnly;
      state.selectedIndex = 0;
      renderEffectPalette();
    });
    on(els.effectPaletteCloseAfterApply, "change", function () {
      state.closeAfterApply = !!els.effectPaletteCloseAfterApply.checked;
      saveCloseAfterApplySetting(state.closeAfterApply);
    });
    on(els.effectPaletteCloseButton, "click", closeWindow);
    on(els.effectPaletteList, "click", handleListClick);
    on(document, "keydown", handleKeydown);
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

  function readOpenRequest() {
    var bridge = openerBridge();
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
    positionNearMouse(request);
    resetSearch();
    focusSearch();
    markOpenRequestConsumed(request);
  }

  function markOpenRequestConsumed(request, openMode) {
    var bridge = openerBridge();
    var filePath = openRequestPath();
    var next;
    if (bridge && typeof bridge.markOpenRequestConsumed === "function") {
      try {
        if (bridge.markOpenRequestConsumed(request, {
          shellReadyAt: state.shellReadyAt || new Date().toISOString(),
          windowReadyAt: new Date().toISOString(),
          openMode: openMode || "popup"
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
      openMode: openMode || "modeless"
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
    renderEffectPalette();
  }

  function isPopupPaletteWindow() {
    try {
      if (window.location && String(window.location.search || "").indexOf("popup=1") >= 0) {
        return true;
      }
    } catch (_) {}
    return !!openerBridge();
  }

  function closeWindow() {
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
    var bridge = openerBridge();
    if (bridge && typeof bridge.hostJsonCall === "function") {
      try {
        return bridge.hostJsonCall(name, payload, timeoutMs);
      } catch (_) {}
    }
    return null;
  }

  function hostJsonCall(name, payload, timeoutMs) {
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

  function errorMessage(error) {
    return error && error.message ? error.message : String(error);
  }

  function noSelectionMessage() {
    return "타임라인에서 클립을 선택한 뒤 효과를 적용하세요.";
  }

  function effectKey(item) {
    return lowerText((item.itemType || "effect") + ":" + (item.effectType || "video") + ":" + (item.category || "Effect") + ":" + (item.name || ""));
  }

  function effectKindLabel(item) {
    return lowerText(item && item.itemType) === "preset" ? "Preset" : "Effect";
  }

  function effectCanApply(item) {
    return !(item && item.applySupported === false);
  }

  function effectApplyUnsupportedMessage(item) {
    var name = item && item.name ? item.name : "This preset";
    return name + " 프리셋은 현재 Premiere CEP/QE API에서 직접 적용할 수 없습니다. Effects > Presets에서 수동으로 적용하세요.";
  }

  function normalizeEffect(item, index) {
    var name = trimText(item && (item.name || item.displayName || item.label));
    var itemType = lowerText(item && item.itemType) === "preset" ? "preset" : "effect";
    var category = trimText(item && (item.category || item.group || item.type)) || (itemType === "preset" ? "Presets" : "Effect");
    var effectType = lowerText(item && (item.effectType || item.mediaType)) === "audio" ? "audio" : "video";
    var normalized;
    if (!name) {
      name = "Effect " + String(index + 1);
    }
    normalized = {
      id: trimText(item && (item.id || item.hostRef || item.matchName)) || itemType + ":" + effectType + ":" + lowerText(category + ":" + name),
      hostRef: trimText(item && (item.hostRef || item.matchName)),
      name: name,
      category: category,
      effectType: effectType,
      itemType: itemType,
      applySupported: item && item.applySupported !== undefined ? !!item.applySupported : itemType === "effect",
      index: index,
      source: trimText(item && item.source),
      fallback: !!(item && item.fallback)
    };
    normalized.matchText = lowerText(item && item.matchText ? item.matchText : [name, category, effectType, itemType, effectKindLabel(normalized), normalized.source, normalized.hostRef].join(" "));
    normalized.favorite = !!state.favoriteEffectIds[effectKey(normalized)];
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
    if (els.effectPaletteCloseAfterApply) {
      els.effectPaletteCloseAfterApply.checked = !!state.closeAfterApply;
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

  async function loadEffects() {
    var raw;
    var result;
    var effects;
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
      if (!query || item.matchText.indexOf(query) >= 0) {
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

  function appendRow(item, index) {
    var row = document.createElement("div");
    var badge = document.createElement("span");
    var copy = document.createElement("span");
    var title = document.createElement("strong");
    var meta = document.createElement("span");
    var kind = document.createElement("span");
    var applyButton = document.createElement("button");
    var favorite = document.createElement("button");
    row.className = "effect-row" + (index === state.selectedIndex ? " is-selected" : "");
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", index === state.selectedIndex ? "true" : "false");
    row.setAttribute("data-effect-index", String(index));
    row.setAttribute("data-item-type", item.itemType || "effect");
    row.setAttribute("data-apply-supported", effectCanApply(item) ? "true" : "false");
    row.tabIndex = -1;
    badge.className = "effect-badge";
    badge.textContent = item.itemType === "preset" ? "P" : effectInitial(item.name);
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
    applyButton.setAttribute("aria-label", effectCanApply(item) ? item.name + " 적용" : item.name + " 수동 적용 필요");
    applyButton.title = effectCanApply(item) ? "" : effectApplyUnsupportedMessage(item);
    applyButton.textContent = effectCanApply(item) ? "적용" : "수동";
    favorite.type = "button";
    favorite.className = "favorite-toggle" + (item.favorite ? " is-favorite" : "");
    favorite.setAttribute("data-favorite-index", String(index));
    favorite.setAttribute("aria-label", item.favorite ? "해제" : "즐겨찾기");
    favorite.textContent = item.favorite ? "해제" : "즐겨찾기";
    copy.appendChild(title);
    copy.appendChild(meta);
    row.appendChild(badge);
    row.appendChild(copy);
    row.appendChild(applyButton);
    row.appendChild(favorite);
    els.effectPaletteList.appendChild(row);
  }

  function renderEffectPalette() {
    var items = filteredEffects();
    var i;
    state.filtered = items;
    if (state.selectedIndex >= items.length) {
      state.selectedIndex = Math.max(0, items.length - 1);
    }
    if (state.selectedIndex < 0) {
      state.selectedIndex = 0;
    }
    if (els.effectPaletteFavoriteFilter) {
      els.effectPaletteFavoriteFilter.setAttribute("aria-pressed", state.favoritesOnly ? "true" : "false");
    }
    clearList();
    for (i = 0; i < items.length; i += 1) {
      appendRow(items[i], i);
    }
    if (els.effectPaletteEmpty) {
      els.effectPaletteEmpty.hidden = state.busy || items.length > 0;
      els.effectPaletteEmpty.textContent = state.favoritesOnly ? "No favorite effects match." : "No matching effects.";
    }
    if (!state.busy && items.length) {
      setStatus(state.favoritesOnly ? String(items.length) + " items in favorites." : formatEffectListStatus(state.listMeta, items.length), false);
    }
  }

  function handleListClick(event) {
    var applyButton = event.target && event.target.closest ? event.target.closest("[data-apply-index]") : null;
    var favorite = event.target && event.target.closest ? event.target.closest("[data-favorite-index]") : null;
    var row;
    var index;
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

  function handleKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeWindow();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      applySelectedEffect();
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
    if (event.key === "Tab") {
      event.preventDefault();
      moveSelection(event.shiftKey ? -1 : 1);
    }
  }

  async function applySelectedEffect() {
    var item = state.filtered[state.selectedIndex];
    var shouldCloseAfterApply = state.closeAfterApply;
    var appliedStatus = "";
    var raw;
    var result;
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
      raw = await hostJsonCall("applyPremiereEffectToSelection", { effect: item }, HOST_ACTION_TIMEOUT_MS);
      result = parseHostResult(raw);
      if (!result.ok) {
        throw new Error(result.error || item.name + " apply failed.");
      }
      appliedStatus = item.name + " " + effectKindLabel(item).toLowerCase() + " applied.";
      setStatus(appliedStatus, false);
      if (shouldCloseAfterApply) {
        setTimeout(closeWindow, 120);
      }
    } catch (error) {
      if (errorMessage(error).indexOf(noSelectionMessage()) >= 0) {
        setStatus(noSelectionMessage(), true);
      } else {
        setStatus(item.name + " apply failed: " + errorMessage(error), true);
      }
    } finally {
      state.busy = false;
      renderEffectPalette();
      if (appliedStatus && !shouldCloseAfterApply) {
        setStatus(appliedStatus, false);
        focusSearch();
      }
    }
  }
})();
