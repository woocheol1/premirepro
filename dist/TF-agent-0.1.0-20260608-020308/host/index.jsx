/* global app, File, Folder, Time, qe */
(function (global) {
  var TTS_BIN_NAME = "TF agent TTS";
  var MEDIA_BIN_NAME = "TF agent Media";

  function isArray(value) {
    return Object.prototype.toString.call(value) === "[object Array]";
  }

  function escapeString(value) {
    return String(value)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, "\\\"")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\t/g, "\\t");
  }

  function stringify(value) {
    var i;
    var parts = [];
    if (value === null || value === undefined) {
      return "null";
    }
    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    if (typeof value === "string") {
      return "\"" + escapeString(value) + "\"";
    }
    if (isArray(value)) {
      for (i = 0; i < value.length; i += 1) {
        parts.push(stringify(value[i]));
      }
      return "[" + parts.join(",") + "]";
    }
    for (i in value) {
      if (value.hasOwnProperty(i) && typeof value[i] !== "function") {
        parts.push("\"" + escapeString(i) + "\":" + stringify(value[i]));
      }
    }
    return "{" + parts.join(",") + "}";
  }

  function parseJson(text) {
    if (typeof JSON !== "undefined" && JSON.parse) {
      return JSON.parse(text);
    }
    return eval("(" + text + ")");
  }

  function ok(data) {
    return stringify({ ok: true, data: data || {} });
  }

  function fail(error) {
    return stringify({ ok: false, error: String(error) });
  }

  function safeValue(fn, fallback) {
    try {
      return fn();
    } catch (ignored) {}
    return fallback;
  }

  function padNumber(value, width) {
    var text = String(Math.max(0, Math.floor(Number(value) || 0)));
    while (text.length < width) {
      text = "0" + text;
    }
    return text;
  }

  function isoDateString(date) {
    var value = date || new Date();
    return value.getUTCFullYear() + "-" +
      padNumber(value.getUTCMonth() + 1, 2) + "-" +
      padNumber(value.getUTCDate(), 2) + "T" +
      padNumber(value.getUTCHours(), 2) + ":" +
      padNumber(value.getUTCMinutes(), 2) + ":" +
      padNumber(value.getUTCSeconds(), 2) + "." +
      padNumber(value.getUTCMilliseconds(), 3) + "Z";
  }

  function hostAppName() {
    return safeValue(function () {
      return app && app.name ? String(app.name) : "Premiere Pro";
    }, "Premiere Pro");
  }

  function activeProject() {
    return safeValue(function () {
      return app.project || null;
    }, null);
  }

  function activeSequence(project) {
    return safeValue(function () {
      return project && project.activeSequence ? project.activeSequence : null;
    }, null);
  }

  function timeDisplay(value) {
    if (value === null || value === undefined) {
      return null;
    }
    return safeValue(function () {
      if (value.seconds !== undefined) {
        return Number(value.seconds);
      }
      if (value.ticks !== undefined) {
        return String(value.ticks);
      }
      return String(value);
    }, String(value));
  }

  function collectionCount(collection) {
    if (!collection) {
      return 0;
    }
    return safeValue(function () {
      if (collection.numTracks !== undefined) {
        return Number(collection.numTracks);
      }
      if (collection.numItems !== undefined) {
        return Number(collection.numItems);
      }
      if (collection.length !== undefined) {
        return Number(collection.length);
      }
      return 0;
    }, 0);
  }

  function itemAt(collection, index) {
    return safeValue(function () {
      if (collection[index] !== undefined) {
        return collection[index];
      }
      if (collection.item) {
        return collection.item(index);
      }
      return null;
    }, null);
  }

  function clipContext(clip, index) {
    return {
      index: index,
      name: safeValue(function () { return String(clip.name || ""); }, ""),
      start: timeDisplay(safeValue(function () { return clip.start; }, null)),
      end: timeDisplay(safeValue(function () { return clip.end; }, null)),
      inPoint: timeDisplay(safeValue(function () { return clip.inPoint; }, null)),
      outPoint: timeDisplay(safeValue(function () { return clip.outPoint; }, null)),
      mediaType: safeValue(function () { return String(clip.mediaType || ""); }, "")
    };
  }

  function trackContext(track, index) {
    var clips = safeValue(function () { return track.clips; }, null);
    var count = collectionCount(clips);
    var result = [];
    var i;
    for (i = 0; i < count && i < 60; i += 1) {
      result.push(clipContext(itemAt(clips, i), i));
    }
    return {
      index: index,
      name: safeValue(function () { return String(track.name || ""); }, ""),
      clipCount: count,
      clips: result,
      clipsTruncated: count > result.length
    };
  }

  function trackListContext(tracks) {
    var count = collectionCount(tracks);
    var result = [];
    var i;
    for (i = 0; i < count && i < 24; i += 1) {
      result.push(trackContext(itemAt(tracks, i), i));
    }
    return {
      count: count,
      tracks: result,
      tracksTruncated: count > result.length
    };
  }

  function projectItemChildren(item) {
    return safeValue(function () {
      return item && item.children ? item.children : null;
    }, null);
  }

  function projectItemContext(item, index, depth) {
    var children = projectItemChildren(item);
    return {
      index: index,
      name: safeValue(function () { return String(item.name || ""); }, ""),
      treePath: safeValue(function () { return String(item.treePath || ""); }, ""),
      type: safeValue(function () { return Number(item.type); }, null),
      mediaPath: safeValue(function () { return item.getMediaPath ? String(item.getMediaPath() || "") : ""; }, ""),
      nodeId: safeValue(function () { return String(item.nodeId || ""); }, ""),
      childCount: collectionCount(children),
      depth: depth
    };
  }

  function collectProjectItems(item, depth, result, limit) {
    var children = projectItemChildren(item);
    var count = collectionCount(children);
    var child;
    var i;
    if (!children || depth > 5 || result.length >= limit) {
      return;
    }
    for (i = 0; i < count && result.length < limit; i += 1) {
      child = itemAt(children, i);
      if (child) {
        result.push(projectItemContext(child, i, depth));
        collectProjectItems(child, depth + 1, result, limit);
      }
    }
  }

  function projectItemsContext(project) {
    var result = [];
    var root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    collectProjectItems(root, 0, result, 120);
    return {
      count: result.length,
      items: result,
      truncated: result.length >= 120
    };
  }

  function projectContext() {
    var project = activeProject();
    var sequence = activeSequence(project);
    var context = {
      hostName: hostAppName(),
      host: "Premiere Pro",
      hasProject: !!project,
      projectName: safeValue(function () { return String(project.name || ""); }, ""),
      projectPath: safeValue(function () { return String(project.path || ""); }, ""),
      projectItems: projectItemsContext(project),
      activeSequence: null
    };
    if (sequence) {
      context.activeSequence = {
        name: safeValue(function () { return String(sequence.name || ""); }, ""),
        sequenceID: safeValue(function () { return String(sequence.sequenceID || ""); }, ""),
        timebase: safeValue(function () { return String(sequence.timebase || ""); }, ""),
        zeroPoint: timeDisplay(safeValue(function () { return sequence.zeroPoint; }, null)),
        end: timeDisplay(safeValue(function () { return sequence.end; }, null)),
        videoTracks: trackListContext(safeValue(function () { return sequence.videoTracks; }, null)),
        audioTracks: trackListContext(safeValue(function () { return sequence.audioTracks; }, null))
      };
    }
    return context;
  }

  function projectPromptContext() {
    var project = activeProject();
    var sequence = activeSequence(project);
    var root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    var context = {
      hostName: hostAppName(),
      host: "Premiere Pro",
      hasProject: !!project,
      projectName: safeValue(function () { return String(project.name || ""); }, ""),
      projectPath: safeValue(function () { return String(project.path || ""); }, ""),
      projectItems: {
        count: childCount(root),
        items: [],
        truncated: true
      },
      activeSequence: null,
      promptContext: true
    };
    if (sequence) {
      context.activeSequence = {
        name: safeValue(function () { return String(sequence.name || ""); }, ""),
        sequenceID: safeValue(function () { return String(sequence.sequenceID || ""); }, ""),
        timebase: safeValue(function () { return String(sequence.timebase || ""); }, ""),
        zeroPoint: timeDisplay(safeValue(function () { return sequence.zeroPoint; }, null)),
        end: timeDisplay(safeValue(function () { return sequence.end; }, null)),
        videoTracks: trackListContext(safeValue(function () { return sequence.videoTracks; }, null)),
        audioTracks: trackListContext(safeValue(function () { return sequence.audioTracks; }, null))
      };
    }
    return context;
  }

  function trimText(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function lowerText(value) {
    return trimText(value).toLowerCase();
  }

  function numeric(value, fallback) {
    var parsed;
    if (isArray(value)) {
      value = value.length ? value[0] : fallback;
    }
    if (value === undefined || value === null || value === "") {
      return fallback;
    }
    parsed = Number(value);
    return isNaN(parsed) ? fallback : parsed;
  }

  function integerNumber(value, fallback, min, max) {
    var result = Math.round(numeric(value, fallback));
    if (result < min) {
      return min;
    }
    if (result > max) {
      return max;
    }
    return result;
  }

  function booleanValue(value, fallback) {
    var text;
    if (value === true || value === false) {
      return value;
    }
    if (value === 1 || value === 0) {
      return !!value;
    }
    if (value === undefined || value === null || value === "") {
      return fallback;
    }
    text = lowerText(value);
    if (text === "true" || text === "1" || text === "yes" || text === "on" || text === "mute" || text === "muted" || text === "selected") {
      return true;
    }
    if (text === "false" || text === "0" || text === "no" || text === "off" || text === "unmute" || text === "unmuted" || text === "deselected") {
      return false;
    }
    return fallback;
  }

  function firstValue(source, names, fallback) {
    var i;
    for (i = 0; i < names.length; i += 1) {
      if (source && source[names[i]] !== undefined && source[names[i]] !== null && source[names[i]] !== "") {
        return source[names[i]];
      }
    }
    return fallback;
  }

  var TICKS_PER_SECOND = 254016000000;

  function clampNumber(value, fallback, min, max) {
    var result = numeric(value, fallback);
    if (result < min) {
      return min;
    }
    if (result > max) {
      return max;
    }
    return result;
  }

  function premiereTimeNumberSeconds(value, fallback) {
    var parsed = Number(value);
    if (isNaN(parsed) || !isFinite(parsed)) {
      return fallback;
    }
    if (Math.abs(parsed) > 1000000) {
      return parsed / TICKS_PER_SECOND;
    }
    return parsed;
  }

  function timeSeconds(value, fallback) {
    var parsed;
    if (value === undefined || value === null || value === "") {
      return fallback;
    }
    if (typeof value === "number") {
      return premiereTimeNumberSeconds(value, fallback);
    }
    parsed = safeValue(function () {
      if (value.seconds !== undefined) {
        return Number(value.seconds);
      }
      return NaN;
    }, NaN);
    if (!isNaN(parsed)) {
      return parsed;
    }
    parsed = safeValue(function () {
      if (value.ticks !== undefined) {
        return Number(value.ticks) / TICKS_PER_SECOND;
      }
      return NaN;
    }, NaN);
    if (!isNaN(parsed)) {
      return parsed;
    }
    return premiereTimeNumberSeconds(value, fallback);
  }

  function makeTime(seconds) {
    var time = new Time();
    var value = numeric(seconds, 0);
    try {
      time.ticks = String(Math.round(value * TICKS_PER_SECOND));
    } catch (_) {
      time.seconds = value;
    }
    return time;
  }

  function ticksFromSeconds(seconds) {
    return String(Math.max(0, Math.round(seconds * TICKS_PER_SECOND)));
  }

  function focusTimelinePanel() {
    var labels = ["타임라인"];
    var commandId;
    var i;
    if (!app || !app.findMenuCommandId || !app.executeCommand) {
      return false;
    }
    commandId = safeValue(function () {
      return app.findMenuCommandId("Timeline");
    }, 0);
    if (commandId) {
      safeValue(function () {
        app.executeCommand(commandId);
        return true;
      }, false);
      return true;
    }
    for (i = 0; i < labels.length; i += 1) {
      commandId = safeValue(function () {
        return app.findMenuCommandId(labels[i]);
      }, 0);
      if (commandId) {
        safeValue(function () {
          app.executeCommand(commandId);
          return true;
        }, false);
        return true;
      }
    }
    return false;
  }

  function seekTimeline(payload) {
    var sequence = requireActiveSequence();
    var seconds = Math.max(0, numeric(firstValue(payload || {}, ["time", "seconds", "start", "timelineStart"], 0), 0));
    var ticks = ticksFromSeconds(seconds);
    if (!sequence.setPlayerPosition) {
      throw new Error("Active sequence does not support setPlayerPosition().");
    }
    sequence.setPlayerPosition(ticks);
    focusTimelinePanel();
    return {
      time: seconds,
      ticks: ticks
    };
  }

  function mediaPathFromClip(clip) {
    var projectItem = safeValue(function () { return clip.projectItem; }, null);
    var path = "";
    if (!projectItem) {
      return "";
    }
    path = safeValue(function () {
      return projectItem.getMediaPath ? String(projectItem.getMediaPath() || "") : "";
    }, "");
    if (path) {
      return path;
    }
    return safeValue(function () {
      return projectItem.getMediaPath ? String(projectItem.getMediaPath(0) || "") : "";
    }, "");
  }

  function fileNameFromPath(path) {
    return String(path || "").replace(/\\/g, "/").split("/").pop() || "";
  }

  function targetId(trackIndex, clipIndex, start, end) {
    return "a" + trackIndex + "-c" + clipIndex + "-s" + Math.round(start * 1000) + "-e" + Math.round(end * 1000);
  }

  function linkedVideoTrackIndicesForAudioTarget(sequence, target) {
    var tracks = safeValue(function () { return sequence.videoTracks; }, null);
    var trackCount = collectionCount(tracks);
    var targetPath = normalizeMediaPath(target && target.mediaPath ? target.mediaPath : "");
    var targetFileName = target && target.fileName ? String(target.fileName || "") : "";
    var targetClipName = target && target.clipName ? String(target.clipName || "") : "";
    var result = [];
    var seen = {};
    var track;
    var clips;
    var clip;
    var clipCount;
    var clipStart;
    var clipEnd;
    var clipPath;
    var clipFileName;
    var clipName;
    var matched;
    var i;
    var j;
    if (!target) {
      return result;
    }
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (!clip) {
          continue;
        }
        clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
        clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
        if (!timelineOverlaps(clipStart, clipEnd, target.timelineStart, target.timelineEnd, 0.12)) {
          continue;
        }
        clipPath = normalizeMediaPath(mediaPathFromClip(clip));
        matched = false;
        if (targetPath) {
          matched = !!clipPath && clipPath === targetPath;
        } else {
          clipFileName = fileNameFromPath(clipPath);
          clipName = safeValue(function () { return String(clip.name || ""); }, "");
          matched = sameText(clipFileName, targetFileName) ||
            sameText(clipName, targetClipName) ||
            sameText(clipName, targetFileName);
        }
        if (matched && !seen[String(i)]) {
          seen[String(i)] = true;
          result.push(i);
          break;
        }
      }
    }
    return result;
  }

  function clipIsSelected(clip) {
    return !!safeValue(function () {
      return clip && clip.isSelected ? clip.isSelected() : false;
    }, false);
  }

  function clipTarget(sequence, clip, trackIndex, clipIndex, includeMediaPath) {
    var track = itemAt(safeValue(function () { return sequence.audioTracks; }, null), trackIndex);
    var identity = sequenceIdentity(sequence);
    var start = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
    var end = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
    var sourceIn = timeSeconds(safeValue(function () { return clip.inPoint; }, null), 0);
    var sourceOut = timeSeconds(safeValue(function () { return clip.outPoint; }, null), NaN);
    var duration = end - start;
    var mediaPath = includeMediaPath === false ? "" : mediaPathFromClip(clip);
    var clipName = safeValue(function () { return String(clip.name || ""); }, "");
    var target;
    if (isNaN(start) || isNaN(end) || duration <= 0) {
      throw new Error("Selected audio clip has invalid timing information.");
    }
    if (isNaN(sourceIn)) {
      sourceIn = 0;
    }
    if (isNaN(sourceOut) || sourceOut <= sourceIn) {
      sourceOut = sourceIn + duration;
    }
    target = {
      id: targetId(trackIndex, clipIndex, start, end),
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd,
      sequenceFrameDuration: sequenceFrameDurationSeconds(sequence),
      audioTrackIndex: trackIndex,
      audioTrackName: safeValue(function () { return String(track.name || "A" + (trackIndex + 1)); }, "A" + (trackIndex + 1)),
      clipIndex: clipIndex,
      clipName: clipName,
      nodeId: safeValue(function () { return String(clip.nodeId || ""); }, ""),
      mediaPath: mediaPath,
      fileName: fileNameFromPath(mediaPath) || clipName,
      selected: clipIsSelected(clip),
      timelineStart: start,
      timelineEnd: end,
      sourceIn: sourceIn,
      sourceOut: sourceOut,
      duration: duration
    };
    target.linkedVideoTrackIndices = includeMediaPath === false ? [] : linkedVideoTrackIndicesForAudioTarget(sequence, target);
    return target;
  }

  function listAudioTargets(sequence, scope, includeMediaPath) {
    var tracks = safeValue(function () { return sequence.audioTracks; }, null);
    var trackCount = collectionCount(tracks);
    var targets = [];
    var track;
    var clips;
    var clip;
    var clipCount;
    var target;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (!clip) {
          continue;
        }
        try {
          target = clipTarget(sequence, clip, i, j, includeMediaPath);
        } catch (targetError) {
          continue;
        }
        targets.push(target);
      }
    }
    return targets;
  }

  function primaryAudioTargets(targets) {
    var result = [];
    var i;
    for (i = 0; i < (targets || []).length; i += 1) {
      if (Number(targets[i].audioTrackIndex || 0) === 0) {
        result.push(targets[i]);
      }
    }
    return result;
  }

  function defaultTargetIds(targets, scope) {
    var targetScope = String(scope || "selectedOrFirst");
    var selected = [];
    var result = [];
    var i;
    for (i = 0; i < targets.length; i += 1) {
      if (targets[i].selected) {
        selected.push(targets[i].id);
      }
    }
    if (targetScope === "selectedOnly") {
      if (selected.length) {
        return selected;
      }
      throw new Error("Select an audio clip in the active sequence, then run silence removal again.");
    }
    if (targetScope === "firstAudio") {
      if (targets.length) {
        return [targets[0].id];
      }
      throw new Error("No audio clip was found in the active sequence.");
    }
    if (selected.length) {
      return selected;
    }
    if (targets.length) {
      result.push(targets[0].id);
      return result;
    }
    throw new Error("No audio clip was found in the active sequence.");
  }

  function defaultPrimaryTargetIds(targets, scope) {
    var targetScope = String(scope || "selectedOrFirst");
    var selected = [];
    var i;
    for (i = 0; i < (targets || []).length; i += 1) {
      if (targets[i].selected) {
        selected.push(targets[i].id);
      }
    }
    if (selected.length) {
      return selected;
    }
    return targets && targets.length ? [targets[0].id] : [];
  }

  function listSilenceTargets(payload) {
    var options = payload || {};
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var allTargets = listAudioTargets(sequence, options.scope, false);
    var primaryTargets = primaryAudioTargets(allTargets);
    return {
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd,
      sequenceFrameDuration: sequenceFrameDurationSeconds(sequence),
      thresholdDb: clampNumber(options.thresholdDb, -35, -70, -10),
      minDuration: clampNumber(options.minDuration, 0.5, 0.05, 10),
      padding: clampNumber(options.padding, 0.3, 0, 3),
      ripple: booleanValue(options.ripple, true),
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      targets: primaryTargets,
      allAudioTargetCount: allTargets.length,
      secondaryAudioTargetCount: allTargets.length - primaryTargets.length,
      defaultTargetIds: defaultPrimaryTargetIds(primaryTargets, options.scope)
    };
  }

  function audioTimelineBounds(sequence) {
    var tracks = safeValue(function () { return sequence.audioTracks; }, null);
    var trackCount = collectionCount(tracks);
    var start = NaN;
    var end = NaN;
    var track;
    var clips;
    var clip;
    var clipCount;
    var clipStart;
    var clipEnd;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
        clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
        if (isNaN(clipStart) || isNaN(clipEnd) || clipEnd <= clipStart) {
          continue;
        }
        start = isNaN(start) ? clipStart : Math.min(start, clipStart);
        end = isNaN(end) ? clipEnd : Math.max(end, clipEnd);
      }
    }
    return {
      start: isNaN(start) ? 0 : start,
      end: isNaN(end) ? 0 : end
    };
  }

  function sequenceDurationEnd(sequence) {
    var end = timeSeconds(safeValue(function () { return sequence.end; }, null), NaN);
    var bounds;
    if (!isNaN(end) && end > 0) {
      return end;
    }
    bounds = audioTimelineBounds(sequence);
    return bounds.end > 0 ? bounds.end : 0;
  }

  function sequencePointSeconds(value, fallback) {
    var parsed = timeSeconds(value, NaN);
    var raw;
    if (!isNaN(parsed) && parsed < 86400) {
      return parsed;
    }
    raw = Number(value);
    if (!isNaN(raw) && raw > 1000000) {
      return raw / TICKS_PER_SECOND;
    }
    return fallback;
  }

  function selectedTimelineRange(sequence) {
    var selection = safeValue(function () { return sequence.getSelection ? sequence.getSelection() : null; }, null);
    var count = collectionCount(selection);
    var start = NaN;
    var end = NaN;
    var clip;
    var clipStart;
    var clipEnd;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(selection, i);
      clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
      clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
      if (isNaN(clipStart) || isNaN(clipEnd) || clipEnd <= clipStart) {
        continue;
      }
      start = isNaN(start) ? clipStart : Math.min(start, clipStart);
      end = isNaN(end) ? clipEnd : Math.max(end, clipEnd);
    }
    if (isNaN(start) || isNaN(end) || end <= start) {
      return null;
    }
    return { start: start, end: end };
  }

  function sequenceInOutTimelineRange(sequence) {
    var startRaw = safeValue(function () { return sequence.getInPoint ? sequence.getInPoint() : null; }, null);
    var endRaw = safeValue(function () { return sequence.getOutPoint ? sequence.getOutPoint() : null; }, null);
    var start;
    var end;
    if (startRaw === null || startRaw === undefined || endRaw === null || endRaw === undefined) {
      startRaw = safeValue(function () { return sequence.inPoint; }, null);
      endRaw = safeValue(function () { return sequence.outPoint; }, null);
    }
    start = sequencePointSeconds(startRaw, NaN);
    end = sequencePointSeconds(endRaw, NaN);
    if (isNaN(start) || isNaN(end) || end <= start) {
      return null;
    }
    return { start: Math.max(0, start), end: end };
  }

  function subtitleRangeId(mode, start, end) {
    return "subtitle-" + mode + "-s" + Math.round(start * 1000) + "-e" + Math.round(end * 1000);
  }

  function sequenceIdentity(sequence) {
    var name = safeValue(function () { return String(sequence.name || ""); }, "");
    var sequenceID = safeValue(function () { return String(sequence.sequenceID || ""); }, "");
    var timebase = safeValue(function () { return String(sequence.timebase || ""); }, "");
    var zeroPoint = timeDisplay(safeValue(function () { return sequence.zeroPoint; }, null));
    var end = timeDisplay(safeValue(function () { return sequence.end; }, null));
    var key = sequenceID
      ? "id:" + sequenceID
      : "seq:" + name + "|timebase:" + timebase + "|zero:" + String(zeroPoint || "") + "|end:" + String(end || "");
    return {
      sequenceKey: key,
      sequenceID: sequenceID,
      sequenceName: name,
      sequenceTimebase: timebase,
      sequenceZeroPoint: zeroPoint,
      sequenceEnd: end
    };
  }

  function collectSubtitleAudioSegments(sequence, start, end, includeMediaPath) {
    var tracks = safeValue(function () { return sequence.audioTracks; }, null);
    var trackCount = collectionCount(tracks);
    var segments = [];
    var track;
    var clips;
    var clip;
    var clipCount;
    var clipStart;
    var clipEnd;
    var overlapStart;
    var overlapEnd;
    var timelineSpan;
    var sourceIn;
    var sourceOut;
    var sourceSpan;
    var sourceScale;
    var mediaPath;
    var clipName;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (!clip) {
          continue;
        }
        clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
        clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
        if (isNaN(clipStart) || isNaN(clipEnd) || clipEnd <= start || clipStart >= end) {
          continue;
        }
        overlapStart = Math.max(start, clipStart);
        overlapEnd = Math.min(end, clipEnd);
        if (overlapEnd <= overlapStart) {
          continue;
        }
        sourceIn = timeSeconds(safeValue(function () { return clip.inPoint; }, null), 0);
        sourceOut = timeSeconds(safeValue(function () { return clip.outPoint; }, null), NaN);
        timelineSpan = Math.max(0.001, clipEnd - clipStart);
        if (isNaN(sourceOut) || sourceOut <= sourceIn) {
          sourceOut = sourceIn + timelineSpan;
        }
        sourceSpan = Math.max(0.001, sourceOut - sourceIn);
        sourceScale = sourceSpan / timelineSpan;
        mediaPath = includeMediaPath === false ? "" : mediaPathFromClip(clip);
        clipName = safeValue(function () { return String(clip.name || ""); }, "");
        segments.push({
          id: "seg-a" + i + "-c" + j + "-s" + Math.round(overlapStart * 1000),
          mediaPath: mediaPath,
          fileName: fileNameFromPath(mediaPath) || clipName,
          clipName: clipName,
          audioTrackIndex: i,
          audioTrackName: safeValue(function () { return String(track.name || "A" + (i + 1)); }, "A" + (i + 1)),
          clipIndex: j,
          timelineStart: overlapStart,
          timelineEnd: overlapEnd,
          relativeStart: overlapStart - start,
          duration: overlapEnd - overlapStart,
          sourceIn: sourceIn + ((overlapStart - clipStart) * sourceScale),
          sourceOut: sourceIn + ((overlapEnd - clipStart) * sourceScale),
          sourceDuration: (overlapEnd - overlapStart) * sourceScale,
          speedRatio: sourceScale
        });
      }
    }
    return segments;
  }

  function subtitleRangeObject(sequence, mode, label, start, end, selected, includeSegments) {
    var segments = collectSubtitleAudioSegments(sequence, start, end, !!includeSegments);
    var identity = sequenceIdentity(sequence);
    var range = {
      id: subtitleRangeId(mode, start, end),
      mode: mode,
      modeLabel: label,
      title: label,
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd,
      timelineStart: start,
      timelineEnd: end,
      duration: end - start,
      selected: !!selected,
      segmentCount: segments.length
    };
    if (includeSegments) {
      range.segments = segments;
    }
    return range;
  }

  function addSubtitleRange(ranges, sequence, mode, label, start, end, selected) {
    var i;
    if (isNaN(start) || isNaN(end) || end <= start) {
      return;
    }
    for (i = 0; i < ranges.length; i += 1) {
      if (Math.abs(ranges[i].timelineStart - start) < 0.02 && Math.abs(ranges[i].timelineEnd - end) < 0.02) {
        if (selected) {
          ranges[i].selected = true;
        }
        return;
      }
    }
    ranges.push(subtitleRangeObject(sequence, mode, label, start, end, selected, false));
  }

  function listSubtitleRanges(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var ranges = [];
    var selected = selectedTimelineRange(sequence);
    var inOut = sequenceInOutTimelineRange(sequence);
    var bounds = audioTimelineBounds(sequence);
    var sequenceEnd = sequenceDurationEnd(sequence);
    var start = bounds.end > bounds.start ? bounds.start : 0;
    var end = sequenceEnd > start ? sequenceEnd : bounds.end;
    if (selected) {
      addSubtitleRange(ranges, sequence, "selected", "Selected range", selected.start, selected.end, true);
    }
    if (inOut) {
      addSubtitleRange(ranges, sequence, "inout", "In/Out range", inOut.start, inOut.end, !ranges.length);
    }
    addSubtitleRange(ranges, sequence, "sequence", "Full sequence", start, end, !ranges.length);
    if (!ranges.length) {
      throw new Error("No audio range was found in the active sequence.");
    }
    return {
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd,
      targets: ranges,
      defaultTargetIds: [ranges[0].id]
    };
  }

  function subtitlePayloadRange(target) {
    var source = target || {};
    var start = numeric(firstValue(source, ["timelineStart", "start"], NaN), NaN);
    var end = numeric(firstValue(source, ["timelineEnd", "end"], NaN), NaN);
    var mode;
    var label;
    if (isNaN(start) || isNaN(end) || end <= start) {
      return null;
    }
    mode = String(firstValue(source, ["mode"], "selected") || "selected");
    label = String(firstValue(source, ["modeLabel", "title"], mode === "sequence" ? "Full sequence" : "Selected range") || "Selected range");
    return {
      id: String(firstValue(source, ["id"], subtitleRangeId(mode, start, end)) || subtitleRangeId(mode, start, end)),
      mode: mode,
      modeLabel: label,
      title: label,
      sequenceKey: String(firstValue(source, ["sequenceKey"], "") || ""),
      sequenceID: String(firstValue(source, ["sequenceID"], "") || ""),
      sequenceName: String(firstValue(source, ["sequenceName"], "") || ""),
      sequenceTimebase: String(firstValue(source, ["sequenceTimebase"], "") || ""),
      sequenceZeroPoint: firstValue(source, ["sequenceZeroPoint"], ""),
      sequenceEnd: firstValue(source, ["sequenceEnd"], ""),
      timelineStart: Math.max(0, start),
      timelineEnd: end,
      duration: end - Math.max(0, start),
      selected: true
    };
  }

  function resolveSubtitleRange(payload) {
    var sequence = requireActiveSequence();
    var currentIdentity = sequenceIdentity(sequence);
    var targetId = String(firstValue(payload || {}, ["targetId", "id"], ""));
    var target = payload && payload.target ? payload.target : null;
    var selected = subtitlePayloadRange(target);
    var targetSequenceKey;
    var i;
    if (!targetId && target) {
      targetId = String(target.id || "");
    }
    if (!selected) {
      selected = subtitlePayloadRange(payload || {});
    }
    if (!selected) {
      throw new Error("Subtitle range target was not provided. Refresh subtitle ranges and try again.");
    }
    targetSequenceKey = String(firstValue(selected, ["sequenceKey"], "") || "");
    if (targetSequenceKey && currentIdentity.sequenceKey && targetSequenceKey !== currentIdentity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh subtitle ranges and try again.");
    }
    selected = subtitleRangeObject(sequence, selected.mode, selected.modeLabel, selected.timelineStart, selected.timelineEnd, true, true);
    if (!selected.segments || !selected.segments.length) {
      throw new Error("The selected timeline range does not contain audio clips.");
    }
    return {
      target: selected
    };
  }

  function restoreSequenceInOut(sequence, previousIn, previousOut) {
    var start = sequencePointSeconds(previousIn, NaN);
    var end = sequencePointSeconds(previousOut, NaN);
    if (!isNaN(start) && sequence.setInPoint) {
      safeValue(function () {
        sequence.setInPoint(Math.max(0, start));
      }, null);
    }
    if (!isNaN(end) && end > start && sequence.setOutPoint) {
      safeValue(function () {
        sequence.setOutPoint(Math.max(0, end));
      }, null);
    }
  }

  function exportSubtitleTimelineAudio(payload) {
    var sequence = requireActiveSequence();
    var currentIdentity = sequenceIdentity(sequence);
    var target = payload && payload.target ? subtitlePayloadRange(payload.target) : subtitlePayloadRange(payload || {});
    var targetSequenceKey;
    var outputPath = String(firstValue(payload || {}, ["outputPath", "path"], "") || "");
    var presetPath = String(firstValue(payload || {}, ["presetPath", "preset"], "") || "");
    var previousIn;
    var previousOut;
    var result;
    var outputFile;
    if (!target) {
      throw new Error("Subtitle timeline export target was not provided. Refresh subtitle ranges and try again.");
    }
    targetSequenceKey = String(firstValue(target, ["sequenceKey"], "") || "");
    if (targetSequenceKey && currentIdentity.sequenceKey && targetSequenceKey !== currentIdentity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh subtitle ranges and try again.");
    }
    if (!outputPath) {
      throw new Error("Subtitle timeline export output path was not provided.");
    }
    if (!presetPath) {
      throw new Error("Subtitle timeline export preset was not found.");
    }
    if (!sequence.exportAsMediaDirect) {
      throw new Error("This Premiere Pro host does not support direct sequence audio export.");
    }
    previousIn = safeValue(function () { return sequence.getInPoint ? sequence.getInPoint() : sequence.inPoint; }, null);
    previousOut = safeValue(function () { return sequence.getOutPoint ? sequence.getOutPoint() : sequence.outPoint; }, null);
    try {
      if (sequence.setInPoint) {
        sequence.setInPoint(Math.max(0, target.timelineStart));
      }
      if (sequence.setOutPoint) {
        sequence.setOutPoint(Math.max(0, target.timelineEnd));
      }
      result = sequence.exportAsMediaDirect(outputPath, presetPath, 1);
    } finally {
      restoreSequenceInOut(sequence, previousIn, previousOut);
    }
    outputFile = new File(outputPath);
    if (!outputFile.exists) {
      throw new Error("Premiere timeline audio export did not create a WAV file: " + String(result));
    }
    return {
      path: outputFile.fsName,
      presetPath: presetPath,
      start: target.timelineStart,
      end: target.timelineEnd,
      duration: target.duration,
      method: "premiereTimelineExport",
      result: result
    };
  }

  function stringInArray(value, values) {
    var text = String(value || "");
    var i;
    for (i = 0; i < values.length; i += 1) {
      if (String(values[i] || "") === text) {
        return true;
      }
    }
    return false;
  }

  function targetIdsFromPayload(payload) {
    var source = payload && payload.targetIds ? payload.targetIds : [];
    var result = [];
    var i;
    if (!isArray(source)) {
      return result;
    }
    for (i = 0; i < source.length; i += 1) {
      result.push(String(source[i] || ""));
    }
    return result;
  }

  function requestFromTargetId(id) {
    var text = String(id || "");
    var match = text.match(/^a(\d+)-c(\d+)-s(-?\d+)-e(-?\d+)$/);
    var request = {
      id: text,
      audioTrackIndex: -1,
      clipIndex: -1,
      timelineStart: NaN,
      timelineEnd: NaN
    };
    if (match) {
      request.audioTrackIndex = Number(match[1]);
      request.clipIndex = Number(match[2]);
      request.timelineStart = Number(match[3]) / 1000;
      request.timelineEnd = Number(match[4]) / 1000;
    }
    return request;
  }

  function targetRequestFromObject(source) {
    var request = requestFromTargetId(source && source.id !== undefined ? source.id : "");
    if (!source) {
      return request;
    }
    request.audioTrackIndex = integerNumber(request.audioTrackIndex >= 0 ? request.audioTrackIndex : source.audioTrackIndex, -1, -1, 9999);
    request.clipIndex = integerNumber(request.clipIndex >= 0 ? request.clipIndex : source.clipIndex, -1, -1, 9999);
    request.timelineStart = numeric(source.timelineStart !== undefined ? source.timelineStart : source.start, request.timelineStart);
    request.timelineEnd = numeric(source.timelineEnd !== undefined ? source.timelineEnd : source.end, request.timelineEnd);
    request.nodeId = String(source.nodeId || "");
    request.clipName = String(source.clipName || "");
    request.fileName = String(source.fileName || "");
    request.mediaPath = String(source.mediaPath || "");
    return request;
  }

  function targetRequestsFromPayload(payload, ids) {
    var source = payload && payload.targets ? payload.targets : [];
    var requests = [];
    var i;
    if (isArray(source) && source.length) {
      for (i = 0; i < source.length; i += 1) {
        requests.push(targetRequestFromObject(source[i] || {}));
      }
      return requests;
    }
    for (i = 0; i < (ids || []).length; i += 1) {
      requests.push(requestFromTargetId(ids[i]));
    }
    return requests;
  }

  function timelineClose(left, right, tolerance) {
    if (isNaN(left) || isNaN(right)) {
      return false;
    }
    return Math.abs(Number(left) - Number(right)) <= numeric(tolerance, 0.25);
  }

  function timelineOverlaps(leftStart, leftEnd, rightStart, rightEnd, tolerance) {
    var pad = numeric(tolerance, 0.25);
    if (isNaN(leftStart) || isNaN(leftEnd) || isNaN(rightStart) || isNaN(rightEnd)) {
      return false;
    }
    return Number(leftEnd) >= Number(rightStart) - pad && Number(leftStart) <= Number(rightEnd) + pad;
  }

  function sameText(left, right) {
    return !!left && !!right && lowerText(left) === lowerText(right);
  }

  function targetMatchesRequest(target, request) {
    var requestTrackIndex;
    var requestClipIndex;
    var trackMatches;
    var timingMatches;
    if (!target || !request) {
      return false;
    }
    if (request.id && String(target.id || "") === String(request.id || "")) {
      return true;
    }
    if (request.nodeId && String(target.nodeId || "") === String(request.nodeId || "")) {
      return true;
    }
    requestTrackIndex = integerNumber(request.audioTrackIndex, -1, -1, 9999);
    requestClipIndex = integerNumber(request.clipIndex, -1, -1, 9999);
    trackMatches = requestTrackIndex < 0 || Number(target.audioTrackIndex) === requestTrackIndex;
    timingMatches = timelineClose(target.timelineStart, request.timelineStart, 0.35) &&
      timelineClose(target.timelineEnd, request.timelineEnd, 0.35);
    if (trackMatches && requestClipIndex >= 0 && Number(target.clipIndex) === requestClipIndex && (timingMatches || isNaN(request.timelineStart))) {
      return true;
    }
    if (trackMatches && timingMatches) {
      return true;
    }
    if (trackMatches && timelineOverlaps(target.timelineStart, target.timelineEnd, request.timelineStart, request.timelineEnd, 0.35)) {
      return sameText(target.clipName, request.clipName) ||
        sameText(target.fileName, request.fileName) ||
        sameText(target.mediaPath, request.mediaPath);
    }
    return false;
  }

  function resolveSilenceTargets(payload) {
    var options = payload && payload.options ? payload.options : payload || {};
    var sequence = requireActiveSequence();
    var ids = targetIdsFromPayload(payload || {});
    var allTargets = listAudioTargets(sequence, options.scope, true);
    var targets = primaryAudioTargets(allTargets);
    var resolved = [];
    var requests = targetRequestsFromPayload(payload || {}, ids);
    var seen = {};
    var fallbackIds;
    var i;
    var j;
    ensureSilencePayloadMatchesSequence(sequence, payload);
    if (!ids.length) {
      fallbackIds = defaultPrimaryTargetIds(targets, options.scope);
      ids = fallbackIds;
      requests = targetRequestsFromPayload({}, ids);
    }
    for (i = 0; i < requests.length; i += 1) {
      for (j = 0; j < targets.length; j += 1) {
        if (!seen[String(targets[j].id || "")] && targetMatchesRequest(targets[j], requests[i])) {
          resolved.push(targets[j]);
          seen[String(targets[j].id || "")] = true;
          break;
        }
      }
    }
    if (!resolved.length) {
      for (i = 0; i < targets.length; i += 1) {
        if (stringInArray(targets[i].id, ids)) {
          resolved.push(targets[i]);
        }
      }
    }
    if (!resolved.length) {
      if (targets.length) {
        resolved.push(targets[0]);
      }
    }
    if (!resolved.length) {
      throw new Error("Selected A1 audio clips were not found in the active sequence. Refresh the clip list and try again.");
    }
    return {
      targets: resolved,
      allAudioTargetCount: allTargets.length,
      secondaryAudioTargetCount: allTargets.length - targets.length
    };
  }

  function findAudioTarget(sequence, scope) {
    var targets = listAudioTargets(sequence, scope, true);
    var ids = defaultTargetIds(targets, scope);
    var i;
    for (i = 0; i < targets.length; i += 1) {
      if (targets[i].id === ids[0]) {
        return targets[i];
      }
    }
    throw new Error("No audio clip was found in the active sequence.");
  }

  function prepareSilenceRemoval(payload) {
    var options = payload || {};
    var sequence = requireActiveSequence();
    var target = findAudioTarget(sequence, options.scope);
    if (!target.mediaPath) {
      throw new Error("The target audio clip does not expose a local media path. Relink the media or select a file-backed audio clip.");
    }
    return {
      thresholdDb: clampNumber(options.thresholdDb, -35, -70, -10),
      minDuration: clampNumber(options.minDuration, 0.5, 0.05, 10),
      padding: clampNumber(options.padding, 0.3, 0, 3),
      ripple: booleanValue(options.ripple, true),
      target: target
    };
  }

  function sequenceFrameRate(sequence) {
    var fps = safeValue(function () {
      var settings = sequence.getSettings ? sequence.getSettings() : null;
      var frameRate = settings && settings.videoFrameRate ? settings.videoFrameRate : null;
      var seconds = timeSeconds(frameRate, NaN);
      if (seconds && !isNaN(seconds) && seconds > 0 && seconds < 1) {
        return 1 / seconds;
      }
      if (seconds && !isNaN(seconds) && seconds >= 1 && seconds < 240) {
        return seconds;
      }
      return NaN;
    }, NaN);
    var timebase;
    if (!isNaN(fps) && fps > 0) {
      return fps;
    }
    timebase = Number(safeValue(function () { return sequence.timebase; }, NaN));
    if (!isNaN(timebase) && timebase > 1000) {
      fps = TICKS_PER_SECOND / timebase;
    } else if (!isNaN(timebase) && timebase > 0 && timebase < 240) {
      fps = timebase;
    }
    if (!isNaN(fps) && fps > 0) {
      return fps;
    }
    return 30;
  }

  function sequenceFrameDurationSeconds(sequence) {
    var duration = safeValue(function () {
      var settings = sequence.getSettings ? sequence.getSettings() : null;
      var frameRate = settings && settings.videoFrameRate ? settings.videoFrameRate : null;
      return timeSeconds(frameRate, NaN);
    }, NaN);
    var timebase;
    var fps;
    if (!isNaN(duration) && duration > 0 && duration < 1) {
      return duration;
    }
    timebase = Number(safeValue(function () { return sequence.timebase; }, NaN));
    if (!isNaN(timebase) && timebase > 1000) {
      duration = timebase / TICKS_PER_SECOND;
      if (duration > 0 && duration < 1) {
        return duration;
      }
    }
    fps = sequenceFrameRate(sequence);
    return fps > 0 ? 1 / fps : 1 / 30;
  }

  function snapSecondsToFrame(sequence, seconds) {
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    if (!frameDuration || isNaN(frameDuration) || frameDuration <= 0) {
      return Math.max(0, seconds);
    }
    return Math.max(0, Math.round(seconds / frameDuration) * frameDuration);
  }

  function padTimePart(value) {
    value = Math.max(0, Math.floor(value));
    return value < 10 ? "0" + value : String(value);
  }

  function manualTimecode(sequence, seconds) {
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var nominalFps = Math.max(1, Math.round(1 / frameDuration));
    var wholeSeconds = Math.floor(seconds);
    var fraction = Math.max(0, seconds - wholeSeconds);
    var frame = Math.min(nominalFps - 1, Math.round(fraction / frameDuration));
    var second = wholeSeconds % 60;
    var totalMinutes = Math.floor(wholeSeconds / 60);
    var minute = totalMinutes % 60;
    var hour = Math.floor(totalMinutes / 60);
    return padTimePart(hour) + ":" + padTimePart(minute) + ":" + padTimePart(second) + ":" + padTimePart(frame);
  }

  function timecodeForSequence(sequence, seconds) {
    var formatted = safeValue(function () {
      var time = makeTime(seconds);
      var settings = sequence.getSettings ? sequence.getSettings() : null;
      if (time.getFormatted && settings && settings.videoFrameRate !== undefined && settings.videoDisplayFormat !== undefined) {
        return String(time.getFormatted(settings.videoFrameRate, settings.videoDisplayFormat) || "");
      }
      return "";
    }, "");
    return formatted || manualTimecode(sequence, seconds);
  }

  function razorTrack(track, timecode) {
    if (!track || !track.razor) {
      return false;
    }
    track.razor(timecode, true);
    return true;
  }

  function razorAllTracks(sequence, seconds) {
    var timecode = timecodeForSequence(sequence, seconds);
    var qeSequence;
    var count;
    var i;
    var hits = 0;
    safeValue(function () {
      if (app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    if (!qeSequence) {
      throw new Error("Premiere QE timeline API is not available for razor cuts.");
    }
    count = Number(safeValue(function () { return qeSequence.numVideoTracks; }, 0));
    for (i = 0; i < count; i += 1) {
      if (razorTrack(safeValue(function () { return qeSequence.getVideoTrackAt(i); }, null), timecode)) {
        hits += 1;
      }
    }
    count = Number(safeValue(function () { return qeSequence.numAudioTracks; }, 0));
    for (i = 0; i < count; i += 1) {
      if (razorTrack(safeValue(function () { return qeSequence.getAudioTrackAt(i); }, null), timecode)) {
        hits += 1;
      }
    }
    return hits;
  }

  function razorTargetTracks(sequence, range, seconds, targetMap) {
    var ids = rangeTargetIdSet(range);
    var hasIds = hasTargetIdSet(ids);
    var timecode;
    var qeSequence;
    var seenTracks = {};
    var hits = 0;
    var id;
    var target;
    var trackIndex;
    var videoTrackIndices;
    var videoTrackIndex;
    var v;
    if (!hasIds) {
      return razorAllTracks(sequence, seconds);
    }
    timecode = timecodeForSequence(sequence, seconds);
    safeValue(function () {
      if (app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    if (!qeSequence) {
      throw new Error("Premiere QE timeline API is not available for razor cuts.");
    }
    for (id in ids) {
      if (!ids.hasOwnProperty(id)) {
        continue;
      }
      target = targetMap && targetMap[id] ? targetMap[id] : null;
      if (!target) {
        continue;
      }
      if (Number(target.audioTrackIndex || 0) !== 0) {
        continue;
      }
      trackIndex = integerNumber(target.audioTrackIndex, 0, 0, 9999);
      if (!seenTracks["audio:" + trackIndex]) {
        seenTracks["audio:" + trackIndex] = true;
        if (razorTrack(safeValue(function () { return qeSequence.getAudioTrackAt(trackIndex); }, null), timecode)) {
          hits += 1;
        }
      }
      videoTrackIndices = targetLinkedVideoTrackIndices(sequence, target);
      for (v = 0; v < videoTrackIndices.length; v += 1) {
        videoTrackIndex = videoTrackIndices[v];
        if (seenTracks["video:" + videoTrackIndex]) {
          continue;
        }
        seenTracks["video:" + videoTrackIndex] = true;
        if (razorTrack(safeValue(function () { return qeSequence.getVideoTrackAt(videoTrackIndex); }, null), timecode)) {
          hits += 1;
        }
      }
    }
    if (!hits) {
      throw new Error("Target audio track was not found for razor cuts.");
    }
    return hits;
  }

  function addTrackItem(result, seen, item) {
    var key = item.mediaType + ":" + item.trackIndex + ":" + item.clipIndex + ":" + Math.round(item.start * 1000) + ":" + Math.round(item.end * 1000);
    if (seen && seen[key]) {
      return;
    }
    if (seen) {
      seen[key] = true;
    }
    result.push(item);
  }

  function collectTrackItemsFromTrack(track, mediaType, trackIndex, start, end, mode, result, seen) {
    var tolerance = 0.04;
    var clips = safeValue(function () { return track.clips; }, null);
    var clipCount = collectionCount(clips);
    var clip;
    var clipStart;
    var clipEnd;
    var include;
    var j;
    for (j = 0; j < clipCount; j += 1) {
      clip = itemAt(clips, j);
      if (!clip) {
        continue;
      }
      clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
      clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
      if (isNaN(clipStart) || isNaN(clipEnd)) {
        continue;
      }
      include = mode === "after"
        ? clipStart >= end - tolerance
        : clipStart >= start - tolerance && clipEnd <= end + tolerance && clipEnd > start + tolerance;
      if (include) {
        addTrackItem(result, seen, {
          mediaType: mediaType,
          trackIndex: trackIndex,
          clipIndex: j,
          clip: clip,
          name: safeValue(function () { return String(clip.name || ""); }, ""),
          start: clipStart,
          end: clipEnd
        });
      }
    }
  }

  function collectTrackItemsFromGroup(tracks, mediaType, start, end, mode, result) {
    var trackCount = collectionCount(tracks);
    var track;
    var i;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      collectTrackItemsFromTrack(track, mediaType, i, start, end, mode, result, null);
    }
  }

  function collectTrackItems(sequence, start, end, mode) {
    var result = [];
    collectTrackItemsFromGroup(safeValue(function () { return sequence.videoTracks; }, null), "video", start, end, mode, result);
    collectTrackItemsFromGroup(safeValue(function () { return sequence.audioTracks; }, null), "audio", start, end, mode, result);
    return result;
  }

  function rangeTargetIdSet(range) {
    var set = {};
    var ids = range && range.targetIds ? range.targetIds : [];
    var i;
    if (range && range.targetId) {
      set[String(range.targetId)] = true;
    }
    for (i = 0; i < ids.length; i += 1) {
      if (ids[i]) {
        set[String(ids[i])] = true;
      }
    }
    return set;
  }

  function hasTargetIdSet(set) {
    var key;
    for (key in set) {
      if (set.hasOwnProperty(key)) {
        return true;
      }
    }
    return false;
  }

  function targetMapFromPayload(payload) {
    var targets = payload && payload.targets ? payload.targets : [];
    var map = {};
    var target;
    var i;
    if (!isArray(targets)) {
      return map;
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i] || {};
      if (target.id) {
        map[String(target.id)] = target;
      }
    }
    return map;
  }

  function targetLinkedVideoTrackIndices(sequence, target) {
    var source = target && target.linkedVideoTrackIndices ? target.linkedVideoTrackIndices : [];
    var result = [];
    var seen = {};
    var index;
    var i;
    if (isArray(source)) {
      for (i = 0; i < source.length; i += 1) {
        index = integerNumber(source[i], -1, -1, 9999);
        if (index >= 0 && !seen[String(index)]) {
          seen[String(index)] = true;
          result.push(index);
        }
      }
    }
    if (!result.length && target) {
      result = linkedVideoTrackIndicesForAudioTarget(sequence, target);
    }
    return result;
  }

  function silenceSequenceKeyFromPayload(payload) {
    var source = payload || {};
    var targets = source.targets || [];
    var target = source.target || null;
    var options = source.options || {};
    var key = String(firstValue(source, ["sequenceKey"], "") || firstValue(options, ["sequenceKey"], "") || "");
    var i;
    if (key) {
      return key;
    }
    if (isArray(targets)) {
      for (i = 0; i < targets.length; i += 1) {
        key = String(firstValue(targets[i] || {}, ["sequenceKey"], "") || "");
        if (key) {
          return key;
        }
      }
    }
    key = String(firstValue(target || {}, ["sequenceKey"], "") || "");
    return key;
  }

  function ensureSilencePayloadMatchesSequence(sequence, payload) {
    var currentIdentity = sequenceIdentity(sequence);
    var expectedKey = silenceSequenceKeyFromPayload(payload || {});
    if (expectedKey && currentIdentity.sequenceKey && expectedKey !== currentIdentity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh silence clips and scan again.");
    }
  }

  function collectTargetTrackItems(sequence, range, start, end, mode, targetMap) {
    var ids = rangeTargetIdSet(range);
    var hasIds = hasTargetIdSet(ids);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var result = [];
    var seen = {};
    var id;
    var target;
    var trackIndex;
    var track;
    var videoTrackIndices;
    var videoTrackIndex;
    var v;
    if (!hasIds) {
      return collectTrackItems(sequence, start, end, mode);
    }
    for (id in ids) {
      if (!ids.hasOwnProperty(id)) {
        continue;
      }
      target = targetMap && targetMap[id] ? targetMap[id] : null;
      if (!target) {
        continue;
      }
      if (Number(target.audioTrackIndex || 0) !== 0) {
        continue;
      }
      trackIndex = integerNumber(target.audioTrackIndex, 0, 0, 9999);
      track = itemAt(audioTracks, trackIndex);
      if (track) {
        collectTrackItemsFromTrack(track, "audio", trackIndex, start, end, mode, result, seen);
      }
      videoTrackIndices = targetLinkedVideoTrackIndices(sequence, target);
      for (v = 0; v < videoTrackIndices.length; v += 1) {
        videoTrackIndex = videoTrackIndices[v];
        track = itemAt(videoTracks, videoTrackIndex);
        if (track) {
          collectTrackItemsFromTrack(track, "video", videoTrackIndex, start, end, mode, result, seen);
        }
      }
    }
    return result;
  }

  function silenceRangeIntersectsTarget(range, target, start, end, tolerance) {
    var targetStart = numeric(target && target.timelineStart, NaN);
    var targetEnd = numeric(target && target.timelineEnd, NaN);
    var pad = Math.max(0.02, numeric(tolerance, 0.08));
    if (isNaN(targetStart) || isNaN(targetEnd) || targetEnd <= targetStart) {
      return false;
    }
    return start >= targetStart - pad &&
      end <= targetEnd + pad &&
      end > targetStart + pad &&
      start < targetEnd - pad;
  }

  function ensureSilenceRangeCanDelete(range, targetMap, start, end, frameDuration) {
    var ids = rangeTargetIdSet(range);
    var tolerance = Math.max(0.08, numeric(frameDuration, 0.04) * 2);
    var id;
    var target;
    if (!hasTargetIdSet(ids)) {
      throw new Error("Silence range is missing the scanned target clip identity.");
    }
    for (id in ids) {
      if (!ids.hasOwnProperty(id)) {
        continue;
      }
      target = targetMap && targetMap[id] ? targetMap[id] : null;
      if (silenceRangeIntersectsTarget(range, target, start, end, tolerance)) {
        return true;
      }
    }
    throw new Error("Silence range " + start + "-" + end + " does not overlap the scanned target clip. Refresh silence clips and scan again.");
  }

  function removeItems(items, stats, ripple) {
    var i;
    var item;
    var removed = 0;
    for (i = items.length - 1; i >= 0; i -= 1) {
      item = items[i];
      try {
        if (item.clip && item.clip.remove) {
          item.clip.remove(ripple ? 1 : 0, 1);
          stats.clipsTouched += 1;
          removed += 1;
        }
      } catch (error) {
        if (stats.errors.length < 12) {
          stats.errors.push(item.mediaType + " " + (item.trackIndex + 1) + "/" + (item.clipIndex + 1) + ": " + String(error));
        }
      }
    }
    return removed;
  }

  function silencePayloadRangeCount(payload) {
    var source = payload && payload.ranges ? payload.ranges : [];
    return isArray(source) ? source.length : 0;
  }

  function normalizeSilenceRanges(payload, maxRanges) {
    var source = payload && payload.ranges ? payload.ranges : [];
    var ranges = [];
    var item;
    var start;
    var end;
    var i;
    for (i = 0; i < source.length; i += 1) {
      item = source[i] || {};
      start = numeric(item.timelineStart !== undefined ? item.timelineStart : item.start, NaN);
      end = numeric(item.timelineEnd !== undefined ? item.timelineEnd : item.end, NaN);
      if (!isNaN(start) && !isNaN(end) && end > start) {
        ranges.push({
          start: start,
          end: end,
          id: item.id !== undefined ? String(item.id) : "",
          sourceClip: item.sourceClip !== undefined ? String(item.sourceClip) : "",
          targetId: item.targetId !== undefined ? String(item.targetId) : "",
          touchesTimelineStart: !!item.touchesTimelineStart,
          touchesTimelineEnd: !!item.touchesTimelineEnd
        });
      }
    }
    ranges.sort(function (a, b) { return b.start - a.start; });
    if (ranges.length > maxRanges) {
      ranges = ranges.slice(0, maxRanges);
    }
    return ranges;
  }

  function applySilenceRanges(payload) {
    var sequence = requireActiveSequence();
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var options = payload && payload.options ? payload.options : payload || {};
    var maxRanges = integerNumber(options.maxRanges, 5000, 1, 10000);
    if (silencePayloadRangeCount(payload || {}) > maxRanges) {
      throw new Error("Too many silence ranges to remove safely (" + silencePayloadRangeCount(payload || {}) + "/" + maxRanges + "). Increase minimum silence length or lower the dB threshold and scan again.");
    }
    var ranges = normalizeSilenceRanges(payload || {}, maxRanges);
    var ripple = booleanValue(options.ripple, true);
    var stats = {
      thresholdDb: clampNumber(options.thresholdDb, -35, -70, -10),
      minDuration: clampNumber(options.minDuration, 0.5, 0.05, 10),
      padding: clampNumber(options.padding, 0.3, 0, 3),
      detectedRanges: numeric(payload && payload.detectedRanges, ranges.length),
      removedRanges: 0,
      removedDuration: 0,
      clipsTouched: 0,
      layersTouched: 0,
      shiftedClips: 0,
      gapFixes: 0,
      processingOrder: "back-to-front",
      sourceClip: payload && payload.targets && payload.targets.length
        ? String(payload.targets.length) + " clips"
        : (payload && payload.target ? String(payload.target.clipName || "") : ""),
      mediaPath: payload && payload.target ? String(payload.target.mediaPath || "") : "",
      keptRanges: numeric(payload && payload.keptRanges, 0),
      truncated: !!(payload && payload.truncated),
      errors: []
    };
    var targetMap = targetMapFromPayload(payload || {});
    var i;
    var range;
    var duration;
    var items;
    var start;
    var end;
    var removedItems;
    var endCutFailed;
    var startCutSkipped;
    if (!ranges.length) {
      return stats;
    }
    ensureSilencePayloadMatchesSequence(sequence, payload);
    for (i = 0; i < ranges.length; i += 1) {
      range = ranges[i];
      start = snapSecondsToFrame(sequence, range.start);
      end = snapSecondsToFrame(sequence, range.end);
      duration = end - start;
      if (duration <= 0) {
        continue;
      }
      try {
        ensureSilenceRangeCanDelete(range, targetMap, start, end, frameDuration);
      } catch (rangeError) {
        stats.errors.push(String(rangeError));
        continue;
      }
      endCutFailed = false;
      startCutSkipped = false;
      try {
        try {
          razorTargetTracks(sequence, range, end, targetMap);
        } catch (endRazorError) {
          endCutFailed = true;
          if (!range.touchesTimelineEnd) {
            throw endRazorError;
          }
          if (stats.errors.length < 12) {
            stats.errors.push("tail end razor skipped " + end + ": " + String(endRazorError));
          }
        }
        if (!range.touchesTimelineStart && start > 0.001) {
          razorTargetTracks(sequence, range, start, targetMap);
        } else {
          startCutSkipped = true;
        }
      } catch (razorError) {
        stats.errors.push("razor " + start + "-" + end + ": " + String(razorError));
        continue;
      }
      items = collectTargetTrackItems(sequence, range, start, end, "inside", targetMap);
      if (!items.length && startCutSkipped) {
        items = collectTargetTrackItems(sequence, range, start - 0.25, end, "inside", targetMap);
      }
      if (!items.length && range.touchesTimelineEnd && endCutFailed) {
        items = collectTargetTrackItems(sequence, range, start, end + 0.25, "inside", targetMap);
      }
      if (!items.length) {
        stats.errors.push("No timeline items found inside " + start + "-" + end + ".");
        continue;
      }
      removedItems = removeItems(items, stats, ripple);
      if (!removedItems) {
        continue;
      }
      if (ripple) {
        stats.gapFixes += 1;
      }
      stats.removedRanges += 1;
      stats.removedDuration += duration;
    }
    stats.layersTouched = stats.clipsTouched;
    stats.removedDuration = Math.round(stats.removedDuration * 1000) / 1000;
    return stats;
  }

  function premiereUndoCommandId() {
    var labels = ["실행 취소", "실행취소", "되돌리기", "undo"];
    var commandId;
    var i;
    commandId = safeValue(function () {
      return app && app.findMenuCommandId ? app.findMenuCommandId("Undo") : 0;
    }, 0);
    if (commandId) {
      return commandId;
    }
    for (i = 0; i < labels.length; i += 1) {
      commandId = safeValue(function () {
        return app && app.findMenuCommandId ? app.findMenuCommandId(labels[i]) : 0;
      }, 0);
      if (commandId) {
        return commandId;
      }
    }
    return 0;
  }

  function qeUndoLastAction(payload) {
    safeValue(function () {
      if (app && app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    if (!qe || !qe.executeCommand) {
      throw new Error("Premiere QE undo command is not available.");
    }
    qe.executeCommand("Undo");
    return {
      undone: true,
      method: "qe",
      label: payload && payload.label ? String(payload.label) : "undo"
    };
  }

  function undoLastAction(payload) {
    var errors = [];
    var commandId = premiereUndoCommandId();
    if (commandId && app && app.executeCommand) {
      try {
        app.executeCommand(commandId);
        return {
          undone: true,
          method: "menu",
          label: payload && payload.label ? String(payload.label) : "undo"
        };
      } catch (menuError) {
        errors.push("menu: " + String(menuError));
      }
    }
    if (app && app.project && app.project.undo) {
      try {
        app.project.undo();
        return {
          undone: true,
          method: "project",
          label: payload && payload.label ? String(payload.label) : "undo"
        };
      } catch (projectError) {
        errors.push("project: " + String(projectError));
      }
    }
    try {
      return qeUndoLastAction(payload);
    } catch (qeError) {
      errors.push("qe: " + String(qeError));
    }
    throw new Error("Premiere undo command is not available: " + errors.join(" / "));
  }

  function requireActiveSequence() {
    var project = activeProject();
    var sequence = activeSequence(project);
    if (!project) {
      throw new Error("Premiere Pro ?袁⑥쨮??븍뱜揶쎛 ??????? ??녿뮸??덈뼄.");
    }
    if (!sequence) {
      throw new Error("??뽮쉐 ??쀂???? ??곷뮸??덈뼄.");
    }
    return sequence;
  }

  function mediaTypeFromAction(action, fallback) {
    var value = lowerText(firstValue(action, ["mediaType", "trackType", "kind"], fallback || "audio"));
    if (value === "v" || value === "video" || value === "videotrack" || value === "videotracks") {
      return "video";
    }
    return "audio";
  }

  function trackGroup(sequence, mediaType) {
    return mediaType === "video"
      ? safeValue(function () { return sequence.videoTracks; }, null)
      : safeValue(function () { return sequence.audioTracks; }, null);
  }

  function trackIndexFromAction(action, mediaType) {
    var raw = firstValue(action, mediaType === "video"
      ? ["trackIndex", "videoTrackIndex", "track"]
      : ["trackIndex", "audioTrackIndex", "track"], 0);
    var text = lowerText(raw);
    if (/^[av]\d+$/.test(text)) {
      return Math.max(0, Number(text.slice(1)) - 1);
    }
    return integerNumber(raw, 0, 0, 999);
  }

  function trackByAction(sequence, action, fallbackMediaType) {
    var mediaType = mediaTypeFromAction(action, fallbackMediaType);
    var tracks = trackGroup(sequence, mediaType);
    var trackIndex = trackIndexFromAction(action, mediaType);
    var track = itemAt(tracks, trackIndex);
    if (!track) {
      throw new Error(mediaType + " track not found: " + trackIndex);
    }
    return { mediaType: mediaType, index: trackIndex, track: track };
  }

  function clipByAction(sequence, action) {
    var trackInfo = trackByAction(sequence, action, "video");
    var clips = safeValue(function () { return trackInfo.track.clips; }, null);
    var clipIndex = integerNumber(firstValue(action, ["clipIndex", "clip"], 0), 0, 0, 9999);
    var clip = itemAt(clips, clipIndex);
    if (!clip) {
      throw new Error(trackInfo.mediaType + " clip not found: " + trackInfo.index + "/" + clipIndex);
    }
    return {
      mediaType: trackInfo.mediaType,
      trackIndex: trackInfo.index,
      clipIndex: clipIndex,
      clip: clip
    };
  }

  function timeFromSeconds(seconds) {
    var time = new Time();
    time.seconds = numeric(seconds, 0);
    return time;
  }

  function actionTimeSeconds(action, fallbackToPlayer) {
    var raw = firstValue(action, ["time", "start", "seconds", "at"], null);
    var sequence;
    var player;
    if (raw !== null) {
      return Math.max(0, numeric(raw, 0));
    }
    if (fallbackToPlayer) {
      sequence = requireActiveSequence();
      player = safeValue(function () { return sequence.getPlayerPosition(); }, null);
      if (player && player.seconds !== undefined) {
        return Math.max(0, Number(player.seconds));
      }
    }
    return 0;
  }

  function actionTime(action, fallbackToPlayer) {
    return timeFromSeconds(actionTimeSeconds(action, fallbackToPlayer));
  }

  function insertionBin() {
    return safeValue(function () {
      return app.project.getInsertionBin ? app.project.getInsertionBin() : app.project.rootItem;
    }, app.project.rootItem);
  }

  function childCount(item) {
    return collectionCount(projectItemChildren(item));
  }

  function childAt(item, index) {
    return itemAt(projectItemChildren(item), index);
  }

  function collectProjectItemsFlat(item, result, limit) {
    var count = childCount(item);
    var child;
    var i;
    if (!item || result.length >= limit) {
      return;
    }
    for (i = 0; i < count && result.length < limit; i += 1) {
      child = childAt(item, i);
      if (child) {
        result.push(child);
        collectProjectItemsFlat(child, result, limit);
      }
    }
  }

  function allProjectItems(limit) {
    var result = [];
    var project = activeProject();
    var root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    collectProjectItemsFlat(root, result, limit || 2000);
    return result;
  }

  function projectItemMatches(item, key, exact) {
    var name = lowerText(safeValue(function () { return item.name; }, ""));
    var treePath = lowerText(safeValue(function () { return item.treePath; }, ""));
    var mediaPath = lowerText(safeValue(function () { return item.getMediaPath ? item.getMediaPath() : ""; }, ""));
    if (!key) {
      return false;
    }
    if (exact) {
      return name === key || treePath === key || mediaPath === key;
    }
    return name.indexOf(key) >= 0 || treePath.indexOf(key) >= 0 || mediaPath.indexOf(key) >= 0;
  }

  function projectItemByRef(action) {
    var items = allProjectItems(3000);
    var indexRaw = firstValue(action, ["projectItemIndex", "itemIndex"], null);
    var key = lowerText(firstValue(action, ["projectItemName", "itemName", "name", "projectItemPath", "path"], ""));
    var i;
    if (indexRaw !== null) {
      i = integerNumber(indexRaw, -1, -1, 999999);
      if (i >= 0 && i < items.length) {
        return items[i];
      }
    }
    if (key) {
      for (i = 0; i < items.length; i += 1) {
        if (projectItemMatches(items[i], key, true)) {
          return items[i];
        }
      }
      for (i = 0; i < items.length; i += 1) {
        if (projectItemMatches(items[i], key, false)) {
          return items[i];
        }
      }
    }
    if (booleanValue(action.useFirstProjectItem, false) && items.length) {
      return items[0];
    }
    return null;
  }

  function pathsFromAction(action) {
    var value = firstValue(action, ["paths", "files", "filePaths"], null);
    var result = [];
    var i;
    if (isArray(value)) {
      for (i = 0; i < value.length; i += 1) {
        if (value[i] !== undefined && value[i] !== null && String(value[i])) {
          result.push(String(value[i]));
        }
      }
    } else {
      value = firstValue(action, ["path", "file", "filePath"], null);
      if (value !== null) {
        result.push(String(value));
      }
    }
    return result;
  }

  function normalizeMediaPath(path) {
    return String(path || "").replace(/\\/g, "/").toLowerCase();
  }

  function projectItemMediaPath(item) {
    var path = safeValue(function () {
      return item && item.getMediaPath ? String(item.getMediaPath() || "") : "";
    }, "");
    if (path) {
      return path;
    }
    return safeValue(function () {
      return item && item.getMediaPath ? String(item.getMediaPath(0) || "") : "";
    }, "");
  }

  function projectItemByMediaPath(path) {
    var key = normalizeMediaPath(path);
    var items = allProjectItems(5000);
    var i;
    var itemPath;
    if (!key) {
      return null;
    }
    for (i = 0; i < items.length; i += 1) {
      itemPath = normalizeMediaPath(projectItemMediaPath(items[i]));
      if (itemPath && itemPath === key) {
        return items[i];
      }
    }
    return null;
  }

  function projectItemType(item) {
    return safeValue(function () {
      return item && item.type !== undefined ? Number(item.type) : null;
    }, null);
  }

  function projectItemIsBin(item) {
    var type = projectItemType(item);
    if (type === 2 || type === 3) {
      return true;
    }
    return !!safeValue(function () {
      return item && item.children && item.createBin && !projectItemMediaPath(item);
    }, false);
  }

  function projectItemIsSequence(item) {
    return !!safeValue(function () {
      return item && item.isSequence ? item.isSequence() : false;
    }, false);
  }

  function extensionFromPath(path) {
    var name = fileNameFromPath(path);
    var index = name.lastIndexOf(".");
    if (index < 0 || index === name.length - 1) {
      return "";
    }
    return lowerText(name.substr(index + 1));
  }

  function projectItemExtension(item) {
    return extensionFromPath(projectItemMediaPath(item)) || extensionFromPath(safeValue(function () { return String(item.name || ""); }, ""));
  }

  function pathParentName(path) {
    var parts = String(path || "").replace(/\\/g, "/").split("/");
    if (parts.length < 2) {
      return "";
    }
    return trimText(parts[parts.length - 2] || "");
  }

  function projectItemMediaKind(item) {
    var ext = projectItemExtension(item);
    if (projectItemIsSequence(item)) {
      return "sequence";
    }
    if (ext === "mp4" || ext === "mov" || ext === "m4v" || ext === "avi" || ext === "mxf" || ext === "mkv" || ext === "webm" || ext === "mpg" || ext === "mpeg" || ext === "wmv") {
      return "video";
    }
    if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "gif" || ext === "webp" || ext === "tif" || ext === "tiff" || ext === "bmp" || ext === "psd" || ext === "ai" || ext === "eps" || ext === "svg") {
      return "image";
    }
    if (ext === "wav" || ext === "mp3" || ext === "aif" || ext === "aiff" || ext === "m4a" || ext === "aac" || ext === "flac" || ext === "ogg" || ext === "oga" || ext === "wma") {
      return "audio";
    }
    if (ext === "mogrt" || ext === "prproj" || ext === "aep" || ext === "aepx" || ext === "srt" || ext === "vtt") {
      return "project";
    }
    return "other";
  }

  function projectItemKindBinName(kind) {
    if (kind === "video") {
      return "Video";
    }
    if (kind === "image") {
      return "Images";
    }
    if (kind === "audio") {
      return "Audio";
    }
    if (kind === "sequence") {
      return "Sequences";
    }
    if (kind === "project") {
      return "Project Files";
    }
    return "Other";
  }

  function safeBinName(value, fallback) {
    var text = trimText(value || fallback || "Other");
    text = text.replace(/[\x00-\x1F\\\/:\*\?"<>\|]+/g, "_").replace(/\s+/g, " ");
    text = trimText(text);
    if (!text) {
      text = fallback || "Other";
    }
    if (text.length > 80) {
      text = trimText(text.substr(0, 80));
    }
    return text || "Other";
  }

  function organizeGroupName(item, groupBy) {
    var mode = lowerText(groupBy || "sourceFolder");
    var ext;
    var folderName;
    var kind = projectItemMediaKind(item);
    if (mode === "mediatype" || mode === "type") {
      return projectItemKindBinName(kind);
    }
    if (mode === "extension" || mode === "ext") {
      ext = projectItemExtension(item);
      if (projectItemIsSequence(item)) {
        return "Sequences";
      }
      return ext ? ext.toUpperCase() : "No Extension";
    }
    if (projectItemIsSequence(item)) {
      return "Sequences";
    }
    folderName = pathParentName(projectItemMediaPath(item));
    if (folderName) {
      return folderName;
    }
    return projectItemKindBinName(kind);
  }

  function findChildBin(parent, name) {
    var key = lowerText(name);
    var count = childCount(parent);
    var child;
    var i;
    for (i = 0; i < count; i += 1) {
      child = childAt(parent, i);
      if (child && projectItemIsBin(child) && lowerText(safeValue(function () { return String(child.name || ""); }, "")) === key) {
        return child;
      }
    }
    return null;
  }

  function ensureChildBin(parent, name) {
    var safeName = safeBinName(name, "Other");
    var existing = findChildBin(parent, safeName);
    var created;
    if (existing) {
      return { bin: existing, created: false, name: safeName };
    }
    if (!parent || !parent.createBin) {
      throw new Error("Target project item cannot create bins.");
    }
    created = safeValue(function () {
      return parent.createBin(safeName);
    }, null);
    if (created && created !== 0) {
      return { bin: created, created: true, name: safeName };
    }
    existing = findChildBin(parent, safeName);
    if (existing) {
      return { bin: existing, created: true, name: safeName };
    }
    throw new Error("Could not create project bin: " + safeName);
  }

  function selectedProjectPanelItems() {
    var viewIDs = safeValue(function () { return app.getProjectViewIDs ? app.getProjectViewIDs() : null; }, null);
    var selection = viewIDs && viewIDs.length ? safeValue(function () { return app.getProjectViewSelection(viewIDs[0]); }, null) : null;
    var result = [];
    var i;
    if (!selection || !selection.length) {
      return result;
    }
    for (i = 0; i < selection.length; i += 1) {
      if (selection[i]) {
        result.push(selection[i]);
      }
    }
    return result;
  }

  function projectItemsForOrganize(action, limit) {
    var scope = lowerText(firstValue(action || {}, ["scope"], "all"));
    var selected = scope === "selected" || scope === "selection" ? selectedProjectPanelItems() : [];
    if (scope === "selected" || scope === "selection") {
      return selected;
    }
    return allProjectItems(limit || 5000);
  }

  function organizeProjectLibrary(action) {
    var project = activeProject();
    var root;
    var rootBinName;
    var targetRoot;
    var rootInfo = null;
    var items;
    var dryRun = booleanValue(firstValue(action || {}, ["dryRun", "preview"], false), false);
    var includeSequences = booleanValue(firstValue(action || {}, ["includeSequences"], true), true);
    var limit = integerNumber(firstValue(action || {}, ["limit", "maxItems"], 5000), 5000, 1, 20000);
    var groupBy = lowerText(firstValue(action || {}, ["groupBy", "basis"], "sourceFolder"));
    var canonicalGroupBy = "sourceFolder";
    var groups = {};
    var groupList = [];
    var errors = [];
    var item;
    var groupName;
    var safeName;
    var group;
    var binInfo;
    var moveResult;
    var i;
    var result = {
      type: "organizeProjectLibrary",
      groupBy: canonicalGroupBy,
      rootBinName: "",
      scanned: 0,
      organized: 0,
      skipped: 0,
      failed: 0,
      binsCreated: 0,
      binsReused: 0,
      dryRun: dryRun,
      groups: groupList,
      errors: errors
    };
    if (!project) {
      throw new Error("Premiere Pro project is not open.");
    }
    root = safeValue(function () { return project.rootItem; }, null);
    if (!root) {
      throw new Error("Project root item is unavailable.");
    }
    if (groupBy === "mediatype" || groupBy === "type") {
      canonicalGroupBy = "mediaType";
    } else if (groupBy === "extension" || groupBy === "ext") {
      canonicalGroupBy = "extension";
    } else if (groupBy !== "sourcefolder") {
      groupBy = "sourceFolder";
    }
    result.groupBy = canonicalGroupBy;
    rootBinName = trimText(firstValue(action || {}, ["rootBinName", "containerBinName", "parentBinName"], ""));
    targetRoot = root;
    if (rootBinName) {
      result.rootBinName = safeBinName(rootBinName, "Organized Library");
      if (!dryRun) {
        rootInfo = ensureChildBin(root, rootBinName);
        targetRoot = rootInfo.bin;
        result.rootBinName = rootInfo.name;
        if (rootInfo.created) {
          result.binsCreated += 1;
        } else {
          result.binsReused += 1;
        }
      }
    }
    items = projectItemsForOrganize(action || {}, limit);
    result.scanned = items.length;
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      if (!item || projectItemIsBin(item)) {
        result.skipped += 1;
        continue;
      }
      if (!includeSequences && projectItemIsSequence(item)) {
        result.skipped += 1;
        continue;
      }
      groupName = organizeGroupName(item, groupBy);
      safeName = safeBinName(groupName, "Other");
      group = groups[safeName.toLowerCase()];
      try {
        if (!group) {
          group = {
            name: safeName,
            binName: safeName,
            count: 0,
            moved: 0,
            created: false,
            reused: false
          };
          if (!dryRun) {
            binInfo = ensureChildBin(targetRoot, safeName);
            group.bin = binInfo.bin;
            group.created = !!binInfo.created;
            group.reused = !binInfo.created;
            if (binInfo.created) {
              result.binsCreated += 1;
            } else {
              result.binsReused += 1;
            }
          }
          groups[safeName.toLowerCase()] = group;
          groupList.push(group);
        }
        group.count += 1;
        if (!dryRun) {
          if (!item.moveBin) {
            throw new Error("ProjectItem does not support moveBin().");
          }
          moveResult = item.moveBin(group.bin);
          if (moveResult === false) {
            throw new Error("moveBin() returned false.");
          }
        }
        group.moved += 1;
        result.organized += 1;
      } catch (moveError) {
        result.failed += 1;
        errors.push({
          name: safeValue(function () { return String(item.name || ""); }, ""),
          targetBin: safeName,
          error: String(moveError)
        });
      }
    }
    for (i = 0; i < groupList.length; i += 1) {
      delete groupList[i].bin;
    }
    return result;
  }

  function importPaths(paths, importAsStills) {
    var project = activeProject();
    var bin = insertionBin();
    var before = childCount(bin);
    var imported = [];
    var suppressWarnings = true;
    var okImport;
    var after;
    var i;
    if (!project) {
      throw new Error("Premiere Pro ?袁⑥쨮??븍뱜揶쎛 ??????? ??녿뮸??덈뼄.");
    }
    if (!paths || !paths.length) {
      throw new Error("Import action requires at least one file path.");
    }
    okImport = project.importFiles(paths, suppressWarnings, bin, !!importAsStills);
    after = childCount(bin);
    for (i = before; i < after; i += 1) {
      imported.push(childAt(bin, i));
    }
    return { ok: okImport, bin: bin, items: imported, before: before, after: after };
  }

  function importOrFindPath(path, importAsStills) {
    var existing = projectItemByMediaPath(path);
    var imported;
    if (existing) {
      return {
        item: existing,
        reused: true,
        imported: false,
        bin: insertionBin(),
        ok: true
      };
    }
    imported = importPaths([path], importAsStills);
    if (!imported.ok) {
      throw new Error("Premiere Pro揶쎛 ???뵬??揶쎛?紐꾩궎筌왖 筌륁궢六??щ빍?? " + path);
    }
    if (imported.items.length) {
      return {
        item: imported.items[imported.items.length - 1],
        reused: false,
        imported: true,
        bin: imported.bin,
        ok: true
      };
    }
    existing = projectItemByMediaPath(path);
    if (existing) {
      return {
        item: existing,
        reused: true,
        imported: true,
        bin: imported.bin,
        ok: true
      };
    }
    throw new Error("揶쎛?紐꾩궔 ?袁⑥쨮??븍뱜 ?袁⑹뵠??뽰뱽 筌≪뼚? 筌륁궢六??щ빍?? " + path);
  }

  function importPathDirect(path, importAsStills) {
    var existing = projectItemByMediaPathInInsertionBin(path);
    var imported;
    if (existing) {
      return {
        item: existing,
        reused: true,
        imported: false,
        bin: insertionBin(),
        ok: true
      };
    }
    imported = importPaths([path], importAsStills);
    if (!imported.ok) {
      throw new Error("Premiere Pro could not import file: " + path);
    }
    if (!imported.items.length) {
      throw new Error("Premiere Pro imported the file but did not return a project item: " + path);
    }
    return {
      item: imported.items[imported.items.length - 1],
      reused: false,
      imported: true,
      bin: imported.bin,
      ok: true
    };
  }

  function targetLibraryBin(payload) {
    var targetBinName = trimText(firstValue(payload || {}, ["targetBinName", "projectBinName"], ""));
    var project;
    var root;
    var binInfo;
    if (!targetBinName && trimText(payload && payload.provider ? payload.provider : "")) {
      targetBinName = MEDIA_BIN_NAME;
    }
    if (!targetBinName) {
      return {
        bin: insertionBin(),
        name: safeValue(function () { return String(insertionBin().name || ""); }, ""),
        targeted: false
      };
    }
    project = activeProject();
    root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    if (!root) {
      throw new Error("Project root item is unavailable.");
    }
    binInfo = ensureChildBin(root, targetBinName);
    return {
      bin: binInfo.bin,
      name: binInfo.name,
      targeted: true
    };
  }

  function importLibraryItem(payload) {
    var project = activeProject();
    var target;
    var existing;
    var before;
    var after;
    var okImport;
    var item = null;
    var moveResult;
    if (!project) {
      throw new Error("Premiere Pro project is not open.");
    }
    payload = payload || {};
    existing = projectItemByMediaPath(payload.path);
    target = targetLibraryBin(payload || {});
    if (existing) {
      if (target.targeted && existing.moveBin) {
        moveResult = existing.moveBin(target.bin);
        if (moveResult === false) {
          throw new Error("Project item moveBin() returned false.");
        }
      }
      return { item: existing, reused: true, imported: false, bin: target.bin, binName: target.name };
    }
    before = childCount(target.bin);
    okImport = project.importFiles([String(payload.path)], true, target.bin, booleanValue(payload.importAsStills, false));
    if (!okImport) {
      throw new Error("Premiere Pro could not import file: " + payload.path);
    }
    after = childCount(target.bin);
    if (after > before) {
      item = childAt(target.bin, after - 1);
    }
    if (!item) {
      item = projectItemByMediaPath(payload.path);
    }
    if (!item) {
      throw new Error("Premiere Pro imported the file but did not return a project item: " + payload.path);
    }
    if (target.targeted && item.moveBin) {
      moveResult = item.moveBin(target.bin);
      if (moveResult === false) {
        throw new Error("Project item moveBin() returned false.");
      }
    }
    return { item: item, reused: false, imported: true, bin: target.bin, binName: target.name };
  }

  function projectItemByMediaPathInInsertionBin(path) {
    var key = normalizeMediaPath(path);
    var bin = insertionBin();
    var count = childCount(bin);
    var start = Math.max(0, count - 500);
    var item;
    var itemPath;
    var i;
    if (!key) {
      return null;
    }
    for (i = count - 1; i >= start; i -= 1) {
      item = childAt(bin, i);
      itemPath = normalizeMediaPath(projectItemMediaPath(item));
      if (itemPath && itemPath === key) {
        return item;
      }
    }
    return null;
  }

  function projectItemForTimelineAction(action) {
    var item = projectItemByRef(action);
    var paths;
    var imported;
    if (item) {
      return item;
    }
    paths = pathsFromAction(action);
    if (paths.length) {
      imported = importPaths([paths[0]], booleanValue(action.importAsStills, false));
      if (imported.items.length) {
        return imported.items[imported.items.length - 1];
      }
    }
    throw new Error("?袁⑥쨮??븍뱜 ?袁⑹뵠??뽰뱽 筌≪뼚??????곷뮸??덈뼄. projectItemName, projectItemIndex, path ?癒?뮉 useFirstProjectItem??筌왖?類λ릭?紐꾩뒄.");
  }

  function libraryAssetMediaType(payload) {
    var kind = lowerText(payload && payload.assetType ? payload.assetType : "");
    var ext = lowerText(payload && payload.extension ? payload.extension : "");
    if (ext === "mogrt") {
      return "mogrt";
    }
    if (kind === "audio") {
      return "audio";
    }
    if (kind === "video" || kind === "image") {
      return "video";
    }
    if (ext === "wav" || ext === "mp3" || ext === "aif" || ext === "aiff" || ext === "m4a" || ext === "aac" || ext === "flac" || ext === "ogg") {
      return "audio";
    }
    if (ext === "mp4" || ext === "mov" || ext === "m4v" || ext === "mxf" || ext === "avi" || ext === "webm" || ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "gif" || ext === "webp" || ext === "bmp" || ext === "tif" || ext === "tiff" || ext === "svg" || ext === "psd" || ext === "ai") {
      return "video";
    }
    throw new Error("?????뵬 ?醫륁굨?? ?袁⑥쨮??븍뱜嚥?揶쎛?紐꾩궞 ??롫뮉 ???筌????袁⑥뵬???癒?짗 ?곕떽? ???怨? ?袁⑤뻸??덈뼄.");
  }

  function boundedTrackIndex(tracks, value, label) {
    var count = collectionCount(tracks);
    var index = integerNumber(value, 0, 0, 999);
    if (count <= 0) {
      throw new Error(label + " ?紐껋삌????곷뮸??덈뼄.");
    }
    if (index >= count) {
      throw new Error(label + " ?紐껋삌 " + (index + 1) + "??筌≪뼚??????곷뮸??덈뼄. ?袁⑹삺 " + count + "揶??紐껋삌筌???됰뮸??덈뼄.");
    }
    return index;
  }

  function optionalBoundedTrackIndex(tracks, value, label, required) {
    var count = collectionCount(tracks);
    var index = integerNumber(value, 0, 0, 999);
    if (count <= 0) {
      if (required) {
        throw new Error(label + " track does not exist.");
      }
      return 0;
    }
    if (index >= count) {
      throw new Error(label + " track " + (index + 1) + " does not exist. Current sequence has " + count + " " + label + " track(s).");
    }
    return index;
  }

  function activePlayerSeconds(sequence) {
    return safeValue(function () {
      var player = sequence && sequence.getPlayerPosition ? sequence.getPlayerPosition() : null;
      if (player && player.seconds !== undefined) {
        return Number(player.seconds);
      }
      if (player && player.ticks !== undefined) {
        return Number(player.ticks) / TICKS_PER_SECOND;
      }
      return 0;
    }, 0);
  }

  function ticksFromSeconds(seconds) {
    var time = new Time();
    time.seconds = Math.max(0, numeric(seconds, 0));
    return String(time.ticks);
  }

  function libraryAssetPayload(jsonString) {
    var payload = parseJson(jsonString);
    var path = trimText(payload && payload.path ? payload.path : "");
    if (!path) {
      throw new Error("??깆뵠?됰슢??뵳??癒?텦 野껋럥以덂첎? ??곷뮸??덈뼄.");
    }
    return payload;
  }

  function importLibraryAsset(jsonString) {
    var payload = libraryAssetPayload(jsonString);
    if (lowerText(payload.extension || "") === "mogrt") {
      throw new Error("MOGRT???袁⑥쨮??븍뱜 揶쎛?紐꾩궎疫꿸퀗? ?袁⑤빍?????袁⑥뵬???곕떽?嚥???뚯뿯??곷튊 ??몃빍??");
    }
    var imported = importLibraryItem(payload);
    var item = imported.item;
    return {
      path: String(payload.path),
      name: safeValue(function () { return String(item.name || payload.name || fileNameFromPath(payload.path)); }, fileNameFromPath(payload.path)),
      nodeId: safeValue(function () { return String(item.nodeId || ""); }, ""),
      mediaPath: projectItemMediaPath(item),
      reused: imported.reused,
      imported: imported.imported,
      binName: imported.binName || safeValue(function () { return imported.bin ? String(imported.bin.name || "") : ""; }, ""),
      assetId: String(payload.assetId || ""),
      sourceUrl: String(payload.sourceUrl || "")
    };
  }

  function addLibraryAssetToTimeline(jsonString) {
    var payload = libraryAssetPayload(jsonString);
    var sequence = requireActiveSequence();
    var mediaType = libraryAssetMediaType(payload);
    var imported = null;
    var item = null;
    var clip = null;
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var seconds = payload.time !== undefined || payload.start !== undefined || payload.seconds !== undefined || payload.at !== undefined
      ? actionTimeSeconds(payload, false)
      : activePlayerSeconds(sequence);
    var durationSeconds = Math.max(0.1, numeric(firstValue(payload, ["durationSeconds", "duration", "length"], 0.1), 0.1));
    var requireEmptyTimelineTrack = booleanValue(payload.requireEmptyTimelineTrack, false);
    var videoTrackIndex = mediaType !== "audio" && booleanValue(payload.preferEmptyVideoTrack, false)
      ? findEmptyVideoTrackIndex(videoTracks, seconds, durationSeconds, payload.videoTrackIndex, requireEmptyTimelineTrack)
      : optionalBoundedTrackIndex(videoTracks, payload.videoTrackIndex, "V", mediaType !== "audio");
    var audioTrackIndex = mediaType === "audio" && booleanValue(payload.preferEmptyAudioTrack, false)
      ? findEmptyAudioTrackIndex(audioTracks, seconds, durationSeconds, payload.audioTrackIndex, requireEmptyTimelineTrack)
      : mediaType !== "audio" && booleanValue(payload.preferEmptyAudioTrack, false)
        ? findEmptyTrackIndex(audioTracks, seconds, durationSeconds, payload.audioTrackIndex, "A", false, requireEmptyTimelineTrack)
        : optionalBoundedTrackIndex(audioTracks, payload.audioTrackIndex, "A", mediaType === "audio");
    var time = timeFromSeconds(seconds);
    var ticks = ticksFromSeconds(seconds);
    var mode = lowerText(payload.mode || "insert");
    var track;
    var overwriteResult;
    if (mediaType === "mogrt") {
      if (!sequence.importMGT) {
        throw new Error("?袁⑹삺 Premiere Pro 甕곌쑴??癒?퐣 嚥≪뮇類?MOGRT ?곕떽? API???????????곷뮸??덈뼄.");
      }
      clip = sequence.importMGT(String(payload.path), ticks, videoTrackIndex, audioTrackIndex);
      item = clip;
    } else {
      imported = importLibraryItem(payload);
      item = imported.item;
    }
    if (mediaType === "mogrt") {
      // importMGT inserts directly into the timeline, so do not call insertClip again.
    } else if (mediaType === "audio") {
      track = itemAt(audioTracks, audioTrackIndex);
      if (mode === "overwrite" && track && track.overwriteClip) {
        clip = track.overwriteClip(item, seconds);
        overwriteResult = !!clip;
      } else if (track && track.insertClip) {
        clip = track.insertClip(item, seconds);
      } else if (sequence.insertClip) {
        clip = sequence.insertClip(item, time, videoTrackIndex, audioTrackIndex);
      } else {
        throw new Error("??삳탵???紐껋삌????????곕떽???????곷뮸??덈뼄.");
      }
    } else {
      track = itemAt(videoTracks, videoTrackIndex);
      if (mode === "overwrite" && track && track.overwriteClip) {
        clip = track.overwriteClip(item, seconds);
        overwriteResult = !!clip;
      } else if (sequence.insertClip) {
        clip = sequence.insertClip(item, time, videoTrackIndex, audioTrackIndex);
      } else if (track && track.insertClip) {
        clip = track.insertClip(item, seconds);
      } else {
        throw new Error("??쑬逾???紐껋삌????????곕떽???????곷뮸??덈뼄.");
      }
    }
    return {
      path: String(payload.path),
      name: safeValue(function () { return String((imported && item ? item.name : "") || payload.name || fileNameFromPath(payload.path)); }, fileNameFromPath(payload.path)),
      nodeId: imported && item ? safeValue(function () { return String(item.nodeId || ""); }, "") : "",
      mediaType: mediaType,
      mode: mode === "overwrite" ? "overwrite" : "insert",
      overwriteResult: overwriteResult === undefined ? null : overwriteResult,
      time: Math.max(0, numeric(seconds, 0)),
      ticks: ticks,
      videoTrackIndex: videoTrackIndex,
      audioTrackIndex: audioTrackIndex,
      durationSeconds: durationSeconds,
      binName: imported && imported.binName ? imported.binName : "",
      assetId: String(payload.assetId || ""),
      sourceUrl: String(payload.sourceUrl || ""),
      reused: imported ? imported.reused : false,
      imported: imported ? imported.imported : true,
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      clipAdded: !!clip
    };
  }

  function ttsAssetPayload(jsonString) {
    var payload = parseJson(jsonString || "{}");
    var path = trimText(payload && payload.path ? payload.path : "");
    if (!path) {
      throw new Error("TTS file path is required.");
    }
    payload.path = path;
    payload.extension = payload.extension || "wav";
    payload.assetType = "audio";
    return payload;
  }

  function importTtsItem(payload) {
    var project = activeProject();
    var root;
    var ttsBin;
    var existing;
    var before;
    var after;
    var okImport;
    var item = null;
    var moveResult;
    if (!project) {
      throw new Error("Premiere Pro project is not open.");
    }
    root = safeValue(function () { return project.rootItem; }, null);
    if (!root) {
      throw new Error("Project root item is unavailable.");
    }
    ttsBin = ensureChildBin(root, TTS_BIN_NAME);
    existing = projectItemByMediaPath(payload.path);
    if (existing) {
      if (existing.moveBin) {
        moveResult = existing.moveBin(ttsBin.bin);
        if (moveResult === false) {
          throw new Error("TTS item moveBin() returned false.");
        }
      }
      return { item: existing, reused: true, imported: false, bin: ttsBin.bin, binName: ttsBin.name };
    }
    before = childCount(ttsBin.bin);
    okImport = project.importFiles([payload.path], true, ttsBin.bin, false);
    if (!okImport) {
      throw new Error("Premiere Pro could not import TTS file: " + payload.path);
    }
    after = childCount(ttsBin.bin);
    if (after > before) {
      item = childAt(ttsBin.bin, after - 1);
    }
    if (!item) {
      item = projectItemByMediaPath(payload.path);
    }
    if (!item) {
      throw new Error("Premiere Pro imported the TTS file but did not return a project item: " + payload.path);
    }
    if (item.moveBin) {
      moveResult = item.moveBin(ttsBin.bin);
      if (moveResult === false) {
        throw new Error("TTS item moveBin() returned false.");
      }
    }
    return { item: item, reused: false, imported: true, bin: ttsBin.bin, binName: ttsBin.name };
  }

  function importTtsAsset(jsonString) {
    var payload = ttsAssetPayload(jsonString);
    var imported = importTtsItem(payload);
    var item = imported.item;
    return {
      path: String(payload.path),
      name: safeValue(function () { return String(item.name || payload.name || fileNameFromPath(payload.path)); }, fileNameFromPath(payload.path)),
      nodeId: safeValue(function () { return String(item.nodeId || ""); }, ""),
      mediaPath: projectItemMediaPath(item),
      reused: imported.reused,
      imported: imported.imported,
      binName: imported.binName || TTS_BIN_NAME
    };
  }

  function findEmptyTrackIndex(tracks, start, durationSeconds, preferredIndex, label, required, requireEmpty) {
    var count = collectionCount(tracks);
    var startSeconds = Math.max(0, numeric(start, 0));
    var span = Math.max(0.1, numeric(durationSeconds, 0.1));
    var endSeconds = startSeconds + span;
    var preferred = integerNumber(preferredIndex, 0, 0, 999);
    var track;
    var i;
    if (count <= 0) {
      if (required) {
        throw new Error(label + " track does not exist.");
      }
      return 0;
    }
    if (preferred < count) {
      track = itemAt(tracks, preferred);
      if (track && !trackHasOverlap(track, startSeconds, endSeconds)) {
        return preferred;
      }
    }
    for (i = 0; i < count; i += 1) {
      track = itemAt(tracks, i);
      if (track && !trackHasOverlap(track, startSeconds, endSeconds)) {
        return i;
      }
    }
    if (requireEmpty) {
      throw new Error(label + " track is not empty at the playhead.");
    }
    return preferred < count ? preferred : 0;
  }

  function findEmptyAudioTrackIndex(audioTracks, start, durationSeconds, preferredIndex, requireEmpty) {
    return findEmptyTrackIndex(audioTracks, start, durationSeconds, preferredIndex, "A", true, requireEmpty);
  }

  function findEmptyVideoTrackIndex(videoTracks, start, durationSeconds, preferredIndex, requireEmpty) {
    return findEmptyTrackIndex(videoTracks, start, durationSeconds, preferredIndex, "V", true, requireEmpty);
  }

  function addTtsAssetToTimeline(jsonString) {
    var payload = ttsAssetPayload(jsonString);
    var sequence = requireActiveSequence();
    var imported = importTtsItem(payload);
    var item = imported.item;
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var seconds = payload.time !== undefined || payload.start !== undefined || payload.seconds !== undefined || payload.at !== undefined
      ? actionTimeSeconds(payload, false)
      : activePlayerSeconds(sequence);
    var durationSeconds = Math.max(0.1, numeric(firstValue(payload, ["durationSeconds", "duration", "length"], 0.1), 0.1));
    var audioTrackIndex = booleanValue(payload.preferEmptyAudioTrack, true)
      ? findEmptyAudioTrackIndex(audioTracks, seconds, durationSeconds, payload.audioTrackIndex, true)
      : optionalBoundedTrackIndex(audioTracks, payload.audioTrackIndex, "A", true);
    var ticks = ticksFromSeconds(seconds);
    var track = itemAt(audioTracks, audioTrackIndex);
    var clip = null;
    if (!track) {
      throw new Error("빈 오디오 트랙을 찾지 못했습니다. 현재 위치에 겹치지 않는 오디오 트랙을 비운 뒤 다시 실행하세요.");
    }
    if (trackHasOverlap(track, seconds, seconds + durationSeconds)) {
      throw new Error("빈 오디오 트랙을 찾지 못했습니다. 현재 위치에 겹치지 않는 오디오 트랙을 비운 뒤 다시 실행하세요.");
    }
    if (!track.insertClip) {
      throw new Error("선택한 빈 오디오 트랙이 insertClip을 지원하지 않습니다.");
    }
    clip = track.insertClip(item, seconds);
    return {
      path: String(payload.path),
      name: safeValue(function () { return String(item.name || payload.name || fileNameFromPath(payload.path)); }, fileNameFromPath(payload.path)),
      nodeId: safeValue(function () { return String(item.nodeId || ""); }, ""),
      mediaPath: projectItemMediaPath(item),
      mediaType: "audio",
      mode: "insert",
      overwriteResult: null,
      time: Math.max(0, numeric(seconds, 0)),
      ticks: ticks,
      durationSeconds: durationSeconds,
      audioTrackIndex: audioTrackIndex,
      binName: imported.binName || TTS_BIN_NAME,
      reused: imported.reused,
      imported: imported.imported,
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      clipAdded: !!clip
    };
  }

  function sequenceDimensionValue(settings, names, fallback, min, max) {
    var value = firstValue(settings || {}, names, fallback);
    return integerNumber(value, fallback, min, max);
  }

  function sequenceDimensions(sequence) {
    var settings = safeValue(function () {
      return sequence && sequence.getSettings ? sequence.getSettings() : null;
    }, null);
    return {
      width: sequenceDimensionValue(settings, ["videoFrameWidth", "frameWidth", "width"], 1920, 16, 4096),
      height: sequenceDimensionValue(settings, ["videoFrameHeight", "frameHeight", "height"], 1080, 16, 4096)
    };
  }

  function namedColorHex(text) {
    var value = lowerText(text);
    if (value.indexOf("yellow") >= 0 || value.indexOf("gold") >= 0) {
      return "ffd400";
    }
    if (value.indexOf("white") >= 0) {
      return "ffffff";
    }
    if (value.indexOf("black") >= 0) {
      return "000000";
    }
    if (value.indexOf("red") >= 0) {
      return "e53935";
    }
    if (value.indexOf("blue") >= 0) {
      return "1e88e5";
    }
    if (value.indexOf("green") >= 0) {
      return "43a047";
    }
    return "";
  }

  function parseColor(action) {
    var text = String(firstValue(action, ["colorHex", "hex", "color", "fill", "fillColor"], "yellow"));
    var hex = namedColorHex(text);
    var cleaned;
    if (!hex) {
      cleaned = text.replace(/^\s+|\s+$/g, "").replace(/^#/g, "").replace(/^0x/i, "");
      if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
        hex = cleaned.charAt(0) + cleaned.charAt(0) + cleaned.charAt(1) + cleaned.charAt(1) + cleaned.charAt(2) + cleaned.charAt(2);
      } else if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
        hex = cleaned;
      }
    }
    if (!hex) {
      hex = "ffd400";
    }
    return {
      hex: "#" + hex.toLowerCase(),
      r: parseInt(hex.substr(0, 2), 16),
      g: parseInt(hex.substr(2, 2), 16),
      b: parseInt(hex.substr(4, 2), 16)
    };
  }

  function safeFilePart(value) {
    return String(value || "Color Matte").replace(/[\\\/:*?"<>|]+/g, "_").replace(/^\s+|\s+$/g, "").slice(0, 80) || "Color Matte";
  }

  function generatedMediaFolder() {
    var project = activeProject();
    var projectPath = safeValue(function () { return project && project.path ? String(project.path || "") : ""; }, "");
    var base = projectPath ? new File(projectPath).parent : Folder.temp;
    var folder = new Folder(base.fsName + "/TF agent Generated");
    if (!folder.exists) {
      folder.create();
    }
    return folder;
  }

  function byteChar(value) {
    return String.fromCharCode(value & 255);
  }

  function littleEndian(value, bytes) {
    var out = "";
    var i;
    for (i = 0; i < bytes; i += 1) {
      out += byteChar(value >> (i * 8));
    }
    return out;
  }

  function writeSolidBmp(filePath, width, height, color) {
    var rowSize = Math.floor((width * 3 + 3) / 4) * 4;
    var pixelSize = rowSize * height;
    var fileSize = 54 + pixelSize;
    var paddingSize = rowSize - width * 3;
    var padding = "";
    var pixel = byteChar(color.b) + byteChar(color.g) + byteChar(color.r);
    var row = "";
    var file = new File(filePath);
    var x;
    var y;
    for (x = 0; x < width; x += 1) {
      row += pixel;
    }
    for (x = 0; x < paddingSize; x += 1) {
      padding += byteChar(0);
    }
    row += padding;
    if (file.exists) {
      file.remove();
    }
    file.encoding = "BINARY";
    if (!file.open("w")) {
      throw new Error("??깃맒 獄쏄퀗瑗????뵬??筌띾슢諭?????곷뮸??덈뼄: " + filePath);
    }
    file.write("BM");
    file.write(littleEndian(fileSize, 4));
    file.write(littleEndian(0, 4));
    file.write(littleEndian(54, 4));
    file.write(littleEndian(40, 4));
    file.write(littleEndian(width, 4));
    file.write(littleEndian(height, 4));
    file.write(littleEndian(1, 2));
    file.write(littleEndian(24, 2));
    file.write(littleEndian(0, 4));
    file.write(littleEndian(pixelSize, 4));
    file.write(littleEndian(2835, 4));
    file.write(littleEndian(2835, 4));
    file.write(littleEndian(0, 4));
    file.write(littleEndian(0, 4));
    for (y = 0; y < height; y += 1) {
      file.write(row);
    }
    file.close();
    return filePath;
  }

  function createColorMatteFile(action, dimensions, color) {
    var folder = generatedMediaFolder();
    var name = safeFilePart(firstValue(action, ["name", "projectItemName"], "Yellow Background"));
    var file = new File(folder.fsName + "/" + name + "_" + (new Date()).getTime() + ".bmp");
    return writeSolidBmp(file.fsName, dimensions.width, dimensions.height, color);
  }

  function trackHasOverlap(track, start, end) {
    var clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
    var count = collectionCount(clips);
    var clip;
    var clipStart;
    var clipEnd;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
      clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
      if (!isNaN(clipStart) && !isNaN(clipEnd) && clipStart < end && clipEnd > start) {
        return true;
      }
    }
    return false;
  }

  function setProjectItemDuration(item, duration) {
    safeValue(function () {
      if (item && item.setInPoint) {
        item.setInPoint(0, 4);
      }
    }, null);
    safeValue(function () {
      if (item && item.setOutPoint) {
        item.setOutPoint(duration, 4);
      }
    }, null);
  }

  function setClipDuration(clip, start, duration) {
    var endSeconds = start + duration;
    safeValue(function () {
      if (clip) {
        clip.end = timeFromSeconds(endSeconds);
      }
    }, null);
    safeValue(function () {
      if (clip) {
        clip.outPoint = timeFromSeconds(duration);
      }
    }, null);
  }

  function createColorMatte(action) {
    var sequence = requireActiveSequence();
    var dimensions = sequenceDimensions(sequence);
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var start = firstValue(action, ["time", "start", "seconds", "at"], null);
    var sequenceEnd;
    var duration;
    var color = parseColor(action || {});
    var videoTrackIndex = boundedTrackIndex(videoTracks, firstValue(action, ["videoTrackIndex", "trackIndex", "track"], 0), "V");
    var audioTrackIndex = collectionCount(audioTracks) > 0 ? boundedTrackIndex(audioTracks, firstValue(action, ["audioTrackIndex"], 0), "A") : 0;
    var track = itemAt(videoTracks, videoTrackIndex);
    var filePath;
    var imported;
    var item;
    var clip = null;
    var mode = lowerText(firstValue(action, ["mode"], "overwrite"));
    if (start === null && booleanValue(firstValue(action, ["atPlayhead"], false), false)) {
      start = activePlayerSeconds(sequence);
    }
    start = Math.max(0, numeric(start, 0));
    sequenceEnd = timeSeconds(safeValue(function () { return sequence.end; }, null), NaN);
    duration = numeric(firstValue(action, ["duration", "length"], NaN), NaN);
    if (isNaN(duration) || duration <= 0) {
      duration = !isNaN(sequenceEnd) && sequenceEnd > start ? sequenceEnd - start : 5;
    }
    duration = clampNumber(duration, 5, 0.1, 24 * 60 * 60);
    if (trackHasOverlap(track, start, start + duration) && !booleanValue(firstValue(action, ["allowOverlap"], false), false)) {
      throw new Error("?醫뤾문??V" + (videoTrackIndex + 1) + " ?닌덉퍢????? ???????됰뮸??덈뼄. ????쑬逾???紐껋삌??筌왖?類λ릭椰꾧퀡援?疫꿸퀣??????????紐껋삌??곗쨮 ??由?????쇰뻻 ??쎈뻬??뤾쉭??");
    }
    filePath = createColorMatteFile(action || {}, dimensions, color);
    imported = importOrFindPath(filePath, true);
    item = imported.item;
    setProjectItemDuration(item, duration);
    if (mode === "insert" && sequence.insertClip) {
      clip = sequence.insertClip(item, timeFromSeconds(start), videoTrackIndex, audioTrackIndex);
    } else if (track && track.overwriteClip) {
      clip = track.overwriteClip(item, ticksFromSeconds(start));
    } else if (sequence.insertClip) {
      clip = sequence.insertClip(item, timeFromSeconds(start), videoTrackIndex, audioTrackIndex);
    } else {
      throw new Error("??깃맒 獄쏄퀗瑗?????????袁⑥뵬?紐꾨퓠 ?곕떽???????곷뮸??덈뼄.");
    }
    setClipDuration(clip, start, duration);
    return {
      type: "createColorMatte",
      name: safeValue(function () { return String(item.name || ""); }, fileNameFromPath(filePath)),
      color: color.hex,
      path: filePath,
      width: dimensions.width,
      height: dimensions.height,
      time: start,
      duration: duration,
      videoTrackIndex: videoTrackIndex,
      audioTrackIndex: audioTrackIndex,
      clip: clip ? clipSummary(clip, "video") : null
    };
  }

  function clipSummary(clip, fallbackType) {
    return {
      name: safeValue(function () { return String(clip.name || ""); }, ""),
      start: timeDisplay(safeValue(function () { return clip.start; }, null)),
      end: timeDisplay(safeValue(function () { return clip.end; }, null)),
      mediaType: safeValue(function () { return String(clip.mediaType || fallbackType || ""); }, fallbackType || "")
    };
  }

  function selectedTimelineClips(sequence) {
    var result = selectedTimelineClipsFromSequenceSelection(sequence);
    if (result.length) {
      return result;
    }
    collectSelectedTimelineClips(sequence, "video", result);
    return result;
  }

  function timelineClipKey(target) {
    var clip = target && target.clip ? target.clip : null;
    var start = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
    var end = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
    var nodeId = safeValue(function () { return String(clip.nodeId || ""); }, "");
    if (nodeId) {
      return "node:" + nodeId;
    }
    return String(target.mediaType || "video") + ":" + target.trackIndex + ":" + target.clipIndex + ":" + Math.round(start * 1000) + ":" + Math.round(end * 1000);
  }

  function addUniqueTimelineClipTarget(result, seen, target) {
    var key;
    if (!target || !target.clip) {
      return;
    }
    key = timelineClipKey(target);
    if (seen[key]) {
      return;
    }
    seen[key] = true;
    result.push(target);
  }

  function sameTimelineClip(left, right) {
    var leftNode = safeValue(function () { return String(left.nodeId || ""); }, "");
    var rightNode = safeValue(function () { return String(right.nodeId || ""); }, "");
    var leftStart;
    var rightStart;
    var leftEnd;
    var rightEnd;
    var leftName;
    var rightName;
    if (!left || !right) {
      return false;
    }
    if (left === right) {
      return true;
    }
    if (leftNode && rightNode && leftNode === rightNode) {
      return true;
    }
    leftStart = timeSeconds(safeValue(function () { return left.start; }, null), NaN);
    rightStart = timeSeconds(safeValue(function () { return right.start; }, null), NaN);
    leftEnd = timeSeconds(safeValue(function () { return left.end; }, null), NaN);
    rightEnd = timeSeconds(safeValue(function () { return right.end; }, null), NaN);
    leftName = safeValue(function () { return String(left.name || ""); }, "");
    rightName = safeValue(function () { return String(right.name || ""); }, "");
    return !isNaN(leftStart) && !isNaN(rightStart) &&
      !isNaN(leftEnd) && !isNaN(rightEnd) &&
      Math.abs(leftStart - rightStart) < 0.0001 &&
      Math.abs(leftEnd - rightEnd) < 0.0001 &&
      leftName === rightName;
  }

  function resolveSelectedTimelineClip(sequence, selectedClip, seen) {
    var tracks = trackGroup(sequence, "video");
    var trackCount = collectionCount(tracks);
    var track;
    var clips;
    var clipCount;
    var clip;
    var target;
    var key;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (sameTimelineClip(clip, selectedClip)) {
          target = {
            mediaType: "video",
            trackIndex: i,
            clipIndex: j,
            clip: clip
          };
          key = timelineClipKey(target);
          if (!seen || !seen[key]) {
            return target;
          }
        }
      }
    }
    return null;
  }

  function selectedClipLooksVideo(selectedClip) {
    var mediaType = lowerText(safeValue(function () { return String(selectedClip.mediaType || ""); }, ""));
    if (mediaType.indexOf("audio") >= 0) {
      return false;
    }
    return !!safeValue(function () {
      return selectedClip && ((selectedClip.components && collectionCount(selectedClip.components) > 0) || selectedClip.getMGTComponent);
    }, false);
  }

  function selectedTimelineClipsFromSequenceSelection(sequence) {
    var selection = safeValue(function () { return sequence.getSelection ? sequence.getSelection() : null; }, null);
    var count = collectionCount(selection);
    var result = [];
    var seen = {};
    var selectedClip;
    var target;
    var i;
    if (!selection || !count) {
      return result;
    }
    for (i = 0; i < count; i += 1) {
      selectedClip = itemAt(selection, i);
      target = resolveSelectedTimelineClip(sequence, selectedClip, seen);
      if (!target && selectedClipLooksVideo(selectedClip)) {
        target = {
          mediaType: "video",
          trackIndex: -1,
          clipIndex: i,
          clip: selectedClip
        };
      }
      addUniqueTimelineClipTarget(result, seen, target);
    }
    return result;
  }

  function collectSelectedTimelineClips(sequence, mediaType, result) {
    var tracks = trackGroup(sequence, mediaType);
    var trackCount = collectionCount(tracks);
    var track;
    var clips;
    var clipCount;
    var clip;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (clip && clipIsSelected(clip)) {
          result.push({
            mediaType: mediaType,
            trackIndex: i,
            clipIndex: j,
            clip: clip
          });
        }
      }
    }
  }

  function setMarkerDuration(marker, startSeconds, durationSeconds) {
    if (!marker || durationSeconds <= 0) {
      return;
    }
    try {
      marker.end = startSeconds + durationSeconds;
      return;
    } catch (ignored) {}
    try {
      var endTime = new Time();
      endTime.seconds = startSeconds + durationSeconds;
      marker.end = endTime;
    } catch (ignored2) {}
  }

  function addSequenceMarker(action) {
    var sequence = requireActiveSequence();
    var markers = safeValue(function () { return sequence.markers; }, null);
    var time = numeric(firstValue(action, ["time", "start", "seconds", "at"], null), NaN);
    var duration = numeric(firstValue(action, ["duration", "length"], 0), 0);
    var marker;
    if (!markers || !markers.createMarker) {
      throw new Error("??뽮쉐 ??쀂???쇰퓠??筌띾뜆鍮?API???????????곷뮸??덈뼄.");
    }
    if (isNaN(time) || time < 0) {
      throw new Error("addSequenceMarker action requires a non-negative time in seconds.");
    }
    marker = markers.createMarker(time);
    if (action.name !== undefined) {
      marker.name = String(action.name).slice(0, 120);
    }
    if (action.comments !== undefined) {
      marker.comments = String(action.comments).slice(0, 1000);
    } else if (action.comment !== undefined) {
      marker.comments = String(action.comment).slice(0, 1000);
    }
    setMarkerDuration(marker, time, duration);
    return {
      type: "addSequenceMarker",
      name: safeValue(function () { return String(marker.name || ""); }, ""),
      time: time,
      duration: duration
    };
  }

  function markerStartSeconds(marker) {
    var value = safeValue(function () { return marker.start.seconds; }, NaN);
    if (!isNaN(value)) {
      return Number(value);
    }
    value = safeValue(function () { return marker.seconds; }, NaN);
    if (!isNaN(value)) {
      return Number(value);
    }
    return NaN;
  }

  function subtitleNgMarkerKey(candidate) {
    return "TF_AGENT_NG:" + String(firstValue(candidate || {}, ["id", "captionIndex"], ""));
  }

  function sequenceHasSubtitleNgMarker(markers, key, time) {
    var marker = safeValue(function () { return markers.getFirstMarker(); }, null);
    var comments;
    var name;
    var markerTime;
    while (marker) {
      comments = safeValue(function () { return String(marker.comments || ""); }, "");
      name = safeValue(function () { return String(marker.name || ""); }, "");
      markerTime = markerStartSeconds(marker);
      if ((comments.indexOf(key) >= 0 || name.indexOf(key) >= 0) && (isNaN(markerTime) || Math.abs(markerTime - time) < 0.05)) {
        return true;
      }
      marker = safeValue(function () { return markers.getNextMarker(marker); }, null);
    }
    return false;
  }

  function createSubtitleNgMarkers(jsonString) {
    var payload = parseJson(jsonString || "{}");
    var sequence = requireActiveSequence();
    var markers = safeValue(function () { return sequence.markers; }, null);
    var identity = sequenceIdentity(sequence);
    var targetSequenceKey = String(firstValue(payload || {}, ["sequenceKey"], ""));
    var candidates = payload && isArray(payload.candidates) ? payload.candidates : [];
    var created = 0;
    var skipped = 0;
    var i;
    var candidate;
    var time;
    var duration;
    var key;
    var marker;
    var keyword;
    var reason;
    var text;
    if (!markers || !markers.createMarker) {
      throw new Error("Active sequence does not support marker creation.");
    }
    if (targetSequenceKey && identity.sequenceKey && targetSequenceKey !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh subtitles and try again.");
    }
    for (i = 0; i < candidates.length; i += 1) {
      candidate = candidates[i] || {};
      time = numeric(firstValue(candidate, ["start", "time", "seconds"], NaN), NaN);
      if (isNaN(time) || time < 0) {
        skipped += 1;
        continue;
      }
      duration = Math.max(0.05, numeric(firstValue(candidate, ["duration", "length"], 0.05), 0.05));
      key = subtitleNgMarkerKey(candidate);
      if (sequenceHasSubtitleNgMarker(markers, key, time)) {
        skipped += 1;
        continue;
      }
      keyword = String(firstValue(candidate, ["keyword"], ""));
      reason = String(firstValue(candidate, ["reason"], "NG candidate"));
      text = String(firstValue(candidate, ["text"], ""));
      marker = markers.createMarker(time);
      marker.name = ("[TF NG] " + (keyword || reason) + " " + key).slice(0, 120);
      marker.comments = (key + "\nReason: " + reason + "\nKeyword: " + keyword + "\nCaption: " + text).slice(0, 1000);
      setMarkerDuration(marker, time, duration);
      created += 1;
    }
    return {
      type: "createSubtitleNgMarkers",
      created: created,
      skipped: skipped,
      total: candidates.length
    };
  }

  function setTrackMute(action) {
    var sequence = requireActiveSequence();
    var trackInfo = trackByAction(sequence, action, "audio");
    var muted = booleanValue(firstValue(action, ["muted", "mute"], true), true);
    if (!trackInfo.track.setMute) {
      throw new Error(trackInfo.mediaType + " track does not support setMute().");
    }
    trackInfo.track.setMute(muted ? 1 : 0);
    return {
      type: "setTrackMute",
      mediaType: trackInfo.mediaType,
      trackIndex: trackInfo.index,
      muted: safeValue(function () { return !!trackInfo.track.isMuted(); }, muted)
    };
  }

  function selectClip(action) {
    var sequence = requireActiveSequence();
    var clipInfo = clipByAction(sequence, action);
    var selected = booleanValue(firstValue(action, ["selected", "select"], true), true);
    if (!clipInfo.clip.setSelected) {
      throw new Error("clip does not support setSelected().");
    }
    clipInfo.clip.setSelected(selected, booleanValue(action.updateUI, true));
    return {
      type: "selectClip",
      mediaType: clipInfo.mediaType,
      trackIndex: clipInfo.trackIndex,
      clipIndex: clipInfo.clipIndex,
      name: safeValue(function () { return String(clipInfo.clip.name || ""); }, ""),
      selected: selected
    };
  }

  function importMedia(action) {
    var paths = pathsFromAction(action);
    var result = importPaths(paths, booleanValue(action.importAsStills, false));
    var names = [];
    var i;
    for (i = 0; i < result.items.length; i += 1) {
      names.push(safeValue(function () { return String(result.items[i].name || ""); }, ""));
    }
    return {
      type: "importMedia",
      imported: result.items.length,
      requested: paths.length,
      names: names,
      ok: !!result.ok
    };
  }

  function insertProjectItem(action) {
    var sequence = requireActiveSequence();
    var item = projectItemForTimelineAction(action);
    var time = actionTime(action, true);
    var seconds = actionTimeSeconds(action, true);
    var videoTrackIndex = integerNumber(firstValue(action, ["videoTrackIndex", "trackIndex"], 0), 0, 0, 999);
    var audioTrackIndex = integerNumber(firstValue(action, ["audioTrackIndex"], 0), 0, 0, 999);
    var mediaType = mediaTypeFromAction(action, "video");
    var trackInfo;
    var clip;
    if (sequence.insertClip) {
      clip = sequence.insertClip(item, time, videoTrackIndex, audioTrackIndex);
    } else {
      trackInfo = trackByAction(sequence, {
        mediaType: mediaType,
        trackIndex: mediaType === "audio" ? audioTrackIndex : videoTrackIndex
      }, mediaType);
      if (!trackInfo.track.insertClip) {
        throw new Error(trackInfo.mediaType + " track does not support insertClip().");
      }
      clip = trackInfo.track.insertClip(item, seconds);
    }
    return {
      type: "insertProjectItem",
      projectItem: safeValue(function () { return String(item.name || ""); }, ""),
      time: seconds,
      videoTrackIndex: videoTrackIndex,
      audioTrackIndex: audioTrackIndex,
      clip: clip ? clipSummary(clip, mediaType) : null
    };
  }

  function overwriteProjectItem(action) {
    var sequence = requireActiveSequence();
    var item = projectItemForTimelineAction(action);
    var mediaType = mediaTypeFromAction(action, "video");
    var trackInfo = trackByAction(sequence, action, mediaType);
    var seconds = actionTimeSeconds(action, true);
    var clip;
    if (!trackInfo.track.overwriteClip) {
      throw new Error(trackInfo.mediaType + " track does not support overwriteClip().");
    }
    clip = trackInfo.track.overwriteClip(item, seconds);
    return {
      type: "overwriteProjectItem",
      projectItem: safeValue(function () { return String(item.name || ""); }, ""),
      mediaType: trackInfo.mediaType,
      trackIndex: trackInfo.index,
      time: seconds,
      clip: clip ? clipSummary(clip, trackInfo.mediaType) : null
    };
  }

  function importMogrt(action) {
    var sequence = requireActiveSequence();
    var path = String(firstValue(action, ["path", "mogrtPath", "file"], ""));
    var file = path ? new File(path) : null;
    var time = actionTime(action, true);
    var videoTrackIndex = integerNumber(firstValue(action, ["videoTrackIndex", "trackIndex"], 0), 0, 0, 999);
    var audioTrackIndex = integerNumber(firstValue(action, ["audioTrackIndex"], 0), 0, 0, 999);
    var clip;
    if (!path) {
      throw new Error("importMogrt action requires path.");
    }
    if (file && !file.exists) {
      throw new Error("MOGRT file not found: " + path);
    }
    if (!sequence.importMGT) {
      throw new Error("??뽮쉐 ??쀂???쇰퓠??importMGT API???????????곷뮸??덈뼄.");
    }
    clip = sequence.importMGT(path, time.ticks, videoTrackIndex, audioTrackIndex);
    return {
      type: "importMogrt",
      path: path,
      videoTrackIndex: videoTrackIndex,
      audioTrackIndex: audioTrackIndex,
      time: time.seconds,
      clip: clip ? clipSummary(clip, "video") : null
    };
  }

  function setClipDisabled(action) {
    var sequence = requireActiveSequence();
    var clipInfo = clipByAction(sequence, action);
    var disabled = booleanValue(firstValue(action, ["disabled", "disable"], true), true);
    clipInfo.clip.disabled = disabled;
    return {
      type: "setClipDisabled",
      mediaType: clipInfo.mediaType,
      trackIndex: clipInfo.trackIndex,
      clipIndex: clipInfo.clipIndex,
      name: safeValue(function () { return String(clipInfo.clip.name || ""); }, ""),
      disabled: !!clipInfo.clip.disabled
    };
  }

  function moveClip(action) {
    var sequence = requireActiveSequence();
    var clipInfo = clipByAction(sequence, action);
    var delta = numeric(firstValue(action, ["delta", "deltaSeconds", "seconds", "offset"], null), NaN);
    if (isNaN(delta)) {
      throw new Error("moveClip action requires deltaSeconds.");
    }
    if (!clipInfo.clip.move) {
      throw new Error("clip does not support move().");
    }
    clipInfo.clip.move(delta);
    return {
      type: "moveClip",
      mediaType: clipInfo.mediaType,
      trackIndex: clipInfo.trackIndex,
      clipIndex: clipInfo.clipIndex,
      deltaSeconds: delta,
      clip: clipSummary(clipInfo.clip, clipInfo.mediaType)
    };
  }

  function removeClip(action) {
    var sequence = requireActiveSequence();
    var clipInfo = clipByAction(sequence, action);
    var ripple = booleanValue(firstValue(action, ["ripple"], false), false);
    var alignToVideo = booleanValue(firstValue(action, ["alignToVideo"], true), true);
    var name = safeValue(function () { return String(clipInfo.clip.name || ""); }, "");
    if (!clipInfo.clip.remove) {
      throw new Error("clip does not support remove().");
    }
    clipInfo.clip.remove(ripple, alignToVideo);
    return {
      type: "removeClip",
      mediaType: clipInfo.mediaType,
      trackIndex: clipInfo.trackIndex,
      clipIndex: clipInfo.clipIndex,
      name: name,
      ripple: ripple
    };
  }

  function renameClip(action) {
    var sequence = requireActiveSequence();
    var clipInfo = clipByAction(sequence, action);
    var name = String(firstValue(action, ["name", "newName"], ""));
    if (!name) {
      throw new Error("renameClip action requires name.");
    }
    clipInfo.clip.name = name;
    return {
      type: "renameClip",
      mediaType: clipInfo.mediaType,
      trackIndex: clipInfo.trackIndex,
      clipIndex: clipInfo.clipIndex,
      name: safeValue(function () { return String(clipInfo.clip.name || ""); }, name)
    };
  }

  function srtPad(value, width) {
    var text = String(Math.floor(value));
    while (text.length < width) {
      text = "0" + text;
    }
    return text;
  }

  function srtTime(seconds) {
    var totalMs = Math.max(0, Math.round(numeric(seconds, 0) * 1000));
    var ms = totalMs % 1000;
    var totalSeconds = Math.floor(totalMs / 1000);
    var s = totalSeconds % 60;
    var totalMinutes = Math.floor(totalSeconds / 60);
    var m = totalMinutes % 60;
    var h = Math.floor(totalMinutes / 60);
    return srtPad(h, 2) + ":" + srtPad(m, 2) + ":" + srtPad(s, 2) + "," + srtPad(ms, 3);
  }

  function srtText(value) {
    return String(value || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n");
  }

  function generatedFolder() {
    var root = Folder.userData ? new Folder(Folder.userData.fsName + "/PremiereAgent/generated") : new Folder("~/PremiereAgent/generated");
    if (!root.exists) {
      root.create();
    }
    return root;
  }

  function writeSrtFromSegments(segments, name) {
    var folder = generatedFolder();
    var file = new File(folder.fsName + "/" + String(name || "premiere-agent-captions").replace(/[^A-Za-z0-9_-]+/g, "_") + "-" + (new Date()).getTime() + ".srt");
    var lines = [];
    var segment;
    var start;
    var end;
    var i;
    if (!isArray(segments) || !segments.length) {
      throw new Error("createCaptionTrack action requires non-empty captions when no path is provided.");
    }
    for (i = 0; i < segments.length; i += 1) {
      segment = segments[i] || {};
      start = numeric(firstValue(segment, ["start", "time", "seconds"], 0), 0);
      end = numeric(firstValue(segment, ["end"], start + numeric(firstValue(segment, ["duration"], 2), 2)), start + 2);
      if (end <= start) {
        end = start + 2;
      }
      lines.push(String(i + 1));
      lines.push(srtTime(start) + " --> " + srtTime(end));
      lines.push(srtText(firstValue(segment, ["text", "caption", "label"], "")));
      lines.push("");
    }
    file.encoding = "UTF8";
    if (!file.open("w", "TEXT", "????")) {
      throw new Error("SRT ???뵬??筌띾슢諭?????곷뮸??덈뼄: " + file.fsName);
    }
    file.write(lines.join("\r\n"));
    file.close();
    return file.fsName;
  }

  function createCaptionTrack(action) {
    var sequence = requireActiveSequence();
    var path = String(firstValue(action, ["path", "srtPath", "file"], ""));
    var imported;
    var item;
    var result;
    if (!path) {
      path = writeSrtFromSegments(firstValue(action, ["captions", "segments"], []), firstValue(action, ["name"], "captions"));
    }
    imported = importPaths([path], false);
    if (!imported.items.length) {
      throw new Error("SRT ???뵬??揶쎛?紐꾩넅筌왖筌?ProjectItem??筌≪뼚? 筌륁궢六??щ빍??");
    }
    item = imported.items[imported.items.length - 1];
    if (!sequence.createCaptionTrack) {
      throw new Error("??뽮쉐 ??쀂???쇰퓠??createCaptionTrack API???????????곷뮸??덈뼄.");
    }
    result = sequence.createCaptionTrack(item, numeric(firstValue(action, ["startAtTime", "time", "start"], 0), 0));
    return {
      type: "createCaptionTrack",
      path: path,
      projectItem: safeValue(function () { return String(item.name || ""); }, ""),
      result: result
    };
  }

  function setSequenceInOut(action) {
    var sequence = requireActiveSequence();
    var start = firstValue(action, ["inPoint", "in", "start"], null);
    var end = firstValue(action, ["outPoint", "out", "end"], null);
    if (start === null && end === null) {
      throw new Error("setSequenceInOut action requires inPoint/start or outPoint/end.");
    }
    if (start !== null && sequence.setInPoint) {
      sequence.setInPoint(Math.max(0, numeric(start, 0)));
    }
    if (end !== null && sequence.setOutPoint) {
      sequence.setOutPoint(Math.max(0, numeric(end, 0)));
    }
    return {
      type: "setSequenceInOut",
      inPoint: start !== null ? numeric(start, 0) : null,
      outPoint: end !== null ? numeric(end, 0) : null
    };
  }

  function setWorkArea(action) {
    var sequence = requireActiveSequence();
    var start = firstValue(action, ["start", "inPoint", "workAreaStart"], null);
    var end = firstValue(action, ["end", "outPoint", "workAreaEnd"], null);
    var enabled = firstValue(action, ["enabled"], null);
    if (enabled !== null && sequence.setWorkAreaEnabled) {
      sequence.setWorkAreaEnabled(booleanValue(enabled, true));
    }
    if (start !== null && sequence.setWorkAreaInPoint) {
      sequence.setWorkAreaInPoint(Math.max(0, numeric(start, 0)));
    }
    if (end !== null && sequence.setWorkAreaOutPoint) {
      sequence.setWorkAreaOutPoint(Math.max(0, numeric(end, 0)));
    }
    return {
      type: "setWorkArea",
      enabled: enabled !== null ? booleanValue(enabled, true) : null,
      start: start !== null ? numeric(start, 0) : null,
      end: end !== null ? numeric(end, 0) : null
    };
  }

  function performSceneEditDetection(action) {
    var sequence = requireActiveSequence();
    var selection = safeValue(function () { return sequence.getSelection ? sequence.getSelection() : null; }, null);
    var mode = String(firstValue(action, ["mode", "sceneAction"], "CreateMarkers"));
    var linkedAudio = booleanValue(firstValue(action, ["applyToLinkedAudio", "linkedAudio"], true), true);
    var sensitivity = String(firstValue(action, ["sensitivity"], "LowSensitivity"));
    var result;
    if (!selection) {
      throw new Error("scene edit detection????쎈뻬??롮젻筌????袁⑥뵬???????醫뤾문???袁⑹뒄??몃빍??");
    }
    if (!sequence.performSceneEditDetectionOnSelection) {
      throw new Error("??뽮쉐 ??쀂???쇰퓠??performSceneEditDetectionOnSelection API???????????곷뮸??덈뼄.");
    }
    result = sequence.performSceneEditDetectionOnSelection(mode, linkedAudio, sensitivity);
    return {
      type: "performSceneEditDetection",
      mode: mode,
      sensitivity: sensitivity,
      result: result
    };
  }

  function createSequenceFromProjectSelection(action) {
    var viewIDs = safeValue(function () { return app.getProjectViewIDs ? app.getProjectViewIDs() : null; }, null);
    var selection = viewIDs && viewIDs.length ? safeValue(function () { return app.getProjectViewSelection(viewIDs[0]); }, null) : null;
    var name = String(firstValue(action, ["name"], "TF agent Sequence"));
    var sequence;
    if (!selection || !selection.length) {
      throw new Error("Project panel?癒?퐣 ?醫뤾문?????????곷뮸??덈뼄.");
    }
    if (!app.project.createNewSequenceFromClips) {
      throw new Error("createNewSequenceFromClips API???????????곷뮸??덈뼄.");
    }
    sequence = app.project.createNewSequenceFromClips(name, selection, app.project.rootItem);
    return {
      type: "createSequenceFromProjectSelection",
      name: sequence ? safeValue(function () { return String(sequence.name || name); }, name) : name,
      selectedItems: selection.length
    };
  }

  function selectedAudioClipTargets(sequence) {
    var tracks = safeValue(function () { return sequence.audioTracks; }, null);
    var trackCount = collectionCount(tracks);
    var result = [];
    var track;
    var clips;
    var clip;
    var clipCount;
    var target;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (!clip || !clipIsSelected(clip)) {
          continue;
        }
        try {
          target = clipTarget(sequence, clip, i, j, false);
          target.clip = clip;
          target.mediaType = "audio";
          target.trackIndex = i;
          result.push(target);
        } catch (_) {}
      }
    }
    return result;
  }

  function inspectSelectedAudioClips() {
    var sequence = requireActiveSequence();
    var targets = selectedAudioClipTargets(sequence);
    var clips = [];
    var i;
    for (i = 0; i < targets.length; i += 1) {
      clips.push({
        clipName: targets[i].clipName,
        audioTrackIndex: targets[i].audioTrackIndex,
        clipIndex: targets[i].clipIndex,
        timelineStart: targets[i].timelineStart,
        timelineEnd: targets[i].timelineEnd,
        duration: targets[i].duration
      });
    }
    return {
      type: "inspectSelectedAudioClips",
      selectedCount: targets.length,
      clips: clips
    };
  }

  function componentDisplayText(component) {
    return String(firstValue(component, ["displayName", "name", "matchName"], "") || "");
  }

  function propertyDisplayText(property) {
    return String(firstValue(property, ["displayName", "name", "matchName"], "") || "");
  }

  function findExistingPitchComponent(clip) {
    var components = safeValue(function () { return clip.components; }, null);
    var count = collectionCount(components);
    var component;
    var text;
    var i;
    for (i = 0; i < count; i += 1) {
      component = itemAt(components, i);
      text = lowerText(componentDisplayText(component));
      if (text.indexOf("pitch") >= 0 || text.indexOf("피치") >= 0 || text.indexOf("transpose") >= 0) {
        return component;
      }
    }
    return null;
  }

  function findPitchParameter(component) {
    var properties = safeValue(function () { return component.properties; }, null);
    var count = collectionCount(properties);
    var fallback = null;
    var property;
    var text;
    var i;
    for (i = 0; i < count; i += 1) {
      property = itemAt(properties, i);
      text = lowerText(propertyDisplayText(property));
      if (text.indexOf("bypass") >= 0 || text.indexOf("mix") >= 0) {
        continue;
      }
      if (text.indexOf("semitone") >= 0 || text.indexOf("semi-tone") >= 0 || text.indexOf("semi tone") >= 0 || text.indexOf("transpose") >= 0) {
        return { property: property, units: "semitones", name: propertyDisplayText(property) };
      }
      if (text.indexOf("cent") >= 0) {
        return { property: property, units: "cents", name: propertyDisplayText(property) };
      }
      if (!fallback && (text.indexOf("pitch") >= 0 || text.indexOf("shift") >= 0 || text.indexOf("피치") >= 0)) {
        fallback = { property: property, units: "semitones", name: propertyDisplayText(property) };
      }
    }
    return fallback;
  }

  function qeAudioClipForTarget(target) {
    var qeSequence;
    var qeTrack;
    var qeClip;
    if (typeof qe === "undefined" || !qe || !qe.project || !qe.project.getActiveSequence) {
      return { ok: false, error: "Premiere QE DOM을 사용할 수 없습니다." };
    }
    qeSequence = safeValue(function () { return qe.project.getActiveSequence(); }, null);
    if (!qeSequence) {
      return { ok: false, error: "QE 활성 시퀀스를 찾지 못했습니다." };
    }
    qeTrack = safeValue(function () {
      return qeSequence.getAudioTrackAt ? qeSequence.getAudioTrackAt(target.audioTrackIndex) : null;
    }, null);
    if (!qeTrack) {
      return { ok: false, error: "QE 오디오 트랙을 찾지 못했습니다." };
    }
    qeClip = safeValue(function () {
      return qeTrack.getItemAt ? qeTrack.getItemAt(target.clipIndex) : null;
    }, null);
    if (!qeClip) {
      qeClip = safeValue(function () {
        return qeTrack.getClipAt ? qeTrack.getClipAt(target.clipIndex) : null;
      }, null);
    }
    if (!qeClip) {
      return { ok: false, error: "QE 오디오 클립을 찾지 못했습니다." };
    }
    return { ok: true, clip: qeClip };
  }

  function applySpeedWithQe(target, speedPercent) {
    var normalized = numeric(speedPercent, 100);
    var qeTarget;
    var candidates = ["setSpeed", "setSpeedPercent", "setPlaybackSpeed"];
    var variants;
    var method;
    var i;
    var j;
    if (Math.abs(normalized - 100) < 0.0001) {
      return { ok: true, method: "unchanged" };
    }
    qeTarget = qeAudioClipForTarget(target);
    if (!qeTarget.ok) {
      return qeTarget;
    }
    variants = [
      [normalized, true, true],
      [normalized, true],
      [normalized]
    ];
    for (i = 0; i < candidates.length; i += 1) {
      method = candidates[i];
      if (typeof qeTarget.clip[method] !== "function") {
        continue;
      }
      for (j = 0; j < variants.length; j += 1) {
        try {
          qeTarget.clip[method].apply(qeTarget.clip, variants[j]);
          return { ok: true, method: "qe." + method };
        } catch (_) {}
      }
    }
    return {
      ok: false,
      error: "공식 ExtendScript에는 클립 속도 변경 API가 없고, 현재 Premiere QE 클립에서 속도 변경 메서드를 찾지 못했습니다."
    };
  }

  function addAudioPitchEffectWithQe(target, effectName) {
    var qeTarget = qeAudioClipForTarget(target);
    var effect = null;
    var names = [effectName || "Pitch Shifter", "Pitch Shifter", "PitchShifter"];
    var i;
    if (!qeTarget.ok) {
      return qeTarget;
    }
    if (typeof qe === "undefined" || !qe || !qe.project || !qe.project.getAudioEffectByName) {
      return { ok: false, error: "QE 오디오 효과 추가 API를 사용할 수 없습니다." };
    }
    for (i = 0; i < names.length; i += 1) {
      effect = safeValue(function () { return qe.project.getAudioEffectByName(names[i]); }, null);
      if (effect) {
        break;
      }
    }
    if (!effect) {
      return { ok: false, error: "Pitch Shifter 오디오 효과를 Premiere에서 찾지 못했습니다." };
    }
    if (typeof qeTarget.clip.addAudioEffect === "function") {
      try {
        qeTarget.clip.addAudioEffect(effect);
        return { ok: true, method: "qe.addAudioEffect" };
      } catch (error) {
        return { ok: false, error: "Pitch Shifter 효과 추가 실패: " + String(error) };
      }
    }
    if (typeof qeTarget.clip.addEffect === "function") {
      try {
        qeTarget.clip.addEffect(effect);
        return { ok: true, method: "qe.addEffect" };
      } catch (error2) {
        return { ok: false, error: "Pitch Shifter 효과 추가 실패: " + String(error2) };
      }
    }
    return { ok: false, error: "QE 클립에 오디오 효과 추가 메서드가 없습니다." };
  }

  function ensurePitchEffect(target) {
    var component = findExistingPitchComponent(target.clip);
    var added;
    if (component) {
      return { ok: true, component: component, added: false };
    }
    added = addAudioPitchEffectWithQe(target, "Pitch Shifter");
    if (!added.ok) {
      return added;
    }
    component = findExistingPitchComponent(target.clip);
    if (!component) {
      return { ok: false, error: "Pitch Shifter를 추가했지만 component 목록에서 확인하지 못했습니다." };
    }
    return { ok: true, component: component, added: true, method: added.method };
  }

  function setPitchComponentValue(component, pitchSemitones) {
    var parameter = findPitchParameter(component);
    var value;
    if (!parameter || !parameter.property || typeof parameter.property.setValue !== "function") {
      return { ok: false, error: "Pitch Shifter에서 수정 가능한 피치 파라미터를 찾지 못했습니다." };
    }
    value = parameter.units === "cents" ? Math.round(Number(pitchSemitones || 0) * 100) : Number(pitchSemitones || 0);
    try {
      parameter.property.setValue(value, true);
      return { ok: true, parameterName: parameter.name, value: value, units: parameter.units };
    } catch (error) {
      try {
        parameter.property.setValue(value);
        return { ok: true, parameterName: parameter.name, value: value, units: parameter.units };
      } catch (error2) {
        return { ok: false, error: "피치 파라미터 수정 실패: " + String(error2 || error) };
      }
    }
  }

  function applyPitchToTarget(target, pitchSemitones) {
    var ensured = ensurePitchEffect(target);
    var setResult;
    if (!ensured.ok) {
      return ensured;
    }
    setResult = setPitchComponentValue(ensured.component, pitchSemitones);
    if (!setResult.ok) {
      return setResult;
    }
    setResult.addedEffect = !!ensured.added;
    setResult.effectName = componentDisplayText(ensured.component);
    return setResult;
  }

  function applyAudioSpeedPitch(action) {
    var sequence = requireActiveSequence();
    var speedPercent = numeric(firstValue(action, ["speedPercent"], 100), 100);
    var pitchSemitones = numeric(firstValue(action, ["pitchSemitones"], 0), 0);
    var targets = selectedAudioClipTargets(sequence);
    var results = [];
    var applied = 0;
    var skipped = 0;
    var warnings = [];
    var speedResult;
    var pitchResult;
    var target;
    var ok;
    var i;
    if (speedPercent < 50 || speedPercent > 200) {
      throw new Error("속도 값은 50%에서 200% 사이여야 합니다.");
    }
    if (!targets.length) {
      throw new Error("선택된 오디오 클립이 필요합니다.");
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      speedResult = applySpeedWithQe(target, speedPercent);
      pitchResult = speedResult.ok ? applyPitchToTarget(target, pitchSemitones) : { ok: false, error: speedResult.error };
      ok = !!(speedResult.ok && pitchResult.ok);
      if (ok) {
        applied += 1;
      } else {
        skipped += 1;
        warnings.push((target.clipName || "오디오 클립") + ": " + (pitchResult.error || speedResult.error || "적용 실패"));
      }
      results.push({
        ok: ok,
        clipName: target.clipName,
        audioTrackIndex: target.audioTrackIndex,
        clipIndex: target.clipIndex,
        speedApplied: !!speedResult.ok,
        speedMethod: speedResult.method || "",
        pitchApplied: !!pitchResult.ok,
        pitchParameter: pitchResult.parameterName || "",
        addedPitchEffect: !!pitchResult.addedEffect,
        error: ok ? "" : (pitchResult.error || speedResult.error || "적용 실패")
      });
    }
    return {
      type: "applyAudioSpeedPitch",
      selectedCount: targets.length,
      speedPercent: speedPercent,
      pitchSemitones: pitchSemitones,
      applied: applied,
      skipped: skipped,
      unsupported: skipped > 0,
      warnings: warnings,
      results: results
    };
  }

  function applyAction(action) {
    var type = action && action.type ? String(action.type) : "";
    if (!type) {
      throw new Error("Action is missing type.");
    }
    if (type === "inspectSelectedAudioClips") {
      return inspectSelectedAudioClips(action);
    }
    if (type === "applyAudioSpeedPitch") {
      return applyAudioSpeedPitch(action);
    }
    if (type === "addSequenceMarker") {
      return addSequenceMarker(action);
    }
    if (type === "setTrackMute") {
      return setTrackMute(action);
    }
    if (type === "selectClip") {
      return selectClip(action);
    }
    if (type === "importMedia") {
      return importMedia(action);
    }
    if (type === "insertProjectItem") {
      return insertProjectItem(action);
    }
    if (type === "overwriteProjectItem") {
      return overwriteProjectItem(action);
    }
    if (type === "importMogrt") {
      return importMogrt(action);
    }
    if (type === "createColorMatte") {
      return createColorMatte(action);
    }
    if (type === "setClipDisabled") {
      return setClipDisabled(action);
    }
    if (type === "moveClip") {
      return moveClip(action);
    }
    if (type === "removeClip") {
      return removeClip(action);
    }
    if (type === "renameClip") {
      return renameClip(action);
    }
    if (type === "createCaptionTrack") {
      return createCaptionTrack(action);
    }
    if (type === "setSequenceInOut") {
      return setSequenceInOut(action);
    }
    if (type === "setWorkArea") {
      return setWorkArea(action);
    }
    if (type === "performSceneEditDetection") {
      return performSceneEditDetection(action);
    }
    if (type === "createSequenceFromProjectSelection") {
      return createSequenceFromProjectSelection(action);
    }
    if (type === "organizeProjectLibrary") {
      return organizeProjectLibrary(action);
    }
    throw new Error("Unsupported Premiere action type: " + type);
  }

  function applyActionPayload(payload) {
    var actions = payload && payload.actions ? payload.actions : payload;
    var results = [];
    var errors = [];
    var i;
    if (!isArray(actions)) {
      throw new Error("Expected an action array or an object with actions.");
    }
    for (i = 0; i < actions.length; i += 1) {
      try {
        results.push(applyAction(actions[i]));
      } catch (actionError) {
        errors.push({
          index: i,
          type: actions[i] && actions[i].type ? String(actions[i].type) : "",
          error: String(actionError)
        });
      }
    }
    return {
      applied: results.length,
      failed: errors.length,
      errors: errors,
      results: results
    };
  }

  global.PremiereAgent = {
    ping: function () {
      return ok({
        message: "PremiereAgent host script is loaded.",
        hostName: hostAppName(),
        premiereHost: true
      });
    },

    chooseLibraryFolder: function () {
      try {
        var folder = Folder.selectDialog("??깆뵠?됰슢??뵳??????醫뤾문");
        if (!folder) {
          return ok({ path: "", name: "" });
        }
        return ok({ path: folder.fsName, name: folder.name });
      } catch (error) {
        return fail(error);
      }
    },

    getContext: function () {
      try {
        return ok(projectContext());
      } catch (error) {
        return fail(error);
      }
    },

    getPromptContext: function () {
      try {
        return ok(projectPromptContext());
      } catch (error) {
        return fail(error);
      }
    },

    applyActions: function (jsonString) {
      try {
        return ok(applyActionPayload(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    },

    prepareSilenceRemoval: function (jsonString) {
      try {
        return ok(prepareSilenceRemoval(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    },

    applySilenceRanges: function (jsonString) {
      try {
        return ok(applySilenceRanges(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    },

    listSilenceTargets: function (jsonString) {
      try {
        return ok(listSilenceTargets(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    },

    resolveSilenceTargets: function (jsonString) {
      try {
        return ok(resolveSilenceTargets(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    },

    undoLastAction: function (jsonString) {
      try {
        return ok(undoLastAction(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    listSubtitleRanges: function (jsonString) {
      try {
        return ok(listSubtitleRanges(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    resolveSubtitleRange: function (jsonString) {
      try {
        return ok(resolveSubtitleRange(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    exportSubtitleTimelineAudio: function (jsonString) {
      try {
        return ok(exportSubtitleTimelineAudio(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    seekTimeline: function (jsonString) {
      try {
        return ok(seekTimeline(parseJson(jsonString)));
      } catch (error) {
        return fail(error);
      }
    },

    createSubtitleNgMarkers: function (jsonString) {
      try {
        return ok(createSubtitleNgMarkers(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    removeSilentSections: function (jsonString) {
      try {
        var payload = parseJson(jsonString);
        if (payload && payload.ranges) {
          return ok(applySilenceRanges(payload));
        }
        return ok(prepareSilenceRemoval(payload));
      } catch (error) {
        return fail(error);
      }
    },

    importLibraryAsset: function (jsonString) {
      try {
        return ok(importLibraryAsset(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    addLibraryAssetToTimeline: function (jsonString) {
      try {
        return ok(addLibraryAssetToTimeline(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    importTtsAsset: function (jsonString) {
      try {
        return ok(importTtsAsset(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    addTtsAssetToTimeline: function (jsonString) {
      try {
        return ok(addTtsAssetToTimeline(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    organizeProjectLibrary: function (jsonString) {
      try {
        return ok(organizeProjectLibrary(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    }
  };
})(this);

