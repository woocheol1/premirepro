var TFAgentPremiereBuiltInEffects = (function () {
  function count(collection) {
    var value;
    if (!collection) { return 0; }
    value = Number(collection.numItems);
    if (!isNaN(value)) { return value; }
    value = Number(collection.numTracks);
    if (!isNaN(value)) { return value; }
    value = Number(collection.length);
    return isNaN(value) ? 0 : value;
  }

  function itemAt(collection, index) {
    if (!collection) { return null; }
    if (typeof collection.getItemAt === "function") { return collection.getItemAt(index); }
    if (typeof collection.getTrackAt === "function") { return collection.getTrackAt(index); }
    if (typeof collection.item === "function") { return collection.item(index); }
    return collection[index] !== undefined ? collection[index] : null;
  }

  function text(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function lower(value) {
    return text(value).toLowerCase();
  }

  function effectName(effect) {
    return typeof effect === "string"
      ? text(effect)
      : text(effect && (effect.name || effect.displayName || effect.label));
  }

  function effectMatchName(effect) {
    return typeof effect === "string"
      ? text(effect)
      : text(effect && effect.matchName);
  }

  function effectCategory(effect) {
    return typeof effect !== "string" ? text(effect && effect.category) : "";
  }

  function rootLabel(mediaType, itemType) {
    if (itemType === "transition") {
      return mediaType === "audio" ? "오디오 전환" : "비디오 전환";
    }
    return mediaType === "audio" ? "오디오 효과" : "비디오 효과";
  }

  function fingerprint(name, matchName, mediaType, itemType) {
    return [mediaType, itemType, lower(matchName), lower(name)].join("|");
  }

  function readText(filePath) {
    var file;
    var value;
    if (typeof File === "undefined") { return ""; }
    try {
      file = new File(filePath);
      if (!file.exists) { return ""; }
      file.encoding = "UTF-8";
      if (!file.open("r")) { return ""; }
      value = file.read();
      file.close();
      return String(value || "");
    } catch (_) {
      try { if (file) { file.close(); } } catch (_) {}
      return "";
    }
  }

  function metadataCatalog() {
    var result = {};
    var categoryNames = {};
    var root;
    var locale;
    var pluginText;
    var dictionaryText;
    var document;
    var dictionaryPattern;
    var match;
    var key;

    function categoryName(value) {
      var raw = text(value);
      var separator = raw.indexOf("=");
      var categoryKey = separator >= 0 ? raw.substring(0, separator) : raw;
      var fallback = separator >= 0 ? raw.substring(separator + 1) : raw;
      return text(categoryNames[categoryKey] || fallback);
    }

    function register(value) {
      var info;
      var matchName;
      try {
        info = typeof value === "string" ? JSON.parse(value) : value;
      } catch (_) {
        return;
      }
      matchName = lower(info && info.mMatchName);
      if (matchName && info.mCategory && !result[matchName]) {
        result[matchName] = categoryName(info.mCategory);
      }
    }

    function visit(value) {
      var property;
      var index;
      if (!value || typeof value !== "object") { return; }
      if (value instanceof Array) {
        for (index = 0; index < value.length; index += 1) { visit(value[index]); }
        return;
      }
      if (typeof value.PiPLString === "string") { register(value.PiPLString); }
      for (property in value) {
        if (property !== "PiPLString" && Object.prototype.hasOwnProperty.call(value, property)) {
          visit(value[property]);
        }
      }
    }

    if (typeof Folder === "undefined" || !Folder.appPackage) { return result; }
    root = String(Folder.appPackage.fsName || "");
    locale = text(typeof $ !== "undefined" && $.locale) || "en_US";
    dictionaryText = readText(
      root + "/Dictionaries/" + locale + "/zdictionary_PPRO_" + locale + ".dat"
    );
    dictionaryPattern = /"(\$\$\$\/MediaCore\/FiltersAndEffects\/Category\/[^"=]+)=([^"\r\n]*)"/g;
    while ((match = dictionaryPattern.exec(dictionaryText)) !== null) {
      key = text(match[1]);
      if (key && !categoryNames[key]) { categoryNames[key] = text(match[2]); }
    }
    pluginText = readText(root + "/txt/KnownPluginCache.txt");
    if (!pluginText) { return result; }
    try {
      document = JSON.parse(pluginText);
      visit(document);
    } catch (_) {}
    return result;
  }

  function categoryPath(effect, matchName, mediaType, itemType, metadata) {
    var root = rootLabel(mediaType, itemType);
    var category = text(metadata[lower(matchName)] || effectCategory(effect));
    var output = [root];
    if (category && lower(category) !== lower(root) &&
        !(itemType === "transition" && lower(category) === "transition")) {
      output.push(category);
    }
    return output;
  }

  function collect(spec, metadata, output) {
    var collection;
    var matchCollection;
    var effect;
    var matchEffect;
    var name;
    var matchName;
    var index;
    if (!qe.project || typeof qe.project[spec.listMethod] !== "function") { return; }
    collection = qe.project[spec.listMethod](0, false);
    matchCollection = qe.project[spec.listMethod](0, true);
    for (index = 0; index < count(collection); index += 1) {
      effect = itemAt(collection, index);
      matchEffect = itemAt(matchCollection, index);
      name = effectName(effect);
      matchName = effectMatchName(matchEffect) || effectMatchName(effect);
      if (name) {
        output.push({
          id: "qe:" + spec.listMethod + "#" + index,
          hostRef: spec.listMethod + "#" + index + "#" +
            fingerprint(name, matchName, spec.mediaType, spec.itemType),
          name: name,
          matchName: matchName,
          categoryPath: categoryPath(effect, matchName, spec.mediaType, spec.itemType, metadata),
          mediaType: spec.mediaType,
          itemType: spec.itemType,
          applySupported: true
        });
      }
    }
  }

  function hostFingerprint(hostRef) {
    var firstHash = String(hostRef || "").indexOf("#");
    var secondHash = String(hostRef || "").indexOf("#", firstHash + 1);
    return secondHash > firstHash ? String(hostRef).substring(secondHash + 1) : "";
  }

  function preferModernAliases(items) {
    var modernTransforms = {};
    var output = [];
    var item;
    var key;
    var index;
    for (index = 0; index < items.length; index += 1) {
      item = items[index];
      if (lower(item.matchName) === "ae.adbe geometry2") {
        key = item.mediaType + "|" + item.itemType;
        modernTransforms[key] = true;
      }
    }
    for (index = 0; index < items.length; index += 1) {
      item = items[index];
      key = item.mediaType + "|" + item.itemType;
      if (lower(item.matchName) !== "ae.adbe geometry" || !modernTransforms[key]) {
        output.push(item);
      }
    }
    return output;
  }

  function disableAmbiguousRows(items) {
    var counts = {};
    var key;
    var index;
    for (index = 0; index < items.length; index += 1) {
      key = hostFingerprint(items[index].hostRef);
      counts[key] = Number(counts[key] || 0) + 1;
    }
    for (index = 0; index < items.length; index += 1) {
      if (counts[hostFingerprint(items[index].hostRef)] > 1) {
        items[index].applySupported = false;
      }
    }
  }

  function list() {
    var items = [];
    var metadata;
    app.enableQE();
    metadata = metadataCatalog();
    collect({ listMethod: "getVideoEffectList", mediaType: "video", itemType: "effect" }, metadata, items);
    collect({ listMethod: "getAudioEffectList", mediaType: "audio", itemType: "effect" }, metadata, items);
    collect({ listMethod: "getVideoTransitionList", mediaType: "video", itemType: "transition" }, metadata, items);
    collect({ listMethod: "getAudioTransitionList", mediaType: "audio", itemType: "transition" }, metadata, items);
    items = preferModernAliases(items);
    disableAmbiguousRows(items);
    return { status: "confirmed", items: items, count: items.length };
  }

  function timeId(value) {
    if (!value) { return ""; }
    if (value.ticks !== undefined) { return "ticks:" + String(value.ticks); }
    if (value.seconds !== undefined) { return "seconds:" + String(value.seconds); }
    return "";
  }

  function sameClip(left, right) {
    var leftNode = text(left && left.nodeId);
    var rightNode = text(right && right.nodeId);
    if (!left || !right) { return false; }
    if (left === right) { return true; }
    if (leftNode && rightNode && leftNode === rightNode) { return true; }
    return !!timeId(left.start) &&
      timeId(left.start) === timeId(right.start) &&
      timeId(left.end) === timeId(right.end);
  }

  function selectedTarget(sequence, mediaType) {
    var selection = sequence && sequence.getSelection ? sequence.getSelection() : null;
    var tracks = mediaType === "audio" ? sequence.audioTracks : sequence.videoTracks;
    var selectedCount = count(selection);
    var target = null;
    var track;
    var clips;
    var candidate;
    var trackIndex;
    var clipIndex;
    var selectedIndex;
    for (trackIndex = 0; trackIndex < count(tracks); trackIndex += 1) {
      track = itemAt(tracks, trackIndex);
      clips = track && track.clips;
      for (clipIndex = 0; clipIndex < count(clips); clipIndex += 1) {
        candidate = itemAt(clips, clipIndex);
        for (selectedIndex = 0; selectedIndex < selectedCount; selectedIndex += 1) {
          if (sameClip(candidate, itemAt(selection, selectedIndex))) {
            if (target && !sameClip(target.clip, candidate)) { return null; }
            target = { clip: candidate, trackIndex: trackIndex, start: timeId(candidate.start), end: timeId(candidate.end) };
            break;
          }
        }
      }
    }
    return target;
  }

  function qeClipForTarget(target, mediaType) {
    var sequence = qe.project.getActiveSequence();
    var methodName = mediaType === "audio" ? "getAudioTrackAt" : "getVideoTrackAt";
    var track = sequence && typeof sequence[methodName] === "function"
      ? sequence[methodName](target.trackIndex) : null;
    var candidate;
    var index;
    for (index = 0; index < count(track); index += 1) {
      candidate = itemAt(track, index);
      if (lower(candidate && candidate.type) === "clip" &&
          timeId(candidate.start) === target.start && timeId(candidate.end) === target.end) {
        return candidate;
      }
    }
    return null;
  }

  function specFor(mediaType, itemType) {
    if (itemType === "transition") {
      return mediaType === "audio"
        ? { listMethod: "getAudioTransitionList", lookupMethod: "getAudioTransitionByName" }
        : { listMethod: "getVideoTransitionList", lookupMethod: "getVideoTransitionByName" };
    }
    return mediaType === "audio"
      ? { listMethod: "getAudioEffectList", lookupMethod: "getAudioEffectByName" }
      : { listMethod: "getVideoEffectList", lookupMethod: "getVideoEffectByName" };
  }

  function resolvePlugin(item) {
    var hostRef = text(item && item.hostRef);
    var firstHash = hostRef.indexOf("#");
    var secondHash = hostRef.indexOf("#", firstHash + 1);
    var methodName = firstHash > 0 ? hostRef.substring(0, firstHash) : "";
    var index = Number(firstHash > 0 && secondHash > firstHash
      ? hostRef.substring(firstHash + 1, secondHash) : NaN);
    var expectedFingerprint = secondHash > firstHash ? hostRef.substring(secondHash + 1) : "";
    var mediaType = lower(item && item.mediaType) === "audio" ? "audio" : "video";
    var itemType = lower(item && item.itemType) === "transition" ? "transition" : "effect";
    var spec = specFor(mediaType, itemType);
    var collection;
    var matchCollection;
    var effect;
    var matchEffect;
    var name;
    var matchName;
    var plugin;
    if (item && item.applySupported === false) {
      return { status: "unsupported_effect", message: "This duplicate effect cannot be resolved safely." };
    }
    if (methodName !== spec.listMethod || isNaN(index) || !expectedFingerprint) {
      return { status: "stale_effect_identity", message: "Built-in effect identity is invalid." };
    }
    collection = qe.project && typeof qe.project[spec.listMethod] === "function"
      ? qe.project[spec.listMethod](0, false) : null;
    matchCollection = qe.project && typeof qe.project[spec.listMethod] === "function"
      ? qe.project[spec.listMethod](0, true) : null;
    effect = itemAt(collection, index);
    matchEffect = itemAt(matchCollection, index);
    name = effectName(effect);
    matchName = effectMatchName(matchEffect) || effectMatchName(effect);
    if (!effect || fingerprint(name, matchName, mediaType, itemType) !== expectedFingerprint) {
      return { status: "stale_effect_identity", message: "Built-in effect identity changed; refresh the catalog." };
    }
    if (!qe.project || typeof qe.project[spec.lookupMethod] !== "function") {
      return { status: "host_write_unavailable", message: "Premiere cannot resolve the requested built-in item." };
    }
    if (mediaType === "audio" && itemType === "effect") {
      plugin = qe.project[spec.lookupMethod](name);
    } else {
      plugin = qe.project[spec.lookupMethod](matchName || name, !!matchName);
    }
    if (!plugin || !effectName(plugin)) {
      return { status: "effect_unavailable", message: "Built-in item is unavailable: " + name };
    }
    return { status: "ready", effect: plugin, mediaType: mediaType, itemType: itemType, name: name };
  }

  function componentSnapshot(clip) {
    var components = clip && clip.components;
    var values = [];
    var index;
    if (!components) { return { available: false, values: values, count: 0 }; }
    for (index = 0; index < count(components); index += 1) { values.push(itemAt(components, index)); }
    return { available: true, values: values, count: count(components) };
  }

  function verifiedSnapshot(targetClip, qeClip) {
    var snapshot = componentSnapshot(targetClip);
    return snapshot.available ? snapshot : componentSnapshot(qeClip);
  }

  function componentMatchesEffect(component, effect) {
    var matchName = lower(component && component.matchName);
    var displayName = lower(component && component.displayName);
    var resolvedName = lower(effectName(effect));
    return !!(lower(effect && effect.matchName) && matchName === lower(effect.matchName)) ||
      !!(resolvedName && displayName === resolvedName);
  }

  function oneMatchingComponentAdded(before, after, effect) {
    var beforeIndex;
    var afterIndex;
    var existed;
    var identityVisible = false;
    if (!before.available || !after.available || after.count !== before.count + 1) { return false; }
    for (afterIndex = 0; afterIndex < after.values.length; afterIndex += 1) {
      existed = false;
      for (beforeIndex = 0; beforeIndex < before.values.length; beforeIndex += 1) {
        if (after.values[afterIndex] === before.values[beforeIndex]) { existed = true; break; }
      }
      if (!existed) {
        identityVisible = !!(text(after.values[afterIndex] && after.values[afterIndex].matchName) ||
          text(after.values[afterIndex] && after.values[afterIndex].displayName));
        if (componentMatchesEffect(after.values[afterIndex], effect)) { return true; }
      }
    }
    return !identityVisible;
  }

  function transitionDuration(mediaType) {
    var prefix = mediaType === "audio"
      ? "BE.Prefs.DefaultAudioTransitionDuration" : "BE.Prefs.DefaultVideoTransitionDuration";
    var unit;
    var frames;
    var seconds;
    if (app.properties && typeof app.properties.getProperty === "function") {
      try {
        unit = text(app.properties.getProperty(prefix + "Unit"));
        frames = text(app.properties.getProperty(prefix));
        seconds = text(app.properties.getProperty(prefix + "InSeconds"));
        if (unit === "0" && frames) { return "00:00:00:" + frames; }
        if (unit === "1" && seconds) { return "00:00:" + seconds + ":00"; }
      } catch (_) {}
    }
    return mediaType === "audio" ? "00:00:01:00" : "00:00:02:00";
  }

  function apply(request) {
    var item = request && request.effect;
    var sequence = app && app.project ? app.project.activeSequence : null;
    var target;
    var qeTarget;
    var resolved;
    var before;
    var after;
    var addResult;
    var methodName;
    if (!sequence) { return { status: "invalid_selection", message: "An active sequence is required." }; }
    app.enableQE();
    resolved = resolvePlugin(item);
    if (resolved.status !== "ready") { return resolved; }
    target = selectedTarget(sequence, resolved.mediaType);
    if (!target) {
      return { status: "invalid_selection", message: resolved.mediaType === "audio"
        ? "오디오 효과/전환을 적용하려면 타임라인에서 오디오 클립 하나만 선택하세요."
        : "비디오 효과/전환을 적용하려면 타임라인에서 비디오 클립 하나만 선택하세요." };
    }
    qeTarget = qeClipForTarget(target, resolved.mediaType);
    if (!qeTarget) {
      return { status: "host_unavailable", message: "Selected clip could not be resolved in QE." };
    }
    if (resolved.itemType === "transition") {
      if (typeof qeTarget.addTransition !== "function") {
        return { status: "host_write_unavailable", message: "Selected clip does not support transition application." };
      }
      addResult = qeTarget.addTransition(resolved.effect, false, transitionDuration(resolved.mediaType));
      if (addResult !== true) {
        return { status: "host_write_unavailable", message: "Premiere rejected the requested transition at the clip end." };
      }
      return {
        status: "confirmed", applied: 1, effectName: resolved.name,
        mediaType: resolved.mediaType, itemType: resolved.itemType
      };
    }
    methodName = resolved.mediaType === "audio" ? "addAudioEffect" : "addVideoEffect";
    if (typeof qeTarget[methodName] !== "function") {
      return { status: "host_write_unavailable", message: "Selected clip does not support built-in effect application." };
    }
    before = verifiedSnapshot(target.clip, qeTarget);
    addResult = qeTarget[methodName](resolved.effect);
    if (addResult === false) {
      return { status: "host_write_unavailable", message: "Premiere rejected the requested effect." };
    }
    after = verifiedSnapshot(target.clip, qeTarget);
    if (!oneMatchingComponentAdded(before, after, resolved.effect)) {
      return { status: "host_write_unavailable", message: "Premiere did not add the requested effect component." };
    }
    return {
      status: "confirmed", applied: 1, effectName: resolved.name, mediaType: resolved.mediaType,
      itemType: resolved.itemType, componentCount: after.count
    };
  }

  function run(jsonString) {
    var request;
    var result;
    try {
      request = JSON.parse(jsonString || "{}");
      if (request.type === "list") { result = list(); }
      else if (request.type === "apply") { result = apply(request); }
      else { result = { status: "unsupported_request", message: "Unsupported built-in effect request." }; }
      return JSON.stringify(result);
    } catch (error) {
      return JSON.stringify({
        status: "host_unavailable",
        message: error && error.message ? String(error.message) : String(error)
      });
    }
  }

  return { run: run };
}());
