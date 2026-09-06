(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentPremierePresetPaletteModel = api;
  }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function normalize(value) {
    return String(value || "").toLocaleLowerCase().replace(/^\s+|\s+$/g, "");
  }

  function normalizePath(value) {
    return String(value || "").replace(/\\/g, "/").toLocaleLowerCase();
  }

  function identityFor(item) {
    var mediaType = normalize(item && item.mediaType) === "audio" ? "audio" : "video";
    var rawItemType = normalize(item && item.itemType);
    var itemType = rawItemType === "preset"
      ? "preset"
      : (rawItemType === "transition" ? "transition" : "effect");
    var hostRef = normalize(item && (item.matchName || item.hostRef || item.id));
    var presetPath = normalizePath(item && item.presetPath);
    var treeId = normalize(item && item.treeId);
    if (itemType === "preset" && presetPath && treeId) {
      return "preset:" + presetPath + "#tree:" + treeId;
    }
    return itemType + ":" + mediaType + ":" + hostRef;
  }

  function normalizeItem(item) {
    var rawItemType = normalize(item && item.itemType);
    var inferredPreset = rawItemType === "preset" || !!(item && item.presetPath && item.treeId);
    var normalized = {
      id: String(item && item.id || ""),
      hostRef: String(item && (item.hostRef || item.matchName) || ""),
      matchName: String(item && item.matchName || ""),
      treeId: String(item && item.treeId || ""),
      presetPath: String(item && item.presetPath || ""),
      name: String(item && item.name || ""),
      categoryPath: Array.isArray(item && item.categoryPath) ? item.categoryPath.slice(0) : [],
      mediaType: normalize(item && item.mediaType) === "audio" ? "audio" : "video",
      itemType: inferredPreset ? "preset" : (rawItemType === "transition" ? "transition" : "effect"),
      applySupported: !(item && item.applySupported === false)
    };
    normalized.identityKey = identityFor(normalized);
    normalized.legacyIdentityKey = normalized.matchName && normalized.hostRef
      ? normalized.itemType + ":" + normalized.mediaType + ":" + normalize(normalized.hostRef)
      : normalized.identityKey;
    normalized.matchText = normalize(normalized.name);
    return normalized;
  }

  function searchText(item) {
    return item && item.matchText || normalize(String(item && item.name || ""));
  }

  function filterPresets(items, query) {
    var needle = normalize(query);
    return (items || []).filter(function (item) {
      return !needle || searchText(item).indexOf(needle) >= 0;
    });
  }

  function visibleItems(items, options) {
    var tab = String(options && options.tab || "search");
    var query = normalize(options && options.query);
    var favorites = options && options.favorites || {};
    var exclusions = options && options.exclusions || {};
    if (tab === "search" && !query) { return []; }
    return (items || []).filter(function (item) {
      if (!item || item.itemType !== "effect" || item.applySupported === false) { return false; }
      var excluded = !!exclusions[item.identityKey];
      if (tab === "excluded" && !excluded) { return false; }
      if (tab === "favorites" && (excluded || !favorites[item.identityKey])) { return false; }
      if (tab === "search" && excluded) { return false; }
      return !query || searchText(item).indexOf(query) >= 0;
    });
  }

  function moveSelection(index, delta, length) {
    if (!length) { return 0; }
    return ((Number(index || 0) + Number(delta || 0)) % length + length) % length;
  }

  function categoryLabel(item) {
    var path = item && item.categoryPath || [];
    return path.length ? path.join(" > ") : "기본 효과";
  }

  return {
    normalize: normalize,
    identityFor: identityFor,
    normalizeItem: normalizeItem,
    filterPresets: filterPresets,
    visibleItems: visibleItems,
    moveSelection: moveSelection,
    categoryLabel: categoryLabel
  };
}));
