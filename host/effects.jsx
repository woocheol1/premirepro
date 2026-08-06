(function (global) {
  var dependencies = global.TFAgentPremiereEffectsDependencies;
  if (!dependencies) {
    throw new Error("Premiere Effects dependencies are unavailable.");
  }
  var isArray = dependencies.isArray;
  var ok = dependencies.ok;
  var fail = dependencies.fail;
  var safeValue = dependencies.safeValue;
  var collectionCount = dependencies.collectionCount;
  var itemAt = dependencies.itemAt;
  var trimText = dependencies.trimText;
  var lowerText = dependencies.lowerText;
  var booleanValue = dependencies.booleanValue;
  var firstValue = dependencies.firstValue;
  var timeSeconds = dependencies.timeSeconds;
  var fileNameFromPath = dependencies.fileNameFromPath;
  var requireActiveSequence = dependencies.requireActiveSequence;
  var selectedTimelineClips = dependencies.selectedTimelineClips;
  var sameTimelineClip = dependencies.sameTimelineClip;
  var selectedAudioClipTargets = dependencies.selectedAudioClipTargets;
  var qeTrackItemMatchesTarget = dependencies.qeTrackItemMatchesTarget;
  var refreshAudioTargetClip = dependencies.refreshAudioTargetClip;
  var qeAudioClipForTarget = dependencies.qeAudioClipForTarget;

  function premiereEffectNoSelectionMessage() {
    return "타임라인에서 클립을 선택한 뒤 효과를 적용하세요.";
  }

  function normalizePremiereEffectCategoryPath(source, category) {
    var raw = source && (source.categoryPath || source.folderPath);
    var values = [];
    var parts;
    var value;
    var i;
    if (isArray(raw)) {
      parts = raw;
    } else if (raw) {
      parts = String(raw).replace(/\\/g, "/").replace(/\s*>\s*/g, "/").split("/");
    } else {
      parts = [];
    }
    for (i = 0; i < parts.length; i += 1) {
      value = trimText(parts[i]);
      if (value && lowerText(value) !== "root" && lowerText(value) !== "presets") {
        values.push(value);
      }
    }
    if (!values.length && category && lowerText(category) !== "effect" && lowerText(category) !== "presets") {
      values.push(category);
    }
    return values;
  }

  function normalizePremiereEffectItem(source, fallbackIndex, fallbackType) {
    var name = trimText(firstValue(source || {}, ["name", "displayName", "label"], ""));
    var itemType = lowerText(firstValue(source || {}, ["itemType", "entryType"], "")) === "preset" ? "preset" : "effect";
    var category = trimText(firstValue(source || {}, ["category", "group", "folder"], "")) || (itemType === "preset" ? "Presets" : "Effect");
    var effectType = lowerText(firstValue(source || {}, ["effectType", "mediaType"], fallbackType || "video"));
    var applySupportedValue = firstValue(source || {}, ["applySupported"], itemType === "effect");
    var presetPath = trimText(firstValue(source || {}, ["presetPath", "filePath", "path"], ""));
    var presetName = trimText(firstValue(source || {}, ["presetName"], "")) || (itemType === "preset" ? name : "");
    var categoryPath = normalizePremiereEffectCategoryPath(source || {}, category);
    var id;
    var rawId;
    var hostRef;
    if (!name) {
      name = "Effect " + String(fallbackIndex + 1);
    }
    effectType = effectType === "audio" ? "audio" : "video";
    hostRef = trimText(firstValue(source || {}, ["hostRef", "matchName"], ""));
    rawId = trimText(firstValue(source || {}, ["id", "hostRef", "matchName"], ""));
    id = rawId || effectType + ":" + lowerText(category + ":" + name);
    if (lowerText(id).indexOf(itemType + ":") !== 0) {
      id = itemType + ":" + id;
    }
    return {
      id: id,
      hostRef: hostRef,
      name: name,
      category: category,
      categoryPath: categoryPath,
      effectType: effectType,
      itemType: itemType,
      applySupported: booleanValue(applySupportedValue, itemType === "effect"),
      presetPath: presetPath,
      presetName: presetName,
      source: trimText(firstValue(source || {}, ["source"], "")),
      matchText: lowerText(name + " " + category + " " + categoryPath.join(" ") + " " + effectType + " " + itemType + " " + presetName + " " + hostRef + " " + trimText(firstValue(source || {}, ["source"], "")))
    };
  }

  function addPremiereEffectItem(result, seen, item, fallbackIndex, fallbackType, sourceName, itemType) {
    var source = copyPremiereEffectSource(item || {});
    var normalized;
    var sourceId;
    var stableIdentity;
    var key;
    if (itemType && !source.itemType) {
      source.itemType = itemType;
    }
    normalized = normalizePremiereEffectItem(source, fallbackIndex, fallbackType);
    sourceId = trimText(firstValue(source, ["id"], ""));
    stableIdentity = sourceId ? normalized.id : normalized.hostRef;
    key = stableIdentity
      ? lowerText(normalized.itemType + ":" + normalized.effectType + ":identity:" + stableIdentity)
      : lowerText(normalized.itemType + ":" + normalized.effectType + ":" + normalized.category + ":" + normalized.name);
    if (!normalized.name || seen[key]) {
      return;
    }
    normalized.source = normalized.source || sourceName || "";
    seen[key] = true;
    result.push(normalized);
  }

  function copyPremiereEffectSource(source) {
    var copy = {};
    var key;
    if (!source || typeof source !== "object") {
      return copy;
    }
    for (key in source) {
      if (source.hasOwnProperty(key) && typeof source[key] !== "function") {
        copy[key] = source[key];
      }
    }
    return copy;
  }

  function premiereEffectChildCollection(source) {
    var names = ["children", "effects", "items", "subItems", "subEffects", "videoEffects", "audioEffects"];
    var value;
    var i;
    for (i = 0; i < names.length; i += 1) {
      value = safeValue(function () { return source && source[names[i]]; }, null);
      if (value) {
        return value;
      }
    }
    return null;
  }

  function premiereEffectCategoryLabel(source, inheritedCategory) {
    return trimText(firstValue(source || {}, ["category", "group", "folder", "name", "displayName", "label"], "")) ||
      trimText(inheritedCategory || "");
  }

  function addPremiereEffectPath(result, seen, text, fallbackIndex, fallbackType, sourceName, inheritedCategory, itemType) {
    var cleaned = trimText(text);
    var parts;
    var name;
    var category;
    if (!cleaned) {
      return;
    }
    cleaned = cleaned.replace(/\\/g, "/").replace(/\s*>\s*/g, "/");
    parts = cleaned.split("/");
    name = trimText(parts[parts.length - 1]);
    category = trimText(inheritedCategory || "");
    if (parts.length > 1) {
      category = trimText(parts[parts.length - 2]) || category;
    }
    addPremiereEffectItem(result, seen, {
      name: name,
      category: category || "Effect",
      effectType: fallbackType,
      itemType: itemType || "effect"
    }, fallbackIndex, fallbackType, sourceName, itemType);
  }

  function premiereEffectListHostRef(sourceName, index, itemType) {
    if ((itemType || "effect") !== "effect") {
      return "";
    }
    if (sourceName === "qe.getVideoEffectList" || sourceName === "qe.getAudioEffectList") {
      return sourceName + "#" + String(index);
    }
    return "";
  }

  function collectPremiereEffectTextList(text, fallbackType, sourceName, result, seen, inheritedCategory, itemType) {
    var lines = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split(/\n|;/);
    var i;
    for (i = 0; i < lines.length; i += 1) {
      addPremiereEffectPath(result, seen, lines[i], i, fallbackType, sourceName, inheritedCategory, itemType);
    }
  }

  function collectPremiereEffectCollection(collection, fallbackType, sourceName, result, seen, inheritedCategory, itemType) {
    var count = collectionCount(collection);
    var item;
    var childCollection;
    var childCategory;
    var effectItem;
    var i;
    if (typeof collection === "string") {
      collectPremiereEffectTextList(collection, fallbackType, sourceName, result, seen, inheritedCategory, itemType);
      return;
    }
    for (i = 0; i < count; i += 1) {
      item = itemAt(collection, i);
      if (!item) {
        continue;
      }
      if (typeof item === "string") {
        collectPremiereEffectTextList(item, fallbackType, sourceName, result, seen, inheritedCategory, itemType);
        continue;
      }
      childCollection = premiereEffectChildCollection(item);
      if (childCollection) {
        childCategory = premiereEffectCategoryLabel(item, inheritedCategory);
        collectPremiereEffectCollection(childCollection, fallbackType, sourceName, result, seen, childCategory, itemType);
        continue;
      }
      effectItem = copyPremiereEffectSource(item);
      if (!trimText(firstValue(effectItem, ["category", "group", "folder"], "")) && trimText(inheritedCategory || "")) {
        effectItem.category = trimText(inheritedCategory);
      }
      if (!trimText(firstValue(effectItem, ["hostRef", "matchName"], ""))) {
        effectItem.hostRef = trimText(firstValue(effectItem, ["id"], "")) || premiereEffectListHostRef(sourceName, i, itemType);
      }
      addPremiereEffectItem(result, seen, effectItem, i, fallbackType, sourceName, itemType);
    }
  }

  function disableAmbiguousSyntheticEffectRows(result) {
    var counts = {};
    var key;
    var item;
    var i;
    for (i = 0; i < result.length; i += 1) {
      item = result[i];
      if (!/^qe\.get(Video|Audio)EffectList#\d+$/.test(trimText(item && item.hostRef))) {
        continue;
      }
      key = lowerText(item.effectType + ":" + item.category + ":" + item.name);
      counts[key] = (counts[key] || 0) + 1;
    }
    for (i = 0; i < result.length; i += 1) {
      item = result[i];
      if (!/^qe\.get(Video|Audio)EffectList#\d+$/.test(trimText(item && item.hostRef))) {
        continue;
      }
      key = lowerText(item.effectType + ":" + item.category + ":" + item.name);
      if (counts[key] > 1) {
        item.applySupported = false;
        item.applyLimitation = "Premiere did not expose a stable identity for duplicate effects with this name and category.";
      }
    }
  }

  function premiereEffectDiagnostics() {
    return {
      qeAvailable: typeof qe !== "undefined" && !!(qe && qe.project),
      fallbackUsed: false,
      effectSources: [],
      presetSources: [],
      presetRoots: [],
      presetFiles: {
        scanned: 0,
        found: 0,
        parsedNames: 0,
        errors: []
      }
    };
  }

  function premiereCollectionRawCount(collection) {
    var lines;
    if (!collection) {
      return 0;
    }
    if (typeof collection === "string") {
      lines = trimText(collection).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split(/\n|;/);
      return trimText(collection) ? lines.length : 0;
    }
    return collectionCount(collection);
  }

  function collectPremiereCollectionSource(project, methodName, fallbackType, sourceName, result, seen, inheritedCategory, itemType, diagnosticsList) {
    var source = {
      method: "qe.project." + methodName,
      source: sourceName,
      itemType: itemType || "effect",
      available: !!(project && typeof project[methodName] === "function"),
      status: "missing",
      rawCount: 0,
      added: 0,
      error: ""
    };
    var list;
    var before;
    if (!source.available) {
      if (diagnosticsList) {
        diagnosticsList.push(source);
      }
      return 0;
    }
    try {
      list = project[methodName]();
    } catch (error) {
      source.status = "error";
      source.error = String(error);
      if (diagnosticsList) {
        diagnosticsList.push(source);
      }
      return 0;
    }
    source.rawCount = premiereCollectionRawCount(list);
    if (!list || !source.rawCount) {
      source.status = "empty";
      if (diagnosticsList) {
        diagnosticsList.push(source);
      }
      return 0;
    }
    before = result.length;
    collectPremiereEffectCollection(list, fallbackType, sourceName, result, seen, inheritedCategory, itemType);
    source.added = result.length - before;
    source.status = source.added ? "ok" : "parsed-empty";
    if (diagnosticsList) {
      diagnosticsList.push(source);
    }
    return source.added;
  }

  function collectPremierePresetApiList(project, methodName, fallbackType, sourceName, result, seen, diagnostics) {
    return collectPremiereCollectionSource(
      project,
      methodName,
      fallbackType,
      sourceName,
      result,
      seen,
      "Presets",
      "preset",
      diagnostics ? diagnostics.presetSources : null
    );
  }

  function addPremierePresetSearchRoot(roots, seen, value, sourceName, diagnostics) {
    var folder = null;
    var key;
    var exists = false;
    if (!value) {
      if (diagnostics) {
        diagnostics.presetRoots.push({ source: sourceName, path: "", exists: false, status: "empty" });
      }
      return;
    }
    folder = safeValue(function () {
      return typeof value === "string" ? new Folder(value) : value;
    }, null);
    if (!folder) {
      if (diagnostics) {
        diagnostics.presetRoots.push({ source: sourceName, path: "", exists: false, status: "unavailable" });
      }
      return;
    }
    key = trimText(safeValue(function () { return String(folder.fsName || folder.fullName || folder.name || ""); }, ""));
    if (!key || seen[key]) {
      return;
    }
    exists = !!safeValue(function () { return folder.exists; }, true);
    if (diagnostics) {
      diagnostics.presetRoots.push({ source: sourceName, path: key, exists: exists, status: exists ? "ok" : "missing" });
    }
    seen[key] = true;
    roots.push(folder);
  }

  function premierePresetSearchRoots(diagnostics) {
    var roots = [];
    var seen = {};
    if (typeof Folder === "undefined") {
      return roots;
    }
    addPremierePresetSearchRoot(roots, seen, safeValue(function () {
      return app && app.getPProPrefPath ? app.getPProPrefPath() : null;
    }, null), "app.getPProPrefPath", diagnostics);
    addPremierePresetSearchRoot(roots, seen, safeValue(function () {
      return app && app.getPProSystemPrefPath ? app.getPProSystemPrefPath() : null;
    }, null), "app.getPProSystemPrefPath", diagnostics);
    addPremierePresetSearchRoot(roots, seen, safeValue(function () { return Folder.myDocuments; }, null), "Folder.myDocuments", diagnostics);
    addPremierePresetSearchRoot(roots, seen, safeValue(function () { return Folder.userData; }, null), "Folder.userData", diagnostics);
    addPremierePresetSearchRoot(roots, seen, safeValue(function () { return Folder.appData; }, null), "Folder.appData", diagnostics);
    return roots;
  }

  function premierePresetFolderLooksRelevant(folder, depth) {
    var text = lowerText(safeValue(function () {
      return String(folder.fsName || folder.fullName || folder.name || "");
    }, ""));
    if (depth === 0) {
      return true;
    }
    return /adobe|premiere|profile|settings|preset/.test(text);
  }

  function decodePremiereXmlText(text) {
    return String(text || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, "\"")
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&");
  }

  function premierePresetNamesFromXml(text) {
    var items = premierePresetItemsFromXml(text);
    var names = [];
    var i;
    for (i = 0; i < items.length; i += 1) {
      names.push(items[i].name);
    }
    return names;
  }

  function premierePresetItemsFromXml(text) {
    var componentTypes = {};
    var filterTypes = {};
    var presetRefs = {};
    var items = [];
    var componentRegex = /<(AudioFilterComponent|VideoFilterComponent)\b[^>]*\bObjectID="([^"]+)"/g;
    var filterRegex = /<FilterPreset\b(?=[^>]*\bObjectID="([^"]+)")[^>]*>[\s\S]*?<\/FilterPreset>/g;
    var presetRegex = /<FilterPresetItem\b[^>]*\bObjectID="([^"]+)"[\s\S]*?<\/FilterPresetItem>/g;
    var binRegex = /<BinTreeItem\b(?=[^>]*\bObjectID="([^"]+)")[^>]*>[\s\S]*?<\/BinTreeItem>/g;
    var treeRegex = /<TreeItem\b(?=[^>]*\bObjectID="([^"]+)")[^>]*>[\s\S]*?<\/TreeItem>/g;
    var refRegex = /<FilterPreset\b[^>]*\bObjectRef="([^"]+)"/g;
    var itemRefRegex = /<Item\b[^>]*\bObjectRef="([^"]+)"/g;
    var binNames = {};
    var parentByChild = {};
    var match;
    var block;
    var refMatch;
    var refs;
    var componentMatch;
    var presetRef;
    var dataMatch;
    var nameMatch;
    var media;
    var treeItemId;
    var folderPath;
    var parentId;
    var folderName;
    var i;
    while ((match = componentRegex.exec(text)) !== null) {
      componentTypes[String(match[2])] = match[1] === "AudioFilterComponent" ? "audio" : "video";
    }
    while ((match = filterRegex.exec(text)) !== null) {
      block = match[0];
      componentMatch = block.match(/<Component\b[^>]*\bObjectRef="([^"]+)"/);
      filterTypes[String(match[1])] = componentMatch ? componentTypes[String(componentMatch[1])] || "" : "";
    }
    while ((match = presetRegex.exec(text)) !== null) {
      block = match[0];
      refs = [];
      refRegex.lastIndex = 0;
      while ((refMatch = refRegex.exec(block)) !== null) {
        refs.push(String(refMatch[1]));
      }
      presetRefs[String(match[1])] = {
        refs: refs,
        audioCount: 0,
        videoCount: 0
      };
      for (i = 0; i < refs.length; i += 1) {
        media = filterTypes[refs[i]];
        if (media === "audio") {
          presetRefs[String(match[1])].audioCount += 1;
        } else if (media === "video") {
          presetRefs[String(match[1])].videoCount += 1;
        }
      }
    }
    while ((match = binRegex.exec(text)) !== null) {
      block = match[0];
      nameMatch = block.match(/<TreeItemBase\b[^>]*>[\s\S]*?<Name>([\s\S]*?)<\/Name>[\s\S]*?<\/TreeItemBase>/);
      binNames[String(match[1])] = nameMatch ? decodePremiereXmlText(nameMatch[1]).replace(/^\s+|\s+$/g, "") : "";
      itemRefRegex.lastIndex = 0;
      while ((refMatch = itemRefRegex.exec(block)) !== null) {
        parentByChild[String(refMatch[1])] = String(match[1]);
      }
    }
    while ((match = treeRegex.exec(text)) !== null && items.length < 5000) {
      block = match[0];
      dataMatch = block.match(/<Data\b[^>]*\bObjectRef="([^"]+)"/);
      nameMatch = block.match(/<Name>([\s\S]*?)<\/Name>/);
      presetRef = dataMatch ? presetRefs[String(dataMatch[1])] : null;
      if (dataMatch && nameMatch && presetRef) {
        treeItemId = String(match[1]);
        folderPath = [];
        parentId = parentByChild[treeItemId];
        while (parentId && folderPath.length < 12) {
          folderName = trimText(binNames[parentId]);
          if (folderName && lowerText(folderName) !== "root" && lowerText(folderName) !== "presets") {
            folderPath.unshift(folderName);
          }
          parentId = parentByChild[parentId];
        }
        items.push({
          name: decodePremiereXmlText(nameMatch[1]).replace(/^\s+|\s+$/g, ""),
          treeItemId: treeItemId,
          categoryPath: folderPath,
          effectType: presetRef.audioCount > 0 && presetRef.videoCount === 0 ? "audio" : "video",
          filterCount: presetRef.refs.length,
          audioFilterCount: presetRef.audioCount,
          videoFilterCount: presetRef.videoCount
        });
      }
    }
    return items;
  }

  function readPremierePresetFileText(file) {
    var text = "";
    var opened = false;
    try {
      file.encoding = "UTF-8";
    } catch (_) {}
    try {
      opened = file.open ? file.open("r") : false;
      if (opened && file.read) {
        text = String(file.read() || "");
      }
    } catch (_) {
      text = "";
    }
    try {
      if (opened && file.close) {
        file.close();
      }
    } catch (_) {}
    return text;
  }

  function addPremierePresetFileItem(result, seen, file, index, sourceName, stats) {
    var filePath = trimText(safeValue(function () { return String(file.fsName || file.fullName || ""); }, ""));
    var fileName = trimText(safeValue(function () { return String(file.name || fileNameFromPath(filePath)); }, ""));
    var text = readPremierePresetFileText(file);
    var presetItems = text ? premierePresetItemsFromXml(text) : [];
    var name = fileName.replace(/\.(prfpset|prpreset)$/i, "");
    var i;
    if (stats) {
      stats.found += 1;
      stats.parsedNames += presetItems.length;
    }
    if (presetItems.length) {
      for (i = 0; i < presetItems.length; i += 1) {
        addPremiereEffectItem(result, seen, {
          id: "preset-file:" + lowerText(filePath) + "#tree:" + String(presetItems[i].treeItemId || i),
          name: presetItems[i].name,
          category: presetItems[i].categoryPath && presetItems[i].categoryPath.length
            ? presetItems[i].categoryPath[presetItems[i].categoryPath.length - 1]
            : "Presets",
          categoryPath: presetItems[i].categoryPath || [],
          effectType: presetItems[i].effectType,
          itemType: "preset",
          applySupported: false,
          presetPath: filePath,
          presetName: presetItems[i].name,
          hostRef: filePath + "#tree:" + String(presetItems[i].treeItemId || i),
          source: sourceName || "preset-file",
          presetFilterCount: presetItems[i].filterCount,
          presetAudioFilterCount: presetItems[i].audioFilterCount,
          presetVideoFilterCount: presetItems[i].videoFilterCount
        }, index + i, "video", sourceName || "preset-file", "preset");
      }
      return;
    }
    if (!name) {
      name = "Preset " + String(index + 1);
    }
    addPremiereEffectItem(result, seen, {
      id: "preset-file:" + lowerText(name),
      name: name,
      category: "Preset Files",
      effectType: "video",
      itemType: "preset",
      applySupported: false,
      presetPath: filePath,
      presetName: name,
      hostRef: filePath,
      source: sourceName || "preset-file"
    }, index, "video", sourceName || "preset-file", "preset");
  }

  function collectPremierePresetFilesFromFolder(folder, depth, result, seen, stats) {
    var entries;
    var entry;
    var name;
    var isPresetFile;
    var isFolderLike;
    var i;
    if (!folder || depth > 6 || stats.files >= 80 || stats.folders >= 320) {
      return;
    }
    if (!premierePresetFolderLooksRelevant(folder, depth)) {
      return;
    }
    stats.folders += 1;
    try {
      entries = folder.getFiles ? folder.getFiles() : [];
    } catch (error) {
      stats.errors.push(String(error));
      return;
    }
    if (!isArray(entries)) {
      return;
    }
    for (i = 0; i < entries.length && stats.files < 80 && stats.folders < 240; i += 1) {
      entry = entries[i];
      name = trimText(safeValue(function () { return String(entry.name || entry.fsName || entry.fullName || ""); }, ""));
      isPresetFile = /\.(prfpset|prpreset)$/i.test(name);
      isFolderLike = !!safeValue(function () { return entry && entry.getFiles; }, false);
      if (isPresetFile) {
        addPremierePresetFileItem(result, seen, entry, stats.files, "preset-file", stats);
        stats.files += 1;
      } else if (isFolderLike) {
        collectPremierePresetFilesFromFolder(entry, depth + 1, result, seen, stats);
      }
    }
  }

  function collectPremierePresetFiles(result, seen, diagnostics) {
    var roots = premierePresetSearchRoots(diagnostics);
    var before = result.length;
    var stats = diagnostics ? diagnostics.presetFiles : { scanned: 0, found: 0, parsedNames: 0, errors: [] };
    stats.files = 0;
    stats.folders = 0;
    var i;
    for (i = 0; i < roots.length && stats.files < 80 && stats.folders < 240; i += 1) {
      collectPremierePresetFilesFromFolder(roots[i], 0, result, seen, stats);
    }
    stats.scanned = stats.files;
    return result.length - before;
  }

  function collectPremiereEffectPresets(result, seen, diagnostics) {
    var before = result.length;
    var project = (typeof qe !== "undefined" && qe && qe.project) ? qe.project : null;
    var qePresetCount = 0;
    var filePresetCount = 0;
    qePresetCount += collectPremierePresetApiList(project, "getEffectPresetList", "video", "qe.getEffectPresetList", result, seen, diagnostics);
    qePresetCount += collectPremierePresetApiList(project, "getPresetList", "video", "qe.getPresetList", result, seen, diagnostics);
    qePresetCount += collectPremierePresetApiList(project, "getVideoEffectPresetList", "video", "qe.getVideoEffectPresetList", result, seen, diagnostics);
    qePresetCount += collectPremierePresetApiList(project, "getAudioEffectPresetList", "audio", "qe.getAudioEffectPresetList", result, seen, diagnostics);
    filePresetCount = collectPremierePresetFiles(result, seen, diagnostics);
    return {
      count: result.length - before,
      qePresetCount: qePresetCount,
      filePresetCount: filePresetCount,
      parsedCount: diagnostics && diagnostics.presetFiles ? diagnostics.presetFiles.parsedNames : 0,
      apiLimited: !qePresetCount
    };
  }

  function premiereEffectSourceHasRows(sources) {
    var i;
    for (i = 0; sources && i < sources.length; i += 1) {
      if (Number(sources[i] && sources[i].added) > 0) {
        return true;
      }
    }
    return false;
  }

  function premiereEffectCatalogCapabilities(apiLimited, presetStats, diagnostics) {
    var hasQeEffects = premiereEffectSourceHasRows(diagnostics && diagnostics.effectSources);
    var qeEffectApi = "qe.project.getVideoEffectList/getAudioEffectList";
    var presetCatalog = "unavailable";
    var presetApply = "unsupported";
    if (presetStats && presetStats.qePresetCount) {
      presetCatalog = "qe-dom-preset-list";
      presetApply = "qe-dom-preset-method-if-exposed";
    } else if (presetStats && presetStats.filePresetCount) {
      presetCatalog = "prfpset-file-scan";
    }
    return {
      extensionRuntime: "CEP/ExtendScript",
      shortcutApi: "CEP keydown when panel has focus; optional Windows low-level helper for Premiere foreground",
      selectionApi: "Sequence.getSelection with timeline track scan fallback",
      effectCatalogApi: hasQeEffects ? qeEffectApi : (diagnostics && diagnostics.qeAvailable ? qeEffectApi + " (no usable rows)" : "unavailable"),
      effectApplyApi: "QE DOM addVideoEffect/addAudioEffect",
      presetCatalogApi: presetCatalog,
      presetApplyApi: presetApply,
      officialEffectCatalogAvailableHere: false,
      officialEffectApplyAvailableHere: false,
      requiresUnsupportedQeDom: true,
      uxpMigrationTarget: "VideoFilterFactory/AudioFilterFactory plus component-chain actions"
    };
  }

  function premiereEffectCatalogLimitations(apiLimited, presetStats, diagnostics) {
    var limitations = [];
    limitations.push("This CEP panel cannot use Premiere UXP VideoFilterFactory or AudioFilterFactory APIs.");
    limitations.push("Effect listing and effect application in this runtime require unsupported QE DOM calls.");
    if (apiLimited || (diagnostics && diagnostics.fallbackUsed)) {
      limitations.push(diagnostics && diagnostics.qeAvailable
        ? "Premiere QE effect enumeration returned no usable effect rows in this host session."
        : "Premiere QE effect enumeration is unavailable in this host session.");
    }
    if (presetStats && presetStats.apiLimited) {
      limitations.push("Preset file scan can expose preset names, but file-scanned presets cannot be applied directly from CEP.");
    }
    return limitations;
  }

  function listPremiereEffects(payload) {
    var result = [];
    var seen = {};
    var message = "";
    var apiLimited = false;
    var diagnostics = premiereEffectDiagnostics();
    var presetStats;
    var capabilities;
    var limitations;
    if (app && app.enableQE) {
      app.enableQE();
    }
    if (typeof qe !== "undefined" && qe && qe.project) {
      collectPremiereCollectionSource(qe.project, "getVideoEffectList", "video", "qe.getVideoEffectList", result, seen, "", "effect", diagnostics.effectSources);
      collectPremiereCollectionSource(qe.project, "getAudioEffectList", "audio", "qe.getAudioEffectList", result, seen, "", "effect", diagnostics.effectSources);
    }
    disableAmbiguousSyntheticEffectRows(result);
    presetStats = collectPremiereEffectPresets(result, seen, diagnostics);
    apiLimited = !premiereEffectSourceHasRows(diagnostics.effectSources);
    if (!message && presetStats.count && presetStats.apiLimited) {
      message = "Preset files are searchable, but direct preset apply depends on Premiere exposing a preset API.";
    }
    if (!result.length) {
      message = "Premiere effect list is unavailable in this host session.";
    }
    capabilities = premiereEffectCatalogCapabilities(apiLimited, presetStats, diagnostics);
    limitations = premiereEffectCatalogLimitations(apiLimited, presetStats, diagnostics);
    return {
      type: "listPremiereEffects",
      effects: result,
      count: result.length,
      apiLimited: apiLimited,
      fallbackOnly: diagnostics.fallbackUsed,
      presetCount: presetStats.count,
      presetApiLimited: presetStats.apiLimited,
      presetFileCount: presetStats.filePresetCount,
      presetParsedCount: presetStats.parsedCount,
      capabilities: capabilities,
      limitations: limitations,
      diagnostics: diagnostics,
      message: message
    };
  }

  function premiereEffectVideoTarget(target) {
    var clip = target && target.clip ? target.clip : null;
    return {
      mediaType: "video",
      trackIndex: Number(target && target.trackIndex !== undefined ? target.trackIndex : -1),
      videoTrackIndex: Number(target && target.trackIndex !== undefined ? target.trackIndex : -1),
      clipIndex: Number(target && target.clipIndex !== undefined ? target.clipIndex : -1),
      clipName: safeValue(function () { return String(clip.name || ""); }, ""),
      nodeId: safeValue(function () { return String(clip.nodeId || ""); }, ""),
      timelineStart: timeSeconds(safeValue(function () { return clip.start; }, null), NaN),
      timelineEnd: timeSeconds(safeValue(function () { return clip.end; }, null), NaN),
      clip: clip
    };
  }

  function selectedPremiereEffectTargets(sequence, effectType) {
    var source = effectType === "audio" ? selectedAudioClipTargets(sequence) : selectedTimelineClips(sequence);
    var result = [];
    var i;
    for (i = 0; i < source.length; i += 1) {
      result.push(effectType === "audio" ? source[i] : premiereEffectVideoTarget(source[i]));
    }
    return result;
  }

  function premiereEffectTargetInfo(target, fallbackMediaType) {
    return {
      mediaType: String(target && target.mediaType ? target.mediaType : fallbackMediaType || ""),
      trackIndex: Number(target && target.trackIndex !== undefined ? target.trackIndex : (target && target.audioTrackIndex !== undefined ? target.audioTrackIndex : -1)),
      videoTrackIndex: Number(target && target.videoTrackIndex !== undefined ? target.videoTrackIndex : -1),
      audioTrackIndex: Number(target && target.audioTrackIndex !== undefined ? target.audioTrackIndex : -1),
      clipIndex: Number(target && target.clipIndex !== undefined ? target.clipIndex : -1),
      clipName: String(target && (target.clipName || target.name) ? (target.clipName || target.name) : ""),
      nodeId: String(target && target.nodeId ? target.nodeId : ""),
      timelineStart: Number(target && target.timelineStart !== undefined ? target.timelineStart : NaN),
      timelineEnd: Number(target && target.timelineEnd !== undefined ? target.timelineEnd : NaN)
    };
  }

  function previewPremiereEffectTargets(payload) {
    var sequence = requireActiveSequence();
    var normalized = normalizePremiereEffectItem(payload && payload.effect ? payload.effect : payload || {}, 0, "video");
    var targets = selectedPremiereEffectTargets(sequence, normalized.effectType);
    var result = [];
    var i;
    for (i = 0; i < targets.length; i += 1) {
      result.push(premiereEffectTargetInfo(targets[i], normalized.effectType));
    }
    return {
      type: "previewPremiereEffectTargets",
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      effectName: normalized.name,
      category: normalized.category,
      effectType: normalized.effectType,
      itemType: normalized.itemType,
      selectedCount: result.length,
      targets: result,
      canApply: normalized.applySupported !== false,
      engine: "selection-preview"
    };
  }

  function qeVideoTrackAt(qeSequence, index) {
    return safeValue(function () {
      if (qeSequence && qeSequence.getVideoTrackAt) {
        return qeSequence.getVideoTrackAt(index);
      }
      if (qeSequence && qeSequence.videoTracks) {
        return itemAt(qeSequence.videoTracks, index);
      }
      return null;
    }, null);
  }

  function qeVideoTrackCount(qeSequence) {
    var count = Number(safeValue(function () { return qeSequence.numVideoTracks; }, NaN));
    if (!isNaN(count) && count > 0) {
      return count;
    }
    count = Number(safeValue(function () { return qeSequence.videoTracks ? collectionCount(qeSequence.videoTracks) : 0; }, 0));
    if (!isNaN(count) && count > 0) {
      return count;
    }
    return 64;
  }

  function scanQeVideoTrackForTarget(qeTrack, target, trackIndex, matchedBy) {
    var count = Number(safeValue(function () { return qeTrack.numItems; }, 0));
    var qeClip;
    var i;
    for (i = 0; i < count; i += 1) {
      qeClip = safeValue(function () {
        return qeTrack.getItemAt ? qeTrack.getItemAt(i) : itemAt(qeTrack.items || qeTrack.clips, i);
      }, null);
      if (qeTrackItemMatchesTarget(qeClip, target)) {
        return {
          ok: true,
          clip: qeClip,
          qeTrackIndex: trackIndex,
          qeItemIndex: i,
          matchedBy: matchedBy
        };
      }
    }
    return null;
  }

  function scanQeVideoSequenceForTarget(qeSequence, target) {
    var count = qeVideoTrackCount(qeSequence);
    var qeTrack;
    var match;
    var i;
    for (i = 0; i < count; i += 1) {
      qeTrack = qeVideoTrackAt(qeSequence, i);
      if (!qeTrack) {
        if (i > 0 && count === 64) {
          break;
        }
        continue;
      }
      match = scanQeVideoTrackForTarget(qeTrack, target, i, "sequence-scan");
      if (match) {
        return match;
      }
    }
    return { ok: false, error: "Selected video clip could not be matched to a QE video clip in the active sequence." };
  }

  function qeVideoClipForTarget(target) {
    var qeSequence;
    var qeTrack;
    var qeClip;
    var trackIndex = Number(target && target.videoTrackIndex !== undefined ? target.videoTrackIndex : target && target.trackIndex);
    var count;
    var i;
    if (app && app.enableQE) {
      app.enableQE();
    }
    if (typeof qe === "undefined" || !qe || !qe.project || !qe.project.getActiveSequence) {
      return { ok: false, error: "Premiere QE DOM is unavailable." };
    }
    qeSequence = safeValue(function () { return qe.project.getActiveSequence(); }, null);
    if (!qeSequence) {
      return { ok: false, error: "QE active sequence was not found." };
    }
    if (isNaN(trackIndex) || trackIndex < 0) {
      return scanQeVideoSequenceForTarget(qeSequence, target);
    }
    qeTrack = qeVideoTrackAt(qeSequence, trackIndex);
    if (!qeTrack) {
      return { ok: false, error: "QE video track was not found." };
    }
    qeClip = safeValue(function () {
      return qeTrack.getItemAt ? qeTrack.getItemAt(target.clipIndex) : null;
    }, null);
    if (qeTrackItemMatchesTarget(qeClip, target)) {
      return { ok: true, clip: qeClip, qeTrackIndex: trackIndex, qeItemIndex: target.clipIndex, matchedBy: "direct" };
    }
    count = Number(safeValue(function () { return qeTrack.numItems; }, 0));
    for (i = 0; i < count; i += 1) {
      qeClip = safeValue(function () {
        return qeTrack.getItemAt ? qeTrack.getItemAt(i) : null;
      }, null);
      if (qeTrackItemMatchesTarget(qeClip, target)) {
        return { ok: true, clip: qeClip, qeTrackIndex: trackIndex, qeItemIndex: i, matchedBy: "scan" };
      }
    }
    return { ok: false, error: "Matching QE video clip was not found." };
  }

  function syntheticEffectCandidateMatches(list, index, effectType, expectedEffect) {
    var expectedName = lowerText(expectedEffect && expectedEffect.name);
    var expectedCategory = lowerText(expectedEffect && expectedEffect.category);
    var candidate = itemAt(list, index);
    var candidateName = lowerText(firstValue(candidate || {}, ["name", "displayName", "label"], ""));
    var candidateCategory = lowerText(firstValue(candidate || {}, ["category", "group", "folder"], ""));
    var candidateIdentity = trimText(firstValue(candidate || {}, ["hostRef", "matchName", "id"], ""));
    var expectedId = lowerText(expectedEffect && expectedEffect.id);
    var matchingUnstableRows = 0;
    var row;
    var rowName;
    var rowCategory;
    var rowIdentity;
    var count;
    var i;
    if (!candidate || !expectedName || candidateName !== expectedName) {
      return false;
    }
    if (expectedCategory && candidateCategory && candidateCategory !== expectedCategory) {
      return false;
    }
    if (candidateIdentity) {
      if (!expectedId || (expectedId !== lowerText(candidateIdentity) && expectedId !== lowerText("effect:" + candidateIdentity))) {
        return false;
      }
      return true;
    }
    count = collectionCount(list);
    for (i = 0; i < count; i += 1) {
      row = itemAt(list, i);
      rowName = lowerText(firstValue(row || {}, ["name", "displayName", "label"], ""));
      rowCategory = lowerText(firstValue(row || {}, ["category", "group", "folder"], ""));
      rowIdentity = trimText(firstValue(row || {}, ["hostRef", "matchName", "id"], ""));
      if (rowName === expectedName && (!expectedCategory || !rowCategory || rowCategory === expectedCategory) && !rowIdentity) {
        matchingUnstableRows += 1;
      }
    }
    return matchingUnstableRows === 1;
  }

  function resolvePremiereEffectObjectFromHostRef(effectType, hostRef, expectedEffect) {
    var match = trimText(hostRef).match(/^qe\.get(Video|Audio)EffectList#(\d+)$/);
    var methodName;
    var index;
    var list;
    var resolved;
    var candidateRef;
    var count;
    var i;
    methodName = effectType === "audio" ? "getAudioEffectList" : "getVideoEffectList";
    if (typeof qe === "undefined" || !qe || !qe.project || typeof qe.project[methodName] !== "function") {
      return null;
    }
    list = safeValue(function () { return qe.project[methodName](); }, null);
    if (match) {
      if ((match[1] === "Audio" ? "audio" : "video") !== effectType) {
        return null;
      }
      index = Number(match[2]);
      resolved = itemAt(list, index);
      return syntheticEffectCandidateMatches(list, index, effectType, expectedEffect)
        ? { effect: resolved, method: hostRef }
        : null;
    }
    count = collectionCount(list);
    for (i = 0; i < count; i += 1) {
      resolved = itemAt(list, i);
      candidateRef = trimText(firstValue(resolved || {}, ["hostRef", "matchName", "id"], ""));
      if (candidateRef && candidateRef === trimText(hostRef)) {
        return { effect: resolved, method: methodName + "[hostRef=" + candidateRef + "]" };
      }
    }
    return null;
  }

  function resolvePremiereEffectObject(effect) {
    var name = trimText(effect && effect.name);
    var effectType = lowerText(effect && effect.effectType) === "audio" ? "audio" : "video";
    var hostRef = trimText(effect && effect.hostRef);
    var resolved = null;
    var resolvedMethod = "";
    var hostRefResult = null;
    if (!name) {
      throw new Error("Effect name is required.");
    }
    if (app && app.enableQE) {
      app.enableQE();
    }
    if (typeof qe === "undefined" || !qe || !qe.project) {
      throw new Error("Premiere QE effect API is unavailable.");
    }
    if (hostRef) {
      hostRefResult = resolvePremiereEffectObjectFromHostRef(effectType, hostRef, effect);
      if (!hostRefResult) {
        throw new Error("Premiere effect stable reference was not found: " + hostRef + " (" + name + ")");
      }
      resolved = hostRefResult.effect;
      resolvedMethod = hostRefResult.method;
    } else if (effectType === "audio" && qe.project.getAudioEffectByName) {
      resolved = safeValue(function () { return qe.project.getAudioEffectByName(name); }, null);
      resolvedMethod = "qe.getAudioEffectByName";
    } else if (qe.project.getVideoEffectByName) {
      resolved = safeValue(function () { return qe.project.getVideoEffectByName(name); }, null);
      resolvedMethod = "qe.getVideoEffectByName";
    }
    if (!resolved) {
      throw new Error("Premiere effect not found: " + name);
    }
    return { name: name, effectType: effectType, effect: resolved, resolvedMethod: resolvedMethod };
  }

  function refreshVideoEffectTargetClip(target) {
    var sequence = safeValue(function () { return requireActiveSequence(); }, null);
    var tracks;
    var track;
    var clips;
    var clip;
    var count;
    var i;
    if (!sequence || !target) {
      return target && target.clip ? target.clip : null;
    }
    tracks = safeValue(function () { return sequence.videoTracks; }, null);
    track = itemAt(tracks, target.videoTrackIndex !== undefined ? target.videoTrackIndex : target.trackIndex);
    clips = safeValue(function () { return track.clips; }, null);
    clip = itemAt(clips, target.clipIndex);
    if (sameTimelineClip(clip, target.clip)) {
      target.clip = clip;
      return clip;
    }
    count = collectionCount(clips);
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      if (sameTimelineClip(clip, target.clip)) {
        target.clip = clip;
        target.clipIndex = i;
        return clip;
      }
    }
    return target.clip || null;
  }

  function premiereEffectComponentCountFromClip(clip, source) {
    var components;
    var value;
    if (!clip) {
      return null;
    }
    components = safeValue(function () { return clip.components; }, null);
    if (components) {
      return {
        available: true,
        value: collectionCount(components),
        source: source + ".components"
      };
    }
    value = safeValue(function () {
      if (typeof clip.getComponentCount === "function") {
        return Number(clip.getComponentCount());
      }
      if (clip.numComponents !== undefined) {
        return Number(clip.numComponents);
      }
      return NaN;
    }, NaN);
    if (!isNaN(value)) {
      return {
        available: true,
        value: value,
        source: source + ".componentCount"
      };
    }
    return null;
  }

  function premiereEffectComponentSnapshot(target, qeTarget, effectType) {
    var refreshedClip = effectType === "audio" ? safeValue(function () { return refreshAudioTargetClip(target); }, null) : refreshVideoEffectTargetClip(target);
    var targetCount = premiereEffectComponentCountFromClip(refreshedClip || (target && target.clip), "timelineClip");
    var qeCount;
    if (targetCount) {
      return targetCount;
    }
    qeCount = premiereEffectComponentCountFromClip(qeTarget && qeTarget.clip, "qeClip");
    if (qeCount) {
      return qeCount;
    }
    return {
      available: false,
      value: null,
      source: "unavailable"
    };
  }

  function premiereEffectReturnValueLabel(value) {
    if (value === undefined) {
      return "undefined";
    }
    if (value === null) {
      return "null";
    }
    return String(value);
  }

  function addPremiereEffectWithMethod(qeTarget, resolved, target, method) {
    var before = premiereEffectComponentSnapshot(target, qeTarget, resolved.effectType);
    var after;
    var returnValue;
    var diagnostics;
    var delta = null;
    try {
      returnValue = qeTarget.clip[method](resolved.effect);
    } catch (error) {
      return { ok: false, error: resolved.name + " apply failed: " + String(error) };
    }
    after = premiereEffectComponentSnapshot(target, qeTarget, resolved.effectType);
    if (before.available && after.available) {
      delta = Number(after.value) - Number(before.value);
    }
    diagnostics = {
      requestedEffectName: resolved.name,
      effectType: resolved.effectType,
      resolvedMethod: resolved.resolvedMethod || "",
      returnValue: returnValue,
      returnValueText: premiereEffectReturnValueLabel(returnValue),
      componentCountBefore: before.value,
      componentCountAfter: after.value,
      componentCountDelta: delta,
      componentCountSource: after.source || before.source,
      verificationAvailable: !!(before.available && after.available)
    };
    if (returnValue === false && !(delta > 0)) {
      return {
        ok: false,
        method: "qe." + method,
        qeTrackIndex: qeTarget.qeTrackIndex !== undefined ? qeTarget.qeTrackIndex : -1,
        qeItemIndex: qeTarget.qeItemIndex,
        matchedBy: qeTarget.matchedBy,
        diagnostics: diagnostics,
        error: resolved.name + " apply command returned false and no effect was added to the selected clip."
      };
    }
    if (before.available && after.available && !(delta > 0)) {
      return {
        ok: false,
        method: "qe." + method,
        qeTrackIndex: qeTarget.qeTrackIndex !== undefined ? qeTarget.qeTrackIndex : -1,
        qeItemIndex: qeTarget.qeItemIndex,
        matchedBy: qeTarget.matchedBy,
        diagnostics: diagnostics,
        error: resolved.name + " apply command ran, but Premiere did not add an effect component to the selected clip."
      };
    }
    return {
      ok: true,
      method: "qe." + method,
      qeTrackIndex: qeTarget.qeTrackIndex !== undefined ? qeTarget.qeTrackIndex : -1,
      qeItemIndex: qeTarget.qeItemIndex,
      matchedBy: qeTarget.matchedBy,
      diagnostics: diagnostics
    };
  }

  function addPremiereEffectToQeClip(qeTarget, resolved, target) {
    var method = resolved.effectType === "audio" ? "addAudioEffect" : "addVideoEffect";
    if (!qeTarget || !qeTarget.ok) {
      return qeTarget || { ok: false, error: "QE clip was not resolved." };
    }
    if (typeof qeTarget.clip[method] === "function") {
      return addPremiereEffectWithMethod(qeTarget, resolved, target, method);
    }
    if (typeof qeTarget.clip.addEffect === "function") {
      return addPremiereEffectWithMethod(qeTarget, resolved, target, "addEffect");
    }
    return { ok: false, error: "QE clip does not support effect application." };
  }

  function premierePresetApplyUnsupportedMessage(name) {
    return "Premiere preset apply is unavailable for \"" + name + "\". This CEP/QE host session does not expose a supported preset apply API; apply it manually from Effects > Presets.";
  }

  function premierePresetPathFromHostRef(hostRef) {
    var text = String(hostRef || "");
    var index = text.indexOf("#");
    if (index > 0) {
      return text.substring(0, index);
    }
    if (/\.(prfpset|prpreset)$/i.test(text)) {
      return text;
    }
    return "";
  }

  function premierePresetPathFromPreset(preset) {
    var explicit = trimText(firstValue(preset || {}, ["presetPath", "filePath", "path"], ""));
    if (explicit && /\.(prfpset|prpreset)$/i.test(explicit)) {
      return explicit;
    }
    return premierePresetPathFromHostRef(trimText(preset && preset.hostRef));
  }

  function premierePresetPathExists(presetPath) {
    var file;
    if (!presetPath || typeof File === "undefined") {
      return false;
    }
    file = safeValue(function () { return new File(presetPath); }, null);
    return !!safeValue(function () { return file && file.exists; }, false);
  }

  function premierePresetFileContainsName(file, name) {
    var filePath = trimText(safeValue(function () { return String(file.fsName || file.fullName || ""); }, ""));
    var fileName = trimText(safeValue(function () { return String(file.name || fileNameFromPath(filePath)); }, "")).replace(/\.(prfpset|prpreset)$/i, "");
    var presetNames;
    var text;
    var i;
    if (!name) {
      return false;
    }
    if (lowerText(fileName) === lowerText(name)) {
      return true;
    }
    text = readPremierePresetFileText(file);
    presetNames = text ? premierePresetNamesFromXml(text) : [];
    for (i = 0; i < presetNames.length; i += 1) {
      if (lowerText(presetNames[i]) === lowerText(name)) {
        return true;
      }
    }
    return false;
  }

  function findPremierePresetFileByNameInFolder(folder, name, depth, stats) {
    var entries;
    var entry;
    var entryName;
    var isPresetFile;
    var isFolderLike;
    var found;
    var i;
    if (!folder || !name || depth > 6 || stats.files >= 100 || stats.folders >= 360) {
      return "";
    }
    if (!premierePresetFolderLooksRelevant(folder, depth)) {
      return "";
    }
    stats.folders += 1;
    try {
      entries = folder.getFiles ? folder.getFiles() : [];
    } catch (_) {
      return "";
    }
    if (!isArray(entries)) {
      return "";
    }
    for (i = 0; i < entries.length && stats.files < 100 && stats.folders < 360; i += 1) {
      entry = entries[i];
      entryName = trimText(safeValue(function () { return String(entry.name || entry.fsName || entry.fullName || ""); }, ""));
      isPresetFile = /\.(prfpset|prpreset)$/i.test(entryName);
      isFolderLike = !!safeValue(function () { return entry && entry.getFiles; }, false);
      if (isPresetFile) {
        stats.files += 1;
        if (premierePresetFileContainsName(entry, name)) {
          return trimText(safeValue(function () { return String(entry.fsName || entry.fullName || ""); }, ""));
        }
      } else if (isFolderLike) {
        found = findPremierePresetFileByNameInFolder(entry, name, depth + 1, stats);
        if (found) {
          return found;
        }
      }
    }
    return "";
  }

  function findPremierePresetFileByName(name) {
    var roots = premierePresetSearchRoots(null);
    var stats = { files: 0, folders: 0 };
    var found;
    var i;
    for (i = 0; i < roots.length && stats.files < 100 && stats.folders < 360; i += 1) {
      found = findPremierePresetFileByNameInFolder(roots[i], name, 0, stats);
      if (found) {
        return found;
      }
    }
    return "";
  }

  function premierePresetFileFromPath(presetPath) {
    if (!presetPath || typeof File === "undefined") {
      return null;
    }
    return safeValue(function () { return new File(presetPath); }, null);
  }

  function premierePresetObjectText(source, names) {
    var value;
    var i;
    if (!source) {
      return "";
    }
    for (i = 0; i < names.length; i += 1) {
      value = safeValue(function () { return source[names[i]]; }, "");
      if (typeof value === "function") {
        value = safeValue(function () { return source[names[i]](); }, "");
      }
      value = trimText(value);
      if (value) {
        return value;
      }
    }
    return "";
  }

  function premierePresetObjectMatches(source, name, effectType) {
    var objectName = premierePresetObjectText(source, ["name", "displayName", "label"]);
    var objectType = lowerText(premierePresetObjectText(source, ["effectType", "mediaType", "type"]));
    if (!objectName || lowerText(objectName) !== lowerText(name)) {
      return false;
    }
    if (!objectType || objectType === "preset") {
      return true;
    }
    return objectType === lowerText(effectType);
  }

  function findPremierePresetObjectInCollection(collection, name, effectType, depth) {
    var count;
    var item;
    var childCollection;
    var found;
    var i;
    if (!collection || depth > 5) {
      return null;
    }
    if (premierePresetObjectMatches(collection, name, effectType)) {
      return collection;
    }
    childCollection = premiereEffectChildCollection(collection);
    if (childCollection) {
      found = findPremierePresetObjectInCollection(childCollection, name, effectType, depth + 1);
      if (found) {
        return found;
      }
    }
    count = collectionCount(collection);
    for (i = 0; i < count; i += 1) {
      item = itemAt(collection, i);
      if (!item || typeof item === "string") {
        continue;
      }
      if (premierePresetObjectMatches(item, name, effectType)) {
        return item;
      }
      childCollection = premiereEffectChildCollection(item);
      if (childCollection) {
        found = findPremierePresetObjectInCollection(childCollection, name, effectType, depth + 1);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }

  function findPremierePresetObjectFromLists(name, effectType, attempted, phase) {
    var methods = effectType === "audio"
      ? ["getAudioEffectPresetList", "getEffectPresetList", "getPresetList"]
      : ["getVideoEffectPresetList", "getEffectPresetList", "getPresetList"];
    var list;
    var resolved;
    var i;
    if (typeof qe === "undefined" || !qe || !qe.project) {
      return null;
    }
    for (i = 0; i < methods.length; i += 1) {
      if (typeof qe.project[methods[i]] === "function") {
        attempted.push("qe.project." + methods[i] + "() search" + (phase ? " " + phase : ""));
        list = safeValue(function () { return qe.project[methods[i]](); }, null);
        resolved = findPremierePresetObjectInCollection(list, name, effectType, 0);
        if (resolved) {
          return resolved;
        }
      }
    }
    return null;
  }

  function importPremierePresetPath(presetPath, attempted) {
    var importMethods = ["importPreset", "importPresets", "importEffectPreset", "importEffectPresets", "loadPreset", "loadPresets"];
    var file = premierePresetFileFromPath(presetPath);
    var imported = false;
    var i;
    if (typeof qe === "undefined" || !qe || !qe.project || !presetPath) {
      return false;
    }
    for (i = 0; i < importMethods.length; i += 1) {
      if (typeof qe.project[importMethods[i]] === "function") {
        attempted.push("qe.project." + importMethods[i] + "(path)");
        imported = safeValue(function () {
          qe.project[importMethods[i]](presetPath);
          return true;
        }, imported);
        if (file) {
          attempted.push("qe.project." + importMethods[i] + "(File)");
          imported = safeValue(function () {
            qe.project[importMethods[i]](file);
            return true;
          }, imported);
        }
      }
    }
    return imported;
  }

  function resolvePremierePresetObject(preset) {
    var name = trimText(preset && preset.name);
    var effectType = lowerText(preset && preset.effectType) === "audio" ? "audio" : "video";
    var presetPath = premierePresetPathFromPreset(preset);
    var methods = effectType === "audio"
      ? ["getAudioEffectPresetByName", "getEffectPresetByName", "getPresetByName"]
      : ["getVideoEffectPresetByName", "getEffectPresetByName", "getPresetByName"];
    var attempted = [];
    var resolved = null;
    var relocatedPath = "";
    var i;
    if (!name) {
      throw new Error("Preset name is required.");
    }
    if (app && app.enableQE) {
      app.enableQE();
    }
    if (typeof qe === "undefined" || !qe || !qe.project) {
      throw new Error(premierePresetApplyUnsupportedMessage(name));
    }
    for (i = 0; i < methods.length; i += 1) {
      if (typeof qe.project[methods[i]] === "function") {
        attempted.push("qe.project." + methods[i] + "(name)");
        resolved = safeValue(function () { return qe.project[methods[i]](name); }, null);
        if (resolved) {
          break;
        }
      }
    }
    if (!resolved) {
      resolved = findPremierePresetObjectFromLists(name, effectType, attempted, "before import");
    }
    if (presetPath && !premierePresetPathExists(presetPath)) {
      relocatedPath = findPremierePresetFileByName(trimText(preset && preset.presetName) || name);
      if (relocatedPath) {
        attempted.push("preset-file-search(name) relocated path");
        presetPath = relocatedPath;
      }
    } else if (!presetPath) {
      relocatedPath = findPremierePresetFileByName(trimText(preset && preset.presetName) || name);
      if (relocatedPath) {
        attempted.push("preset-file-search(name)");
        presetPath = relocatedPath;
      }
    }
    if (!resolved && presetPath) {
      importPremierePresetPath(presetPath, attempted);
      for (i = 0; i < methods.length; i += 1) {
        if (typeof qe.project[methods[i]] === "function") {
          attempted.push("qe.project." + methods[i] + "(name after path import)");
          resolved = safeValue(function () { return qe.project[methods[i]](name); }, null);
          if (resolved) {
            break;
          }
        }
      }
      if (!resolved) {
        resolved = findPremierePresetObjectFromLists(name, effectType, attempted, "after import");
      }
    }
    if (!resolved && !presetPath) {
      throw new Error(premierePresetApplyUnsupportedMessage(name) + (attempted.length ? " Tried: " + attempted.join(", ") + "." : ""));
    }
    return {
      name: name,
      effectType: effectType,
      preset: resolved,
      presetPath: presetPath,
      presetFile: premierePresetFileFromPath(presetPath),
      attempted: attempted
    };
  }

  function premierePresetBaseArgVariants(resolved) {
    var variants = [];
    if (resolved && resolved.preset) {
      variants.push({ label: "preset object", args: [resolved.preset] });
    }
    if (resolved && resolved.presetPath) {
      variants.push({ label: "preset path", args: [resolved.presetPath] });
    }
    if (resolved && resolved.presetFile) {
      variants.push({ label: "preset File", args: [resolved.presetFile] });
    }
    if (resolved && resolved.name) {
      variants.push({ label: "preset name", args: [resolved.name] });
    }
    return variants;
  }

  function premierePresetClipArgVariants(qeTarget, target, resolved) {
    var base = premierePresetBaseArgVariants(resolved);
    var clips = [];
    var variants = [];
    var i;
    var j;
    if (qeTarget && qeTarget.clip) {
      clips.push({ label: "qe clip", value: qeTarget.clip });
    }
    if (target && target.clip) {
      clips.push({ label: "timeline clip", value: target.clip });
    }
    for (i = 0; i < clips.length; i += 1) {
      for (j = 0; j < base.length; j += 1) {
        variants.push({ label: clips[i].label + ", " + base[j].label, args: [clips[i].value].concat(base[j].args) });
        variants.push({ label: base[j].label + ", " + clips[i].label, args: base[j].args.concat([clips[i].value]) });
      }
    }
    return variants;
  }

  function callPremierePresetApplyMethod(owner, ownerLabel, method, variant, qeTarget, resolved, target) {
    var before;
    var after;
    var returnValue;
    var delta = null;
    var diagnostics;
    if (!owner || typeof owner[method] !== "function") {
      return null;
    }
    before = premiereEffectComponentSnapshot(target, qeTarget, resolved.effectType);
    try {
      returnValue = owner[method].apply(owner, variant.args);
    } catch (error) {
      return { ok: false, attempted: ownerLabel + "." + method + "(" + variant.label + ")", error: String(error) };
    }
    after = premiereEffectComponentSnapshot(target, qeTarget, resolved.effectType);
    if (before.available && after.available) {
      delta = Number(after.value) - Number(before.value);
    }
    diagnostics = {
      requestedPresetName: resolved.name,
      effectType: resolved.effectType,
      returnValue: returnValue,
      returnValueText: premiereEffectReturnValueLabel(returnValue),
      componentCountBefore: before.value,
      componentCountAfter: after.value,
      componentCountDelta: delta,
      componentCountSource: after.source || before.source,
      verificationAvailable: !!(before.available && after.available),
      argumentVariant: variant.label
    };
    if (returnValue === false) {
      return {
        ok: false,
        method: ownerLabel + "." + method,
        attempted: ownerLabel + "." + method + "(" + variant.label + ")",
        diagnostics: diagnostics,
        error: resolved.name + " preset apply command returned false."
      };
    }
    return {
      ok: true,
      method: ownerLabel + "." + method,
      attempted: ownerLabel + "." + method + "(" + variant.label + ")",
      qeTrackIndex: qeTarget.qeTrackIndex !== undefined ? qeTarget.qeTrackIndex : -1,
      qeItemIndex: qeTarget.qeItemIndex,
      matchedBy: qeTarget.matchedBy,
      diagnostics: diagnostics
    };
  }

  function tryPremierePresetApplyMethods(owner, ownerLabel, methods, variants, qeTarget, resolved, target, attempts, errors) {
    var result;
    var i;
    var j;
    for (i = 0; i < methods.length; i += 1) {
      if (!owner || typeof owner[methods[i]] !== "function") {
        continue;
      }
      for (j = 0; j < variants.length; j += 1) {
        result = callPremierePresetApplyMethod(owner, ownerLabel, methods[i], variants[j], qeTarget, resolved, target);
        if (!result) {
          continue;
        }
        attempts.push(result.attempted || (ownerLabel + "." + methods[i]));
        if (result.ok) {
          return result;
        }
        errors.push(result.error || "preset apply failed");
      }
    }
    return null;
  }

  function uniquePremierePresetMethodNames(groups) {
    var seen = {};
    var names = [];
    var group;
    var i;
    var j;
    for (i = 0; i < groups.length; i += 1) {
      group = groups[i] || [];
      for (j = 0; j < group.length; j += 1) {
        if (!seen[group[j]]) {
          seen[group[j]] = true;
          names.push(group[j]);
        }
      }
    }
    return names;
  }

  function collectPremierePresetApplyAvailability(owner, ownerLabel, methods, available, checkedOwners) {
    var hasOwner = !!owner;
    var i;
    if (!checkedOwners[ownerLabel]) {
      checkedOwners[ownerLabel] = hasOwner ? "present" : "missing";
    }
    if (!hasOwner) {
      return;
    }
    for (i = 0; i < methods.length; i += 1) {
      if (typeof owner[methods[i]] === "function") {
        available.push(ownerLabel + "." + methods[i]);
      }
    }
  }

  function premierePresetSourceDiagnostic(resolved) {
    var parts = [];
    var fileStatus = "";
    if (resolved && resolved.preset) {
      parts.push("QE preset object resolved");
    } else {
      parts.push("QE preset object not resolved");
    }
    if (resolved && resolved.presetPath) {
      fileStatus = premierePresetPathExists(resolved.presetPath) ? "found" : "missing";
      parts.push("preset file " + fileStatus + ": " + fileNameFromPath(resolved.presetPath));
    } else {
      parts.push("no preset file path");
    }
    return parts.join("; ");
  }

  function premierePresetApplyDiagnostics(qeTarget, target, resolved, clipMethods, ownerClipMethods, selectionMethods) {
    var available = [];
    var checkedOwners = {};
    var ownerNames = [];
    var methodNames = uniquePremierePresetMethodNames([clipMethods, ownerClipMethods, selectionMethods]);
    var qeSequence = safeValue(function () {
      return qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    var owner;
    collectPremierePresetApplyAvailability(qeTarget && qeTarget.clip, "qe.clip", clipMethods, available, checkedOwners);
    collectPremierePresetApplyAvailability(target && target.clip, "timeline.clip", clipMethods, available, checkedOwners);
    collectPremierePresetApplyAvailability(qeSequence, "qe.sequence", ownerClipMethods.concat(selectionMethods), available, checkedOwners);
    collectPremierePresetApplyAvailability(typeof qe !== "undefined" && qe && qe.project ? qe.project : null, "qe.project", ownerClipMethods.concat(selectionMethods), available, checkedOwners);
    for (owner in checkedOwners) {
      if (Object.prototype.hasOwnProperty.call(checkedOwners, owner)) {
        ownerNames.push(owner + "=" + checkedOwners[owner]);
      }
    }
    return "Preset source: " + premierePresetSourceDiagnostic(resolved) + ". " +
      "Available preset apply methods: " + (available.length ? available.join(", ") : "none") + ". " +
      "Checked owners: " + ownerNames.join(", ") + ". " +
      "Checked method names: " + methodNames.join("/");
  }

  function addPremierePresetToQeClip(qeTarget, resolved, target) {
    var clipMethods = ["applyPreset", "applyEffectPreset", "addPreset", "addEffectPreset", "applyPresetByName", "applyEffectPresetByName", "addPresetByName", "addEffectPresetByName", "applyVideoPreset", "applyAudioPreset", "addVideoPreset", "addAudioPreset"];
    var ownerClipMethods = ["applyPresetToClip", "applyEffectPresetToClip", "addPresetToClip", "addEffectPresetToClip"];
    var selectionMethods = ["applyPresetToSelection", "applyEffectPresetToSelection", "addPresetToSelection", "addEffectPresetToSelection"];
    var attempts = resolved && resolved.attempted ? resolved.attempted.slice(0) : [];
    var errors = [];
    var baseVariants = premierePresetBaseArgVariants(resolved);
    var clipVariants;
    var qeSequence;
    var result;
    var i;
    if (!qeTarget || !qeTarget.ok) {
      return qeTarget || { ok: false, error: "QE clip was not resolved." };
    }
    result = tryPremierePresetApplyMethods(qeTarget.clip, "qe.clip", clipMethods, baseVariants, qeTarget, resolved, target, attempts, errors);
    if (result) {
      return result;
    }
    if (target && target.clip) {
      result = tryPremierePresetApplyMethods(target.clip, "timeline.clip", clipMethods, baseVariants, qeTarget, resolved, target, attempts, errors);
      if (result) {
        return result;
      }
    }
    clipVariants = premierePresetClipArgVariants(qeTarget, target, resolved);
    qeSequence = safeValue(function () { return qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null; }, null);
    result = tryPremierePresetApplyMethods(qeSequence, "qe.sequence", ownerClipMethods, clipVariants, qeTarget, resolved, target, attempts, errors);
    if (result) {
      return result;
    }
    result = tryPremierePresetApplyMethods(qe.project, "qe.project", ownerClipMethods, clipVariants, qeTarget, resolved, target, attempts, errors);
    if (result) {
      return result;
    }
    result = tryPremierePresetApplyMethods(qeSequence, "qe.sequence", selectionMethods, baseVariants, qeTarget, resolved, target, attempts, errors);
    if (result) {
      return result;
    }
    result = tryPremierePresetApplyMethods(qe.project, "qe.project", selectionMethods, baseVariants, qeTarget, resolved, target, attempts, errors);
    if (result) {
      return result;
    }
    return {
      ok: false,
      error: premierePresetApplyUnsupportedMessage(resolved.name) + " " +
        premierePresetApplyDiagnostics(qeTarget, target, resolved, clipMethods, ownerClipMethods, selectionMethods) +
        (attempts.length ? " Tried: " + attempts.join(", ") + "." : "") +
        (errors.length ? " Errors: " + errors.join(" / ") : "")
    };
  }

  function applyPremierePresetToSelection(sequence, normalized) {
    var targets = selectedPremiereEffectTargets(sequence, normalized.effectType);
    var resolved;
    var results = [];
    var warnings = [];
    var applied = 0;
    var skipped = 0;
    var qeTarget;
    var appliedResult;
    var target;
    var i;
    if (!targets.length) {
      throw new Error(premiereEffectNoSelectionMessage());
    }
    resolved = resolvePremierePresetObject(normalized);
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      qeTarget = resolved.effectType === "audio" ? qeAudioClipForTarget(target, true) : qeVideoClipForTarget(target);
      appliedResult = addPremierePresetToQeClip(qeTarget, resolved, target);
      if (appliedResult.ok) {
        applied += 1;
      } else {
        skipped += 1;
        warnings.push((target.clipName || target.name || "Selected clip") + ": " + (appliedResult.error || "preset apply failed"));
      }
      results.push({
        ok: !!appliedResult.ok,
        clipName: target.clipName || target.name || "",
        trackIndex: target.trackIndex !== undefined ? target.trackIndex : target.audioTrackIndex,
        clipIndex: target.clipIndex,
        method: appliedResult.method || "",
        qeTrackIndex: appliedResult.qeTrackIndex !== undefined ? appliedResult.qeTrackIndex : -1,
        error: appliedResult.ok ? "" : (appliedResult.error || "preset apply failed")
      });
    }
    if (!applied) {
      throw new Error(warnings.length ? warnings.join(" / ") : premierePresetApplyUnsupportedMessage(resolved.name));
    }
    return {
      type: "applyPremiereEffectToSelection",
      effectName: resolved.name,
      category: normalized.category,
      effectType: resolved.effectType,
      itemType: "preset",
      engine: "qe-dom",
      selectedCount: targets.length,
      applied: applied,
      skipped: skipped,
      warnings: warnings,
      results: results
    };
  }

  function applyPremiereEffectToSelection(payload) {
    var sequence = requireActiveSequence();
    var normalized = normalizePremiereEffectItem(payload && payload.effect ? payload.effect : payload || {}, 0, "video");
    var resolved;
    var targets;
    var results = [];
    var warnings = [];
    var applied = 0;
    var skipped = 0;
    var qeTarget;
    var appliedResult;
    var target;
    var i;
    if (normalized.itemType === "preset") {
      return applyPremierePresetToSelection(sequence, normalized);
    }
    resolved = resolvePremiereEffectObject(normalized);
    targets = selectedPremiereEffectTargets(sequence, resolved.effectType);
    if (!targets.length) {
      throw new Error(premiereEffectNoSelectionMessage());
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      qeTarget = resolved.effectType === "audio" ? qeAudioClipForTarget(target, true) : qeVideoClipForTarget(target);
      appliedResult = addPremiereEffectToQeClip(qeTarget, resolved, target);
      if (appliedResult.ok) {
        applied += 1;
      } else {
        skipped += 1;
        warnings.push((target.clipName || target.name || "Selected clip") + ": " + (appliedResult.error || "apply failed"));
      }
      results.push({
        ok: !!appliedResult.ok,
        clipName: target.clipName || target.name || "",
        trackIndex: target.trackIndex !== undefined ? target.trackIndex : target.audioTrackIndex,
        clipIndex: target.clipIndex,
        method: appliedResult.method || "",
        qeTrackIndex: appliedResult.qeTrackIndex !== undefined ? appliedResult.qeTrackIndex : -1,
        qeItemIndex: appliedResult.qeItemIndex !== undefined ? appliedResult.qeItemIndex : -1,
        matchedBy: appliedResult.matchedBy || "",
        diagnostics: appliedResult.diagnostics || null,
        error: appliedResult.ok ? "" : (appliedResult.error || "apply failed")
      });
    }
    if (!applied) {
      throw new Error(warnings.length ? warnings.join(" / ") : resolved.name + " apply failed.");
    }
    return {
      type: "applyPremiereEffectToSelection",
      effectName: resolved.name,
      category: normalized.category,
      effectType: resolved.effectType,
      itemType: "effect",
      engine: "qe-dom",
      selectedCount: targets.length,
      applied: applied,
      skipped: skipped,
      warnings: warnings,
      results: results
    };
  }



  global.TFAgentPremiereEffectsModule = {
    listPremiereEffects: listPremiereEffects,
    previewPremiereEffectTargets: previewPremiereEffectTargets,
    applyPremiereEffectToSelection: applyPremiereEffectToSelection
  };
})(this);
