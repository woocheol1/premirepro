(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentProjectMediaModel = api;
  if (typeof module === "object" && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  var STATUS_VALUES = ["all", "online", "offline", "unknown"], SORT_KEYS = ["name", "extension", "duration", "path"];
  var DEFAULT_FILTERS = Object.freeze({ search: "", selectedExtensions: Object.freeze([]), binPath: "all", status: "all", sortKey: "name", sortDirection: "asc" });

  function text(value) {
    return typeof value === "string" ? value.trim() : typeof value === "number" && isFinite(value) ? String(value) : "";
  }

  function extensionText(value) {
    return typeof value === "string" ? value.trim().replace(/^\.+/, "").toLowerCase() : "";
  }

  function extensionFromPath(value) {
    var clean = text(value).replace(/[?#].*$/, ""), base = clean.split(/[\\/]/).pop(), match = /\.([^.]+)$/.exec(base || "");
    return match ? extensionText(match[1]) : "";
  }

  function formatProjectLocation(value) {
    var parts = text(value).replace(/\\/g, "/").split("/"), result = [], i, part;
    for (i = 0; i < parts.length; i += 1) {
      part = text(parts[i]);
      if (part) result.push(part);
    }
    return "\\" + result.join("\\");
  }

  function sourceDirectory(value) {
    var path = text(value).replace(/[?#].*$/, "").replace(/\//g, "\\"), separator = path.lastIndexOf("\\");
    if (separator < 0) return "";
    if (separator === 2 && path.charAt(1) === ":") return path.substr(0, 3);
    return path.substr(0, separator);
  }

  function finiteNonNegative(value) {
    var parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
    return isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  function mediaClass(value) {
    var candidate = text(value).toLowerCase();
    return candidate === "video" || candidate === "audio" || candidate === "image" || candidate === "project" || candidate === "other" ? candidate : "unknown";
  }

  function mediaStatus(raw) {
    var candidate = text(raw && raw.status).toLowerCase(), availability = text(raw && raw.availability).toLowerCase();
    if (candidate === "online" || candidate === "offline" || candidate === "unknown") return candidate;
    return availability === "online" || availability === "offline" ? availability : "unknown";
  }

  function evidenceList(value) {
    var result = [], i;
    if (!Array.isArray(value)) return result;
    for (i = 0; i < value.length; i += 1) if (typeof value[i] === "string" && value[i].trim()) result.push(value[i].trim());
    return result;
  }

  function usageList(value) {
    var source = Array.isArray(value) ? value : [], result = [], raw, trackType, start, end, trackIndex, clipIndex, i;
    for (i = 0; i < source.length; i += 1) {
      raw = source[i] && typeof source[i] === "object" && !Array.isArray(source[i]) ? source[i] : {};
      trackType = text(raw.trackType).toLowerCase();
      start = finiteNonNegative(raw.timelineStart);
      end = finiteNonNegative(raw.timelineEnd);
      trackIndex = finiteNonNegative(raw.trackIndex);
      clipIndex = finiteNonNegative(raw.clipIndex);
      if ((trackType !== "video" && trackType !== "audio") || start === null || end === null || end < start || trackIndex === null || clipIndex === null) continue;
      result.push({
        sequenceKey: text(raw.sequenceKey), sequenceID: text(raw.sequenceID), sequenceName: text(raw.sequenceName),
        trackType: trackType, trackIndex: Math.floor(trackIndex), trackName: text(raw.trackName), clipIndex: Math.floor(clipIndex),
        timelineStart: start, timelineEnd: end
      });
    }
    return result;
  }

  function usageSequenceList(usages) {
    var groups = [], lookup = {}, usage, identity, group, i;
    for (i = 0; i < usages.length; i += 1) {
      usage = usages[i];
      identity = usage.sequenceKey || usage.sequenceID || "name:" + usage.sequenceName;
      group = lookup[identity];
      if (!group) {
        group = { sequenceKey: usage.sequenceKey, sequenceID: usage.sequenceID, sequenceName: usage.sequenceName, usages: [] };
        lookup[identity] = group;
        groups.push(group);
      }
      group.usages.push(usage);
    }
    return groups;
  }

  function normalizeItem(raw) {
    var source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}, name = text(source.name), mediaPath = text(source.mediaPath) || text(source.path), extension = extensionText(source.extension), usages = usageList(source.usages), usageSequences = usageSequenceList(usages);
    return {
      projectItemId: text(source.projectItemId) || text(source.nodeId) || text(source.id), name: name,
      binPath: text(source.binPath) || text(source.treePath), mediaPath: mediaPath,
      extension: extension || extensionFromPath(mediaPath) || extensionFromPath(name), mediaClass: mediaClass(source.mediaClass),
      classificationEvidence: evidenceList(source.classificationEvidence), status: mediaStatus(source),
      durationSeconds: finiteNonNegative(source.durationSeconds), durationSource: text(source.durationSource),
      usageCount: usageSequences.length, occurrenceCount: usages.length, usages: usages, usageSequences: usageSequences,
      isSequence: source.isSequence === true, isMulticam: source.isMulticam === true, isMerged: source.isMerged === true
    };
  }

  function sourceItems(input) { return Array.isArray(input) ? input : input && Array.isArray(input.items) ? input.items : []; }

  function normalizeProjectMediaResponse(input) { return Object.freeze(sourceItems(input).map(function (raw) { return Object.freeze(normalizeItem(raw)); })); }

  function normalizeItems(input) { return normalizeProjectMediaResponse(input); }

  function sortedKeys(counts) { return Object.keys(counts).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }); }

  function countExtensions(items) {
    var counts = {}, i, extension;
    for (i = 0; i < items.length; i += 1) {
      extension = items[i].extension;
      if (extension) counts[extension] = (counts[extension] || 0) + 1;
    }
    return sortedKeys(counts).reduce(function (result, key) { result[key] = counts[key]; return result; }, {});
  }

  function optionList(items, field) {
    var counts = {}, keys, i, value;
    for (i = 0; i < items.length; i += 1) { value = items[i][field]; if (value) counts[value] = (counts[value] || 0) + 1; }
    keys = sortedKeys(counts);
    return [{ id: "all", label: "All", count: items.length }].concat(keys.map(function (key) { return { id: key, label: key, count: counts[key] }; }));
  }

  function deriveExtensionOptions(input) { return optionList(normalizeItems(input), "extension"); }

  function deriveBinOptions(input) { return optionList(normalizeItems(input), "binPath"); }

  function deriveStatusOptions(input) {
    var items = normalizeItems(input);
    return STATUS_VALUES.map(function (value) {
      return { id: value, label: value === "all" ? "All" : value.charAt(0).toUpperCase() + value.slice(1), count: value === "all" ? items.length : items.filter(function (item) { return item.status === value; }).length };
    });
  }

  function selectedExtensions(value) {
    var values = Array.isArray(value) ? value : typeof value === "string" ? [value] : [], result = [], i, extension;
    for (i = 0; i < values.length; i += 1) { extension = extensionText(values[i]); if (extension && extension !== "all" && result.indexOf(extension) === -1) result.push(extension); }
    return result;
  }

  function normalizeFilters(input) {
    var source = input && typeof input === "object" ? input : {}, bin = text(source.binPath !== undefined ? source.binPath : source.bin) || "all";
    var status = text(source.status !== undefined ? source.status : source.availability).toLowerCase(), sortKey = text(source.sortKey !== undefined ? source.sortKey : source.sort).toLowerCase();
    var direction = text(source.sortDirection !== undefined ? source.sortDirection : source.direction).toLowerCase();
    return { search: text(source.search !== undefined ? source.search : source.query), selectedExtensions: selectedExtensions(source.selectedExtensions !== undefined ? source.selectedExtensions : source.extensions), binPath: bin, status: STATUS_VALUES.indexOf(status) >= 0 ? status : "all", sortKey: SORT_KEYS.indexOf(sortKey) >= 0 ? sortKey : "name", sortDirection: direction === "desc" ? "desc" : "asc" };
  }

  function resetFilters() { return normalizeFilters(DEFAULT_FILTERS); }

  function reconcileFilters(input, filters) {
    var items = normalizeItems(input), normalized = normalizeFilters(filters), extensions = countExtensions(items), bins = items.reduce(function (result, item) { if (item.binPath) result[item.binPath] = true; return result; }, {});
    return normalizeFilters({ search: normalized.search, selectedExtensions: normalized.selectedExtensions.filter(function (value) { return Object.prototype.hasOwnProperty.call(extensions, value); }), binPath: normalized.binPath === "all" || Object.prototype.hasOwnProperty.call(bins, normalized.binPath) ? normalized.binPath : "all", status: normalized.status, sortKey: normalized.sortKey, sortDirection: normalized.sortDirection });
  }

  function contains(value, search) { return String(value || "").toLowerCase().indexOf(search) >= 0; }

  function matches(item, filters) {
    var search = filters.search.toLowerCase(), extensions = filters.selectedExtensions;
    return (!search || contains(item.name, search) || contains(item.binPath, search) || contains(item.mediaPath, search)) && (!extensions.length || extensions.indexOf(item.extension) >= 0) && (filters.binPath === "all" || item.binPath === filters.binPath) && (filters.status === "all" || item.status === filters.status);
  }

  function compareText(a, b) { var left = String(a || "").toLowerCase(), right = String(b || "").toLowerCase(); return left < right ? -1 : left > right ? 1 : 0; }

  function comparePrimary(a, b, key) {
    var left, right;
    if (key === "duration") {
      left = a.durationSeconds; right = b.durationSeconds;
      if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1;
      return left < right ? -1 : left > right ? 1 : 0;
    }
    left = key === "extension" ? a.extension : key === "path" ? a.mediaPath : a.name;
    right = key === "extension" ? b.extension : key === "path" ? b.mediaPath : b.name;
    return compareText(left, right);
  }

  function filterAndSortItems(input, filters) {
    var items = normalizeItems(input), normalized = normalizeFilters(filters), selected = items.map(function (item, index) { return { item: item, index: index }; }).filter(function (entry) { return matches(entry.item, normalized); });
    selected.sort(function (left, right) {
      var primary = comparePrimary(left.item, right.item, normalized.sortKey), nameTie, idTie;
      if (primary && normalized.sortKey === "duration" && (left.item.durationSeconds === null || right.item.durationSeconds === null)) return primary;
      if (primary) return normalized.sortDirection === "desc" ? -primary : primary;
      nameTie = compareText(left.item.name, right.item.name); if (nameTie) return nameTie;
      idTie = compareText(left.item.projectItemId, right.item.projectItemId); return idTie || left.index - right.index;
    });
    return Object.freeze(selected.map(function (entry) { return entry.item; }));
  }

  function deriveView(input, filters) {
    var items = normalizeItems(input), normalized = reconcileFilters(items, filters), visibleItems = filterAndSortItems(items, normalized);
    return { filters: normalized, total: items.length, visible: visibleItems.length, offline: items.filter(function (item) { return item.status === "offline"; }).length, extensionCounts: countExtensions(items), extensionOptions: deriveExtensionOptions(items), binOptions: deriveBinOptions(items), statusOptions: deriveStatusOptions(items), items: visibleItems };
  }

  return Object.freeze({ DEFAULT_FILTERS: DEFAULT_FILTERS, normalizeProjectMediaResponse: normalizeProjectMediaResponse, normalizeItems: normalizeItems, deriveExtensionOptions: deriveExtensionOptions, deriveBinOptions: deriveBinOptions, deriveStatusOptions: deriveStatusOptions, countExtensions: function (input) { return countExtensions(normalizeItems(input)); }, formatProjectLocation: formatProjectLocation, sourceDirectory: sourceDirectory, normalizeFilters: normalizeFilters, resetFilters: resetFilters, reconcileFilters: reconcileFilters, filterAndSortItems: filterAndSortItems, deriveView: deriveView });
}));
