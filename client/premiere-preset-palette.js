(function () {
  "use strict";

  var DISPLAY_LIMIT = 160;
  var cs = createCSInterface();
  var node = loadNode();
  var model = window.TFAgentPremierePresetPaletteModel;
  var storeModule = window.TFAgentPremierePresetPaletteStore;
  var runtimeModule = window.TFAgentPremierePresetPaletteRuntime;
  var hostModule = window.TFAgentPremierePresetPaletteHost;
  var viewModule = window.TFAgentPremierePresetPaletteView;
  var lifecycle;
  var visibilityStore;
  var paletteRuntime;
  var paletteView;
  var state = {
    items: [], filtered: [], selectedIndex: 0, busy: true, composing: false,
    activeTab: "search", catalogStarted: false, sourceErrors: [],
    committedQuery: "", queryDirty: false
  };
  var els = {};

  function visibilityStorage() {
    var root;
    if (!node || typeof process !== "object") { return window.localStorage; }
    root = process.env.LOCALAPPDATA || node.os.homedir();
    return storeModule.createFileStorage({
      fs: node.fs,
      path: node.path,
      filePath: node.path.join(root, "TFAgent", "premiere-effect-palette-visibility.json"),
      fallback: window.localStorage
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    cacheElements();
    visibilityStore = storeModule.create(visibilityStorage());
    setupRuntime();
    paletteView = viewModule.create({
      document: document,
      model: model,
      store: visibilityStore,
      state: state,
      els: els,
      displayLimit: DISPLAY_LIMIT,
      setStatus: setStatus
    });
    wireEvents();
    lifecycle = window.TFAgentPremierePresetPaletteLifecycle.create({
      node: node,
      search: els.search,
      render: render,
      focus: focusSearch,
      loadCatalog: loadCatalog,
      resetSelection: function () { state.selectedIndex = 0; },
      resetQuery: function () {
        state.committedQuery = "";
        state.queryDirty = false;
      }
    });
    lifecycle.start();
  });

  function createCSInterface() {
    try { return new CSInterface(); } catch (_) { return null; }
  }

  function loadNode() {
    try {
      return { fs: require("fs"), path: require("path"), os: require("os") };
    } catch (_) { return null; }
  }

  function cacheElements() {
    els.search = document.getElementById("presetPaletteSearch");
    els.searchButton = document.getElementById("presetPaletteSearchButton");
    els.closeButton = document.getElementById("presetPaletteCloseButton");
    els.list = document.getElementById("presetPaletteList");
    els.status = document.getElementById("presetPaletteStatus");
    els.empty = document.getElementById("presetPaletteEmpty");
    els.tablist = document.querySelector(".preset-palette__tabs");
    els.tabs = document.querySelectorAll("[data-palette-tab]");
  }

  function setupRuntime() {
    var extensionPath;
    var bridge;
    if (!cs || !node || !model || !storeModule || !runtimeModule ||
        !hostModule || !viewModule) {
      return;
    }
    extensionPath = cs.getSystemPath(SystemPath.EXTENSION);
    bridge = hostModule.create({
      extensionPath: extensionPath,
      path: node.path,
      evalScript: function (source, callback) { cs.evalScript(source, callback); }
    });
    paletteRuntime = runtimeModule.create({
      normalizeItem: model.normalizeItem,
      listBuiltIns: bridge.list,
      applyBuiltIn: bridge.apply
    });
  }

  function wireEvents() {
    els.search.addEventListener("input", function () {
      if (!state.composing) { markSearchDraft(); }
    });
    els.search.addEventListener("compositionstart", function () { state.composing = true; });
    els.search.addEventListener("compositionend", function () {
      state.composing = false;
      markSearchDraft();
    });
    els.searchButton.addEventListener("click", commitSearch);
    els.closeButton.addEventListener("click", function () { lifecycle.conceal(); });
    els.tablist.addEventListener("click", handleTabClick);
    els.list.addEventListener("click", handleListClick);
    els.list.addEventListener("dblclick", function (event) {
      if (!closest(event.target, ".preset-row__action")) { applySelected(); }
    });
    document.addEventListener("keydown", handleKeydown);
  }

  function markSearchDraft() {
    state.queryDirty = els.search.value !== state.committedQuery;
    state.selectedIndex = 0;
    render();
  }

  function commitSearch() {
    state.committedQuery = els.search.value;
    state.queryDirty = false;
    state.activeTab = "search";
    state.selectedIndex = 0;
    render();
  }

  function handleTabClick(event) {
    var tab = event.target && event.target.getAttribute
      ? event.target.getAttribute("data-palette-tab") : "";
    if (tab === "search" || tab === "favorites" || tab === "excluded") {
      setActiveTab(tab, true);
    }
  }

  function setActiveTab(tab, focusInput) {
    state.activeTab = tab;
    state.selectedIndex = 0;
    render();
    if (focusInput) { focusSearch(); }
  }

  function handleKeydown(event) {
    var tabIndex;
    if (event.isComposing || state.composing || event.keyCode === 229) { return; }
    if (event.key === "Escape") { event.preventDefault(); lifecycle.conceal(); return; }
    if (event.target && event.target.getAttribute && event.target.getAttribute("data-palette-tab") &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      tabIndex = tabPosition(event.target.getAttribute("data-palette-tab"));
      tabIndex = model.moveSelection(tabIndex, event.key === "ArrowRight" ? 1 : -1, 3);
      setActiveTab(["search", "favorites", "excluded"][tabIndex], false);
      els.tabs[tabIndex].focus();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      state.selectedIndex = model.moveSelection(
        state.selectedIndex,
        event.key === "ArrowDown" ? 1 : -1,
        Math.min(state.filtered.length, DISPLAY_LIMIT)
      );
      render();
      scrollSelectedIntoView();
      return;
    }
    if (event.key === "Enter") {
      if (event.target === els.search) {
        event.preventDefault();
        commitSearch();
        return;
      }
      if (closest(event.target, ".preset-row__action") ||
          (event.target && event.target.getAttribute && event.target.getAttribute("data-palette-tab"))) {
        return;
      }
      event.preventDefault();
      applySelected();
    }
  }

  function handleListClick(event) {
    var action = closest(event.target, ".preset-row__action");
    var item;
    var row;
    if (action) {
      event.preventDefault();
      event.stopPropagation();
      if (state.busy) { return; }
      item = state.filtered[actionIndex(action)];
      if (!item) { return; }
      if (action.hasAttribute("data-favorite-index")) {
        visibilityStore.toggleFavorite(item.identityKey);
      } else if (action.hasAttribute("data-exclude-index")) {
        visibilityStore.exclude(item.identityKey);
      } else {
        visibilityStore.restore(item.identityKey);
      }
      render();
      return;
    }
    row = closest(event.target, "[data-preset-index]");
    if (row) {
      state.selectedIndex = Number(row.getAttribute("data-preset-index"));
      render();
    }
  }

  function closest(target, selector) {
    return target && target.closest ? target.closest(selector) : null;
  }

  function actionIndex(action) {
    return Number(action.getAttribute("data-favorite-index") ||
      action.getAttribute("data-exclude-index") ||
      action.getAttribute("data-restore-index"));
  }

  function tabPosition(tab) {
    return tab === "favorites" ? 1 : (tab === "excluded" ? 2 : 0);
  }

  function loadCatalog() {
    if (state.catalogStarted) { return; }
    state.catalogStarted = true;
    state.busy = true;
    if (!paletteRuntime) {
      fail("이 CEP 환경에서는 효과 카탈로그를 시작할 수 없습니다.");
      return;
    }
    setStatus("Premiere 기본 효과를 불러오는 중...", "");
    paletteRuntime.load().then(function (result) {
      var index;
      state.items = result.items;
      for (index = 0; index < state.items.length; index += 1) {
        visibilityStore.migrateIdentity(
          state.items[index].legacyIdentityKey,
          state.items[index].identityKey
        );
      }
      state.sourceErrors = result.errors;
      state.busy = false;
      render();
    }).catch(function (error) { fail(error.message); });
  }

  function render() {
    if (paletteView) { paletteView.render(); }
  }

  function applySelected() {
    var item = state.filtered[state.selectedIndex];
    if (state.busy || !item || item.applySupported === false) { return; }
    state.busy = true;
    els.list.setAttribute("aria-busy", "true");
    setStatus(item.name + " 적용 중...", "");
    paletteRuntime.apply(item).then(function (result) {
      if (!result || result.status !== "confirmed") {
        throw new Error(result && result.message || "Premiere가 적용 결과를 확인하지 못했습니다.");
      }
      state.busy = false;
      els.list.setAttribute("aria-busy", "false");
      setStatus(
        result.skippedParameters
          ? item.name + " 적용 완료 · 불투명 파라미터 " + result.skippedParameters + "개 제외"
          : item.name + " 적용 완료",
        "success"
      );
    }).catch(function (error) {
      state.busy = false;
      els.list.setAttribute("aria-busy", "false");
      setStatus(error.message, "error");
      focusSearch();
    });
  }

  function setStatus(message, kind) {
    els.status.textContent = message || "";
    els.status.title = message || "";
    els.status.className = "preset-palette__status" + (kind ? " is-" + kind : "");
  }

  function fail(message) {
    state.busy = false;
    state.sourceErrors = [message];
    render();
    setStatus(message, "error");
  }

  function focusSearch() {
    setTimeout(function () { els.search.focus(); els.search.select(); }, 0);
  }

  function scrollSelectedIntoView() {
    var row = document.getElementById("presetPaletteOption" + state.selectedIndex);
    if (row && row.scrollIntoView) { row.scrollIntoView({ block: "nearest" }); }
  }
}());
