/* global app, File, Folder, Time, qe */
(function (global) {
  var TTS_BIN_NAME = "TF agent TTS";
  var MEDIA_BIN_NAME = "TF agent Media";
  var PASTE_BIN_NAME = "TF agent Paste";
  var FRAME_AI_BIN_NAME = "TF agent Frame AI";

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
      if (collection.getItemAt) {
        return collection.getItemAt(index);
      }
      if (collection.getEffectAt) {
        return collection.getEffectAt(index);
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

  function placedFileAudioClipCount(track) {
    var clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
    var count = collectionCount(clips);
    var clip;
    var start;
    var end;
    var result = 0;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      start = timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN);
      end = timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN);
      if (!isNaN(start) && !isNaN(end) && end > start && mediaPathFromClip(clip)) {
        result += 1;
      }
    }
    return result;
  }

  function multicamAudioTrackListContext(sequence) {
    var tracks = safeValue(function () { return sequence && sequence.audioTracks ? sequence.audioTracks : null; }, null);
    var sourceTrackCount = collectionCount(tracks);
    var eligibleTrackCount = 0;
    var result = [];
    var track;
    var context;
    var clipCount;
    var i;
    for (i = 0; i < sourceTrackCount; i += 1) {
      track = itemAt(tracks, i);
      clipCount = placedFileAudioClipCount(track);
      if (!clipCount) {
        continue;
      }
      eligibleTrackCount += 1;
      if (result.length >= 24) {
        continue;
      }
      context = trackContext(track, i);
      context.placedFileAudioClipCount = clipCount;
      context.hasPlacedFileAudioClip = true;
      result.push(context);
    }
    return {
      count: eligibleTrackCount,
      tracks: result,
      tracksTruncated: eligibleTrackCount > result.length,
      sourceTrackCount: sourceTrackCount,
      ignoredTrackCount: sourceTrackCount - eligibleTrackCount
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
      if (value.secs !== undefined) {
        return Number(value.secs);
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
    var labels = ["Timeline"];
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
    var identity = sequenceIdentity(sequence);
    var expectedKey = String(firstValue(payload || {}, ["sequenceKey"], "") || "");
    var seconds = Math.max(0, numeric(firstValue(payload || {}, ["time", "seconds", "start", "timelineStart"], 0), 0));
    var ticks = ticksFromSeconds(seconds);
    if (expectedKey && identity.sequenceKey && expectedKey !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh silence clips and scan again.");
    }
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
      sourceProjectItemNodeId: safeValue(function () { return String(clip.projectItem && clip.projectItem.nodeId ? clip.projectItem.nodeId : ""); }, ""),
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
    return [];
  }

  function listSilenceAnalysisRanges(sequence) {
    var ranges = [];
    var inOut = sequenceInOutTimelineRange(sequence);
    var bounds = audioTimelineBounds(sequence);
    var selected = selectedTimelineRange(sequence);
    var start = bounds.end > bounds.start ? bounds.start : 0;
    var end = bounds.end;
    if (selected) {
      addSubtitleRange(ranges, sequence, "selected", subtitleSelectedRangeLabel(selected), selected.start, selected.end, true, selected);
    }
    if (inOut) {
      addSubtitleRange(ranges, sequence, "inout", "In/Out range", inOut.start, inOut.end, !ranges.length);
    }
    addSubtitleRange(ranges, sequence, "sequence", "Full sequence", start, end, !ranges.length);
    return ranges;
  }

  function listSilenceTargets(payload) {
    var options = payload || {};
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var allTargets = listAudioTargets(sequence, options.scope, false);
    var primaryTargets = primaryAudioTargets(allTargets);
    var analysisRanges = listSilenceAnalysisRanges(sequence);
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
      analysisRanges: analysisRanges,
      defaultAnalysisRangeIds: analysisRanges.length ? [analysisRanges[0].id] : [],
      allAudioTargetCount: allTargets.length,
      secondaryAudioTargetCount: allTargets.length - primaryTargets.length,
      defaultTargetIds: defaultPrimaryTargetIds(primaryTargets, options.scope)
    };
  }

  function setSilenceSelectionInOut(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var selected;
    var ranges;
    ensureSilencePayloadMatchesSequence(sequence, payload || {});
    selected = selectedTimelineRange(sequence);
    if (!selected) {
      throw new Error("Select a clip in the active sequence, then choose the current selection again.");
    }
    if (!sequence.setInPoint || !sequence.setOutPoint) {
      throw new Error("This Premiere Pro host cannot set the active sequence In/Out range.");
    }
    sequence.setInPoint(Math.max(0, selected.start));
    sequence.setOutPoint(Math.max(0, selected.end));
    ranges = listSilenceAnalysisRanges(sequence);
    return {
      sequenceKey: identity.sequenceKey,
      analysisRange: ranges.length ? ranges[0] : null,
      inPoint: Math.max(0, selected.start),
      outPoint: Math.max(0, selected.end)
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

  function pushUniqueText(list, value) {
    var text = trimText(value);
    var i;
    if (!text) {
      return;
    }
    for (i = 0; i < list.length; i += 1) {
      if (list[i] === text) {
        return;
      }
    }
    list.push(text);
  }

  function clipProjectItem(clip) {
    return safeValue(function () {
      return clip && clip.projectItem ? clip.projectItem : null;
    }, null);
  }

  function timelineTrackContainsClip(tracks, selectedClip) {
    var trackCount = collectionCount(tracks);
    var selectedNodeId = safeValue(function () { return String(selectedClip && selectedClip.nodeId || ""); }, "");
    var track;
    var clips;
    var clipCount;
    var candidate;
    var candidateNodeId;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track ? track.clips : null; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        candidate = itemAt(clips, j);
        if (candidate === selectedClip) {
          return true;
        }
        candidateNodeId = safeValue(function () { return String(candidate && candidate.nodeId || ""); }, "");
        if (selectedNodeId && candidateNodeId === selectedNodeId) {
          return true;
        }
      }
    }
    return false;
  }

  function timelineSelectionMediaType(sequence, clip) {
    var mediaType = lowerText(safeValue(function () { return String(clip && clip.mediaType || ""); }, ""));
    if (mediaType.indexOf("video") >= 0) {
      return "video";
    }
    if (mediaType.indexOf("audio") >= 0) {
      return "audio";
    }
    if (timelineTrackContainsClip(safeValue(function () { return sequence.videoTracks; }, null), clip)) {
      return "video";
    }
    if (timelineTrackContainsClip(safeValue(function () { return sequence.audioTracks; }, null), clip)) {
      return "audio";
    }
    return "";
  }

  function selectedTimelineRange(sequence) {
    var selection = safeValue(function () { return sequence.getSelection ? sequence.getSelection() : null; }, null);
    var count = collectionCount(selection);
    var start = NaN;
    var end = NaN;
    var clipNames = [];
    var sourceProjectItemNames = [];
    var sourceProjectItemNodeIds = [];
    var selectedClips = [];
    var selectedClipIndexByKey = {};
    var logicalSelectionGroups = {};
    var nestedSequence = false;
    var selectedItemCount = 0;
    var clip;
    var clipStart;
    var clipEnd;
    var clipName;
    var projectItem;
    var projectItemName;
    var projectItemNodeId;
    var mediaType;
    var explicitLinkId;
    var sourceIn;
    var sourceOut;
    var clipSpeed;
    var groupKey;
    var group;
    var mediaTypeCount;
    var sourceIdentity;
    var detailKey;
    var detailIndex;
    var clipNodeId;
    var clipDetail;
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
      clipName = safeValue(function () { return String(clip.name || ""); }, "");
      pushUniqueText(clipNames, clipName);
      projectItem = clipProjectItem(clip);
      projectItemName = safeValue(function () { return projectItem && projectItem.name ? String(projectItem.name || "") : ""; }, "");
      projectItemNodeId = safeValue(function () { return projectItem && projectItem.nodeId ? String(projectItem.nodeId || "") : ""; }, "");
      pushUniqueText(sourceProjectItemNames, projectItemName);
      pushUniqueText(sourceProjectItemNodeIds, projectItemNodeId);
      mediaType = timelineSelectionMediaType(sequence, clip);
      sourceIdentity = lowerText(projectItemName || clipName || projectItemNodeId);
      explicitLinkId = autoEditSnapshotExplicitLinkId(clip);
      if (explicitLinkId) {
        groupKey = "link|" + explicitLinkId;
        detailKey = groupKey + "|occurrence:1";
        if (!logicalSelectionGroups[groupKey]) {
          logicalSelectionGroups[groupKey] = true;
          selectedItemCount += 1;
        }
      } else if (sourceIdentity && mediaType) {
        sourceIn = timeSeconds(safeValue(function () { return clip.inPoint; }, null), clipStart);
        sourceOut = timeSeconds(safeValue(function () { return clip.outPoint; }, null), clipEnd);
        clipSpeed = safeValue(function () { return clip && clip.getSpeed ? String(clip.getSpeed()) : ""; }, "");
        groupKey = [sourceIdentity, Math.round(clipStart * 1000), Math.round(clipEnd * 1000),
          Math.round(sourceIn * 1000), Math.round(sourceOut * 1000), clipSpeed].join("|");
        group = logicalSelectionGroups[groupKey] || { count: 0, mediaTypes: {} };
        mediaTypeCount = Number(group.mediaTypes[mediaType] || 0) + 1;
        group.mediaTypes[mediaType] = mediaTypeCount;
        detailKey = groupKey + "|occurrence:" + mediaTypeCount;
        if (mediaTypeCount > group.count) {
          group.count = mediaTypeCount;
          selectedItemCount += 1;
        }
        logicalSelectionGroups[groupKey] = group;
      } else {
        selectedItemCount += 1;
        detailKey = "item|" + String(safeValue(function () { return clip && clip.nodeId ? clip.nodeId : i; }, i));
      }
      clipNodeId = safeValue(function () { return String(clip && clip.nodeId || ""); }, "");
      clipDetail = {
        id: clipNodeId || detailKey,
        clipName: clipName,
        fileName: projectItemName || clipName,
        projectItemNodeId: projectItemNodeId,
        mediaType: mediaType,
        timelineStart: clipStart,
        timelineEnd: clipEnd,
        duration: clipEnd - clipStart
      };
      detailIndex = selectedClipIndexByKey[detailKey];
      if (detailIndex === undefined) {
        selectedClipIndexByKey[detailKey] = selectedClips.length;
        selectedClips.push(clipDetail);
      } else if (mediaType === "audio" && selectedClips[detailIndex].mediaType !== "audio") {
        selectedClips[detailIndex] = clipDetail;
      }
      if (projectItemIsSequence(projectItem)) {
        nestedSequence = true;
      }
    }
    if (isNaN(start) || isNaN(end) || end <= start) {
      return null;
    }
    return {
      start: start,
      end: end,
      selectedClipName: clipNames.length ? clipNames[0] : "",
      selectedClipNames: clipNames,
      selectedItemCount: selectedItemCount,
      sourceProjectItemName: sourceProjectItemNames.length ? sourceProjectItemNames[0] : "",
      sourceProjectItemNames: sourceProjectItemNames,
      sourceProjectItemNodeId: sourceProjectItemNodeIds.length ? sourceProjectItemNodeIds[0] : "",
      sourceProjectItemNodeIds: sourceProjectItemNodeIds,
      selectedClips: selectedClips,
      sourceKind: nestedSequence ? "nestedSequence" : (sourceProjectItemNames.length ? "projectItem" : "timelineSelection"),
      nestedSequence: nestedSequence
    };
  }

  function subtitleSelectedRangeLabel(selected) {
    var name = selected && selected.selectedClipName ? selected.selectedClipName : "";
    var count = Number(selected && selected.selectedItemCount ? selected.selectedItemCount : 0);
    if (count > 1) {
      return "현재 선택 클립 " + count + "개";
    }
    if (selected && selected.nestedSequence && name) {
      return "현재 선택 중첩 클립: " + name;
    }
    if (name) {
      return "현재 선택 클립: " + name;
    }
    return "현재 선택 클립";
  }

  function applySubtitleRangeMetadata(range, metadata) {
    var names;
    var ids;
    var clips;
    var i;
    if (!range || !metadata) {
      return range;
    }
    if (metadata.selectedClipName) {
      range.selectedClipName = metadata.selectedClipName;
    }
    if (metadata.selectedItemCount !== undefined) {
      range.selectedItemCount = metadata.selectedItemCount;
    }
    if (metadata.sourceProjectItemName) {
      range.sourceProjectItemName = metadata.sourceProjectItemName;
    }
    if (metadata.sourceProjectItemNodeId) {
      range.sourceProjectItemNodeId = metadata.sourceProjectItemNodeId;
    }
    if (metadata.sourceKind) {
      range.sourceKind = metadata.sourceKind;
    }
    if (metadata.nestedSequence !== undefined) {
      range.nestedSequence = !!metadata.nestedSequence;
    }
    names = metadata.selectedClipNames || [];
    if (isArray(names) && names.length) {
      range.selectedClipNames = [];
      for (i = 0; i < names.length; i += 1) {
        range.selectedClipNames.push(String(names[i] || ""));
      }
    }
    names = metadata.sourceProjectItemNames || [];
    if (isArray(names) && names.length) {
      range.sourceProjectItemNames = [];
      for (i = 0; i < names.length; i += 1) {
        range.sourceProjectItemNames.push(String(names[i] || ""));
      }
    }
    ids = metadata.sourceProjectItemNodeIds || [];
    if (isArray(ids) && ids.length) {
      range.sourceProjectItemNodeIds = [];
      for (i = 0; i < ids.length; i += 1) {
        range.sourceProjectItemNodeIds.push(String(ids[i] || ""));
      }
    }
    clips = metadata.selectedClips || [];
    if (isArray(clips) && clips.length) {
      range.selectedClips = [];
      for (i = 0; i < clips.length; i += 1) {
        range.selectedClips.push({
          id: String(clips[i].id || ""),
          clipName: String(clips[i].clipName || ""),
          fileName: String(clips[i].fileName || clips[i].clipName || ""),
          projectItemNodeId: String(clips[i].projectItemNodeId || ""),
          mediaType: String(clips[i].mediaType || ""),
          timelineStart: numeric(clips[i].timelineStart, 0),
          timelineEnd: numeric(clips[i].timelineEnd, 0),
          duration: numeric(clips[i].duration, 0)
        });
      }
    }
    return range;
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

  function sequenceCollectionCount(collection) {
    if (!collection) {
      return 0;
    }
    return safeValue(function () {
      if (collection.numSequences !== undefined) {
        return Number(collection.numSequences);
      }
      return collectionCount(collection);
    }, 0);
  }

  function projectSequenceSummary(sequence, index, activeKey) {
    var identity = sequenceIdentity(sequence);
    var projectItem = safeValue(function () { return sequence.projectItem || null; }, null);
    return {
      index: index,
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      name: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd,
      active: !!(activeKey && identity.sequenceKey && activeKey === identity.sequenceKey),
      hasProjectItem: !!projectItem,
      projectItemNodeId: projectItem ? safeValue(function () { return String(projectItem.nodeId || ""); }, "") : "",
      projectItemName: projectItem ? safeValue(function () { return String(projectItem.name || ""); }, "") : "",
      treePath: projectItem ? safeValue(function () { return String(projectItem.treePath || ""); }, "") : ""
    };
  }

  function listProjectSequences(payload) {
    var project = activeProject();
    var sequences;
    var count;
    var limit = integerNumber(firstValue(payload || {}, ["limit"], 500), 500, 1, 5000);
    var active = activeSequence(project);
    var activeIdentity = active ? sequenceIdentity(active) : null;
    var activeKey = activeIdentity ? activeIdentity.sequenceKey : "";
    var result = [];
    var sequence;
    var i;
    if (!project) {
      throw new Error("Premiere Pro project is not available.");
    }
    sequences = safeValue(function () { return project.sequences || null; }, null);
    count = sequenceCollectionCount(sequences);
    for (i = 0; i < count && result.length < limit; i += 1) {
      sequence = itemAt(sequences, i);
      if (sequence) {
        result.push(projectSequenceSummary(sequence, i, activeKey));
      }
    }
    return {
      type: "listProjectSequences",
      sequences: result,
      count: count,
      truncated: count > result.length,
      activeSequence: activeIdentity || null
    };
  }

  function findProjectSequence(payload) {
    var project = activeProject();
    var sequences;
    var count;
    var requestedID = String(firstValue(payload || {}, ["sequenceID", "id"], "") || "");
    var requestedKey = String(firstValue(payload || {}, ["sequenceKey"], "") || "");
    var requestedIndex = firstValue(payload || {}, ["index"], null);
    var sequence;
    var identity;
    var i;
    if (!project) {
      throw new Error("Premiere Pro project is not available.");
    }
    sequences = safeValue(function () { return project.sequences || null; }, null);
    count = sequenceCollectionCount(sequences);
    if (requestedIndex !== null && requestedIndex !== undefined && requestedIndex !== "") {
      sequence = itemAt(sequences, integerNumber(requestedIndex, -1, -1, count - 1));
      if (sequence) {
        return sequence;
      }
    }
    for (i = 0; i < count; i += 1) {
      sequence = itemAt(sequences, i);
      if (!sequence) {
        continue;
      }
      identity = sequenceIdentity(sequence);
      if ((requestedID && identity.sequenceID === requestedID) || (requestedKey && identity.sequenceKey === requestedKey)) {
        return sequence;
      }
    }
    return null;
  }

  function openProjectSequence(payload) {
    var project = activeProject();
    var sequence = findProjectSequence(payload || {});
    var identity;
    var active;
    var activeIdentity;
    var openResult = null;
    if (!project) {
      throw new Error("Premiere Pro project is not available.");
    }
    if (!sequence) {
      throw new Error("Selected sequence was not found in the current project.");
    }
    identity = sequenceIdentity(sequence);
    if (!identity.sequenceID) {
      throw new Error("Selected sequence does not expose a sequenceID, so it cannot be opened safely.");
    }
    if (!project.openSequence) {
      throw new Error("This Premiere Pro host does not support opening a sequence by sequenceID.");
    }
    openResult = safeValue(function () {
      return project.openSequence(identity.sequenceID);
    }, null);
    active = activeSequence(project);
    activeIdentity = active ? sequenceIdentity(active) : null;
    if (!activeIdentity || activeIdentity.sequenceKey !== identity.sequenceKey) {
      throw new Error("Selected sequence could not be made active. Open it in Premiere and refresh again.");
    }
    return {
      type: "openProjectSequence",
      opened: true,
      openResult: !!openResult,
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd,
      activeSequence: activeIdentity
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

  function subtitleRangeObject(sequence, mode, label, start, end, selected, includeSegments, metadata) {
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
    return applySubtitleRangeMetadata(range, metadata);
  }

  function addSubtitleRange(ranges, sequence, mode, label, start, end, selected, metadata) {
    var i;
    if (isNaN(start) || isNaN(end) || end <= start) {
      return;
    }
    for (i = 0; i < ranges.length; i += 1) {
      if (ranges[i].mode === mode && Math.abs(ranges[i].timelineStart - start) < 0.02 && Math.abs(ranges[i].timelineEnd - end) < 0.02) {
        if (selected) {
          ranges[i].selected = true;
        }
        applySubtitleRangeMetadata(ranges[i], metadata);
        return;
      }
    }
    ranges.push(subtitleRangeObject(sequence, mode, label, start, end, selected, false, metadata));
  }

  function listSubtitleRanges(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var ranges = [];
    var selected = selectedTimelineRange(sequence);
    var inOut = sequenceInOutTimelineRange(sequence);
    var bounds = audioTimelineBounds(sequence);
    var start = bounds.end > bounds.start ? bounds.start : 0;
    var end = bounds.end;
    if (selected) {
      addSubtitleRange(ranges, sequence, "selected", subtitleSelectedRangeLabel(selected), selected.start, selected.end, true, selected);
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
    var range;
    if (isNaN(start) || isNaN(end) || end <= start) {
      return null;
    }
    mode = String(firstValue(source, ["mode"], "selected") || "selected");
    label = String(firstValue(source, ["modeLabel", "title"], mode === "sequence" ? "Full sequence" : "Selected range") || "Selected range");
    range = {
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
    return applySubtitleRangeMetadata(range, source);
  }

  function refreshSubtitleRangeFromTimeline(sequence, range) {
    var mode = String(range && range.mode || "selected");
    var live = null;
    var bounds;
    var start;
    var end;
    if (mode === "selected") {
      live = selectedTimelineRange(sequence);
    } else if (mode === "inout") {
      live = sequenceInOutTimelineRange(sequence);
    } else if (mode === "sequence") {
      bounds = audioTimelineBounds(sequence);
      start = bounds.end > bounds.start ? bounds.start : 0;
      end = bounds.end;
      live = end > start ? { start: start, end: end } : null;
    }
    if (!live || isNaN(Number(live.start)) || isNaN(Number(live.end)) || Number(live.end) <= Number(live.start)) {
      return null;
    }
    range.timelineStart = Math.max(0, Number(live.start));
    range.timelineEnd = Number(live.end);
    range.duration = range.timelineEnd - range.timelineStart;
    range.id = subtitleRangeId(mode, range.timelineStart, range.timelineEnd);
    return applySubtitleRangeMetadata(range, live);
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
    selected = refreshSubtitleRangeFromTimeline(sequence, selected);
    if (!selected) {
      throw new Error("The current subtitle range is no longer available. Select the trimmed clip or range again.");
    }
    selected = subtitleRangeObject(sequence, selected.mode, selected.modeLabel, selected.timelineStart, selected.timelineEnd, true, true, selected);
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
    var exportSucceeded = false;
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
      exportSucceeded = true;
    } finally {
      if ((target.mode !== "selected" && target.mode !== "sequence") || !exportSucceeded) {
        restoreSequenceInOut(sequence, previousIn, previousOut);
      }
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

  function cropSilenceTargetToAnalysisRange(target, range) {
    var targetStart = numeric(target && target.timelineStart, NaN);
    var targetEnd = numeric(target && target.timelineEnd, NaN);
    var rangeStart = numeric(range && range.timelineStart, NaN);
    var rangeEnd = numeric(range && range.timelineEnd, NaN);
    var overlapStart;
    var overlapEnd;
    var sourceIn;
    var sourceOut;
    var sourceScale;
    var cropped;
    if (isNaN(targetStart) || isNaN(targetEnd) || targetEnd <= targetStart ||
        isNaN(rangeStart) || isNaN(rangeEnd) || rangeEnd <= rangeStart) {
      return null;
    }
    overlapStart = Math.max(targetStart, rangeStart);
    overlapEnd = Math.min(targetEnd, rangeEnd);
    if (overlapEnd <= overlapStart) {
      return null;
    }
    sourceIn = numeric(target.sourceIn, 0);
    sourceOut = numeric(target.sourceOut, sourceIn + (targetEnd - targetStart));
    if (sourceOut <= sourceIn) {
      sourceOut = sourceIn + (targetEnd - targetStart);
    }
    sourceScale = (sourceOut - sourceIn) / Math.max(0.001, targetEnd - targetStart);
    cropped = copySilencePayload(target);
    cropped.timelineStart = overlapStart;
    cropped.timelineEnd = overlapEnd;
    cropped.sourceIn = sourceIn + ((overlapStart - targetStart) * sourceScale);
    cropped.sourceOut = sourceIn + ((overlapEnd - targetStart) * sourceScale);
    cropped.duration = overlapEnd - overlapStart;
    cropped.analysisRangeId = String(range.id || "");
    cropped.analysisRangeMode = String(range.mode || "");
    return cropped;
  }

  function resolveSilenceAnalysisRange(sequence, payload) {
    var requested = payload && payload.options && payload.options.analysisRange
      ? payload.options.analysisRange
      : (payload && payload.analysisRange ? payload.analysisRange : null);
    var range = subtitlePayloadRange(requested);
    if (!range) {
      return null;
    }
    range = refreshSubtitleRangeFromTimeline(sequence, range);
    if (!range) {
      throw new Error("The selected silence analysis range is no longer available. Refresh the range list and try again.");
    }
    return range;
  }

  function resolveSilenceTargets(payload) {
    var options = payload && payload.options ? payload.options : payload || {};
    var sequence = requireActiveSequence();
    var ids = targetIdsFromPayload(payload || {});
    var allTargets = listAudioTargets(sequence, options.scope, true);
    var targets = primaryAudioTargets(allTargets);
    var resolved = [];
    var requests = targetRequestsFromPayload(payload || {}, ids);
    var analysisRange;
    var cropped;
    var seen = {};
    var fallbackIds;
    var i;
    var j;
    ensureSilencePayloadMatchesSequence(sequence, payload);
    analysisRange = resolveSilenceAnalysisRange(sequence, payload || {});
    if (analysisRange) {
      for (i = 0; i < targets.length; i += 1) {
        cropped = cropSilenceTargetToAnalysisRange(targets[i], analysisRange);
        if (cropped) {
          resolved.push(cropped);
        }
      }
      if (!resolved.length) {
        throw new Error("The selected silence analysis range does not contain A1 audio clips.");
      }
      return {
        targets: resolved,
        analysisRange: analysisRange,
        allAudioTargetCount: allTargets.length,
        secondaryAudioTargetCount: allTargets.length - targets.length
      };
    }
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
      throw new Error("Selected A1 audio clips were not found in the active sequence. Refresh the clip list and try again.");
    }
    return {
      targets: resolved,
      allAudioTargetCount: allTargets.length,
      secondaryAudioTargetCount: allTargets.length - targets.length
    };
  }

  function collectSelectedSilenceClipItems(sequence, mediaType, tracks) {
    var result = [];
    var trackCount = collectionCount(tracks);
    var track;
    var clips;
    var clip;
    var clipCount;
    var start;
    var end;
    var projectItem;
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
        start = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
        end = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
        if (isNaN(start) || isNaN(end) || end <= start) {
          continue;
        }
        projectItem = clipProjectItem(clip);
        result.push({
          clip: clip,
          mediaType: mediaType,
          trackIndex: i,
          clipIndex: j,
          clipName: safeValue(function () { return String(clip.name || ""); }, ""),
          nodeId: safeValue(function () { return String(clip.nodeId || ""); }, ""),
          projectItemNodeId: safeValue(function () { return projectItem ? String(projectItem.nodeId || "") : ""; }, ""),
          timelineStart: start,
          timelineEnd: end
        });
      }
    }
    return result;
  }

  function selectedSilenceClipSnapshot(sequence, includeMediaPath) {
    var identity = sequenceIdentity(sequence);
    var videoItems = collectSelectedSilenceClipItems(
      sequence,
      "video",
      safeValue(function () { return sequence.videoTracks; }, null)
    );
    var audioItems = collectSelectedSilenceClipItems(
      sequence,
      "audio",
      safeValue(function () { return sequence.audioTracks; }, null)
    );
    var items = videoItems.concat(audioItems);
    var targets = [];
    var defaultTargetIds = [];
    var selectionParts = [];
    var start = NaN;
    var end = NaN;
    var overlapStart = NaN;
    var overlapEnd = NaN;
    var hasProjectItemIdentity = false;
    var linkedProjectItemFound = false;
    var item;
    var target;
    var i;
    var j;
    if (videoItems.length !== 1 || !audioItems.length) {
      throw new Error("Select one linked video clip and its audio clip in the active sequence.");
    }
    for (i = 0; i < videoItems.length; i += 1) {
      for (j = 0; j < audioItems.length; j += 1) {
        if (videoItems[i].projectItemNodeId && audioItems[j].projectItemNodeId) {
          hasProjectItemIdentity = true;
          if (videoItems[i].projectItemNodeId === audioItems[j].projectItemNodeId) {
            linkedProjectItemFound = true;
          }
        }
      }
    }
    if (hasProjectItemIdentity && !linkedProjectItemFound) {
      throw new Error("The selected video and audio do not belong to the same linked source clip.");
    }
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      start = isNaN(start) ? item.timelineStart : Math.min(start, item.timelineStart);
      end = isNaN(end) ? item.timelineEnd : Math.max(end, item.timelineEnd);
      overlapStart = isNaN(overlapStart) ? item.timelineStart : Math.max(overlapStart, item.timelineStart);
      overlapEnd = isNaN(overlapEnd) ? item.timelineEnd : Math.min(overlapEnd, item.timelineEnd);
      selectionParts.push([
        item.mediaType,
        item.trackIndex,
        item.clipIndex,
        item.nodeId,
        item.projectItemNodeId,
        Math.round(item.timelineStart * 1000),
        Math.round(item.timelineEnd * 1000)
      ].join(":"));
    }
    if (isNaN(overlapStart) || isNaN(overlapEnd) || overlapEnd <= overlapStart + 0.02) {
      throw new Error("The selected video and audio clips do not overlap as one linked clip group.");
    }
    for (i = 0; i < audioItems.length; i += 1) {
      target = clipTarget(
        sequence,
        audioItems[i].clip,
        audioItems[i].trackIndex,
        audioItems[i].clipIndex,
        includeMediaPath
      );
      target.workMode = "clip";
      targets.push(target);
      defaultTargetIds.push(targets[targets.length - 1].id);
    }
    return {
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      selectionKey: identity.sequenceKey + "|" + selectionParts.join("|"),
      selectedItemCount: items.length,
      selectedVideoCount: videoItems.length,
      selectedAudioCount: audioItems.length,
      selectedClipName: videoItems[0].clipName || audioItems[0].clipName || "Selected clip",
      timelineStart: start,
      timelineEnd: end,
      duration: end - start,
      videoItems: videoItems,
      audioItems: audioItems,
      targets: targets,
      defaultTargetIds: defaultTargetIds
    };
  }

  function publicSilenceClipSelection(snapshot) {
    return {
      type: "inspectSilenceClipSelection",
      workMode: "clip",
      sequenceKey: snapshot.sequenceKey,
      sequenceID: snapshot.sequenceID,
      sequenceName: snapshot.sequenceName,
      selectionKey: snapshot.selectionKey,
      selectedItemCount: snapshot.selectedItemCount,
      selectedVideoCount: snapshot.selectedVideoCount,
      selectedAudioCount: snapshot.selectedAudioCount,
      selectedClipName: snapshot.selectedClipName,
      timelineStart: snapshot.timelineStart,
      timelineEnd: snapshot.timelineEnd,
      duration: snapshot.duration,
      targets: snapshot.targets,
      defaultTargetIds: snapshot.defaultTargetIds
    };
  }

  function ensureSilenceClipSelectionMatches(snapshot, payload) {
    var expectedSelectionKey = String(firstValue(payload || {}, ["selectionKey"], "") || "");
    ensureSilencePayloadMatchesSequence(requireActiveSequence(), payload || {});
    if (!expectedSelectionKey || snapshot.selectionKey !== expectedSelectionKey) {
      throw new Error("Timeline clip selection changed. Confirm the selected linked clip again.");
    }
  }

  function inspectSilenceClipSelection() {
    return publicSilenceClipSelection(selectedSilenceClipSnapshot(requireActiveSequence(), false));
  }

  function resolveSilenceClipSelection(payload) {
    var snapshot = selectedSilenceClipSnapshot(requireActiveSequence(), true);
    ensureSilenceClipSelectionMatches(snapshot, payload || {});
    return publicSilenceClipSelection(snapshot);
  }

  function silenceTrackTargetState(sequence) {
    var result = { video: [], audio: [] };
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var i;
    for (i = 0; i < collectionCount(videoTracks); i += 1) {
      result.video.push(!!safeValue(function () { return itemAt(videoTracks, i).isTargeted(); }, false));
    }
    for (i = 0; i < collectionCount(audioTracks); i += 1) {
      result.audio.push(!!safeValue(function () { return itemAt(audioTracks, i).isTargeted(); }, false));
    }
    return result;
  }

  function setSilenceTrackTargets(sequence, snapshot, savedState) {
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var selectedVideo = {};
    var selectedAudio = {};
    var isRestore = !!savedState;
    var i;
    for (i = 0; i < snapshot.videoItems.length; i += 1) {
      selectedVideo[String(snapshot.videoItems[i].trackIndex)] = true;
    }
    for (i = 0; i < snapshot.audioItems.length; i += 1) {
      selectedAudio[String(snapshot.audioItems[i].trackIndex)] = true;
    }
    for (i = 0; i < collectionCount(videoTracks); i += 1) {
      if (itemAt(videoTracks, i).setTargeted) {
        itemAt(videoTracks, i).setTargeted(
          isRestore ? !!savedState.video[i] : !!selectedVideo[String(i)],
          false
        );
      }
    }
    for (i = 0; i < collectionCount(audioTracks); i += 1) {
      if (itemAt(audioTracks, i).setTargeted) {
        itemAt(audioTracks, i).setTargeted(
          isRestore ? !!savedState.audio[i] : !!selectedAudio[String(i)],
          false
        );
      }
    }
  }

  function createTemporarySilenceSubsequence(sequence, snapshot) {
    var savedTargets = silenceTrackTargetState(sequence);
    var originalIn = safeValue(function () {
      return sequence.getInPointAsTime ? sequence.getInPointAsTime() : sequence.getInPoint();
    }, null);
    var originalOut = safeValue(function () {
      return sequence.getOutPointAsTime ? sequence.getOutPointAsTime() : sequence.getOutPoint();
    }, null);
    var temporarySequence;
    if (!sequence.createSubsequence) {
      throw new Error("This Premiere Pro host does not support createSubsequence().");
    }
    try {
      setSilenceTrackTargets(sequence, snapshot, null);
      sequence.setInPoint(snapshot.timelineStart);
      sequence.setOutPoint(snapshot.timelineEnd);
      temporarySequence = sequence.createSubsequence(false);
    } finally {
      setSilenceTrackTargets(sequence, snapshot, savedTargets);
      if (originalIn !== null && originalIn !== undefined && sequence.setInPoint) {
        sequence.setInPoint(originalIn);
      }
      if (originalOut !== null && originalOut !== undefined && sequence.setOutPoint) {
        sequence.setOutPoint(originalOut);
      }
    }
    if (!temporarySequence) {
      throw new Error("Premiere Pro did not create the temporary silence work sequence.");
    }
    safeValue(function () {
      temporarySequence.name = "TF Silence · " + snapshot.selectedClipName;
      return true;
    }, false);
    return temporarySequence;
  }

  function openSilenceSequence(sequence) {
    var project = activeProject();
    var identity = sequenceIdentity(sequence);
    if (!project || !project.openSequence || !identity.sequenceID) {
      throw new Error("Premiere Pro cannot open the temporary silence work sequence.");
    }
    project.openSequence(identity.sequenceID);
    return identity;
  }

  function copySilencePayload(source) {
    var result = {};
    var key;
    for (key in (source || {})) {
      if ((source || {}).hasOwnProperty(key)) {
        result[key] = source[key];
      }
    }
    return result;
  }

  function nestedSilenceRanges(payload, nestedTargets, offset) {
    var source = payload && payload.ranges ? payload.ranges : [];
    var ranges = [];
    var range;
    var shifted;
    var targetIds;
    var start;
    var end;
    var i;
    var j;
    for (i = 0; i < source.length; i += 1) {
      range = source[i] || {};
      shifted = copySilencePayload(range);
      start = numeric(range.timelineStart, NaN) - offset;
      end = numeric(range.timelineEnd, NaN) - offset;
      targetIds = [];
      for (j = 0; j < nestedTargets.length; j += 1) {
        if (silenceRangeIntersectsTarget(shifted, nestedTargets[j], start, end, 0.1)) {
          targetIds.push(nestedTargets[j].id);
        }
      }
      if (!targetIds.length) {
        throw new Error("A detected silence range could not be mapped into the temporary sequence.");
      }
      shifted.timelineStart = start;
      shifted.timelineEnd = end;
      shifted.targetId = targetIds[0];
      shifted.targetIds = targetIds;
      ranges.push(shifted);
    }
    return ranges;
  }

  function temporarySilencePayload(payload, temporarySequence, snapshot) {
    var options = copySilencePayload(payload && payload.options ? payload.options : {});
    var identity = sequenceIdentity(temporarySequence);
    var targets = listAudioTargets(temporarySequence, "selectedOrFirst", true);
    var i;
    if (!targets.length) {
      throw new Error("The temporary sequence does not contain the selected linked audio clip.");
    }
    for (i = 0; i < targets.length; i += 1) {
      targets[i].workMode = "clip";
    }
    return {
      options: options,
      sequenceKey: identity.sequenceKey,
      targets: targets,
      target: targets[0],
      ranges: nestedSilenceRanges(payload || {}, targets, snapshot.timelineStart),
      detectedRanges: numeric(payload && payload.detectedRanges, 0),
      keptRanges: numeric(payload && payload.keptRanges, 0),
      truncated: !!(payload && payload.truncated)
    };
  }

  function applySilenceRangesToSelectedClip(payload) {
    var project = activeProject();
    var originalSequence = requireActiveSequence();
    var originalIdentity = sequenceIdentity(originalSequence);
    var snapshot = selectedSilenceClipSnapshot(originalSequence, true);
    var temporarySequence = null;
    var nestedPayload;
    var nestedStats;
    var originalPayload = copySilencePayload(payload || {});
    var originalStats;
    var expectedRangeCount = silencePayloadRangeCount(payload || {});
    var temporarySequenceDeleted = false;
    var originalStarted = false;
    ensureSilenceClipSelectionMatches(snapshot, payload || {});
    originalPayload.sequenceKey = originalIdentity.sequenceKey;
    try {
      temporarySequence = createTemporarySilenceSubsequence(originalSequence, snapshot);
      openSilenceSequence(temporarySequence);
      nestedPayload = temporarySilencePayload(payload || {}, temporarySequence, snapshot);
      nestedStats = applySilenceRanges(nestedPayload);
      if (nestedStats.removedRanges < expectedRangeCount) {
        throw new Error("Temporary sequence validation did not remove every requested silence range.");
      }
      openSilenceSequence(originalSequence);
      originalStarted = true;
      originalStats = applySilenceRanges(originalPayload);
      if (originalStats.removedRanges < expectedRangeCount) {
        throw new Error("Original selected clip did not receive every validated silence cut.");
      }
      if (temporarySequence.close) {
        temporarySequence.close();
      }
      temporarySequenceDeleted = !!(project && project.deleteSequence && project.deleteSequence(temporarySequence));
      if (!temporarySequenceDeleted) {
        throw new Error("Original selected clip was updated, but the temporary silence sequence could not be deleted. Delete '" + temporarySequence.name + "' manually.");
      }
      originalStats.workMode = "clip";
      originalStats.selectionKey = snapshot.selectionKey;
      originalStats.temporarySequenceDeleted = temporarySequenceDeleted;
      originalStats.stagedRemovedRanges = nestedStats.removedRanges;
      return originalStats;
    } catch (error) {
      safeValue(function () {
        openSilenceSequence(originalSequence);
        return true;
      }, false);
      if (!originalStarted && temporarySequence && project && project.deleteSequence) {
        safeValue(function () {
          temporarySequenceDeleted = !!project.deleteSequence(temporarySequence);
          return temporarySequenceDeleted;
        }, false);
      }
      throw error;
    }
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
    return /^\d+[:;]\d{2}[:;]\d{2}[:;]\d{2}$/.test(formatted)
      ? formatted
      : manualTimecode(sequence, seconds);
  }

  function qeRazorTimecode(sequence, seconds) {
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var probeSeconds = Number(seconds) + (frameDuration * 0.25);
    return manualTimecode(sequence, probeSeconds);
  }

  function razorTrack(track, timecode) {
    var beforeCount;
    var afterCount;
    if (!track || !track.razor) {
      return false;
    }
    beforeCount = Number(safeValue(function () { return track.numItems; }, -1));
    track.razor(timecode);
    afterCount = Number(safeValue(function () { return track.numItems; }, -1));
    return beforeCount >= 0 && afterCount > beforeCount;
  }

  function razorAllTracks(sequence, seconds) {
    var timecode;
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
    timecode = qeRazorTimecode(sequence, seconds);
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
    var resolvedTracks = 0;
    var id;
    var target;
    var trackIndex;
    var qeTrack;
    var videoTrackIndices;
    var videoTrackIndex;
    var v;
    if (!hasIds) {
      return razorAllTracks(sequence, seconds);
    }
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
    timecode = qeRazorTimecode(sequence, seconds);
    for (id in ids) {
      if (!ids.hasOwnProperty(id)) {
        continue;
      }
      target = targetMap && targetMap[id] ? targetMap[id] : null;
      if (!target) {
        continue;
      }
      if (Number(target.audioTrackIndex || 0) !== 0) {
        if (String(target.workMode || "") !== "clip") {
          continue;
        }
      }
      trackIndex = integerNumber(target.audioTrackIndex, 0, 0, 9999);
      if (!seenTracks["audio:" + trackIndex]) {
        seenTracks["audio:" + trackIndex] = true;
        qeTrack = safeValue(function () { return qeSequence.getAudioTrackAt(trackIndex); }, null);
        if (qeTrack && qeTrack.razor) {
          resolvedTracks += 1;
        }
        if (razorTrack(qeTrack, timecode)) {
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
        qeTrack = safeValue(function () { return qeSequence.getVideoTrackAt(videoTrackIndex); }, null);
        if (qeTrack && qeTrack.razor) {
          resolvedTracks += 1;
        }
        if (razorTrack(qeTrack, timecode)) {
          hits += 1;
        }
      }
    }
    if (!resolvedTracks) {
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
    var minimumOverlap = 0.001;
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
        : clipStart >= start - tolerance && clipEnd <= end + tolerance && clipEnd > start + minimumOverlap;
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
    var parts;
    var i;
    var j;
    if (!isArray(targets)) {
      return map;
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i] || {};
      if (target.id) {
        map[String(target.id)] = target;
      }
      parts = target.parts || [];
      if (isArray(parts)) {
        for (j = 0; j < parts.length; j += 1) {
          if (parts[j] && parts[j].id) {
            map[String(parts[j].id)] = parts[j];
          }
        }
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
        if (String(target.workMode || "") !== "clip") {
          continue;
        }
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

  function expectedTargetTrackKeys(sequence, range, targetMap) {
    var ids = rangeTargetIdSet(range);
    var result = {};
    var id;
    var target;
    var trackIndex;
    var videoTrackIndices;
    var i;
    for (id in ids) {
      if (!ids.hasOwnProperty(id)) {
        continue;
      }
      target = targetMap && targetMap[id] ? targetMap[id] : null;
      if (!target) {
        continue;
      }
      if (Number(target.audioTrackIndex || 0) !== 0 && String(target.workMode || "") !== "clip") {
        continue;
      }
      trackIndex = integerNumber(target.audioTrackIndex, 0, 0, 9999);
      result["audio:" + trackIndex] = true;
      videoTrackIndices = targetLinkedVideoTrackIndices(sequence, target);
      for (i = 0; i < videoTrackIndices.length; i += 1) {
        result["video:" + videoTrackIndices[i]] = true;
      }
    }
    return result;
  }

  function targetItemsCoverRange(items, expectedKeys, start, end, tolerance) {
    var coverage = {};
    var expectedCount = 0;
    var key;
    var item;
    var list;
    var cursor;
    var i;
    var j;
    var pad = Math.max(0.02, numeric(tolerance, 0.04));
    for (key in expectedKeys) {
      if (expectedKeys.hasOwnProperty(key)) {
        expectedCount += 1;
        coverage[key] = [];
      }
    }
    if (!expectedCount) {
      return false;
    }
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      key = item.mediaType + ":" + item.trackIndex;
      if (coverage[key]) {
        coverage[key].push(item);
      }
    }
    for (key in coverage) {
      if (!coverage.hasOwnProperty(key) || !coverage[key].length) {
        return false;
      }
      list = coverage[key];
      list.sort(function (left, right) { return left.start - right.start; });
      cursor = start;
      for (j = 0; j < list.length; j += 1) {
        if (list[j].start > cursor + pad) {
          return false;
        }
        if (list[j].end > cursor) {
          cursor = list[j].end;
        }
      }
      if (cursor < end - pad) {
        return false;
      }
    }
    return true;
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

  function relinkTargetTrackItems(sequence, targetMap, frameDuration) {
    var originalSelection = safeValue(function () { return sequence.getSelection(); }, []);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var tolerance = Math.max(Number(frameDuration || 0) * 0.5, 0.0001);
    var seenPairs = {};
    var target;
    var audioTrack;
    var videoTrackIndices;
    var audioClip;
    var videoClip;
    var audioSourceId;
    var videoSourceId;
    var i;
    var j;
    var v;
    var k;
    var pairKey;
    if (!sequence || !sequence.linkSelection) {
      return;
    }
    for (i = 0; i < originalSelection.length; i += 1) {
      safeValue(function () { originalSelection[i].setSelected(0, 0); return true; }, false);
    }
    for (k in targetMap) {
      if (!targetMap.hasOwnProperty(k)) {
        continue;
      }
      target = targetMap[k];
      audioTrack = itemAt(audioTracks, integerNumber(target.audioTrackIndex, 0, 0, 9999));
      videoTrackIndices = targetLinkedVideoTrackIndices(sequence, target);
      for (i = 0; audioTrack && i < collectionCount(audioTrack.clips); i += 1) {
        audioClip = itemAt(audioTrack.clips, i);
        audioSourceId = safeValue(function () { return String(audioClip.projectItem.nodeId || ""); }, "");
        for (v = 0; v < videoTrackIndices.length; v += 1) {
          videoTrack = itemAt(videoTracks, videoTrackIndices[v]);
          for (j = 0; videoTrack && j < collectionCount(videoTrack.clips); j += 1) {
            videoClip = itemAt(videoTrack.clips, j);
            videoSourceId = safeValue(function () { return String(videoClip.projectItem.nodeId || ""); }, "");
            if (Math.abs(timeSeconds(audioClip.start, 0) - timeSeconds(videoClip.start, 0)) <= tolerance &&
                Math.abs(timeSeconds(audioClip.end, 0) - timeSeconds(videoClip.end, 0)) <= tolerance &&
                ((audioSourceId && audioSourceId === videoSourceId) || (!audioSourceId && sameText(audioClip.name, videoClip.name)))) {
              pairKey = videoTrackIndices[v] + ":" + audioSourceId + ":" +
                timeSeconds(audioClip.start, 0) + ":" + timeSeconds(audioClip.end, 0);
              if (!seenPairs[pairKey]) {
                seenPairs[pairKey] = true;
                audioClip.setSelected(1, 0);
                videoClip.setSelected(1, 0);
                try {
                  sequence.linkSelection();
                } finally {
                  audioClip.setSelected(0, 0);
                  videoClip.setSelected(0, 0);
                }
              }
              break;
            }
          }
        }
      }
    }
    for (i = 0; i < originalSelection.length; i += 1) {
      safeValue(function () { originalSelection[i].setSelected(1, 0); return true; }, false);
    }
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
          sourceClips: isArray(item.sourceClips) ? item.sourceClips : [],
          targetId: item.targetId !== undefined ? String(item.targetId) : "",
          targetIds: isArray(item.targetIds) ? item.targetIds : [],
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

  var silenceRemovalTransactions = {};
  var silenceRemovalTransactionCounter = 0;

  function silenceProjectItemNodeId(projectItem) {
    return safeValue(function () {
      return projectItem && (projectItem.nodeId !== undefined || projectItem.nodeID !== undefined)
        ? String(projectItem.nodeId !== undefined ? projectItem.nodeId : projectItem.nodeID)
        : "";
    }, "");
  }

  function silenceTimeFingerprint(value) {
    var ticks = safeValue(function () {
      return value && value.ticks !== undefined ? String(value.ticks) : "";
    }, "");
    if (ticks) {
      return ticks;
    }
    return String(Math.round(timeSeconds(value, 0) * 1000000));
  }

  function silenceTrackSnapshot(tracks) {
    var result = [];
    var trackCount = collectionCount(tracks);
    var track;
    var clips;
    var clipCount;
    var clip;
    var projectItem;
    var trackItems;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track && track.clips; }, null);
      clipCount = collectionCount(clips);
      trackItems = [];
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (!clip) {
          continue;
        }
        projectItem = safeValue(function () { return clip.projectItem; }, null);
        trackItems.push([
          safeValue(function () { return String(clip.name || ""); }, ""),
          silenceProjectItemNodeId(projectItem),
          silenceTimeFingerprint(safeValue(function () { return clip.start; }, null)),
          silenceTimeFingerprint(safeValue(function () { return clip.end; }, null)),
          silenceTimeFingerprint(safeValue(function () { return clip.inPoint; }, null)),
          silenceTimeFingerprint(safeValue(function () { return clip.outPoint; }, null))
        ]);
      }
      result.push({
        index: i,
        name: safeValue(function () { return String(track && track.name || ""); }, ""),
        clips: trackItems
      });
    }
    return result;
  }

  function silenceTimelineSnapshot(sequence) {
    return {
      sequenceKey: sequenceIdentity(sequence).sequenceKey,
      videoTracks: silenceTrackSnapshot(safeValue(function () { return sequence.videoTracks; }, null)),
      audioTracks: silenceTrackSnapshot(safeValue(function () { return sequence.audioTracks; }, null))
    };
  }

  function silenceTimelineFingerprint(sequence) {
    return stringify(silenceTimelineSnapshot(sequence));
  }

  function silenceTargetSourceChecks(sequence, payload) {
    var maxRanges = silencePayloadRangeCount(payload || {}) || 1;
    var ranges = normalizeSilenceRanges(payload || {}, maxRanges);
    var targetMap = targetMapFromPayload(payload || {});
    var checks = [];
    var ids;
    var id;
    var target;
    var timelineStart;
    var timelineEnd;
    var sourceIn;
    var sourceOut;
    var scale;
    var overlapStart;
    var overlapEnd;
    var videoTracks;
    var i;
    for (i = 0; i < ranges.length; i += 1) {
      ids = rangeTargetIdSet(ranges[i]);
      for (id in ids) {
        if (!ids.hasOwnProperty(id)) {
          continue;
        }
        target = targetMap[id];
        timelineStart = numeric(target && target.timelineStart, NaN);
        timelineEnd = numeric(target && target.timelineEnd, NaN);
        sourceIn = numeric(target && target.sourceIn, NaN);
        sourceOut = numeric(target && target.sourceOut, NaN);
        if (isNaN(timelineStart) || isNaN(timelineEnd) || isNaN(sourceIn) || isNaN(sourceOut) ||
            timelineEnd <= timelineStart || sourceOut <= sourceIn) {
          checks.push({
            rangeId: ranges[i].id,
            targetId: id,
            invalid: true
          });
          continue;
        }
        overlapStart = Math.max(ranges[i].start, timelineStart);
        overlapEnd = Math.min(ranges[i].end, timelineEnd);
        if (overlapEnd <= overlapStart) {
          continue;
        }
        scale = (sourceOut - sourceIn) / (timelineEnd - timelineStart);
        videoTracks = targetLinkedVideoTrackIndices(sequence, target);
        checks.push({
          rangeId: ranges[i].id,
          targetId: id,
          projectItemNodeId: String(target.sourceProjectItemNodeId || ""),
          clipName: String(target.clipName || ""),
          audioTrackIndex: integerNumber(target.audioTrackIndex, 0, 0, 9999),
          videoTrackIndices: videoTracks,
          sourceStart: sourceIn + ((overlapStart - timelineStart) * scale),
          sourceEnd: sourceIn + ((overlapEnd - timelineStart) * scale)
        });
      }
    }
    return checks;
  }

  function silenceClipSourceCheckDetail(clip, check, tolerance) {
    var projectItem = safeValue(function () { return clip && clip.projectItem; }, null);
    var nodeId = silenceProjectItemNodeId(projectItem);
    var clipIn;
    var clipOut;
    var overlap;
    if (check.projectItemNodeId && nodeId !== check.projectItemNodeId) {
      return false;
    }
    if (!check.projectItemNodeId && check.clipName &&
        safeValue(function () { return String(clip && clip.name || ""); }, "") !== check.clipName) {
      return false;
    }
    clipIn = timeSeconds(safeValue(function () { return clip && clip.inPoint; }, null), NaN);
    clipOut = timeSeconds(safeValue(function () { return clip && clip.outPoint; }, null), NaN);
    if (isNaN(clipIn) || isNaN(clipOut)) {
      return {
        clipName: safeValue(function () { return String(clip && clip.name || ""); }, ""),
        clipIn: null,
        clipOut: null,
        timelineStart: timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN),
        timelineEnd: timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN),
        overlap: null,
        unknownSourceBounds: true
      };
    }
    overlap = Math.min(clipOut, check.sourceEnd) - Math.max(clipIn, check.sourceStart);
    if (overlap <= tolerance) {
      return null;
    }
    return {
      clipName: safeValue(function () { return String(clip && clip.name || ""); }, ""),
      clipIn: clipIn,
      clipOut: clipOut,
      timelineStart: timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN),
      timelineEnd: timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN),
      overlap: overlap,
      unknownSourceBounds: false
    };
  }

  function silenceClipMatchesSourceCheck(clip, check, tolerance) {
    return !!silenceClipSourceCheckDetail(clip, check, tolerance);
  }

  function silenceTrackSourceCheckDetail(track, check, tolerance) {
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var detail;
    var i;
    for (i = 0; i < count; i += 1) {
      detail = silenceClipSourceCheckDetail(itemAt(clips, i), check, tolerance);
      if (detail) {
        return detail;
      }
    }
    return null;
  }

  function silenceTrackContainsSourceCheck(track, check, tolerance) {
    return !!silenceTrackSourceCheckDetail(track, check, tolerance);
  }

  function silenceTargetTrackSignature(track, check) {
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var result = [];
    var clip;
    var projectItem;
    var nodeId;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      projectItem = safeValue(function () { return clip && clip.projectItem; }, null);
      nodeId = silenceProjectItemNodeId(projectItem);
      if ((check.projectItemNodeId && nodeId === check.projectItemNodeId) ||
          (!check.projectItemNodeId && check.clipName === safeValue(function () { return String(clip && clip.name || ""); }, ""))) {
        result.push([
          silenceTimeFingerprint(safeValue(function () { return clip.start; }, null)),
          silenceTimeFingerprint(safeValue(function () { return clip.end; }, null))
        ]);
      }
    }
    return stringify(result);
  }

  function verifySilenceSourceChecks(sequence, checks, requestedRanges) {
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var tolerance = Math.max(0.001, frameDuration * 0.75);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var remainingMap = {};
    var remainingDetails = [];
    var alignmentIssues = [];
    var check;
    var audioTrack;
    var videoTrack;
    var audioDetail;
    var videoDetail;
    var audioSignature;
    var videoSignature;
    var v;
    var i;
    for (i = 0; i < checks.length; i += 1) {
      check = checks[i];
      if (check.invalid) {
        remainingMap[check.rangeId] = true;
        remainingDetails.push({ rangeId: check.rangeId, targetId: check.targetId, reason: "invalid-source-map" });
        continue;
      }
      audioTrack = itemAt(audioTracks, check.audioTrackIndex);
      audioDetail = audioTrack ? silenceTrackSourceCheckDetail(audioTrack, check, tolerance) : null;
      if (!audioTrack || audioDetail) {
        remainingMap[check.rangeId] = true;
        remainingDetails.push({
          rangeId: check.rangeId,
          targetId: check.targetId,
          track: "audio:" + check.audioTrackIndex,
          sourceStart: check.sourceStart,
          sourceEnd: check.sourceEnd,
          clip: audioDetail
        });
      }
      audioSignature = silenceTargetTrackSignature(audioTrack, check);
      for (v = 0; v < check.videoTrackIndices.length; v += 1) {
        videoTrack = itemAt(videoTracks, check.videoTrackIndices[v]);
        videoDetail = videoTrack ? silenceTrackSourceCheckDetail(videoTrack, check, tolerance) : null;
        if (!videoTrack || videoDetail) {
          remainingMap[check.rangeId] = true;
          remainingDetails.push({
            rangeId: check.rangeId,
            targetId: check.targetId,
            track: "video:" + check.videoTrackIndices[v],
            sourceStart: check.sourceStart,
            sourceEnd: check.sourceEnd,
            clip: videoDetail
          });
        }
        videoSignature = silenceTargetTrackSignature(videoTrack, check);
        if (audioSignature !== videoSignature) {
          alignmentIssues.push({
            targetId: check.targetId,
            audioTrackIndex: check.audioTrackIndex,
            videoTrackIndex: check.videoTrackIndices[v]
          });
        }
      }
    }
    var remainingRangeIds = [];
    var rangeId;
    for (rangeId in remainingMap) {
      if (remainingMap.hasOwnProperty(rangeId)) {
        remainingRangeIds.push(rangeId);
      }
    }
    remainingRangeIds.sort();
    return {
      verified: remainingRangeIds.length === 0 && alignmentIssues.length === 0,
      requestedRanges: requestedRanges,
      remainingRanges: remainingRangeIds.length,
      remainingRangeIds: remainingRangeIds,
      remainingDetails: remainingDetails.slice(0, 100),
      alignmentIssues: alignmentIssues.slice(0, 20)
    };
  }

  function silenceTransaction(payload, requireExisting) {
    var transactionId = String(payload && payload.transactionId || "");
    var transaction = transactionId ? silenceRemovalTransactions[transactionId] : null;
    if (requireExisting && !transaction) {
      throw new Error("Silence removal transaction was not found: " + transactionId);
    }
    return transaction;
  }

  function silenceSequenceByKey(project, sequenceKey) {
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var count = collectionCount(sequences);
    var sequence;
    var i;
    for (i = 0; i < count; i += 1) {
      sequence = itemAt(sequences, i);
      if (sequence && sequenceIdentity(sequence).sequenceKey === sequenceKey) {
        return sequence;
      }
    }
    return null;
  }

  function createSilenceStagingSequence(originalSequence, transactionId) {
    var project = activeProject();
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var beforeKeys = {};
    var cloneResult;
    var stagedSequence = null;
    var candidate;
    var identity;
    var count;
    var i;
    if (!project || !originalSequence || !originalSequence.clone) {
      throw new Error("This Premiere Pro host cannot clone the active sequence for safe silence removal.");
    }
    count = collectionCount(sequences);
    for (i = 0; i < count; i += 1) {
      candidate = itemAt(sequences, i);
      identity = candidate ? sequenceIdentity(candidate) : null;
      if (identity && identity.sequenceKey) {
        beforeKeys[identity.sequenceKey] = true;
      }
    }
    cloneResult = originalSequence.clone();
    if (cloneResult && typeof cloneResult === "object" &&
        sequenceIdentity(cloneResult).sequenceKey !== sequenceIdentity(originalSequence).sequenceKey) {
      stagedSequence = cloneResult;
    }
    sequences = safeValue(function () { return project.sequences; }, null);
    count = collectionCount(sequences);
    if (!stagedSequence) {
      for (i = 0; i < count; i += 1) {
        candidate = itemAt(sequences, i);
        identity = candidate ? sequenceIdentity(candidate) : null;
        if (identity && identity.sequenceKey && !beforeKeys[identity.sequenceKey]) {
          stagedSequence = candidate;
          break;
        }
      }
    }
    if (!stagedSequence) {
      candidate = safeValue(function () { return project.activeSequence; }, null);
      if (candidate &&
          sequenceIdentity(candidate).sequenceKey !== sequenceIdentity(originalSequence).sequenceKey) {
        stagedSequence = candidate;
      }
    }
    if (!stagedSequence) {
      throw new Error("Premiere Pro did not return the cloned silence staging sequence.");
    }
    stagedSequence.name = "TF Silence staging " + transactionId;
    openSilenceSequence(stagedSequence);
    return stagedSequence;
  }

  function deleteSilenceStagingSequence(transaction) {
    var project = activeProject();
    var originalSequence = silenceSequenceByKey(project, transaction.originalSequenceKey) ||
      transaction.originalSequence;
    var stagedSequence = silenceSequenceByKey(project, transaction.stagedSequenceKey) ||
      transaction.stagedSequence;
    var deleted = false;
    if (!originalSequence) {
      throw new Error("The original sequence disappeared during silence removal.");
    }
    openSilenceSequence(originalSequence);
    if (stagedSequence) {
      safeValue(function () {
        if (stagedSequence.close) {
          stagedSequence.close();
        }
        return true;
      }, false);
      if (!project || !project.deleteSequence) {
        throw new Error("Premiere Pro cannot delete the failed silence staging sequence.");
      }
      safeValue(function () {
        project.deleteSequence(stagedSequence);
        return true;
      }, false);
      deleted = !silenceSequenceByKey(project, transaction.stagedSequenceKey);
      if (!deleted) {
        throw new Error("The failed silence staging sequence could not be deleted.");
      }
    } else {
      deleted = true;
    }
    originalSequence.name = transaction.originalSequenceName;
    return {
      originalSequence: originalSequence,
      stagedSequenceDeleted: deleted
    };
  }

  function beginSilenceRemovalTransaction(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var snapshot;
    var sourceChecks;
    var transactionId;
    var transaction;
    var stagedSequence;
    var stagedIdentity;
    ensureSilencePayloadMatchesSequence(sequence, payload || {});
    if (String(payload && payload.workMode || "") === "clip") {
      ensureSilenceClipSelectionMatches(selectedSilenceClipSnapshot(sequence, true), payload || {});
    }
    snapshot = silenceTimelineSnapshot(sequence);
    sourceChecks = silenceTargetSourceChecks(sequence, payload || {});
    silenceRemovalTransactionCounter += 1;
    transactionId = "silence-" + new Date().getTime() + "-" + silenceRemovalTransactionCounter;
    stagedSequence = createSilenceStagingSequence(sequence, transactionId);
    stagedIdentity = sequenceIdentity(stagedSequence);
    transaction = {
      transactionId: transactionId,
      originalSequence: sequence,
      originalSequenceKey: identity.sequenceKey,
      originalSequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      stagedSequence: stagedSequence,
      stagedSequenceKey: stagedIdentity.sequenceKey,
      beforeSnapshot: snapshot,
      beforeFingerprint: stringify(snapshot),
      sourceChecks: sourceChecks,
      requestedRanges: silencePayloadRangeCount(payload || {})
    };
    silenceRemovalTransactions[transactionId] = transaction;
    return {
      transactionId: transactionId,
      originalSequenceKey: transaction.originalSequenceKey,
      stagedSequenceKey: transaction.stagedSequenceKey,
      stagedSequenceName: safeValue(function () { return String(stagedSequence.name || ""); }, ""),
      beforeFingerprint: transaction.beforeFingerprint,
      rollbackMode: "delete-staging-sequence"
    };
  }

  function inspectSilenceRemovalTransaction(payload) {
    var transaction = silenceTransaction(payload, true);
    var project = activeProject();
    var originalSequence = silenceSequenceByKey(project, transaction.originalSequenceKey) ||
      transaction.originalSequence;
    var stagedSequence = silenceSequenceByKey(project, transaction.stagedSequenceKey);
    var originalFingerprint = originalSequence ? silenceTimelineFingerprint(originalSequence) : "";
    return {
      transactionId: transaction.transactionId,
      originalUnchanged: originalFingerprint === transaction.beforeFingerprint,
      originalFingerprint: originalFingerprint,
      stagingSequenceExists: !!stagedSequence,
      stagedSequenceKey: transaction.stagedSequenceKey,
      rollbackMode: "delete-staging-sequence"
    };
  }

  function rollbackSilenceRemovalTransaction(payload) {
    var transaction = silenceTransaction(payload, true);
    var deleted = deleteSilenceStagingSequence(transaction);
    var restoredFingerprint = silenceTimelineFingerprint(deleted.originalSequence);
    if (restoredFingerprint !== transaction.beforeFingerprint) {
      throw new Error("The original sequence changed while the silence staging sequence was active.");
    }
    delete silenceRemovalTransactions[transaction.transactionId];
    return {
      transactionId: transaction.transactionId,
      restored: true,
      rolledBack: true,
      rollbackVerified: true,
      originalUnchanged: true,
      stagedSequenceDeleted: deleted.stagedSequenceDeleted,
      rollbackMode: "delete-staging-sequence"
    };
  }

  function commitSilenceRemovalTransaction(payload) {
    var transaction = silenceTransaction(payload, true);
    var project = activeProject();
    var originalSequence = silenceSequenceByKey(project, transaction.originalSequenceKey) ||
      transaction.originalSequence;
    var stagedSequence = silenceSequenceByKey(project, transaction.stagedSequenceKey) ||
      transaction.stagedSequence;
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var verification;
    var backupName;
    if (!originalSequence || silenceTimelineFingerprint(originalSequence) !== transaction.beforeFingerprint) {
      throw new Error("The original sequence changed before silence removal verification.");
    }
    if (!stagedSequence || identity.sequenceKey !== transaction.stagedSequenceKey) {
      throw new Error("The silence staging sequence is no longer active.");
    }
    verification = verifySilenceSourceChecks(stagedSequence, transaction.sourceChecks, transaction.requestedRanges);
    if (verification.verified) {
      backupName = transaction.originalSequenceName + " [TF silence original]";
      try {
        originalSequence.name = backupName;
        stagedSequence.name = transaction.originalSequenceName;
        openSilenceSequence(stagedSequence);
      } catch (renameError) {
        safeValue(function () {
          originalSequence.name = transaction.originalSequenceName;
          return true;
        }, false);
        throw renameError;
      }
      delete silenceRemovalTransactions[transaction.transactionId];
    }
    return {
      transactionId: transaction.transactionId,
      committed: verification.verified,
      verification: verification,
      activeSequenceKey: sequenceIdentity(stagedSequence).sequenceKey,
      activeSequenceName: safeValue(function () { return String(stagedSequence.name || ""); }, ""),
      backupSequenceKey: sequenceIdentity(originalSequence).sequenceKey,
      backupSequenceName: verification.verified ? backupName : "",
      finalSnapshot: verification.verified ? silenceTimelineSnapshot(stagedSequence) : null,
      preservedOriginalSnapshot: verification.verified ? silenceTimelineSnapshot(originalSequence) : null,
      rollbackMode: "delete-staging-sequence"
    };
  }

  function silenceRemovalCancelled(payload) {
    var cancelFilePath = String(payload && payload.cancelFilePath || "");
    if (!cancelFilePath) {
      return false;
    }
    return safeValue(function () {
      return new File(cancelFilePath).exists;
    }, false);
  }

  function applySilenceRanges(payload) {
    var sequence = requireActiveSequence();
    var transaction = silenceTransaction(payload || {}, false);
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var options = payload && payload.options ? payload.options : payload || {};
    var maxRanges = integerNumber(options.maxRanges, 5000, 1, 10000);
    if (silencePayloadRangeCount(payload || {}) > maxRanges) {
      throw new Error("Too many silence ranges to remove safely (" + silencePayloadRangeCount(payload || {}) + "/" + maxRanges + "). Increase minimum silence length or lower the dB threshold and scan again.");
    }
    if (payload && payload.transactionId) {
      if (!transaction) {
        throw new Error("Silence removal transaction was not found: " + String(payload.transactionId));
      }
      if (sequenceIdentity(sequence).sequenceKey !== transaction.stagedSequenceKey) {
        throw new Error("The silence staging sequence is no longer active.");
      }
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
      razoredRanges: 0,
      resumedCutRanges: 0,
      domRefreshMisses: 0,
      retryDiagnostics: [],
      domRefreshRetryRanges: [],
      failedRanges: [],
      needsDomRefreshRetry: false,
      cancelled: false,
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
    var expectedKeys;
    var deferRemovals = false;
    function appendRangeSuffix(target, startIndex) {
      var suffixIndex;
      for (suffixIndex = startIndex; suffixIndex < ranges.length; suffixIndex += 1) {
        target.push(ranges[suffixIndex]);
      }
    }
    if (!ranges.length) {
      return stats;
    }
    if (silenceRemovalCancelled(payload)) {
      stats.cancelled = true;
      return stats;
    }
    if (!transaction) {
      ensureSilencePayloadMatchesSequence(sequence, payload);
    }
    for (i = 0; i < ranges.length; i += 1) {
      range = ranges[i];
      if (silenceRemovalCancelled(payload)) {
        stats.cancelled = true;
        break;
      }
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
        appendRangeSuffix(stats.failedRanges, i);
        break;
      }
      expectedKeys = expectedTargetTrackKeys(sequence, range, targetMap);
      items = collectTargetTrackItems(sequence, range, start, end, "inside", targetMap);
      if (targetItemsCoverRange(items, expectedKeys, start, end, frameDuration * 1.5)) {
        stats.resumedCutRanges += 1;
      } else {
        items = [];
      }
      endCutFailed = false;
      startCutSkipped = false;
      if (!items.length) {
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
          appendRangeSuffix(stats.failedRanges, i);
          break;
        }
        stats.razoredRanges += 1;
        if (silenceRemovalCancelled(payload)) {
          stats.cancelled = true;
          break;
        }
        items = collectTargetTrackItems(sequence, range, start, end, "inside", targetMap);
        if (!items.length && startCutSkipped) {
          items = collectTargetTrackItems(sequence, range, start - 0.25, end, "inside", targetMap);
        }
        if (!items.length && range.touchesTimelineEnd && endCutFailed) {
          items = collectTargetTrackItems(sequence, range, start, end + 0.25, "inside", targetMap);
        }
        if (!targetItemsCoverRange(items, expectedKeys, start, end, frameDuration * 1.5)) {
          items = [];
        }
      }
      if (!items.length) {
        stats.domRefreshMisses += 1;
        stats.retryDiagnostics.push("No timeline items found inside " + start + "-" + end + ".");
        stats.domRefreshRetryRanges.push(range);
        deferRemovals = true;
        continue;
      }
      if (deferRemovals) {
        stats.domRefreshRetryRanges.push(range);
        continue;
      }
      if (silenceRemovalCancelled(payload)) {
        stats.cancelled = true;
        break;
      }
      removedItems = removeItems(items, stats, ripple);
      if (removedItems !== items.length) {
        stats.errors.push("Only " + removedItems + " of " + items.length + " linked timeline items were removed for " + start + "-" + end + ".");
        appendRangeSuffix(stats.failedRanges, i);
        break;
      }
      if (ripple) {
        stats.gapFixes += 1;
      }
      stats.removedRanges += 1;
      stats.removedDuration += duration;
    }
    stats.layersTouched = stats.clipsTouched;
    stats.removedDuration = Math.round(stats.removedDuration * 1000) / 1000;
    stats.needsDomRefreshRetry = stats.domRefreshRetryRanges.length > 0 &&
      stats.failedRanges.length === 0 &&
      stats.removedRanges + stats.domRefreshRetryRanges.length === ranges.length;
    if (stats.razoredRanges || stats.resumedCutRanges || stats.removedRanges) {
      relinkTargetTrackItems(sequence, targetMap, frameDuration);
    }
    return stats;
  }

  function premiereUndoCommandId() {
    var labels = ["실행 취소", "실행취소", "되돌리기", "Undo", "undo"];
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
      throw new Error("Premiere Pro ??ш끽維곩ㅇ???됰씭肄??좊읈? ???????? ?????????덊렡.");
    }
    if (!sequence) {
      throw new Error("??筌??????沅걔???? ???⑤８?????덊렡.");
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
    if (ext === "mp4" || ext === "mov" || ext === "m4v" || ext === "avi" || ext === "mxf" || ext === "mkv" || ext === "webm" || ext === "3gp" || ext === "3g2" || ext === "mpg" || ext === "mpeg" || ext === "mpe" || ext === "m1v" || ext === "m2v" || ext === "m2p" || ext === "m2t" || ext === "m2ts" || ext === "mts" || ext === "ts" || ext === "wmv" || ext === "asf" || ext === "dv" || ext === "vob" || ext === "mod" || ext === "tod" || ext === "ogv" || ext === "ogm" || ext === "r3d" || ext === "braw" || ext === "crm" || ext === "ari" || ext === "arx" || ext === "insv" || ext === "360" || ext === "lrv") {
      return "video";
    }
    if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "gif" || ext === "webp" || ext === "tif" || ext === "tiff" || ext === "bmp" || ext === "psd" || ext === "ai" || ext === "eps" || ext === "svg" || ext === "exr" || ext === "dpx" || ext === "apng") {
      return "image";
    }
    if (ext === "wav" || ext === "mp3" || ext === "aif" || ext === "aiff" || ext === "m4a" || ext === "aac" || ext === "flac" || ext === "ogg" || ext === "oga" || ext === "wma" || ext === "ac3" || ext === "mp2" || ext === "mpa") {
      return "audio";
    }
    if (ext === "mogrt") {
      return "mogrt";
    }
    if (ext === "prproj" || ext === "prfpset" || ext === "prpreset" || ext === "sqpreset") {
      return "premiere";
    }
    if (ext === "aep" || ext === "aepx" || ext === "aet" || ext === "ffx") {
      return "afterEffects";
    }
    if (ext === "srt" || ext === "vtt") {
      return "captions";
    }
    if (ext === "jsx" || ext === "jsxbin" || ext === "json" || ext === "mgjson" || ext === "csv" || ext === "tsv" || ext === "txt" || ext === "c4d" || ext === "pdf" || ext === "ttf" || ext === "otf" || ext === "ttc" || ext === "otc" || ext === "woff" || ext === "woff2" || ext === "eot") {
      return "other";
    }
    return "unknown";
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
    if (kind === "mogrt") {
      return "MOGRT";
    }
    if (kind === "premiere") {
      return "Premiere Pro";
    }
    if (kind === "afterEffects") {
      return "After Effects";
    }
    if (kind === "captions") {
      return "Captions";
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

  function utilityProjectSignature(project, items) {
    var root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    return [
      safeValue(function () { return String(project.path || ""); }, ""),
      safeValue(function () { return String(project.name || ""); }, ""),
      String(items ? items.length : 0),
      String(childCount(root))
    ].join("|");
  }

  function utilityItemIdentity(item, index) {
    return {
      index: index,
      name: safeValue(function () { return String(item.name || ""); }, ""),
      treePath: safeValue(function () { return String(item.treePath || ""); }, ""),
      nodeId: safeValue(function () { return String(item.nodeId || ""); }, ""),
      mediaPath: projectItemMediaPath(item),
      extension: projectItemExtension(item),
      mediaKind: projectItemMediaKind(item),
      isSequence: projectItemIsSequence(item)
    };
  }

  function utilityFileState(item) {
    var mediaPath = projectItemMediaPath(item);
    var file;
    if (!mediaPath) {
      return { hasPath: false, exists: false, offline: true, label: "경로 없음" };
    }
    file = safeValue(function () { return new File(mediaPath); }, null);
    if (!file) {
      return { hasPath: true, exists: false, offline: true, label: "Offline or Missing" };
    }
    return {
      hasPath: true,
      exists: safeValue(function () { return !!file.exists; }, false),
      offline: !safeValue(function () { return !!file.exists; }, false),
      label: safeValue(function () { return file.exists ? "Online" : "Offline or Missing"; }, "Offline or Missing"),
      modified: safeValue(function () { return file.modified || null; }, null),
      created: safeValue(function () { return file.created || null; }, null)
    };
  }

  function projectItemBooleanFlag(item, name) {
    return !!safeValue(function () {
      var value = item && item[name];
      if (typeof value === "function") {
        return item[name]();
      }
      return value === true;
    }, false);
  }

  function projectItemBinPath(treePath) {
    var normalized = trimText(treePath || "").replace(/\\/g, "/");
    var separator = normalized.lastIndexOf("/");
    if (separator < 0) {
      return "";
    }
    return trimText(normalized.substr(0, separator));
  }

  function collectProjectMediaItems(item, binPath, result, limit) {
    var children = projectItemChildren(item);
    var count = collectionCount(children);
    var child;
    var childPath;
    var childName;
    var i;
    if (!item || result.length >= limit) {
      return;
    }
    for (i = 0; i < count && result.length < limit; i += 1) {
      child = itemAt(children, i);
      if (!child) {
        continue;
      }
      childPath = binPath || "";
      if (projectItemIsBin(child)) {
        childName = trimText(safeValue(function () { return String(child.name || ""); }, ""));
        if (childName) {
          childPath = childPath ? childPath + "/" + childName : childName;
        }
      }
      result.push({ item: child, binPath: childPath });
      collectProjectMediaItems(child, childPath, result, limit);
    }
  }

  function projectMediaItems(root, limit) {
    var result = [];
    collectProjectMediaItems(root, "", result, limit);
    return result;
  }

  function projectMediaStatus(item, mediaPath) {
    var offlineValue;
    var fileState;
    if (!mediaPath) {
      return { status: "unknown", isOffline: null };
    }
    offlineValue = safeValue(function () {
      return item && typeof item.isOffline === "function" ? item.isOffline() : null;
    }, null);
    if (offlineValue === true) {
      return { status: "offline", isOffline: true };
    }
    if (offlineValue === false) {
      return { status: "online", isOffline: false };
    }
    fileState = safeValue(function () { return utilityFileState(item); }, null);
    if (fileState && fileState.hasPath && fileState.offline === true) {
      return { status: "offline", isOffline: true };
    }
    if (fileState && fileState.hasPath && fileState.offline === false) {
      return { status: "online", isOffline: false };
    }
    return { status: "unknown", isOffline: null };
  }

  function projectMediaSourceDuration(item) {
    var inPoint = safeValue(function () {
      return item && typeof item.getInPoint === "function" ? item.getInPoint(1) : null;
    }, null);
    var outPoint = safeValue(function () {
      return item && typeof item.getOutPoint === "function" ? item.getOutPoint(1) : null;
    }, null);
    var inSeconds = timeSeconds(inPoint, NaN);
    var outSeconds = timeSeconds(outPoint, NaN);
    if (!isFinite(inSeconds) || !isFinite(outSeconds) || inSeconds < 0 || outSeconds < 0 || outSeconds < inSeconds) {
      return { durationSeconds: null, durationSource: "" };
    }
    return {
      durationSeconds: outSeconds - inSeconds,
      durationSource: "source-range"
    };
  }

  function projectMediaCandidate(item, index, binPath) {
    var identity;
    var mediaPath;
    var extension;
    var isMulticam;
    var isMerged;
    var kind;
    var status;
    var duration;
    if (!item || projectItemIsBin(item)) {
      return null;
    }
    identity = utilityItemIdentity(item, index);
    isMulticam = projectItemBooleanFlag(item, "isMulticamClip");
    isMerged = projectItemBooleanFlag(item, "isMergedClip");
    if (identity.isSequence || isMulticam || isMerged) {
      return null;
    }
    mediaPath = trimText(identity.mediaPath);
    extension = lowerText(identity.extension);
    kind = identity.mediaKind;
    if ((kind === "other" || kind === "unknown") && (!mediaPath || !extension)) {
      return null;
    }
    status = projectMediaStatus(item, mediaPath);
    duration = projectMediaSourceDuration(item);
    return {
      projectItemId: identity.nodeId || "index:" + index,
      name: identity.name,
      binPath: binPath === undefined ? projectItemBinPath(identity.treePath) : binPath,
      mediaPath: mediaPath,
      extension: extension,
      mediaClass: kind === "video" ? "video" : kind === "audio" ? "audio" : kind === "image" ? "image" : (kind === "mogrt" || kind === "premiere" || kind === "afterEffects" || kind === "captions" ? "project" : kind === "other" ? "other" : "unknown"),
      classificationEvidence: ["extension"],
      status: status.status,
      isOffline: status.isOffline,
      durationSeconds: duration.durationSeconds,
      durationSource: duration.durationSource,
      isSequence: !!identity.isSequence,
      isMulticam: isMulticam,
      isMerged: isMerged
    };
  }

  function listProjectMedia(payload) {
    var project = activeProject();
    var root;
    var limit = integerNumber(firstValue(payload || {}, ["limit", "maxItems"], 5000), 5000, 1, 20000);
    var scanned;
    var scanCount;
    var items = [];
    var excludedCount = 0;
    var candidate;
    var signatureItems = [];
    var i;
    if (!project) {
      return {
        type: "listProjectMedia",
        hasProject: false,
        projectName: "",
        projectPath: "",
        itemCount: 0,
        scannedCount: 0,
        excludedCount: 0,
        truncated: false,
        projectSignature: "",
        items: []
      };
    }
    root = safeValue(function () { return project.rootItem || null; }, null);
    if (!root) {
      return {
        type: "listProjectMedia",
        hasProject: false,
        projectName: safeValue(function () { return String(project.name || ""); }, ""),
        projectPath: safeValue(function () { return String(project.path || ""); }, ""),
        itemCount: 0,
        scannedCount: 0,
        excludedCount: 0,
        truncated: false,
        projectSignature: "",
        items: []
      };
    }
    scanned = safeValue(function () { return projectMediaItems(root, limit + 1); }, []);
    scanCount = Math.min(scanned.length, limit);
    for (i = 0; i < scanCount; i += 1) {
      candidate = safeValue(function () {
        return projectMediaCandidate(scanned[i].item, i, scanned[i].binPath);
      }, null);
      if (candidate) {
        items.push(candidate);
      } else {
        excludedCount += 1;
      }
      signatureItems.push(scanned[i].item);
    }
    return {
      type: "listProjectMedia",
      hasProject: true,
      projectName: safeValue(function () { return String(project.name || ""); }, ""),
      projectPath: safeValue(function () { return String(project.path || ""); }, ""),
      itemCount: items.length,
      scannedCount: scanCount,
      excludedCount: excludedCount,
      truncated: scanned.length > scanCount,
      projectSignature: utilityProjectSignature(project, signatureItems),
      items: items
    };
  }

  function projectViewMatchesProject(viewProject, project) {
    var viewDocumentId;
    var projectDocumentId;
    var viewPath;
    var projectPath;
    if (!viewProject || !project) {
      return false;
    }
    if (viewProject === project) {
      return true;
    }
    viewDocumentId = trimText(safeValue(function () { return String(viewProject.documentID || ""); }, ""));
    projectDocumentId = trimText(safeValue(function () { return String(project.documentID || ""); }, ""));
    if (viewDocumentId && projectDocumentId) {
      return viewDocumentId === projectDocumentId;
    }
    viewPath = trimText(safeValue(function () { return String(viewProject.path || ""); }, ""));
    projectPath = trimText(safeValue(function () { return String(project.path || ""); }, ""));
    return !!viewPath && !!projectPath && lowerText(viewPath) === lowerText(projectPath);
  }

  function activeProjectViewId(project) {
    var viewIds = safeValue(function () { return app.getProjectViewIDs ? app.getProjectViewIDs() : null; }, null);
    var canResolveProject = !!safeValue(function () { return app && app.getProjectFromViewID; }, false);
    var viewProject;
    var i;
    if (!viewIds || !viewIds.length) {
      return null;
    }
    if (!canResolveProject) {
      return viewIds[0];
    }
    for (i = 0; i < viewIds.length; i += 1) {
      viewProject = safeValue(function () { return app.getProjectFromViewID(viewIds[i]); }, null);
      if (projectViewMatchesProject(viewProject, project)) {
        return viewIds[i];
      }
    }
    return null;
  }

  function focusProjectPanel(project, binPath) {
    var projectName = trimText(safeValue(function () { return String(project && project.name || ""); }, ""));
    var binNames = trimText(binPath || "").replace(/\\/g, "/").split("/");
    var binName;
    var labels = [];
    var commandId;
    var i;
    if (!app || !app.findMenuCommandId || !app.executeCommand) {
      return false;
    }
    for (i = binNames.length - 1; i >= 0; i -= 1) {
      binName = trimText(binNames[i]);
      if (binName) {
        labels.push("Bin: " + binName);
        labels.push("저장소: " + binName);
      }
    }
    if (projectName) {
      labels.push("Project: " + projectName);
      labels.push("프로젝트: " + projectName);
    }
    labels.push("Project");
    labels.push("프로젝트");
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

  function selectProjectMediaItem(payload) {
    var projectItemId = trimText(firstValue(payload || {}, ["projectItemId", "nodeId"], ""));
    var project = activeProject();
    var root;
    var scanned;
    var entry = null;
    var viewId;
    var nodeId;
    var i;
    if (!projectItemId || projectItemId.indexOf("index:") === 0) {
      throw new Error("프로젝트 미디어 선택에 사용할 ProjectItem nodeId가 없습니다.");
    }
    if (!project) {
      throw new Error("Premiere Pro 프로젝트가 열려 있지 않습니다.");
    }
    root = safeValue(function () { return project.rootItem || null; }, null);
    if (!root) {
      throw new Error("활성 프로젝트의 루트 항목을 찾을 수 없습니다.");
    }
    scanned = safeValue(function () { return projectMediaItems(root, 20000); }, []);
    for (i = 0; i < scanned.length; i += 1) {
      nodeId = trimText(safeValue(function () { return String(scanned[i].item.nodeId || ""); }, ""));
      if (nodeId === projectItemId) {
        entry = scanned[i];
        break;
      }
    }
    if (!entry) {
      throw new Error("프로젝트에서 미디어 항목을 찾을 수 없습니다: " + projectItemId);
    }
    if (!app.setProjectViewSelection) {
      throw new Error("현재 Premiere 호스트가 프로젝트 패널 선택 API를 제공하지 않습니다.");
    }
    focusProjectPanel(project, entry.binPath);
    viewId = activeProjectViewId(project);
    if (viewId === null || viewId === undefined) {
      throw new Error("활성 프로젝트의 프로젝트 패널 보기를 찾을 수 없습니다.");
    }
    app.setProjectViewSelection([entry.item], viewId);
    return {
      type: "selectProjectMediaItem",
      projectItemId: projectItemId,
      name: safeValue(function () { return String(entry.item.name || ""); }, ""),
      binPath: entry.binPath || ""
    };
  }

  function utilityDateGroupName(item) {
    var fileState = utilityFileState(item);
    var dateValue = fileState.modified || fileState.created;
    var year;
    var month;
    if (!fileState.hasPath) {
      return utilityProjectFolderGroupName(item);
    }
    if (!dateValue) {
      return "Date Unknown";
    }
    year = safeValue(function () { return dateValue.getFullYear(); }, null);
    month = safeValue(function () { return dateValue.getMonth() + 1; }, null);
    if (!year || !month) {
      return "Date Unknown";
    }
    return String(year) + "-" + padNumber(month, 2);
  }

  function utilityProjectFolderGroupName(item) {
    var treePath = safeValue(function () { return String(item && item.treePath ? item.treePath : ""); }, "");
    var parts = treePath.replace(/\\/g, "/").split("/");
    var clean = [];
    var i;
    for (i = 0; i < parts.length; i += 1) {
      if (trimText(parts[i])) {
        clean.push(trimText(parts[i]));
      }
    }
    if (clean.length > 1) {
      return safeBinName(clean[clean.length - 2], "프로젝트 항목");
    }
    return "프로젝트 항목";
  }

  function utilityDefaultBinNames(mode) {
    if (mode === "mediaType") {
      return ["Video", "Audio", "Images", "MOGRT", "Premiere Pro", "After Effects", "Captions", "Sequences", "Other"];
    }
    if (mode === "offline") {
      return ["Offline or Missing", "프로젝트 항목"];
    }
    return [];
  }

  function utilityGroupName(item, options) {
    var mode = options.organizeMode;
    var fileState = utilityFileState(item);
    if (!fileState.hasPath && options.groupPathlessByProjectFolder) {
      return utilityProjectFolderGroupName(item);
    }
    if (options.includeOffline) {
      if (fileState.offline) {
        return fileState.hasPath ? "Offline or Missing" : (options.groupPathlessByProjectFolder ? utilityProjectFolderGroupName(item) : "프로젝트 항목");
      }
    }
    if (mode === "offline") {
      return fileState.offline ? (fileState.hasPath ? "Offline or Missing" : (options.groupPathlessByProjectFolder ? utilityProjectFolderGroupName(item) : "프로젝트 항목")) : "";
    }
    if (mode === "date") {
      return utilityDateGroupName(item);
    }
    if (mode === "mediaType") {
      return organizeGroupName(item, "mediaType");
    }
    if (mode === "sourceFolder") {
      return organizeGroupName(item, "sourceFolder");
    }
    return organizeGroupName(item, "extension");
  }

  function uniqueChildBinName(parent, name) {
    var base = safeBinName(name, "TF Organized");
    var candidate = base;
    var suffix = 2;
    while (findChildBin(parent, candidate)) {
      candidate = base + "-" + suffix;
      suffix += 1;
    }
    return candidate;
  }

  function utilityResolvedRootBinName(root, options) {
    var rootName = safeBinName(options.rootBinName, "TF Organized");
    if (!rootName) {
      return "";
    }
    if (options.reuseExistingBins === false) {
      return uniqueChildBinName(root, rootName);
    }
    return rootName;
  }

  function ensureUtilityRootBin(root, options, result) {
    var rootName = utilityResolvedRootBinName(root, options);
    var info;
    if (!rootName) {
      return root;
    }
    info = ensureChildBin(root, rootName);
    result.rootBinName = info.name;
    if (info.created) {
      result.binsCreated += 1;
    } else {
      result.binsReused += 1;
    }
    return info.bin;
  }

  function utilityExistingRootFolderCandidates(root, targetRoot, rootBinName) {
    var candidates = [];
    var count = childCount(root);
    var child;
    var childName;
    var i;
    if (!root) {
      return candidates;
    }
    for (i = 0; i < count; i += 1) {
      child = childAt(root, i);
      childName = safeValue(function () { return child && child.name ? String(child.name || "") : ""; }, "");
      if (!child || child === targetRoot || !projectItemIsBin(child)) {
        continue;
      }
      if (childName && rootBinName && childName === rootBinName) {
        continue;
      }
      candidates.push(child);
    }
    return candidates;
  }

  function utilityArchiveExistingFolders(root, targetRoot, result) {
    var archiveName = safeBinName("기존 폴더", "Existing Folders");
    var candidates;
    var child;
    var childName;
    var archiveInfo;
    var moveResult;
    var i;
    if (!root || !targetRoot || root === targetRoot) {
      return;
    }
    candidates = utilityExistingRootFolderCandidates(root, targetRoot, result.rootBinName);
    if (!candidates.length) {
      return;
    }
    archiveInfo = ensureChildBin(targetRoot, archiveName);
    result.archiveFolderName = archiveInfo.name;
    result.archiveFolderPath = result.rootBinName ? result.rootBinName + "/" + archiveInfo.name : archiveInfo.name;
    if (archiveInfo.created) {
      result.binsCreated += 1;
    } else {
      result.binsReused += 1;
    }
    for (i = 0; i < candidates.length; i += 1) {
      child = candidates[i];
      childName = safeValue(function () { return child && child.name ? String(child.name || "") : ""; }, "");
      try {
        if (!child || !child.moveBin) {
          throw new Error("Project folder does not support moveBin().");
        }
        moveResult = child.moveBin(archiveInfo.bin);
        if (moveResult === false) {
          throw new Error("moveBin() returned false.");
        }
        result.archivedExistingFolders += 1;
      } catch (moveError) {
        result.failed += 1;
        result.failures.push({
          name: childName,
          targetBinPath: result.archiveFolderPath,
          error: String(moveError)
        });
      }
    }
  }

  function utilityOptions(payload) {
    var rawMode = lowerText(firstValue(payload || {}, ["organizeMode", "groupBy", "basis"], "extension"));
    var mode = "extension";
    if (rawMode === "mediatype" || rawMode === "type") {
      mode = "mediaType";
    } else if (rawMode === "sourcefolder" || rawMode === "source") {
      mode = "sourceFolder";
    } else if (rawMode === "date" || rawMode === "modified") {
      mode = "date";
    } else if (rawMode === "offline" || rawMode === "missing") {
      mode = "offline";
    }
    return {
      organizeMode: mode,
      rootBinName: safeBinName(firstValue(payload || {}, ["rootBinName"], "TF Organized"), "TF Organized"),
      reuseExistingBins: booleanValue(firstValue(payload || {}, ["reuseExistingBins"], false), false),
      createEmptyBins: booleanValue(firstValue(payload || {}, ["createEmptyBins"], false), false),
      skipSequences: booleanValue(firstValue(payload || {}, ["skipSequences"], false), false),
      includeOffline: booleanValue(firstValue(payload || {}, ["includeOffline"], true), true),
      groupPathlessByProjectFolder: booleanValue(firstValue(payload || {}, ["groupPathlessByProjectFolder"], true), true),
      archiveExistingFolders: booleanValue(firstValue(payload || {}, ["archiveExistingFolders"], false), false),
      limit: integerNumber(firstValue(payload || {}, ["limit", "maxItems"], 5000), 5000, 1, 20000)
    };
  }

  function utilityOrganizationPlan(payload, shouldApply) {
    var project = activeProject();
    var root;
    var options = utilityOptions(payload || {});
    var items;
    var signature;
    var result;
    var targetRoot = null;
    var groups = {};
    var targetBins = [];
    var defaultBins;
    var item;
    var groupName;
    var safeName;
    var key;
    var group;
    var binInfo;
    var moveResult;
    var identity;
    var archiveCandidates;
    var archiveName;
    var i;
    if (!project) {
      throw new Error("Premiere Pro project is not open.");
    }
    root = safeValue(function () { return project.rootItem; }, null);
    if (!root) {
      throw new Error("Project root item is unavailable.");
    }
    items = projectItemsForOrganize(payload || {}, options.limit);
    signature = utilityProjectSignature(project, items);
    if (shouldApply && payload && payload.projectSignature && String(payload.projectSignature) !== signature) {
      throw new Error("Project panel changed after preview. Scan and preview again before applying.");
    }
    result = {
      type: shouldApply ? "applyUtilityFolderOrganization" : "previewUtilityFolderOrganization",
      organizeMode: options.organizeMode,
      rootBinName: utilityResolvedRootBinName(root, options),
      reuseExistingBins: options.reuseExistingBins,
      createEmptyBins: options.createEmptyBins,
      skipSequences: options.skipSequences,
      includeOffline: options.includeOffline,
      groupPathlessByProjectFolder: options.groupPathlessByProjectFolder,
      archiveExistingFolders: options.archiveExistingFolders,
      previewOnly: !shouldApply,
      projectSignature: signature,
      scanned: items.length,
      plannedMoveCount: 0,
      moved: 0,
      unchangedCount: 0,
      unclassifiedCount: 0,
      skipped: 0,
      failed: 0,
      binsCreated: 0,
      binsReused: 0,
      archivedExistingFolders: 0,
      archiveFolderName: "",
      archiveFolderPath: "",
      existingFolderArchiveCount: 0,
      requestedPlannedMoves: payload && payload.plannedMoves ? payload.plannedMoves.length : 0,
      targetBins: targetBins,
      plannedMoves: [],
      failures: [],
      warnings: []
    };
    if (shouldApply) {
      targetRoot = ensureUtilityRootBin(root, options, result);
    }
    archiveCandidates = options.archiveExistingFolders ? utilityExistingRootFolderCandidates(root, targetRoot, result.rootBinName) : [];
    if (options.archiveExistingFolders && archiveCandidates.length) {
      archiveName = safeBinName("기존 폴더", "Existing Folders");
      result.archiveFolderName = archiveName;
      result.archiveFolderPath = result.rootBinName ? result.rootBinName + "/" + archiveName : archiveName;
      result.existingFolderArchiveCount = archiveCandidates.length;
      targetBins.push({ name: archiveName, path: result.archiveFolderPath, count: archiveCandidates.length, archive: true });
    }
    defaultBins = options.createEmptyBins ? utilityDefaultBinNames(options.organizeMode) : [];
    for (i = 0; i < defaultBins.length; i += 1) {
      safeName = safeBinName(defaultBins[i], "Other");
      groups[safeName.toLowerCase()] = { name: safeName, count: 0, bin: null, binEntry: { name: safeName, path: result.rootBinName + "/" + safeName, count: 0 } };
      targetBins.push(groups[safeName.toLowerCase()].binEntry);
      if (shouldApply) {
        binInfo = ensureChildBin(targetRoot, safeName);
        groups[safeName.toLowerCase()].bin = binInfo.bin;
        if (binInfo.created) {
          result.binsCreated += 1;
        } else {
          result.binsReused += 1;
        }
      }
    }
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      if (!item || projectItemIsBin(item)) {
        result.skipped += 1;
        continue;
      }
      if (options.skipSequences && projectItemIsSequence(item)) {
        result.skipped += 1;
        continue;
      }
      groupName = utilityGroupName(item, options);
      if (!groupName) {
        result.unchangedCount += 1;
        continue;
      }
      safeName = safeBinName(groupName, "Other");
      key = safeName.toLowerCase();
      group = groups[key];
      if (!group) {
        group = { name: safeName, count: 0, bin: null, binEntry: { name: safeName, path: result.rootBinName + "/" + safeName, count: 0 } };
        groups[key] = group;
        targetBins.push(group.binEntry);
      }
      group.count += 1;
      group.binEntry.count = group.count;
      identity = utilityItemIdentity(item, i);
      result.plannedMoves.push({
        sourceProjectItem: identity,
        name: identity.name,
        treePath: identity.treePath,
        mediaPath: identity.mediaPath,
        extension: identity.extension,
        mediaKind: identity.mediaKind,
        targetBin: safeName,
        targetBinPath: result.rootBinName + "/" + safeName
      });
      result.plannedMoveCount += 1;
      if (shouldApply) {
        try {
          if (!group.bin) {
            binInfo = ensureChildBin(targetRoot, safeName);
            group.bin = binInfo.bin;
            if (binInfo.created) {
              result.binsCreated += 1;
            } else {
              result.binsReused += 1;
            }
          }
          if (!item.moveBin) {
            throw new Error("ProjectItem does not support moveBin().");
          }
          moveResult = item.moveBin(group.bin);
          if (moveResult === false) {
            throw new Error("moveBin() returned false.");
          }
          result.moved += 1;
        } catch (moveError) {
          result.failed += 1;
          result.failures.push({
            sourceProjectItem: identity,
            targetBinPath: result.rootBinName + "/" + safeName,
            error: String(moveError)
          });
        }
      }
    }
    if (shouldApply && options.archiveExistingFolders) {
      utilityArchiveExistingFolders(root, targetRoot, result);
    }
    if (options.organizeMode === "date") {
      result.warnings.push("Date organization uses local file modified/created dates only when a Project item has a readable media path.");
    }
    if (options.organizeMode === "offline") {
      result.warnings.push("Offline detection is limited to missing media paths or local file paths that no longer exist.");
    }
    return result;
  }

  function scanUtilityProjectLibrary(payload) {
    var project = activeProject();
    var items;
    var counts = { video: 0, audio: 0, image: 0, mogrt: 0, premiere: 0, afterEffects: 0, captions: 0, sequence: 0, other: 0 };
    var bins = 0;
    var offline = 0;
    var item;
    var kind;
    var i;
    if (!project) {
      throw new Error("Premiere Pro project is not open.");
    }
    items = projectItemsForOrganize(payload || {}, integerNumber(firstValue(payload || {}, ["limit"], 5000), 5000, 1, 20000));
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      if (!item) {
        continue;
      }
      if (projectItemIsBin(item)) {
        bins += 1;
        continue;
      }
      kind = projectItemMediaKind(item);
      if (counts[kind] === undefined) {
        counts.other += 1;
      } else {
        counts[kind] += 1;
      }
      if (utilityFileState(item).offline) {
        offline += 1;
      }
    }
    return {
      type: "scanUtilityProjectLibrary",
      hasProject: true,
      projectName: safeValue(function () { return String(project.name || ""); }, ""),
      projectPath: safeValue(function () { return String(project.path || ""); }, ""),
      itemCount: items.length,
      binCount: bins,
      offlineOrMissingCount: offline,
      mediaKindCounts: counts,
      projectSignature: utilityProjectSignature(project, items)
    };
  }

  function previewUtilityFolderOrganization(payload) {
    return utilityOrganizationPlan(payload || {}, false);
  }

  function applyUtilityFolderOrganization(payload) {
    if (!payload || !payload.plannedMoves || !payload.plannedMoves.length) {
      throw new Error("Utility folder organization requires reviewed plannedMoves from preview.");
    }
    return utilityOrganizationPlan(payload || {}, true);
  }

  function scanUtilityCaptionMarkers(payload) {
    var result = readSequenceCaptions(payload || {});
    result.type = "scanUtilityCaptionMarkers";
    result.source = "timelineCaptions";
    if (result.supported === false) {
      result.status = "captionApiUnavailable";
    } else {
      result.status = result.captionCount ? "captionsReady" : "noCaptions";
    }
    return result;
  }

  function utilityChapterMarkerColor(payload) {
    return integerNumber(firstValue(payload || {}, ["markerColor", "colorIndex"], 0), 0, 0, 15);
  }

  function normalizeUtilityChapterMarkers(payload) {
    var chapters = payload && isArray(payload.reviewedChapters) ? payload.reviewedChapters : [];
    var result = [];
    var chapter;
    var start;
    var end;
    var title;
    var description;
    var refs;
    var i;
    if (!chapters.length) {
      throw new Error("Chapter marker payload requires reviewedChapters.");
    }
    for (i = 0; i < chapters.length; i += 1) {
      chapter = chapters[i] || {};
      start = numeric(firstValue(chapter, ["start", "time", "seconds"], NaN), NaN);
      end = numeric(firstValue(chapter, ["end", "out"], start), start);
      title = trimText(firstValue(chapter, ["title", "name"], ""));
      description = trimText(firstValue(chapter, ["description", "comment", "comments"], ""));
      refs = isArray(chapter.captionRefs) ? chapter.captionRefs : [];
      if (isNaN(start) || start < 0) {
        throw new Error("Chapter marker " + (i + 1) + " has invalid start time.");
      }
      if (isNaN(end) || end <= start) {
        end = start + 0.1;
      }
      if (!title) {
        throw new Error("Chapter marker " + (i + 1) + " requires a title.");
      }
      result.push({
        index: i,
        start: Math.round(start * 1000) / 1000,
        end: Math.round(end * 1000) / 1000,
        duration: Math.max(0.05, Math.round((end - start) * 1000) / 1000),
        title: title.slice(0, 120),
        description: description.slice(0, 700),
        captionRefs: refs,
        confidence: numeric(firstValue(chapter, ["confidence"], 0), 0)
      });
    }
    return result;
  }

  function previewUtilityChapterMarkers(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var reviewedChapters = normalizeUtilityChapterMarkers(payload || {});
    return {
      type: "previewUtilityChapterMarkers",
      previewOnly: true,
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      analysisRange: firstValue(payload || {}, ["analysisRange"], {}),
      markerColor: utilityChapterMarkerColor(payload || {}),
      includeDescription: booleanValue(firstValue(payload || {}, ["includeDescription"], true), true),
      reviewedChapters: reviewedChapters,
      sourceAnalysisMetadata: firstValue(payload || {}, ["sourceAnalysisMetadata"], {})
    };
  }

  function applyUtilityChapterMarkers(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var targetSequenceKey = String(firstValue(payload || {}, ["sequenceKey"], ""));
    var markers = safeValue(function () { return sequence.markers; }, null);
    var reviewedChapters = normalizeUtilityChapterMarkers(payload || {});
    var includeDescription = booleanValue(firstValue(payload || {}, ["includeDescription"], true), true);
    var markerColor = utilityChapterMarkerColor(payload || {});
    var created = 0;
    var failed = 0;
    var failures = [];
    var marker;
    var chapter;
    var comments;
    var createResult;
    var i;
    if (targetSequenceKey && identity.sequenceKey && targetSequenceKey !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Scan captions and preview chapter markers again.");
    }
    if (!markers || !markers.createMarker) {
      throw new Error("Active sequence does not support marker creation.");
    }
    for (i = 0; i < reviewedChapters.length; i += 1) {
      chapter = reviewedChapters[i];
      try {
        marker = markers.createMarker(chapter.start);
        marker.name = chapter.title.slice(0, 120);
        comments = "TF_AGENT_CHAPTER\n" +
          "Start: " + chapter.start + "\n" +
          "End: " + chapter.end + "\n" +
          "CaptionRefs: " + chapter.captionRefs.join(", ");
        if (includeDescription && chapter.description) {
          comments += "\nDescription: " + chapter.description;
        }
        marker.comments = comments.slice(0, 1000);
        setMarkerDuration(marker, chapter.start, chapter.duration);
        if (markerColor && marker.setColorByIndex) {
          safeValue(function () { marker.setColorByIndex(markerColor); return true; }, false);
        }
        created += 1;
      } catch (error) {
        failed += 1;
        failures.push({
          index: chapter.index,
          title: chapter.title,
          start: chapter.start,
          error: String(error)
        });
      }
    }
    createResult = {
      type: "applyUtilityChapterMarkers",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      created: created,
      failed: failed,
      total: reviewedChapters.length,
      failures: failures,
      markerColor: markerColor
    };
    if (!created && failed) {
      throw new Error("Chapter marker application failed for every reviewed chapter.");
    }
    return createResult;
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
      throw new Error("Premiere Pro ??ш끽維곩ㅇ???됰씭肄??좊읈? ???????? ?????????덊렡.");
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

  function utilitySubtitleRemovalClipId(trackIndex, clipIndex, start, end) {
    return "v" + trackIndex + "-c" + clipIndex + "-s" + Math.round(start * 1000) + "-e" + Math.round(end * 1000);
  }

  function isUtilitySubtitleRemovalVideoPath(path) {
    var ext = extensionFromPath(path);
    return ext === "mp4" || ext === "mov" || ext === "m4v" || ext === "avi" || ext === "mxf" ||
      ext === "mkv" || ext === "webm" || ext === "mpg" || ext === "mpeg" || ext === "wmv" || ext === "ogv" || ext === "ogm";
  }

  function utilitySubtitleRemovalClipInfo(sequence, clip, track, trackIndex, clipIndex, identity, dimensions) {
    var mediaPath = mediaPathFromClip(clip);
    var projectItem = safeValue(function () { return clip.projectItem; }, null);
    var start = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
    var end = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
    var sourceIn = timeSeconds(safeValue(function () { return clip.inPoint; }, null), 0);
    var sourceOut = timeSeconds(safeValue(function () { return clip.outPoint; }, null), 0);
    var duration = !isNaN(start) && !isNaN(end) && end > start ? end - start : 0;
    var sourceDuration = sourceOut > sourceIn ? sourceOut - sourceIn : duration;
    if (!mediaPath || !isUtilitySubtitleRemovalVideoPath(mediaPath) || isNaN(start) || isNaN(end) || end <= start) {
      return null;
    }
    return {
      id: utilitySubtitleRemovalClipId(trackIndex, clipIndex, start, end),
      clipId: utilitySubtitleRemovalClipId(trackIndex, clipIndex, start, end),
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceFrameDuration: sequenceFrameDurationSeconds(sequence),
      videoTrackIndex: trackIndex,
      videoTrackName: safeValue(function () { return String(track.name || "V" + (trackIndex + 1)); }, "V" + (trackIndex + 1)),
      clipIndex: clipIndex,
      clipName: safeValue(function () { return String(clip.name || ""); }, ""),
      name: safeValue(function () { return String(clip.name || fileNameFromPath(mediaPath)); }, fileNameFromPath(mediaPath)),
      nodeId: safeValue(function () { return String(clip.nodeId || (projectItem && projectItem.nodeId) || ""); }, ""),
      mediaPath: mediaPath,
      fileName: fileNameFromPath(mediaPath),
      selected: clipIsSelected(clip),
      timelineStart: Math.round(start * 1000) / 1000,
      timelineEnd: Math.round(end * 1000) / 1000,
      duration: Math.round(duration * 1000) / 1000,
      sourceIn: Math.round(sourceIn * 1000) / 1000,
      sourceOut: Math.round(sourceOut * 1000) / 1000,
      sourceDuration: Math.round(sourceDuration * 1000) / 1000,
      speedRatio: duration > 0 && sourceDuration > 0 ? Math.round((sourceDuration / duration) * 1000) / 1000 : 1,
      resolution: {
        width: dimensions.width,
        height: dimensions.height
      }
    };
  }

  function scanUtilitySubtitleRemovalClips(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var dimensions = sequenceDimensions(sequence);
    var tracks = safeValue(function () { return sequence.videoTracks; }, null);
    var trackCount = collectionCount(tracks);
    var scope = lowerText(firstValue(payload || {}, ["scope"], "selectedOrAll"));
    var clips = [];
    var selectedIds = [];
    var defaultClipIds = [];
    var track;
    var trackClips;
    var clipCount;
    var clip;
    var info;
    var selectedClips;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      trackClips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
      clipCount = collectionCount(trackClips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(trackClips, j);
        info = utilitySubtitleRemovalClipInfo(sequence, clip, track, i, j, identity, dimensions);
        if (!info) {
          continue;
        }
        if (info.selected) {
          selectedIds.push(info.id);
        }
        clips.push(info);
      }
    }
    if (scope === "selectedonly") {
      selectedClips = [];
      for (i = 0; i < clips.length; i += 1) {
        if (clips[i] && clips[i].selected) {
          selectedClips.push(clips[i]);
        }
      }
      clips = selectedClips;
      if (!clips.length) {
        throw new Error("No selected video clips with readable media paths were found.");
      }
    }
    defaultClipIds = selectedIds.length ? selectedIds : (clips.length ? [clips[0].id] : []);
    return {
      type: "scanUtilitySubtitleRemovalClips",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      resolution: dimensions,
      scope: scope,
      clipCount: clips.length,
      selectedClipCount: selectedIds.length,
      defaultClipIds: defaultClipIds,
      ffmpegRequired: true,
      method: "ffmpeg-delogo",
      clips: clips
    };
  }

  function utilitySubtitleRemovalLibraryPayload(jsonString) {
    var payload = parseJson(jsonString || "{}");
    if (!payload || !payload.path) {
      throw new Error("Subtitle removal result requires a path.");
    }
    payload.assetType = "video";
    payload.mediaType = "video";
    payload.extension = payload.extension || extensionFromPath(payload.path);
    payload.importAsStills = false;
    return payload;
  }

  function importUtilitySubtitleRemovalAsset(jsonString) {
    return importLibraryAsset(stringify(utilitySubtitleRemovalLibraryPayload(jsonString)));
  }

  function addUtilitySubtitleRemovalAssetToTimeline(jsonString) {
    var payload = utilitySubtitleRemovalLibraryPayload(jsonString);
    payload.preferEmptyVideoTrack = payload.preferEmptyVideoTrack !== false;
    return addLibraryAssetToTimeline(stringify(payload));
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
      throw new Error("Premiere Pro??좊읈? ????????좊읈??嶺뚮ㅎ?닸쾮濡㏃땡?堉온 癲ル슢履뉑쾮?彛?????? " + path);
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
    throw new Error("??좊읈??嶺뚮ㅎ?닸쾮???ш끽維곩ㅇ???됰씭肄???ш끽維쀩??筌믨퀡援?癲ル슓??젆? 癲ル슢履뉑쾮?彛?????? " + path);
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
    var targetBinPath = payload && payload.targetBinPath;
    var segments = [];
    var project;
    var root;
    var bin;
    var binInfo;
    var segment;
    var i;
    if (isArray(targetBinPath)) {
      for (i = 0; i < targetBinPath.length; i += 1) {
        segment = trimText(targetBinPath[i]);
        if (segment) {
          segments.push(segment);
        }
      }
    } else if (trimText(targetBinPath || "")) {
      segments = trimText(targetBinPath).split(/[\\\/]+/);
    }
    if (!segments.length && targetBinName) {
      segments.push(targetBinName);
    }
    if (!targetBinName && trimText(payload && payload.provider ? payload.provider : "")) {
      targetBinName = MEDIA_BIN_NAME;
      segments.push(targetBinName);
    }
    if (!segments.length) {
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
    bin = root;
    for (i = 0; i < segments.length; i += 1) {
      binInfo = ensureChildBin(bin, segments[i]);
      bin = binInfo.bin;
      segments[i] = binInfo.name;
    }
    return {
      bin: bin,
      name: segments.join("/"),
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
    throw new Error("??ш끽維곩ㅇ???됰씭肄???ш끽維쀩??筌믨퀡援?癲ル슓??젆???????⑤８?????덊렡. projectItemName, projectItemIndex, path ???獒?useFirstProjectItem??癲ル슣???嶺뚮쮳?년봼?嶺뚮ㅎ???");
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
    throw new Error("??????????レ챺??? ??ш끽維곩ㅇ???됰씭肄????좊읈??嶺뚮ㅎ?닸쾮???嚥▲꺂痢????癲?????ш끽維곲?????筌???⑤베堉? ????? ??ш끽維筌????덊렡.");
  }

  function boundedTrackIndex(tracks, value, label) {
    var count = collectionCount(tracks);
    var index = integerNumber(value, 0, 0, 999);
    if (count <= 0) {
      throw new Error(label + " ?嶺뚮ㅎ???????⑤８?????덊렡.");
    }
    if (index >= count) {
      throw new Error(label + " ?嶺뚮ㅎ???" + (index + 1) + "??癲ル슓??젆???????⑤８?????덊렡. ??ш끽維??" + count + "???嶺뚮ㅎ???⑥땡????怨?????덊렡.");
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

  function nonEmptyFile(file) {
    return !!(file && file.exists && file.length > 0);
  }

  function resolveFrameExportFile(outputPath) {
    var file = new File(outputPath);
    var doublePngFile;
    if (nonEmptyFile(file)) {
      return file;
    }
    doublePngFile = new File(file.fsName + ".png");
    if (nonEmptyFile(doublePngFile)) {
      return doublePngFile;
    }
    return file;
  }

  function qeCurrentTimecode(qeSequence, sequence, seconds) {
    return safeValue(function () {
      return qeSequence && qeSequence.CTI && qeSequence.CTI.timecode ? String(qeSequence.CTI.timecode) : "";
    }, "") || timecodeForSequence(sequence, seconds);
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
      throw new Error("??繹먮끏???怨쀫뮛??????????濡ろ뜑?灌鍮?洹μ씀? ???⑤８?????덊렡.");
    }
    return payload;
  }

  function importLibraryAsset(jsonString) {
    var payload = libraryAssetPayload(jsonString);
    if (lowerText(payload.extension || "") === "mogrt") {
      throw new Error("MOGRT????ш끽維곩ㅇ???됰씭肄???좊읈??嶺뚮ㅎ?닸쾮濡㏓섀饔낅챸?? ??ш끽維???????ш끽維곲????⑤베堉???????????⑤；????筌뤾퍓???");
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

  function timelineTrackGroupHasEmptySlot(tracks, start, durationSeconds, preferredIndex, label) {
    try {
      findEmptyTrackIndex(tracks, start, durationSeconds, preferredIndex, label, true, true);
      return true;
    } catch (_) {
      return false;
    }
  }

  function minPositiveTimelineEnd(current, next) {
    if (isNaN(next)) {
      return current;
    }
    if (isNaN(current) || next < current) {
      return next;
    }
    return current;
  }

  function nextTimelineTrackOverlapEnd(tracks, start, durationSeconds) {
    var count = collectionCount(tracks);
    var startSeconds = Math.max(0, numeric(start, 0));
    var span = Math.max(0.1, numeric(durationSeconds, 0.1));
    var endSeconds = startSeconds + span;
    var next = NaN;
    var track;
    var clips;
    var clipCount;
    var clip;
    var clipStart;
    var clipEnd;
    var i;
    var j;
    for (i = 0; i < count; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
        clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
        if (!isNaN(clipStart) && !isNaN(clipEnd) && clipStart < endSeconds && clipEnd > startSeconds) {
          next = minPositiveTimelineEnd(next, clipEnd);
        }
      }
    }
    return next;
  }

  function findNextTimelinePlacementSeconds(sequence, videoTracks, audioTracks, start, durationSeconds, payload, mediaType, preferEmptyVideoTrack, forceNewVideoTrack, preferEmptyAudioTrack, requireEmptyTimelineTrack) {
    var shouldMove = booleanValue(payload.allowMoveToNextTimelineGap, false) &&
      requireEmptyTimelineTrack &&
      lowerText(payload.mode || "insert") !== "overwrite";
    var candidate = Math.max(0, numeric(start, 0));
    var span = Math.max(0.1, numeric(durationSeconds, 0.1));
    var allowCreateVideoTrack = booleanValue(payload.allowCreateVideoTrack, false);
    var needsVideoSlot = mediaType !== "audio" && preferEmptyVideoTrack && !forceNewVideoTrack && !allowCreateVideoTrack;
    var needsAudioSlot = !!preferEmptyAudioTrack;
    var videoOk;
    var audioOk;
    var next;
    var i;
    if (!shouldMove || (!needsVideoSlot && !needsAudioSlot)) {
      return candidate;
    }
    for (i = 0; i < 500; i += 1) {
      videoTracks = safeValue(function () { return sequence && sequence.videoTracks ? sequence.videoTracks : videoTracks; }, videoTracks);
      audioTracks = safeValue(function () { return sequence && sequence.audioTracks ? sequence.audioTracks : audioTracks; }, audioTracks);
      videoOk = !needsVideoSlot || timelineTrackGroupHasEmptySlot(videoTracks, candidate, span, payload.videoTrackIndex, "V");
      audioOk = !needsAudioSlot || timelineTrackGroupHasEmptySlot(audioTracks, candidate, span, payload.audioTrackIndex, "A");
      if (videoOk && audioOk) {
        return candidate;
      }
      next = NaN;
      if (!videoOk) {
        next = minPositiveTimelineEnd(next, nextTimelineTrackOverlapEnd(videoTracks, candidate, span));
      }
      if (!audioOk) {
        next = minPositiveTimelineEnd(next, nextTimelineTrackOverlapEnd(audioTracks, candidate, span));
      }
      if (isNaN(next) || next <= candidate) {
        return candidate;
      }
      candidate = next;
    }
    return candidate;
  }

  function addLibraryAssetToTimeline(jsonString) {
    var payload = libraryAssetPayload(jsonString);
    var sequence = requireActiveSequence();
    var mediaType = libraryAssetMediaType(payload);
    var imported = null;
    var target = null;
    var item = null;
    var clip = null;
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var seconds = payload.time !== undefined || payload.start !== undefined || payload.seconds !== undefined || payload.at !== undefined
      ? actionTimeSeconds(payload, false)
      : activePlayerSeconds(sequence);
    var durationSeconds = Math.max(0.1, numeric(firstValue(payload, ["durationSeconds", "duration", "length"], 0.1), 0.1));
    var requireEmptyTimelineTrack = booleanValue(payload.requireEmptyTimelineTrack, false);
    var preferEmptyVideoTrack = mediaType !== "audio" && booleanValue(payload.preferEmptyVideoTrack, false);
    var forceNewVideoTrack = mediaType !== "audio" && booleanValue(payload.forceNewVideoTrack, false);
    var preferEmptyAudioTrack = booleanValue(payload.preferEmptyAudioTrack, false);
    var allowMoveToNextTimelineGap = booleanValue(payload.allowMoveToNextTimelineGap, false);
    if (allowMoveToNextTimelineGap) {
      seconds = findNextTimelinePlacementSeconds(sequence, videoTracks, audioTracks, seconds, durationSeconds, payload, mediaType, preferEmptyVideoTrack, forceNewVideoTrack, preferEmptyAudioTrack, requireEmptyTimelineTrack);
    }
    var videoTrackIndex = forceNewVideoTrack
      ? createVideoTrackIfSupported(sequence, videoTracks)
      : preferEmptyVideoTrack
        ? findEmptyVideoTrackIndexForSequence(sequence, videoTracks, seconds, durationSeconds, payload.videoTrackIndex, requireEmptyTimelineTrack, booleanValue(payload.allowCreateVideoTrack, false))
        : optionalBoundedTrackIndex(videoTracks, payload.videoTrackIndex, "V", mediaType !== "audio");
    videoTracks = safeValue(function () { return sequence.videoTracks; }, videoTracks);
    var audioTrackIndex = mediaType === "audio" && preferEmptyAudioTrack
      ? findEmptyAudioTrackIndex(audioTracks, seconds, durationSeconds, payload.audioTrackIndex, requireEmptyTimelineTrack)
      : mediaType !== "audio" && preferEmptyAudioTrack
        ? findEmptyTrackIndex(audioTracks, seconds, durationSeconds, payload.audioTrackIndex, "A", false, requireEmptyTimelineTrack)
        : optionalBoundedTrackIndex(audioTracks, payload.audioTrackIndex, "A", mediaType === "audio");
    var time = timeFromSeconds(seconds);
    var ticks = ticksFromSeconds(seconds);
    var mode = lowerText(payload.mode || "insert");
    var track;
    var overwriteResult;
    if (mediaType === "mogrt") {
      if (!sequence.importMGT) {
        throw new Error("??ш끽維??Premiere Pro ?類?????????棺??짆?쏆춾?MOGRT ??⑤베堉? API????????????⑤８?????덊렡.");
      }
      clip = sequence.importMGT(String(payload.path), ticks, videoTrackIndex, audioTrackIndex);
      item = safeValue(function () { return clip && clip.projectItem ? clip.projectItem : clip; }, clip);
      target = targetLibraryBin(payload);
      if (item && target.targeted && item.moveBin) {
        if (item.moveBin(target.bin) === false) {
          throw new Error("MOGRT project item moveBin() returned false.");
        }
      }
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
        throw new Error("????쇨틣???嶺뚮ㅎ????????????⑤베堉????????⑤８?????덊렡.");
      }
    } else {
      track = itemAt(videoTracks, videoTrackIndex);
      if (mode === "overwrite" && !preferEmptyVideoTrack && !forceNewVideoTrack && track && track.overwriteClip) {
        clip = track.overwriteClip(item, seconds);
        overwriteResult = !!clip;
      } else if (forceNewVideoTrack || preferEmptyVideoTrack) {
        if (!track || !track.insertClip) {
          throw new Error("Selected empty video track is not available for insertClip().");
        }
        if (trackHasOverlap(track, seconds, seconds + durationSeconds)) {
          throw new Error("Selected video track is not empty at the playhead.");
        }
        clip = track.insertClip(item, seconds);
      } else if (sequence.insertClip) {
        clip = sequence.insertClip(item, time, videoTrackIndex, audioTrackIndex);
      } else if (track && track.insertClip) {
        clip = track.insertClip(item, seconds);
      } else {
        throw new Error("????????嶺뚮ㅎ????????????⑤베堉????????⑤８?????덊렡.");
      }
    }
    return {
      path: String(payload.path),
      name: safeValue(function () { return String((imported && item ? item.name : "") || payload.name || fileNameFromPath(payload.path)); }, fileNameFromPath(payload.path)),
      nodeId: item ? safeValue(function () { return String(item.nodeId || ""); }, "") : "",
      mediaType: mediaType,
      mode: mode === "overwrite" ? "overwrite" : "insert",
      overwriteResult: overwriteResult === undefined ? null : overwriteResult,
      time: Math.max(0, numeric(seconds, 0)),
      ticks: ticks,
      videoTrackIndex: videoTrackIndex,
      audioTrackIndex: audioTrackIndex,
      durationSeconds: durationSeconds,
      binName: imported && imported.binName ? imported.binName : (target && target.name ? target.name : ""),
      assetId: String(payload.assetId || ""),
      sourceUrl: String(payload.sourceUrl || ""),
      sourcePath: String(payload.sourcePath || ""),
      sourceExtension: String(payload.sourceExtension || ""),
      proxyPath: payload.sourcePath ? String(payload.path || "") : "",
      renderedProxy: !!(payload.sourcePath && normalizeMediaPath(payload.sourcePath) !== normalizeMediaPath(payload.path)),
      reused: imported ? imported.reused : false,
      imported: imported ? imported.imported : true,
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      clipAdded: !!clip
    };
  }

  function addPastedImageToTimeline(jsonString) {
    var payload = libraryAssetPayload(jsonString);
    var path = trimText(payload && payload.path ? payload.path : "");
    var file;
    var result;
    if (!path) {
      throw new Error("Pasted image path is required.");
    }
    file = new File(path);
    if (!file.exists) {
      throw new Error("Pasted image file was not found: " + path);
    }
    payload.path = path;
    payload.name = trimText(payload.name || "") || fileNameFromPath(path);
    payload.extension = "png";
    payload.assetType = "image";
    payload.targetBinName = PASTE_BIN_NAME;
    payload.durationSeconds = Math.max(0.1, numeric(firstValue(payload, ["durationSeconds", "duration"], 5), 5));
    payload.mode = "insert";
    payload.preferEmptyVideoTrack = true;
    payload.preferEmptyAudioTrack = false;
    payload.requireEmptyTimelineTrack = true;
    payload.allowCreateVideoTrack = true;
    payload.forceNewVideoTrack = true;
    result = addLibraryAssetToTimeline(stringify(payload));
    return {
      path: result.path,
      savedImagePath: result.path,
      projectItemName: result.name,
      name: result.name,
      projectBinName: result.binName || PASTE_BIN_NAME,
      binName: result.binName || PASTE_BIN_NAME,
      sequenceName: result.sequenceName,
      insertedAt: result.time,
      time: result.time,
      ticks: result.ticks,
      videoTrackIndex: result.videoTrackIndex,
      audioTrackIndex: result.audioTrackIndex,
      durationSeconds: result.durationSeconds,
      clipAdded: result.clipAdded,
      imported: result.imported,
      reused: result.reused,
      mediaType: result.mediaType,
      source: "clipboard"
    };
  }

  function captureCurrentFrameImage(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var outputPath = trimText(firstValue(payload, ["outputPath", "path"], ""));
    var seconds = activePlayerSeconds(sequence);
    var timecode = timecodeForSequence(sequence, seconds);
    var file;
    var folder;
    var qeSequence;
    var exportResult = null;
    var errors = [];
    if (!outputPath) {
      throw new Error("Frame AI source frame outputPath is required.");
    }
    file = new File(outputPath);
    folder = file.parent;
    if (folder && !folder.exists && !folder.create()) {
      throw new Error("Frame AI source folder could not be created: " + folder.fsName);
    }
    safeValue(function () {
      if (app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    if (!qeSequence || !qeSequence.exportFramePNG) {
      throw new Error("Premiere QE exportFramePNG is not available in this Premiere version.");
    }
    timecode = qeCurrentTimecode(qeSequence, sequence, seconds);
    try {
      exportResult = qeSequence.exportFramePNG(timecode, file.fsName);
      if (exportResult === false) {
        errors.push("timecode/path returned false");
      }
    } catch (firstError) {
      errors.push("timecode/path: " + String(firstError));
    }
    file = resolveFrameExportFile(outputPath);
    if (!nonEmptyFile(file)) {
      throw new Error("Premiere frame export did not create a non-empty PNG file. outputPath: " + outputPath +
        "; checked: " + outputPath + ", " + outputPath + ".png; timecode: " + timecode + "; " + errors.join(" / "));
    }
    return {
      sourceFramePath: file.fsName,
      path: file.fsName,
      sequenceName: identity.sequenceName,
      sequenceID: identity.sequenceID,
      sequenceKey: identity.sequenceKey,
      playheadTime: seconds,
      time: seconds,
      timecode: timecode,
      method: "qe.exportFramePNG",
      exportResult: String(exportResult)
    };
  }

  function addFrameAiImageToTimeline(jsonString) {
    var payload = libraryAssetPayload(jsonString);
    var path = trimText(payload && payload.path ? payload.path : "");
    var sourceFramePath = trimText(payload && payload.sourceFramePath ? payload.sourceFramePath : "");
    var file;
    var result;
    if (!path) {
      throw new Error("Frame AI generated image path is required.");
    }
    if (sourceFramePath && lowerText(sourceFramePath) === lowerText(path)) {
      throw new Error("Frame AI generated image path must be different from sourceFramePath.");
    }
    file = new File(path);
    if (!file.exists || file.length <= 0) {
      throw new Error("Frame AI generated image file was not found or is empty: " + path);
    }
    payload.path = path;
    payload.name = trimText(payload.name || "") || fileNameFromPath(path);
    payload.extension = lowerText(payload.extension || "") || "png";
    payload.assetType = "image";
    payload.targetBinName = FRAME_AI_BIN_NAME;
    payload.durationSeconds = Math.max(0.1, numeric(firstValue(payload, ["durationSeconds", "duration"], 5), 5));
    payload.mode = "insert";
    payload.preferEmptyVideoTrack = true;
    payload.preferEmptyAudioTrack = false;
    payload.requireEmptyTimelineTrack = true;
    payload.allowCreateVideoTrack = true;
    result = addLibraryAssetToTimeline(stringify(payload));
    return {
      path: result.path,
      generatedOutputPath: result.path,
      sourceFramePath: sourceFramePath,
      projectItemName: result.name,
      name: result.name,
      projectBinName: result.binName || FRAME_AI_BIN_NAME,
      binName: result.binName || FRAME_AI_BIN_NAME,
      sequenceName: result.sequenceName,
      insertedAt: result.time,
      time: result.time,
      ticks: result.ticks,
      videoTrackIndex: result.videoTrackIndex,
      audioTrackIndex: result.audioTrackIndex,
      durationSeconds: result.durationSeconds,
      clipAdded: result.clipAdded,
      imported: result.imported,
      reused: result.reused,
      mediaType: result.mediaType,
      source: "frame-ai-imagegen2"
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

  function createVideoTrackIfSupported(sequence, videoTracks) {
    var before = collectionCount(videoTracks);
    var refreshed;
    var after;
    var qeSequence;
    safeValue(function () {
      if (sequence && sequence.addTracks) {
        sequence.addTracks(1, before, 0);
      }
      return true;
    }, false);
    refreshed = safeValue(function () { return sequence && sequence.videoTracks ? sequence.videoTracks : videoTracks; }, videoTracks);
    after = collectionCount(refreshed);
    if (after > before) {
      return before;
    }
    safeValue(function () {
      if (app && app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return typeof qe !== "undefined" && qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    safeValue(function () {
      if (qeSequence && qeSequence.addTracks) {
        qeSequence.addTracks(1, before, 0);
      }
      return true;
    }, false);
    refreshed = safeValue(function () { return sequence && sequence.videoTracks ? sequence.videoTracks : videoTracks; }, videoTracks);
    after = collectionCount(refreshed);
    if (after > before) {
      return before;
    }
    throw new Error("?????ч???筌뤾퍔???嶺뚢돦堉먩뤃??嶺뚮씭??キ?듭?? 嶺뚮쪇沅?쭛???鍮??");
  }

  function findEmptyVideoTrackIndexForSequence(sequence, videoTracks, start, durationSeconds, preferredIndex, requireEmpty, allowCreate) {
    var createdIndex;
    var refreshed;
    try {
      return findEmptyVideoTrackIndex(videoTracks, start, durationSeconds, preferredIndex, requireEmpty);
    } catch (error) {
      if (!allowCreate) {
        throw error;
      }
    }
    try {
      createdIndex = createVideoTrackIfSupported(sequence, videoTracks);
      refreshed = safeValue(function () { return sequence && sequence.videoTracks ? sequence.videoTracks : videoTracks; }, videoTracks);
      return findEmptyVideoTrackIndex(refreshed, start, durationSeconds, createdIndex, requireEmpty);
    } catch (createError) {
      throw new Error("빈 비디오 트랙을 찾거나 만들지 못했습니다. " + String(createError));
    }
  }

  function addTtsAssetToTimeline(jsonString) {
    var payload = ttsAssetPayload(jsonString);
    var sequence = requireActiveSequence();
    var includeCaptions = booleanValue(payload.includeCaptions, false);
    var captionFile = null;
    if (includeCaptions && !payload.subtitlePath && (!isArray(payload.captions) || !payload.captions.length)) {
      throw new Error("TTS captions were requested but no SRT path or caption segments were provided.");
    }
    if (includeCaptions && !sequence.createCaptionTrack) {
      throw new Error("현재 Premiere 버전에서는 캡션 트랙 생성을 지원하지 않습니다.");
    }
    if (includeCaptions && payload.subtitlePath) {
      captionFile = new File(String(payload.subtitlePath));
      if (!captionFile.exists) {
        throw new Error("TTS 캡션 SRT 파일을 찾지 못했습니다: " + String(payload.subtitlePath));
      }
    }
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
    var captionTrack = null;
    if (!track) {
      throw new Error("빈 오디오 트랙을 찾지 못했습니다. 빈 트랙을 만든 뒤 다시 시도하세요.");
    }
    if (trackHasOverlap(track, seconds, seconds + durationSeconds)) {
      throw new Error("빈 오디오 트랙을 찾지 못했습니다. 겹치지 않는 빈 트랙을 만든 뒤 다시 시도하세요.");
    }
    if (!track.insertClip) {
      throw new Error("?醫뤾문??????삳탵???紐껋삌??insertClip??筌왖?癒곕릭筌왖 ??녿뮸??덈뼄.");
    }
    clip = track.insertClip(item, seconds);
    if (includeCaptions) {
      captionTrack = createCaptionTrack({
        path: payload.subtitlePath || "",
        captions: payload.captions || [],
        startAtTime: seconds,
        name: String(payload.name || "TF agent TTS Captions")
      });
    }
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
      clipAdded: !!clip,
      captionTrack: captionTrack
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
      throw new Error("??繹먭퍓彛??袁⑸즲??㏓き???????癲ル슢??????????⑤８?????덊렡: " + filePath);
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
      throw new Error("???ャ뀕???V" + (videoTrackIndex + 1) + " ????쐠??????? ?????????怨?????덊렡. ??????????嶺뚮ㅎ????癲ル슣???嶺뚮쮳?년봼癲꾧퀗???믩쨨???れ삀????????????嶺뚮ㅎ?????⑥???????????怨뺣빰 ????덈틖??筌뚯뼚???");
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
      throw new Error("??繹먭퍓彛??袁⑸즲??㏓き???????????ш끽維곲?嶺뚮ㅎ?????⑤베堉????????⑤８?????덊렡.");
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
    var markerText;
    if (mediaType.indexOf("audio") >= 0) {
      return false;
    }
    return !!safeValue(function () {
      if (!selectedClip) {
        return false;
      }
      if ((selectedClip.components && collectionCount(selectedClip.components) > 0) || selectedClip.getMGTComponent) {
        return true;
      }
      markerText = lowerText(
        String(selectedClip.name || "") + " " +
        String(selectedClip.displayName || "") + " " +
        String(selectedClip.type || "") + " " +
        String(selectedClip.matchName || "")
      );
      if (markerText.indexOf("graphic") >= 0 || markerText.indexOf("graphics") >= 0 || markerText.indexOf("mgt") >= 0 || markerText.indexOf("mogrt") >= 0 || markerText.indexOf("shape") >= 0 || markerText.indexOf("text") >= 0) {
        return true;
      }
      return !!(selectedClip.projectItem || selectedClip.nodeId || selectedClip.start !== undefined || selectedClip.end !== undefined);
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
      throw new Error("??筌??????沅걔????怨좊군??癲ル슢???쎈쑏?API????????????⑤８?????덊렡.");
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
      throw new Error("??筌??????沅걔????怨좊군??importMGT API????????????⑤８?????덊렡.");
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
    var targetStart = numeric(firstValue(action, ["at", "time"], null), NaN);
    var currentStart;
    var currentEnd;
    var captionSnapshots;
    var captionSync;
    var delta;
    currentStart = currentClipStartSeconds(clipInfo.clip, NaN);
    currentEnd = currentClipEndSeconds(clipInfo.clip, NaN);
    if (!isNaN(targetStart)) {
      if (isNaN(currentStart)) {
        throw new Error("moveClip action target clip has no readable start time.");
      }
      delta = targetStart - currentStart;
    } else {
      delta = numeric(firstValue(action, ["delta", "deltaSeconds", "seconds", "offset"], null), NaN);
    }
    if (isNaN(delta)) {
      throw new Error("moveClip action requires deltaSeconds or at target start.");
    }
    if (!clipInfo.clip.move) {
      throw new Error("clip does not support move().");
    }
    captionSnapshots = snapshotCaptionItemsInRange(sequence, currentStart, currentEnd);
    clipInfo.clip.move(delta);
    captionSync = syncMovedCaptionSnapshots(captionSnapshots, delta);
    return {
      type: "moveClip",
      mediaType: clipInfo.mediaType,
      trackIndex: clipInfo.trackIndex,
      clipIndex: clipInfo.clipIndex,
      deltaSeconds: delta,
      at: !isNaN(targetStart) ? targetStart : null,
      clip: clipSummary(clipInfo.clip, clipInfo.mediaType),
      captionsTouched: captionSync.touched,
      captionsMoved: captionSync.moved,
      captionErrors: captionSync.errors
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

  function removeCaptionItem(item, ripple) {
    var attempts = [
      function () { return item && item.remove ? item.remove(ripple ? 1 : 0, 1) : null; },
      function () { return item && item.remove ? item.remove(!!ripple, true) : null; },
      function () { return item && item.remove ? item.remove() : null; }
    ];
    var result;
    var i;
    if (!item) {
      return false;
    }
    for (i = 0; i < attempts.length; i += 1) {
      result = safeValue(attempts[i], null);
      if (result !== null && result !== false) {
        return true;
      }
    }
    return false;
  }

  function setCaptionItemRange(item, start, end) {
    var startTime = makeTime(Math.max(0, start));
    var endTime = makeTime(Math.max(0, end));
    var setStart = false;
    var setEnd = false;
    if (!item || end <= start) {
      return false;
    }
    setStart = safeValue(function () {
      if (item.setStartTime) {
        item.setStartTime(startTime);
        return true;
      }
      if (item.setStart) {
        item.setStart(startTime);
        return true;
      }
      if (item.setInPoint) {
        item.setInPoint(startTime);
        return true;
      }
      return false;
    }, false);
    setEnd = safeValue(function () {
      if (item.setEndTime) {
        item.setEndTime(endTime);
        return true;
      }
      if (item.setEnd) {
        item.setEnd(endTime);
        return true;
      }
      if (item.setOutPoint) {
        item.setOutPoint(endTime);
        return true;
      }
      return false;
    }, false);
    if (!setStart) {
      setStart = safeValue(function () {
        item.start = startTime;
        return true;
      }, false) || safeValue(function () {
        item.startTime = startTime;
        return true;
      }, false);
    }
    if (!setEnd) {
      setEnd = safeValue(function () {
        item.end = endTime;
        return true;
      }, false) || safeValue(function () {
        item.endTime = endTime;
        return true;
      }, false);
    }
    return !!(setStart || setEnd);
  }

  function moveCaptionItem(item, delta, start, end) {
    var result;
    if (!item || isNaN(delta) || delta === 0) {
      return false;
    }
    result = safeValue(function () {
      return item.move ? item.move(delta) : null;
    }, null);
    if (result !== null && result !== false) {
      return true;
    }
    result = safeValue(function () {
      return item.move ? item.move(makeTime(delta)) : null;
    }, null);
    if (result !== null && result !== false) {
      return true;
    }
    if (!isNaN(start) && !isNaN(end)) {
      return setCaptionItemRange(item, start + delta, end + delta);
    }
    return false;
  }

  function snapshotCaptionItemsInRange(sequence, start, end) {
    var snapshots = [];
    var count = captionTrackCount(sequence);
    var tolerance = 0.04;
    var track;
    var items;
    var item;
    var entry;
    var i;
    var j;
    if (!count || isNaN(start) || isNaN(end) || end <= start) {
      return snapshots;
    }
    for (i = 0; i < count; i += 1) {
      track = captionTrackAt(sequence, i);
      if (!track) {
        continue;
      }
      items = captionTrackItems(track);
      for (j = 0; j < items.length; j += 1) {
        item = items[j];
        entry = captionEntryFromTrackItem(item, i, j);
        if (!entry || entry.end <= start + tolerance || entry.start >= end - tolerance) {
          continue;
        }
        snapshots.push({
          item: item,
          trackIndex: i,
          itemIndex: j,
          start: entry.start,
          end: entry.end
        });
      }
    }
    return snapshots;
  }

  function syncMovedCaptionSnapshots(snapshots, delta) {
    var result = {
      supported: !!(snapshots && snapshots.length),
      touched: 0,
      moved: 0,
      failed: 0,
      errors: []
    };
    var tolerance = 0.04;
    var snapshot;
    var entry;
    var expectedStart;
    var expectedEnd;
    var moveDelta;
    var ok;
    var i;
    if (!snapshots || !snapshots.length || isNaN(delta) || delta === 0) {
      return result;
    }
    for (i = 0; i < snapshots.length; i += 1) {
      snapshot = snapshots[i];
      entry = captionEntryFromTrackItem(snapshot.item, snapshot.trackIndex, snapshot.itemIndex);
      expectedStart = Math.max(0, snapshot.start + delta);
      expectedEnd = Math.max(expectedStart + 0.05, snapshot.end + delta);
      if (entry && Math.abs(entry.start - expectedStart) <= tolerance && Math.abs(entry.end - expectedEnd) <= tolerance) {
        result.touched += 1;
        result.moved += 1;
        continue;
      }
      moveDelta = entry ? expectedStart - entry.start : delta;
      ok = moveCaptionItem(snapshot.item, moveDelta, entry ? entry.start : snapshot.start, entry ? entry.end : snapshot.end);
      if (ok) {
        result.touched += 1;
        result.moved += 1;
      } else {
        result.failed += 1;
        if (result.errors.length < 12) {
          result.errors.push("caption " + (Number(snapshot.trackIndex) + 1) + "/" + (Number(snapshot.itemIndex) + 1) + " could not follow moved clip.");
        }
      }
    }
    return result;
  }

  function syncCaptionsForRemovedTimelineRange(sequence, start, end, ripple) {
    var result = {
      supported: false,
      touched: 0,
      removed: 0,
      moved: 0,
      trimmed: 0,
      failed: 0,
      errors: []
    };
    var count = captionTrackCount(sequence);
    var duration = end - start;
    var tolerance = 0.04;
    var track;
    var items;
    var item;
    var entry;
    var newStart;
    var newEnd;
    var ok;
    var i;
    var j;
    if (!count || duration <= 0) {
      return result;
    }
    result.supported = true;
    for (i = 0; i < count; i += 1) {
      track = captionTrackAt(sequence, i);
      if (!track) {
        continue;
      }
      items = captionTrackItems(track);
      for (j = items.length - 1; j >= 0; j -= 1) {
        item = items[j];
        entry = captionEntryFromTrackItem(item, i, j);
        if (!entry) {
          continue;
        }
        ok = true;
        if (entry.end <= start + tolerance) {
          continue;
        }
        if (entry.start >= end - tolerance) {
          if (ripple) {
            ok = moveCaptionItem(item, -duration, entry.start, entry.end);
            if (ok) {
              result.moved += 1;
            }
          }
        } else if (entry.start >= start - tolerance && entry.end <= end + tolerance) {
          ok = removeCaptionItem(item, false);
          if (ok) {
            result.removed += 1;
          }
        } else {
          newStart = entry.start;
          newEnd = entry.end;
          if (entry.start < start && entry.end > end) {
            newEnd = Math.max(newStart + 0.05, entry.end - duration);
          } else if (entry.start < start && entry.end > start) {
            newEnd = Math.max(newStart + 0.05, start);
          } else if (entry.start < end && entry.end > end) {
            newStart = ripple ? start : end;
            newEnd = ripple ? Math.max(newStart + 0.05, entry.end - duration) : entry.end;
          }
          ok = setCaptionItemRange(item, newStart, newEnd);
          if (ok) {
            result.trimmed += 1;
          }
        }
        if (ok) {
          result.touched += 1;
        } else {
          result.failed += 1;
          if (result.errors.length < 12) {
            result.errors.push("caption " + (i + 1) + "/" + (j + 1) + " could not be aligned.");
          }
        }
      }
    }
    return result;
  }

  function collectTimelineRangeItems(sequence, start, end) {
    return collectTrackItems(sequence, start, end, "inside");
  }

  function collectTimelineItemsAfterRange(sequence, end) {
    return collectTrackItems(sequence, 0, end, "after");
  }

  function snapshotTimelineItems(items) {
    var snapshots = [];
    var item;
    var i;
    for (i = 0; i < (items || []).length; i += 1) {
      item = items[i] || {};
      if (!item.clip) {
        continue;
      }
      snapshots.push({
        mediaType: item.mediaType,
        trackIndex: item.trackIndex,
        clipIndex: item.clipIndex,
        name: item.name,
        clip: item.clip,
        start: item.start,
        end: item.end
      });
    }
    return snapshots;
  }

  function currentClipStartSeconds(clip, fallback) {
    return timeSeconds(safeValue(function () { return clip && clip.start; }, null), fallback);
  }

  function currentClipEndSeconds(clip, fallback) {
    return timeSeconds(safeValue(function () { return clip && clip.end; }, null), fallback);
  }

  function moveTimelineClipByDelta(clip, delta, tolerance) {
    var beforeStart = currentClipStartSeconds(clip, NaN);
    var expectedStart = beforeStart + delta;
    var moved;
    if (!clip || !clip.move || isNaN(beforeStart)) {
      return false;
    }
    moved = safeValue(function () {
      clip.move(delta);
      return true;
    }, false);
    if (moved && Math.abs(currentClipStartSeconds(clip, NaN) - expectedStart) <= tolerance) {
      return true;
    }
    moved = safeValue(function () {
      clip.move(makeTime(delta));
      return true;
    }, false);
    return !!(moved && Math.abs(currentClipStartSeconds(clip, NaN) - expectedStart) <= tolerance);
  }

  function closeTimelineRippleGap(sequence, afterSnapshots, start, end, stats) {
    var duration = end - start;
    var tolerance = Math.max(0.04, sequenceFrameDurationSeconds(sequence) * 1.5);
    var shifted = 0;
    var currentStart;
    var currentEnd;
    var expectedStart;
    var expectedEnd;
    var delta;
    var item;
    var i;
    if (!afterSnapshots || !afterSnapshots.length || duration <= 0) {
      return 0;
    }
    for (i = 0; i < afterSnapshots.length; i += 1) {
      item = afterSnapshots[i];
      currentStart = currentClipStartSeconds(item.clip, NaN);
      currentEnd = currentClipEndSeconds(item.clip, NaN);
      expectedStart = item.start - duration;
      expectedEnd = item.end - duration;
      if (isNaN(currentStart) || isNaN(currentEnd)) {
        continue;
      }
      if (Math.abs(currentStart - expectedStart) <= tolerance && Math.abs(currentEnd - expectedEnd) <= tolerance) {
        continue;
      }
      delta = expectedStart - currentStart;
      if (Math.abs(delta) <= tolerance) {
        continue;
      }
      if (delta > tolerance || Math.abs(delta) > duration + tolerance) {
        continue;
      }
      if (moveTimelineClipByDelta(item.clip, delta, tolerance)) {
        shifted += 1;
      } else if (stats && stats.errors && stats.errors.length < 12) {
        stats.errors.push(item.mediaType + " " + (Number(item.trackIndex) + 1) + "/" + (Number(item.clipIndex) + 1) + ": could not close timeline ripple gap.");
      }
    }
    return shifted;
  }

  function removeTimelineRange(action) {
    var sequence = requireActiveSequence();
    var start = numeric(firstValue(action, ["start", "inPoint", "time"], NaN), NaN);
    var end = numeric(firstValue(action, ["end", "outPoint"], NaN), NaN);
    var duration = numeric(firstValue(action, ["duration"], NaN), NaN);
    var ripple = booleanValue(firstValue(action, ["ripple"], true), true);
    var stats = {
      clipsTouched: 0,
      errors: []
    };
    var captionSync;
    var afterSnapshots;
    var items;
    var removed;
    var shiftedClips = 0;
    if (!isNaN(start) && isNaN(end) && !isNaN(duration) && duration > 0) {
      end = start + duration;
    }
    if (isNaN(start) || isNaN(end) || end <= start) {
      throw new Error("removeTimelineRange action requires a valid start/end range.");
    }
    start = snapSecondsToFrame(sequence, start);
    end = snapSecondsToFrame(sequence, end);
    if (end <= start) {
      throw new Error("removeTimelineRange action collapsed after frame snapping.");
    }
    razorAllTracks(sequence, end);
    if (start > 0.001) {
      razorAllTracks(sequence, start);
    }
    afterSnapshots = ripple ? snapshotTimelineItems(collectTimelineItemsAfterRange(sequence, end)) : [];
    items = collectTimelineRangeItems(sequence, start, end);
    if (!items.length) {
      throw new Error("removeTimelineRange found no timeline clips inside " + start + "-" + end + ".");
    }
    removed = removeItems(items, stats, ripple);
    if (!removed) {
      throw new Error("removeTimelineRange could not remove clips inside " + start + "-" + end + ". " + stats.errors.join(" / "));
    }
    if (ripple) {
      shiftedClips = closeTimelineRippleGap(sequence, afterSnapshots, start, end, stats);
    }
    captionSync = syncCaptionsForRemovedTimelineRange(sequence, start, end, ripple);
    return {
      type: "removeTimelineRange",
      start: start,
      end: end,
      duration: Math.round((end - start) * 1000) / 1000,
      ripple: ripple,
      removed: removed,
      clipsTouched: stats.clipsTouched,
      shiftedClips: shiftedClips,
      captionsTouched: captionSync.touched,
      captionsRemoved: captionSync.removed,
      captionsMoved: captionSync.moved,
      captionsTrimmed: captionSync.trimmed,
      captionErrors: captionSync.errors,
      errors: stats.errors
    };
  }

  function splitTimelineAt(action) {
    var sequence = requireActiveSequence();
    var time = numeric(firstValue(action, ["time", "at", "start"], NaN), NaN);
    var sequenceEnd = sequenceDurationEnd(sequence);
    var tracksTouched;
    if (isNaN(time)) {
      throw new Error("splitTimelineAt action requires time.");
    }
    time = snapSecondsToFrame(sequence, time);
    if (time <= 0.001 || (sequenceEnd > 0 && time >= sequenceEnd - 0.001)) {
      throw new Error("splitTimelineAt action time must be inside sequence bounds.");
    }
    tracksTouched = razorAllTracks(sequence, time);
    return {
      type: "splitTimelineAt",
      time: time,
      tracksTouched: tracksTouched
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
      throw new Error("SRT ??????癲ル슢??????????⑤８?????덊렡: " + file.fsName);
    }
    file.write(lines.join("\r\n"));
    file.close();
    return file.fsName;
  }

  function collectionToArray(collection, limit) {
    var result = [];
    var count = collectionCount(collection);
    var i;
    if (isArray(collection)) {
      for (i = 0; i < collection.length && i < limit; i += 1) {
        if (collection[i]) {
          result.push(collection[i]);
        }
      }
      return result;
    }
    for (i = 0; i < count && i < limit; i += 1) {
      if (itemAt(collection, i)) {
        result.push(itemAt(collection, i));
      }
    }
    return result;
  }

  function captionTrackCount(sequence) {
    var count = safeValue(function () {
      return sequence.getCaptionTrackCount ? Number(sequence.getCaptionTrackCount()) : NaN;
    }, NaN);
    var tracks;
    if (!isNaN(count)) {
      return Math.max(0, Math.round(count));
    }
    tracks = safeValue(function () {
      return sequence.captionTracks || sequence.textTracks || sequence.captions || null;
    }, null);
    return collectionCount(tracks);
  }

  function captionTrackAt(sequence, index) {
    var track = safeValue(function () {
      return sequence.getCaptionTrack ? sequence.getCaptionTrack(index) : null;
    }, null);
    var tracks;
    if (track) {
      return track;
    }
    tracks = safeValue(function () {
      return sequence.captionTracks || sequence.textTracks || sequence.captions || null;
    }, null);
    return itemAt(tracks, index);
  }

  function captionTrackItems(track) {
    var sources = [];
    var items;
    var candidates = [
      function () { return track.getTrackItems ? track.getTrackItems(1, false) : null; },
      function () { return track.getTrackItems ? track.getTrackItems(0, false) : null; },
      function () { return track.getTrackItems ? track.getTrackItems() : null; },
      function () { return track.clips || null; },
      function () { return track.items || null; },
      function () { return track.captions || null; }
    ];
    var i;
    var j;
    for (i = 0; i < candidates.length; i += 1) {
      items = safeValue(candidates[i], null);
      if (items) {
        sources = collectionToArray(items, 1000);
        if (sources.length) {
          return sources;
        }
      }
    }
    if (isArray(track)) {
      for (j = 0; j < track.length && j < 1000; j += 1) {
        sources.push(track[j]);
      }
    }
    return sources;
  }

  function captionItemText(item) {
    var text = "";
    var methods = ["getText", "getTextForDisplay", "getCaptionText", "getName"];
    var properties = ["text", "caption", "label", "name", "displayName", "comments"];
    var i;
    for (i = 0; i < methods.length; i += 1) {
      text = safeValue(function () {
        return item && item[methods[i]] ? String(item[methods[i]]() || "") : "";
      }, "");
      if (trimText(text)) {
        return trimText(text);
      }
    }
    for (i = 0; i < properties.length; i += 1) {
      text = safeValue(function () {
        return item && item[properties[i]] !== undefined ? String(item[properties[i]] || "") : "";
      }, "");
      if (trimText(text)) {
        return trimText(text);
      }
    }
    return "";
  }

  function captionItemTime(item, names, methods, fallback) {
    var value;
    var i;
    for (i = 0; i < methods.length; i += 1) {
      value = safeValue(function () {
        return item && item[methods[i]] ? item[methods[i]]() : null;
      }, null);
      if (value !== null && value !== undefined) {
        value = timeSeconds(value, NaN);
        if (!isNaN(value)) {
          return value;
        }
      }
    }
    for (i = 0; i < names.length; i += 1) {
      value = safeValue(function () {
        return item && item[names[i]] !== undefined ? item[names[i]] : null;
      }, null);
      if (value !== null && value !== undefined) {
        value = timeSeconds(value, NaN);
        if (!isNaN(value)) {
          return value;
        }
      }
    }
    return fallback;
  }

  function captionEntryFromTrackItem(item, trackIndex, itemIndex) {
    var start = captionItemTime(item, ["start", "startTime", "inPoint"], ["getStartTime", "getStart", "getInPoint"], NaN);
    var end = captionItemTime(item, ["end", "endTime", "outPoint"], ["getEndTime", "getEnd", "getOutPoint"], NaN);
    var duration = captionItemTime(item, ["duration"], ["getDuration"], NaN);
    var text = captionItemText(item);
    if ((isNaN(end) || end <= start) && !isNaN(start) && !isNaN(duration) && duration > 0) {
      end = start + duration;
    }
    if (!text || isNaN(start) || isNaN(end) || end <= start) {
      return null;
    }
    return {
      index: 0,
      start: Math.round(Math.max(0, start) * 1000) / 1000,
      end: Math.round(Math.max(0, end) * 1000) / 1000,
      text: text,
      trackIndex: trackIndex,
      itemIndex: itemIndex
    };
  }

  function readSequenceCaptions(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var target = payload && payload.target ? subtitlePayloadRange(payload.target) : subtitlePayloadRange(payload || {});
    var targetSequenceKey;
    var count = captionTrackCount(sequence);
    var apiProbe = !!(sequence.getCaptionTrackCount || sequence.getCaptionTrack || sequence.captionTracks || sequence.textTracks || sequence.captions);
    var captions = [];
    var filteredCaptions = [];
    var errors = [];
    var track;
    var items;
    var entry;
    var i;
    var j;
    if (target) {
      targetSequenceKey = String(firstValue(target, ["sequenceKey"], "") || "");
      if (targetSequenceKey && identity.sequenceKey && targetSequenceKey !== identity.sequenceKey) {
        throw new Error("Active sequence changed. Refresh subtitle ranges and try again.");
      }
    }
    if (!count) {
      return {
        type: "readSequenceCaptions",
        supported: !!apiProbe,
        captions: [],
        errors: [apiProbe ? "활성 시퀀스에서 읽을 수 있는 캡션 트랙이 없습니다." : "현재 Premiere CEP 호스트에서 읽을 수 있는 캡션 트랙 API가 감지되지 않았습니다."],
        sequenceKey: identity.sequenceKey,
        sequenceID: identity.sequenceID,
        sequenceName: identity.sequenceName,
        sequenceTimebase: identity.sequenceTimebase,
        sequenceZeroPoint: identity.sequenceZeroPoint,
        sequenceEnd: identity.sequenceEnd,
        target: target || null,
        filteredByTarget: !!target
      };
    }
    for (i = 0; i < count; i += 1) {
      track = captionTrackAt(sequence, i);
      if (!track) {
        errors.push("caption track " + i + " was not accessible");
        continue;
      }
      items = captionTrackItems(track);
      if (!items.length) {
        errors.push("caption track " + i + " had no readable items");
        continue;
      }
      for (j = 0; j < items.length; j += 1) {
        entry = captionEntryFromTrackItem(items[j], i, j);
        if (entry) {
          captions.push(entry);
        }
      }
    }
    captions.sort(function (a, b) {
      return a.start === b.start ? a.end - b.end : a.start - b.start;
    });
    for (i = 0; i < captions.length; i += 1) {
      captions[i].index = i + 1;
    }
    if (target) {
      for (i = 0; i < captions.length; i += 1) {
        if (captions[i].end > target.timelineStart && captions[i].start < target.timelineEnd) {
          filteredCaptions.push(captions[i]);
        }
      }
      captions = filteredCaptions;
      for (i = 0; i < captions.length; i += 1) {
        captions[i].index = i + 1;
      }
    }
    return {
      type: "readSequenceCaptions",
      supported: true,
      apiDetected: apiProbe,
      captionTrackCount: count,
      captionCount: captions.length,
      captions: captions,
      errors: errors,
      target: target || null,
      filteredByTarget: !!target,
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd
    };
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
      throw new Error("SRT ????????좊읈??嶺뚮ㅎ???우땡?堉온癲?ProjectItem??癲ル슓??젆? 癲ル슢履뉑쾮?彛??????");
    }
    item = imported.items[imported.items.length - 1];
    if (!sequence.createCaptionTrack) {
      throw new Error("??筌??????沅걔????怨좊군??createCaptionTrack API????????????⑤８?????덊렡.");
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
      throw new Error("scene edit detection??????덈틖??嚥?議롳┼?????ш끽維곲??????????ャ뀕?????ш끽維???筌뤾퍓???");
    }
    if (!sequence.performSceneEditDetectionOnSelection) {
      throw new Error("??筌??????沅걔????怨좊군??performSceneEditDetectionOnSelection API????????????⑤８?????덊렡.");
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
      throw new Error("Project panel????????ャ뀕????????????⑤８?????덊렡.");
    }
    if (!app.project.createNewSequenceFromClips) {
      throw new Error("createNewSequenceFromClips API????????????⑤８?????덊렡.");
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

  function componentCountForClip(clip) {
    return collectionCount(safeValue(function () { return clip.components; }, null));
  }

  function componentAtClip(clip, index) {
    return itemAt(safeValue(function () { return clip.components; }, null), index);
  }

  function findExistingPitchComponent(clip) {
    var components = safeValue(function () { return clip.components; }, null);
    var count = collectionCount(components);
    var component;
    var fallback = null;
    var text;
    var i;
    for (i = 0; i < count; i += 1) {
      component = itemAt(components, i);
      text = lowerText(componentDisplayText(component));
      if (text.indexOf("pitch") >= 0 || text.indexOf("??깊뒄") >= 0 || text.indexOf("transpose") >= 0) {
        return component;
      }
      if (!fallback && findPitchParameter(component)) {
        fallback = component;
      }
    }
    return fallback;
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
      if (!fallback && (text.indexOf("pitch") >= 0 || text.indexOf("shift") >= 0 || text.indexOf("??깊뒄") >= 0)) {
        fallback = { property: property, units: "semitones", name: propertyDisplayText(property) };
      }
    }
    return fallback;
  }

  function qeTrackItemMatchesTarget(qeClip, target) {
    var typeText = lowerText(safeValue(function () { return String(qeClip.type || ""); }, ""));
    var qeStart = timeSeconds(safeValue(function () { return qeClip.start; }, null), NaN);
    var qeEnd = timeSeconds(safeValue(function () { return qeClip.end; }, null), NaN);
    var targetStart = numeric(target && target.timelineStart, NaN);
    var targetEnd = numeric(target && target.timelineEnd, NaN);
    var qeName = lowerText(safeValue(function () { return String(qeClip.name || ""); }, ""));
    var targetName = lowerText(target && target.clipName ? target.clipName : "");
    if (!qeClip) {
      return false;
    }
    if (typeText && typeText !== "clip") {
      return false;
    }
    if (!isNaN(qeStart) && !isNaN(qeEnd) && !isNaN(targetStart) && !isNaN(targetEnd)) {
      if (Math.abs(qeStart - targetStart) <= 0.08 && Math.abs(qeEnd - targetEnd) <= 0.08) {
        return true;
      }
      if (qeStart < targetEnd && qeEnd > targetStart &&
          Math.abs((qeEnd - qeStart) - (targetEnd - targetStart)) <= 0.08) {
        return true;
      }
    }
    return !!(qeName && targetName && qeName === targetName);
  }

  function audioClipMatchesTarget(clip, target) {
    var clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
    var clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
    var targetStart = numeric(target && target.timelineStart, NaN);
    var targetEnd = numeric(target && target.timelineEnd, NaN);
    var clipName = lowerText(safeValue(function () { return String(clip.name || ""); }, ""));
    var targetName = lowerText(target && target.clipName ? target.clipName : "");
    if (!clip) {
      return false;
    }
    if (!isNaN(clipStart) && !isNaN(clipEnd) && !isNaN(targetStart) && !isNaN(targetEnd)) {
      if (Math.abs(clipStart - targetStart) <= 0.08 && Math.abs(clipEnd - targetEnd) <= 0.08) {
        return true;
      }
    }
    return !!(clipName && targetName && clipName === targetName);
  }

  function refreshAudioTargetClip(target) {
    var sequence = requireActiveSequence();
    var tracks = safeValue(function () { return sequence.audioTracks; }, null);
    var track = itemAt(tracks, target.audioTrackIndex);
    var clips = safeValue(function () { return track.clips; }, null);
    var count = collectionCount(clips);
    var clip = itemAt(clips, target.clipIndex);
    var i;
    if (audioClipMatchesTarget(clip, target)) {
      target.clip = clip;
      return clip;
    }
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      if (audioClipMatchesTarget(clip, target)) {
        target.clip = clip;
        target.clipIndex = i;
        return clip;
      }
    }
    return target.clip || null;
  }

  function findPitchComponentAfterAdd(target, beforeCount) {
    var clip = refreshAudioTargetClip(target);
    var component = findExistingPitchComponent(clip);
    var count = componentCountForClip(clip);
    var i;
    if (component) {
      return component;
    }
    if (count > beforeCount) {
      for (i = beforeCount; i < count; i += 1) {
        component = componentAtClip(clip, i);
        if (component) {
          return component;
        }
      }
      return componentAtClip(clip, count - 1);
    }
    return null;
  }

  function qeAudioClipForTarget(target) {
    var qeSequence;
    var qeTrack;
    var qeClip;
    var fallbackClip = null;
    var count;
    var i;
    if (app && app.enableQE) {
      app.enableQE();
    }
    if (typeof qe === "undefined" || !qe || !qe.project || !qe.project.getActiveSequence) {
      return { ok: false, error: "Premiere QE DOM???????????곷뮸??덈뼄." };
    }
    qeSequence = safeValue(function () { return qe.project.getActiveSequence(); }, null);
    if (!qeSequence) {
      return { ok: false, error: "QE ??뽮쉐 ??쀂???? 筌≪뼚? 筌륁궢六??щ빍??" };
    }
    qeTrack = safeValue(function () {
      return qeSequence.getAudioTrackAt ? qeSequence.getAudioTrackAt(target.audioTrackIndex) : null;
    }, null);
    if (!qeTrack) {
      return { ok: false, error: "QE ??삳탵???紐껋삌??筌≪뼚? 筌륁궢六??щ빍??" };
    }
    qeClip = safeValue(function () {
      return qeTrack.getItemAt ? qeTrack.getItemAt(target.clipIndex) : null;
    }, null);
    if (qeTrackItemMatchesTarget(qeClip, target)) {
      return { ok: true, clip: qeClip, qeItemIndex: target.clipIndex, matchedBy: "direct" };
    }
    if (qeClip && lowerText(safeValue(function () { return String(qeClip.type || ""); }, "")) === "clip") {
      fallbackClip = qeClip;
    }
    count = Number(safeValue(function () { return qeTrack.numItems; }, 0));
    for (i = 0; i < count; i += 1) {
      qeClip = safeValue(function () {
        return qeTrack.getItemAt ? qeTrack.getItemAt(i) : null;
      }, null);
      if (qeTrackItemMatchesTarget(qeClip, target)) {
        return { ok: true, clip: qeClip, qeItemIndex: i, matchedBy: "scan" };
      }
      if (!fallbackClip && qeClip && lowerText(safeValue(function () { return String(qeClip.type || ""); }, "")) === "clip") {
        fallbackClip = qeClip;
      }
    }
    if (fallbackClip && typeof fallbackClip.setSpeed === "function") {
      return { ok: true, clip: fallbackClip, qeItemIndex: -1, matchedBy: "fallback" };
    }
    return { ok: false, error: "QE ??삳탵???????筌≪뼚? 筌륁궢六??щ빍?? ?紐껋삌 ?????? " + count };
  }

  function applySpeedWithQe(target, speedPercent) {
    var normalized = numeric(speedPercent, 100);
    var factor = Math.round((normalized / 100) * 10000) / 10000;
    var qeTarget;
    var variants;
    var lastError = "";
    var i;
    if (Math.abs(normalized - 100) < 0.0001) {
      return { ok: true, method: "unchanged" };
    }
    qeTarget = qeAudioClipForTarget(target);
    if (!qeTarget.ok) {
      return qeTarget;
    }
    if (typeof qeTarget.clip.setSpeed === "function") {
      try {
        qeTarget.clip.setSpeed(factor, "", false, true, true);
        return { ok: true, method: "qe.setSpeed", speedFactor: factor, qeItemIndex: qeTarget.qeItemIndex, matchedBy: qeTarget.matchedBy };
      } catch (firstError) {
        lastError = String(firstError);
      }
      variants = [
        [factor, "", false, false, true],
        [factor, "", false, true, false],
        [factor, "", false, false, false],
        [factor]
      ];
      for (i = 0; i < variants.length; i += 1) {
        try {
          qeTarget.clip.setSpeed.apply(qeTarget.clip, variants[i]);
          return { ok: true, method: "qe.setSpeed", speedFactor: factor, qeItemIndex: qeTarget.qeItemIndex, matchedBy: qeTarget.matchedBy };
        } catch (error) {
          lastError = String(error);
        }
      }
    }
    return {
      ok: false,
      error: "?⑤벊??ExtendScript?癒?뮉 ??????얜즲 癰궰野?API揶쎛 ??얩? Premiere QE setSpeed ?怨몄뒠????쎈솭??됰뮸??덈뼄." + (lastError ? " 筌띾뜆?筌???살첒: " + lastError : " ?醫뤾문 ???경???깊뒄??롫뮉 QE ?????筌≪뼚? 筌륁궢六썲쳞怨뺢돌 setSpeed 筌롫뗄苑??? ??곷뮸??덈뼄.")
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
      return { ok: false, error: "QE ??삳탵????ｋ궢 ?곕떽? API???????????곷뮸??덈뼄." };
    }
    for (i = 0; i < names.length; i += 1) {
      effect = safeValue(function () { return qe.project.getAudioEffectByName(names[i]); }, null);
      if (effect) {
        break;
      }
    }
    if (!effect) {
      return { ok: false, error: "Pitch Shifter ??삳탵????ｋ궢??Premiere?癒?퐣 筌≪뼚? 筌륁궢六??щ빍??" };
    }
    if (typeof qeTarget.clip.addAudioEffect === "function") {
      try {
        qeTarget.clip.addAudioEffect(effect);
        return { ok: true, method: "qe.addAudioEffect" };
      } catch (error) {
        return { ok: false, error: "Pitch Shifter ??ｋ궢 ?곕떽? ??쎈솭: " + String(error) };
      }
    }
    if (typeof qeTarget.clip.addEffect === "function") {
      try {
        qeTarget.clip.addEffect(effect);
        return { ok: true, method: "qe.addEffect" };
      } catch (error2) {
        return { ok: false, error: "Pitch Shifter ??ｋ궢 ?곕떽? ??쎈솭: " + String(error2) };
      }
    }
    return { ok: false, error: "QE ???????삳탵????ｋ궢 ?곕떽? 筌롫뗄苑??? ??곷뮸??덈뼄." };
  }

  function premiereEffectNoSelectionMessage() {
    return "타임라인에서 클립을 선택한 뒤 효과를 적용하세요.";
  }

  function knownPremiereEffects() {
    return [
      { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video" },
      { name: "Fast Blur (Gaussian)", category: "Blur & Sharpen", effectType: "video" },
      { name: "Directional Blur", category: "Blur & Sharpen", effectType: "video" },
      { name: "Camera Blur", category: "Blur & Sharpen", effectType: "video" },
      { name: "Sharpen", category: "Blur & Sharpen", effectType: "video" },
      { name: "Lumetri Color", category: "Color Correction", effectType: "video" },
      { name: "Crop", category: "Transform", effectType: "video" },
      { name: "Transform", category: "Distort", effectType: "video" },
      { name: "Mosaic", category: "Stylize", effectType: "video" },
      { name: "VR Digital Glitch", category: "Immersive Video", effectType: "video" },
      { name: "Pitch Shifter", category: "Audio Effects", effectType: "audio" }
    ];
  }

  function normalizePremiereEffectItem(source, fallbackIndex, fallbackType) {
    var name = trimText(firstValue(source || {}, ["name", "displayName", "label"], ""));
    var itemType = lowerText(firstValue(source || {}, ["itemType", "entryType"], "")) === "preset" ? "preset" : "effect";
    var category = trimText(firstValue(source || {}, ["category", "group", "folder"], "")) || (itemType === "preset" ? "Presets" : "Effect");
    var effectType = lowerText(firstValue(source || {}, ["effectType", "mediaType"], fallbackType || "video"));
    var applySupportedValue = firstValue(source || {}, ["applySupported"], itemType === "effect");
    var presetPath = trimText(firstValue(source || {}, ["presetPath", "filePath", "path"], ""));
    var presetName = trimText(firstValue(source || {}, ["presetName"], "")) || (itemType === "preset" ? name : "");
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
      effectType: effectType,
      itemType: itemType,
      applySupported: booleanValue(applySupportedValue, itemType === "effect"),
      presetPath: presetPath,
      presetName: presetName,
      source: trimText(firstValue(source || {}, ["source"], "")),
      matchText: lowerText(name + " " + category + " " + effectType + " " + itemType + " " + presetName + " " + hostRef + " " + trimText(firstValue(source || {}, ["source"], "")))
    };
  }

  function addPremiereEffectItem(result, seen, item, fallbackIndex, fallbackType, sourceName, itemType) {
    var source = copyPremiereEffectSource(item || {});
    var normalized;
    var key;
    if (itemType && !source.itemType) {
      source.itemType = itemType;
    }
    normalized = normalizePremiereEffectItem(source, fallbackIndex, fallbackType);
    key = lowerText(normalized.itemType + ":" + normalized.effectType + ":" + normalized.category + ":" + normalized.name);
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
        effectItem.hostRef = premiereEffectListHostRef(sourceName, i, itemType);
      }
      addPremiereEffectItem(result, seen, effectItem, i, fallbackType, sourceName, itemType);
    }
  }

  function collectKnownPremiereEffects(result, seen) {
    var known = knownPremiereEffects();
    var effect = null;
    var candidate;
    var i;
    if (app && app.enableQE) {
      app.enableQE();
    }
    for (i = 0; i < known.length; i += 1) {
      candidate = known[i];
      effect = null;
      if (typeof qe !== "undefined" && qe && qe.project) {
        if (candidate.effectType === "audio" && qe.project.getAudioEffectByName) {
          effect = safeValue(function () { return qe.project.getAudioEffectByName(candidate.name); }, null);
        } else if (qe.project.getVideoEffectByName) {
          effect = safeValue(function () { return qe.project.getVideoEffectByName(candidate.name); }, null);
        }
      }
      if (effect || !(typeof qe !== "undefined" && qe && qe.project)) {
        addPremiereEffectItem(result, seen, candidate, i, candidate.effectType, "known-effects");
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
    var treeRegex = /<TreeItem\b[\s\S]*?<\/TreeItem>/g;
    var refRegex = /<FilterPreset\b[^>]*\bObjectRef="([^"]+)"/g;
    var match;
    var block;
    var refMatch;
    var refs;
    var componentMatch;
    var presetRef;
    var dataMatch;
    var nameMatch;
    var media;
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
    while ((match = treeRegex.exec(text)) !== null && items.length < 120) {
      block = match[0];
      dataMatch = block.match(/<Data\b[^>]*\bObjectRef="([^"]+)"/);
      nameMatch = block.match(/<Name>([\s\S]*?)<\/Name>/);
      presetRef = dataMatch ? presetRefs[String(dataMatch[1])] : null;
      if (dataMatch && nameMatch && presetRef) {
        items.push({
          name: decodePremiereXmlText(nameMatch[1]).replace(/^\s+|\s+$/g, ""),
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
          id: "preset-file:" + lowerText(presetItems[i].name),
          name: presetItems[i].name,
          category: "Presets",
          effectType: presetItems[i].effectType,
          itemType: "preset",
          applySupported: false,
          presetPath: filePath,
          presetName: presetItems[i].name,
          hostRef: filePath + "#" + presetItems[i].name,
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
    if (!qePresetCount) {
      filePresetCount = collectPremierePresetFiles(result, seen, diagnostics);
    }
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
      effectCatalogApi: hasQeEffects ? "qe.project.getVideoEffectList/getAudioEffectList" : (apiLimited ? "known-effects-fallback" : "empty"),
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
      limitations.push("Effect catalog fell back to a small known-effects list because QE returned no usable effect rows.");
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
    presetStats = collectPremiereEffectPresets(result, seen, diagnostics);
    if (!result.length) {
      collectKnownPremiereEffects(result, seen);
      apiLimited = true;
      diagnostics.fallbackUsed = true;
      message = "Premiere effect enumeration is limited here, so common verified effects are shown.";
    }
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
    var fallbackClip = null;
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
    if (qeTrackItemMatchesTarget(qeClip, target) || (qeClip && lowerText(safeValue(function () { return String(qeClip.type || ""); }, "")) === "clip")) {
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
      if (!fallbackClip && qeClip && lowerText(safeValue(function () { return String(qeClip.type || ""); }, "")) === "clip") {
        fallbackClip = qeClip;
      }
    }
    if (fallbackClip) {
      return { ok: true, clip: fallbackClip, qeTrackIndex: trackIndex, qeItemIndex: -1, matchedBy: "fallback" };
    }
    return { ok: false, error: "Matching QE video clip was not found." };
  }

  function resolvePremiereEffectObjectFromHostRef(effectType, hostRef) {
    var match = trimText(hostRef).match(/^qe\.get(Video|Audio)EffectList#(\d+)$/);
    var methodName;
    var index;
    var list;
    var resolved;
    if (!match) {
      return null;
    }
    methodName = match[1] === "Audio" ? "getAudioEffectList" : "getVideoEffectList";
    if ((match[1] === "Audio" ? "audio" : "video") !== effectType) {
      return null;
    }
    if (typeof qe === "undefined" || !qe || !qe.project || typeof qe.project[methodName] !== "function") {
      return null;
    }
    index = Number(match[2]);
    list = safeValue(function () { return qe.project[methodName](); }, null);
    resolved = itemAt(list, index);
    if (!resolved) {
      return null;
    }
    return { effect: resolved, method: hostRef };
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
    hostRefResult = resolvePremiereEffectObjectFromHostRef(effectType, hostRef);
    if (hostRefResult) {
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
      qeTarget = resolved.effectType === "audio" ? qeAudioClipForTarget(target) : qeVideoClipForTarget(target);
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
      qeTarget = resolved.effectType === "audio" ? qeAudioClipForTarget(target) : qeVideoClipForTarget(target);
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

  function ensurePitchEffect(target) {
    var component = findExistingPitchComponent(target.clip);
    var beforeCount = componentCountForClip(target.clip);
    var added;
    if (component) {
      return { ok: true, component: component, added: false };
    }
    added = addAudioPitchEffectWithQe(target, "Pitch Shifter");
    if (!added.ok) {
      return added;
    }
    component = findPitchComponentAfterAdd(target, beforeCount);
    if (!component) {
      return { ok: false, error: "Pitch Shifter???곕떽????筌?component 筌뤴뫖以?癒?퐣 ?類ㅼ뵥??? 筌륁궢六??щ빍??" };
    }
    return { ok: true, component: component, added: true, method: added.method };
  }

  function setPitchComponentValue(component, pitchParamValue) {
    var parameter = findPitchParameter(component);
    var value;
    if (!parameter || !parameter.property || typeof parameter.property.setValue !== "function") {
      return { ok: false, error: "Pitch Shifter?癒?퐣 ??륁젟 揶쎛?館釉???깊뒄 ???뵬沃섎챸苑ｇ몴?筌≪뼚? 筌륁궢六??щ빍??" };
    }
    value = Math.round(Number(pitchParamValue || 1) * 100) / 100;
    try {
      parameter.property.setValue(value, true);
      return { ok: true, parameterName: parameter.name, value: value, units: parameter.units };
    } catch (error) {
      try {
        parameter.property.setValue(value);
        return { ok: true, parameterName: parameter.name, value: value, units: parameter.units };
      } catch (error2) {
        return { ok: false, error: "??깊뒄 ???뵬沃섎챸苑???륁젟 ??쎈솭: " + String(error2 || error) };
      }
    }
  }

  function applyPitchToTarget(target, pitchParamValue) {
    var ensured = ensurePitchEffect(target);
    var setResult;
    if (!ensured.ok) {
      return ensured;
    }
    setResult = setPitchComponentValue(ensured.component, pitchParamValue);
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
    var pitchRatio = numeric(firstValue(action, ["pitchRatio", "pitchParamValue"], 100 / speedPercent), 100 / speedPercent);
    var pitchParamValue = numeric(firstValue(action, ["pitchParamValue"], pitchRatio), pitchRatio);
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
      throw new Error("??얜즲 揶쏅?? 50%?癒?퐣 200% ?????鍮???몃빍??");
    }
    pitchRatio = Math.round(pitchRatio * 100) / 100;
    pitchParamValue = Math.round(pitchParamValue * 100) / 100;
    if (!targets.length) {
      throw new Error("선택된 오디오 클립이 필요합니다.");
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      speedResult = applySpeedWithQe(target, speedPercent);
      pitchResult = speedResult.ok ? applyPitchToTarget(target, pitchParamValue) : { ok: false, error: speedResult.error };
      ok = !!(speedResult.ok && pitchResult.ok);
      if (ok) {
        applied += 1;
      } else {
        skipped += 1;
        warnings.push((target.clipName || "Audio clip") + ": " + (pitchResult.error || speedResult.error || "Apply failed"));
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
        error: ok ? "" : (pitchResult.error || speedResult.error || "?怨몄뒠 ??쎈솭")
      });
    }
    return {
      type: "applyAudioSpeedPitch",
      selectedCount: targets.length,
      speedPercent: speedPercent,
      pitchRatio: pitchRatio,
      pitchParamValue: pitchParamValue,
      applied: applied,
      skipped: skipped,
      unsupported: skipped > 0,
      warnings: warnings,
      results: results
    };
  }

  function listMulticamSequence(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var selected = selectedTimelineRange(sequence);
    var inOut = sequenceInOutTimelineRange(sequence);
    var bounds = audioTimelineBounds(sequence);
    var sequenceEnd = sequenceDurationEnd(sequence);
    var start = bounds.end > bounds.start ? bounds.start : 0;
    var end = sequenceEnd > start ? sequenceEnd : bounds.end;
    return {
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd,
      sequenceFrameDuration: sequenceFrameDurationSeconds(sequence),
      name: identity.sequenceName,
      videoTracks: trackListContext(safeValue(function () { return sequence.videoTracks; }, null)),
      audioTracks: multicamAudioTrackListContext(sequence),
      ranges: {
        sequence: { mode: "full", start: start, end: end },
        inOut: inOut,
        selection: selected
      },
      engine: {
        separateAudio: true,
        whisperx: true,
        diarization: false,
        gpuOnly: true,
        message: "Separate audio mode scans mapped audio track source clips with ffmpeg silence detection. It does not identify speakers from mixed audio. Speaker diarization requires WhisperX diarization setup."
      }
    };
  }

  function ensureMulticamPayloadMatchesSequence(sequence, payload) {
    var identity = sequenceIdentity(sequence);
    var expected = String(firstValue(payload || {}, ["sequenceKey"], "") || "");
    if (expected && identity.sequenceKey && expected !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh multicam tracks and analyze again.");
    }
    return identity;
  }

  function multicamTrackCount(sequence, mediaType) {
    return collectionCount(safeValue(function () {
      return mediaType === "video" ? sequence.videoTracks : sequence.audioTracks;
    }, null));
  }

  function multicamMappingKey(mapping) {
    return "v" + Number(mapping.videoTrackIndex || 0) + "-a" + Number(mapping.audioTrackIndex || 0);
  }

  function rawMulticamTrackIndex(value, fallback) {
    var parsed;
    var text = String(value === undefined || value === null ? "" : value).toLowerCase();
    if (/^[av]\d+$/.test(text)) {
      parsed = Number(text.slice(1)) - 1;
    } else {
      parsed = Math.round(numeric(value, fallback));
    }
    if (isNaN(parsed)) {
      parsed = fallback;
    }
    return Math.max(0, parsed);
  }

  function multicamAudioTrackIndexExists(indexes, trackIndex) {
    var i;
    for (i = 0; i < indexes.length; i += 1) {
      if (indexes[i] === trackIndex) {
        return true;
      }
    }
    return false;
  }

  function normalizeMulticamMappings(payload, sequence) {
    var source = payload && payload.speakerMappings ? payload.speakerMappings : [];
    var videoCount = multicamTrackCount(sequence, "video");
    var audioTracks = multicamAudioTrackListContext(sequence).tracks;
    var audioIndexes = [];
    var result = [];
    var seen = {};
    var mapping;
    var speakerId;
    var speakerLabel;
    var videoTrackIndex;
    var audioTrackIndex;
    var key;
    var i;
    for (i = 0; i < audioTracks.length; i += 1) {
      audioIndexes.push(Number(audioTracks[i].index));
    }
    if (!videoCount || !audioIndexes.length) {
      throw new Error("Multicam needs at least one video track and one audio track with a placed file audio clip.");
    }
    if (!isArray(source) || !source.length) {
      throw new Error("Multicam speaker mappings are required.");
    }
    for (i = 0; i < source.length; i += 1) {
      mapping = source[i] || {};
      if (mapping.enabled === false) {
        continue;
      }
      speakerId = trimText(firstValue(mapping, ["speakerId", "id"], "")) || "speaker-" + (i + 1);
      speakerLabel = trimText(firstValue(mapping, ["speakerLabel", "label", "name"], "")) || "Speaker " + (i + 1);
      videoTrackIndex = rawMulticamTrackIndex(firstValue(mapping, ["videoTrackIndex", "videoTrack"], i), i);
      audioTrackIndex = rawMulticamTrackIndex(firstValue(mapping, ["audioTrackIndex", "audioTrack"], i), i);
      if (videoTrackIndex >= videoCount || !multicamAudioTrackIndexExists(audioIndexes, audioTrackIndex)) {
        throw new Error("Multicam speaker mapping must use an existing video track and an audio track with a placed file audio clip.");
      }
      key = multicamMappingKey({ videoTrackIndex: videoTrackIndex, audioTrackIndex: audioTrackIndex });
      if (seen[key]) {
        continue;
      }
      seen[key] = true;
      result.push({
        speakerId: speakerId,
        speakerLabel: speakerLabel,
        videoTrackIndex: videoTrackIndex,
        audioTrackIndex: audioTrackIndex,
        enabled: true
      });
    }
    if (!result.length) {
      throw new Error("At least one enabled multicam speaker mapping is required.");
    }
    return result;
  }

  function multicamMappingBySpeakerId(mappings) {
    var map = {};
    var i;
    for (i = 0; i < (mappings || []).length; i += 1) {
      map[String(mappings[i].speakerId)] = mappings[i];
    }
    return map;
  }

  function multicamRangeFromPayload(sequence, payload) {
    var range = payload && payload.range ? payload.range : {};
    var mode = String(firstValue(payload || {}, ["rangeMode"], firstValue(range, ["mode"], "full")) || "full");
    var start = numeric(firstValue(range, ["start", "timelineStart"], NaN), NaN);
    var end = numeric(firstValue(range, ["end", "timelineEnd"], NaN), NaN);
    var selected;
    var inOut;
    var bounds;
    var sequenceEnd;
    if (!isNaN(start) && !isNaN(end) && end > start) {
      return { mode: mode, start: Math.max(0, start), end: end };
    }
    if (mode === "selection") {
      selected = selectedTimelineRange(sequence);
      if (selected) {
        return { mode: mode, start: selected.start, end: selected.end };
      }
    }
    if (mode === "inOut" || mode === "inout") {
      inOut = sequenceInOutTimelineRange(sequence);
      if (inOut) {
        return { mode: "inOut", start: inOut.start, end: inOut.end };
      }
    }
    bounds = audioTimelineBounds(sequence);
    sequenceEnd = sequenceDurationEnd(sequence);
    start = bounds.end > bounds.start ? bounds.start : 0;
    end = sequenceEnd > start ? sequenceEnd : bounds.end;
    if (isNaN(end) || end <= start) {
      throw new Error("No usable multicam timeline range was found.");
    }
    return { mode: "full", start: start, end: end };
  }

  function sortMulticamSegments(segments) {
    segments.sort(function (a, b) {
      if (a.start === b.start) {
        return a.end - b.end;
      }
      return a.start - b.start;
    });
    return segments;
  }

  function markMulticamSegmentConflicts(segments, frameDuration) {
    var tolerance = Math.max(0.02, Number(frameDuration || 0.04));
    var i;
    var j;
    for (i = 0; i < segments.length; i += 1) {
      segments[i].conflict = false;
      segments[i].conflictStatus = "";
    }
    for (i = 0; i < segments.length; i += 1) {
      for (j = i + 1; j < segments.length; j += 1) {
        if (segments[j].start >= segments[i].end - tolerance) {
          break;
        }
        if (segments[i].speakerId !== segments[j].speakerId && segments[j].end > segments[i].start + tolerance) {
          segments[i].conflict = true;
          segments[j].conflict = true;
          segments[i].conflictStatus = "overlap";
          segments[j].conflictStatus = "overlap";
          segments[i].confidence = Math.min(Number(segments[i].confidence || 0.7), 0.5);
          segments[j].confidence = Math.min(Number(segments[j].confidence || 0.7), 0.5);
        }
      }
    }
  }

  function collectMulticamAudioSegments(sequence, mappings, range) {
    var tracks = safeValue(function () { return sequence.audioTracks; }, null);
    var segments = [];
    var mapping;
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
    for (i = 0; i < mappings.length; i += 1) {
      mapping = mappings[i];
      track = itemAt(tracks, mapping.audioTrackIndex);
      clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (!clip) {
          continue;
        }
        clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
        clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
        if (isNaN(clipStart) || isNaN(clipEnd) || clipEnd <= range.start || clipStart >= range.end) {
          continue;
        }
        overlapStart = Math.max(range.start, clipStart);
        overlapEnd = Math.min(range.end, clipEnd);
        if (overlapEnd <= overlapStart) {
          continue;
        }
        sourceIn = timeSeconds(safeValue(function () { return clip.inPoint; }, null), 0);
        sourceOut = timeSeconds(safeValue(function () { return clip.outPoint; }, null), NaN);
        timelineSpan = Math.max(0.001, clipEnd - clipStart);
        if (isNaN(sourceIn)) {
          sourceIn = 0;
        }
        if (isNaN(sourceOut) || sourceOut <= sourceIn) {
          sourceOut = sourceIn + timelineSpan;
        }
        sourceSpan = Math.max(0.001, sourceOut - sourceIn);
        sourceScale = sourceSpan / timelineSpan;
        mediaPath = mediaPathFromClip(clip);
        clipName = safeValue(function () { return String(clip.name || ""); }, "");
        segments.push({
          id: "mc-" + mapping.speakerId + "-a" + mapping.audioTrackIndex + "-c" + j + "-s" + Math.round(overlapStart * 1000),
          start: overlapStart,
          end: overlapEnd,
          timelineStart: overlapStart,
          timelineEnd: overlapEnd,
          mediaPath: mediaPath,
          fileName: fileNameFromPath(mediaPath) || clipName,
          speakerId: mapping.speakerId,
          speakerLabel: mapping.speakerLabel,
          videoTrackIndex: mapping.videoTrackIndex,
          audioTrackIndex: mapping.audioTrackIndex,
          checked: true,
          confidence: 0,
          source: "audioTrackClipCandidate",
          analysisMethod: "trackAudioCandidate",
          speechDetected: null,
          sourceClipName: clipName,
          clipIndex: j,
          sourceIn: sourceIn + ((overlapStart - clipStart) * sourceScale),
          sourceOut: sourceIn + ((overlapEnd - clipStart) * sourceScale),
          sourceDuration: (overlapEnd - overlapStart) * sourceScale,
          speedRatio: sourceScale
        });
      }
    }
    sortMulticamSegments(segments);
    markMulticamSegmentConflicts(segments, sequenceFrameDurationSeconds(sequence));
    return segments;
  }

  function analyzeMulticamSpeakers(payload) {
    var sequence = requireActiveSequence();
    var identity = ensureMulticamPayloadMatchesSequence(sequence, payload || {});
    var sourceMode = String(firstValue(payload || {}, ["sourceMode"], "separateAudio") || "separateAudio");
    var requireDiarization = booleanValue(firstValue(payload || {}, ["requireDiarization"], false), false);
    var mappings = normalizeMulticamMappings(payload || {}, sequence);
    var range = multicamRangeFromPayload(sequence, payload || {});
    var segments;
    if (sourceMode === "diarization" || requireDiarization) {
      throw new Error("Speaker diarization setup is required before mixed-audio multicam analysis. Configure WhisperX diarization with the required GPU and Hugging Face token, then retry.");
    }
    segments = collectMulticamAudioSegments(sequence, mappings, range);
    return {
      type: "analyzeMulticamSpeakers",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      range: range,
      sourceMode: sourceMode,
      applyImmediately: false,
      reviewRequired: true,
      gpuOnly: true,
      analysisMethod: "trackAudioCandidate",
      speakerMappings: mappings,
      segments: segments,
      engineStatus: segments.length ? "Mapped audio track clip candidates collected for ffmpeg audio activity analysis." : "No mapped audio track clip candidates were found in the selected range.",
      warnings: segments.length ? ["Client must run ffmpeg silence detection on these mapped audio track clips before cuts are applied."] : ["No audio clips matched the enabled speaker mappings."]
    };
  }

  function normalizeMulticamReviewedSegments(payload, mappings, range) {
    var source = payload && payload.reviewedSegments ? payload.reviewedSegments : (payload && payload.segments ? payload.segments : []);
    var mappingMap = multicamMappingBySpeakerId(mappings);
    var result = [];
    var segment;
    var mapping;
    var start;
    var end;
    var speakerId;
    var i;
    if (!isArray(source)) {
      throw new Error("Reviewed multicam segments are required.");
    }
    for (i = 0; i < source.length; i += 1) {
      segment = source[i] || {};
      if (segment.checked === false || segment.enabled === false) {
        continue;
      }
      speakerId = trimText(firstValue(segment, ["speakerId"], ""));
      mapping = speakerId && mappingMap[speakerId] ? mappingMap[speakerId] : null;
      if (!mapping) {
        continue;
      }
      start = numeric(firstValue(segment, ["start", "timelineStart"], NaN), NaN);
      end = numeric(firstValue(segment, ["end", "timelineEnd"], NaN), NaN);
      if (isNaN(start) || isNaN(end) || end <= start) {
        continue;
      }
      start = Math.max(range.start, start);
      end = Math.min(range.end, end);
      if (end <= start) {
        continue;
      }
      result.push({
        id: String(firstValue(segment, ["id"], "segment-" + (i + 1)) || "segment-" + (i + 1)),
        start: start,
        end: end,
        timelineStart: start,
        timelineEnd: end,
        speakerId: mapping.speakerId,
        speakerLabel: mapping.speakerLabel,
        videoTrackIndex: mapping.videoTrackIndex,
        audioTrackIndex: mapping.audioTrackIndex,
        confidence: numeric(firstValue(segment, ["confidence"], 0), 0),
        conflict: !!segment.conflict
      });
    }
    if (!result.length) {
      throw new Error("No reviewed multicam segments were selected for application.");
    }
    return sortMulticamSegments(result);
  }

  function multicamTrackSet(mappings, editPolicy) {
    var set = { video: {}, audio: {} };
    var i;
    for (i = 0; i < (mappings || []).length; i += 1) {
      set.video[String(mappings[i].videoTrackIndex)] = true;
      if (editPolicy === "switchVideoAndAudio") {
        set.audio[String(mappings[i].audioTrackIndex)] = true;
      }
    }
    return set;
  }

  function razorMulticamTracksAt(sequence, seconds, set) {
    var timecode = timecodeForSequence(sequence, seconds);
    var qeSequence;
    var key;
    var index;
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
      throw new Error("Premiere QE timeline API is not available for multicam razor cuts.");
    }
    for (key in set.video) {
      if (!set.video.hasOwnProperty(key)) {
        continue;
      }
      index = integerNumber(key, 0, 0, 9999);
      if (razorTrack(safeValue(function () { return qeSequence.getVideoTrackAt(index); }, null), timecode)) {
        hits += 1;
      }
    }
    for (key in set.audio) {
      if (!set.audio.hasOwnProperty(key)) {
        continue;
      }
      index = integerNumber(key, 0, 0, 9999);
      if (razorTrack(safeValue(function () { return qeSequence.getAudioTrackAt(index); }, null), timecode)) {
        hits += 1;
      }
    }
    if (!hits) {
      throw new Error("No mapped multicam tracks were available for razor cuts.");
    }
    return hits;
  }

  function razorMulticamMappedTracks(sequence, segment, set) {
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var hits = 0;
    if (segment.start > frameDuration) {
      hits += razorMulticamTracksAt(sequence, segment.start, set);
    }
    if (segment.end > segment.start + frameDuration) {
      hits += razorMulticamTracksAt(sequence, segment.end, set);
    }
    return hits;
  }

  function collectMulticamTrackItems(sequence, mediaType, trackIndex, start, end) {
    var tracks = safeValue(function () {
      return mediaType === "video" ? sequence.videoTracks : sequence.audioTracks;
    }, null);
    var track = itemAt(tracks, trackIndex);
    var clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
    var count = collectionCount(clips);
    var result = [];
    var tolerance = 0.04;
    var clip;
    var clipStart;
    var clipEnd;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      if (!clip) {
        continue;
      }
      clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
      clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
      if (isNaN(clipStart) || isNaN(clipEnd)) {
        continue;
      }
      if (clipEnd > start + tolerance && clipStart < end - tolerance) {
        result.push({
          mediaType: mediaType,
          trackIndex: trackIndex,
          clipIndex: i,
          clip: clip,
          start: clipStart,
          end: clipEnd,
          name: safeValue(function () { return String(clip.name || ""); }, "")
        });
      }
    }
    return result;
  }

  function setMulticamClipDisabled(item, disabled, seen) {
    var key = item.mediaType + ":" + item.trackIndex + ":" + item.clipIndex + ":" + Math.round(item.start * 1000) + ":" + Math.round(item.end * 1000);
    if (seen[key]) {
      return false;
    }
    seen[key] = true;
    item.clip.disabled = !!disabled;
    return true;
  }

  function disableMulticamTrackItems(sequence, mediaType, trackIndex, start, end, disabled, seen) {
    var items = collectMulticamTrackItems(sequence, mediaType, trackIndex, start, end);
    var changed = 0;
    var i;
    for (i = 0; i < items.length; i += 1) {
      if (setMulticamClipDisabled(items[i], disabled, seen)) {
        changed += 1;
      }
    }
    return changed;
  }

  function disableMulticamNonSpeakerClips(sequence, segment, mappings, stats) {
    var seen = {};
    var mapping;
    var disabled;
    var changed;
    var i;
    for (i = 0; i < mappings.length; i += 1) {
      mapping = mappings[i];
      disabled = mapping.speakerId !== segment.speakerId;
      changed = disableMulticamTrackItems(sequence, "video", mapping.videoTrackIndex, segment.start, segment.end, disabled, seen);
      if (disabled) {
        stats.disabledClips += changed;
      } else {
        stats.enabledClips += changed;
      }
      if (stats.editPolicy === "switchVideoAndAudio") {
        changed = disableMulticamTrackItems(sequence, "audio", mapping.audioTrackIndex, segment.start, segment.end, disabled, seen);
        if (disabled) {
          stats.disabledClips += changed;
        } else {
          stats.enabledClips += changed;
        }
      }
    }
  }

  function applyMulticamCutPlan(payload) {
    var sequence = requireActiveSequence();
    var identity = ensureMulticamPayloadMatchesSequence(sequence, payload || {});
    var mappings = normalizeMulticamMappings(payload || {}, sequence);
    var range = multicamRangeFromPayload(sequence, payload || {});
    var segments = normalizeMulticamReviewedSegments(payload || {}, mappings, range);
    var editPolicy = String(firstValue(payload || {}, ["editPolicy"], "videoOnly") || "videoOnly");
    var trackSet = multicamTrackSet(mappings, editPolicy);
    var stats = {
      type: "applyMulticamCutPlan",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      editPolicy: editPolicy,
      audioPreserved: editPolicy === "videoOnly",
      requestedSegments: segments.length,
      appliedSegments: 0,
      failedSegments: 0,
      disabledClips: 0,
      enabledClips: 0,
      razorCuts: 0,
      errors: [],
      results: [],
      analysisMeta: payload && payload.analysisMeta ? payload.analysisMeta : {}
    };
    var i;
    if (editPolicy !== "videoOnly" && editPolicy !== "switchVideoAndAudio") {
      throw new Error("Unsupported multicam edit policy. Use videoOnly or switchVideoAndAudio.");
    }
    for (i = 0; i < segments.length; i += 1) {
      try {
        stats.razorCuts += razorMulticamMappedTracks(sequence, segments[i], trackSet);
        disableMulticamNonSpeakerClips(sequence, segments[i], mappings, stats);
        stats.appliedSegments += 1;
        stats.results.push({
          segmentId: segments[i].id,
          start: segments[i].start,
          end: segments[i].end,
          speakerId: segments[i].speakerId,
          speakerLabel: segments[i].speakerLabel,
          videoTrackIndex: segments[i].videoTrackIndex,
          audioTrackIndex: segments[i].audioTrackIndex
        });
      } catch (segmentError) {
        stats.failedSegments += 1;
        stats.errors.push({
          segmentId: segments[i].id,
          index: i,
          error: String(segmentError)
        });
      }
    }
    if (!stats.appliedSegments && stats.errors.length) {
      throw new Error(stats.errors[0].error);
    }
    return stats;
  }

  var AUTO_EDIT_SNAPSHOT_MAX_TRACKS = 128;
  var AUTO_EDIT_SNAPSHOT_MAX_CLIPS_PER_TRACK = 2048;
  var AUTO_EDIT_SNAPSHOT_MAX_CLIPS = 8192;
  var AUTO_EDIT_SNAPSHOT_MAX_CAPTION_TRACKS = 128;
  var AUTO_EDIT_SNAPSHOT_MAX_CAPTION_ITEMS_PER_TRACK = 4096;
  var AUTO_EDIT_SNAPSHOT_MAX_CAPTION_ITEMS = 8192;

  function autoEditSnapshotError(stage, code, reason) {
    var error = new Error(String(reason || "Automatic-edit snapshot failed."));
    error.snapshotStage = String(stage || "snapshot");
    error.snapshotCode = String(code || "SNAPSHOT_FAILED");
    error.snapshotReason = String(reason || "Automatic-edit snapshot failed.");
    return error;
  }

  function autoEditSnapshotFailure(error) {
    var reason = error && error.snapshotReason
      ? String(error.snapshotReason)
      : String(error && error.message ? error.message : error || "Automatic-edit snapshot failed.");
    return stringify({
      ok: false,
      stage: error && error.snapshotStage ? String(error.snapshotStage) : "snapshot.request",
      code: error && error.snapshotCode ? String(error.snapshotCode) : "SNAPSHOT_FAILED",
      reason: reason,
      error: reason
    });
  }

  function autoEditSnapshotHash(value) {
    var text = String(value || "");
    var hash = 2166136261;
    var hex;
    var i;
    for (i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
      hash = hash >>> 0;
    }
    hex = (hash >>> 0).toString(16);
    while (hex.length < 8) {
      hex = "0" + hex;
    }
    return "ae1-" + hex;
  }

  function autoEditSnapshotIdentityPart(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/\|/g, "\\|");
  }

  function autoEditSnapshotEligibility() {
    return { eligible: true, reasons: [] };
  }

  function autoEditSnapshotAddReason(eligibility, code, reason) {
    var i;
    if (!eligibility) {
      return;
    }
    for (i = 0; i < eligibility.reasons.length; i += 1) {
      if (eligibility.reasons[i].code === code) {
        eligibility.eligible = false;
        return;
      }
    }
    eligibility.eligible = false;
    eligibility.reasons.push({ code: String(code), reason: String(reason) });
  }

  function autoEditSnapshotMergeEligibility(target, source) {
    var i;
    if (!source || !source.reasons) {
      return;
    }
    for (i = 0; i < source.reasons.length; i += 1) {
      autoEditSnapshotAddReason(target, source.reasons[i].code, source.reasons[i].reason);
    }
  }

  function autoEditSnapshotCount(collection, stage, maximum, label) {
    var count;
    try {
      if (collection && collection.numTracks !== undefined) {
        count = Number(collection.numTracks);
      } else if (collection && collection.numItems !== undefined) {
        count = Number(collection.numItems);
      } else if (collection && collection.length !== undefined) {
        count = Number(collection.length);
      } else {
        throw autoEditSnapshotError(stage, "COLLECTION_UNREADABLE", label + " count is unavailable.");
      }
    } catch (countError) {
      if (countError && countError.snapshotCode) {
        throw countError;
      }
      throw autoEditSnapshotError(stage, "COLLECTION_UNREADABLE", label + " count could not be read.");
    }
    if (!isFinite(count) || count < 0 || Math.floor(count) !== count) {
      throw autoEditSnapshotError(stage, "INVALID_COLLECTION_COUNT", label + " count is not a finite non-negative integer.");
    }
    if (count > maximum) {
      throw autoEditSnapshotError(stage, "SNAPSHOT_OVERFLOW", label + " count " + count + " exceeds the complete-snapshot limit of " + maximum + ".");
    }
    return count;
  }

  function autoEditSnapshotBooleanState(target, methodNames, propertyNames) {
    var value;
    var i;
    for (i = 0; i < methodNames.length; i += 1) {
      try {
        if (target && typeof target[methodNames[i]] === "function") {
          value = target[methodNames[i]]();
          if (value !== undefined && value !== null && value !== "") {
            return { known: true, value: booleanValue(value, false), source: methodNames[i] + "()" };
          }
        }
      } catch (ignoredMethod) {}
    }
    for (i = 0; i < propertyNames.length; i += 1) {
      try {
        if (target && target[propertyNames[i]] !== undefined && target[propertyNames[i]] !== null && typeof target[propertyNames[i]] !== "function") {
          return { known: true, value: booleanValue(target[propertyNames[i]], false), source: propertyNames[i] };
        }
      } catch (ignoredProperty) {}
    }
    return { known: false, value: false, source: "" };
  }

  function autoEditSnapshotFrame(seconds, frameDuration) {
    return Math.round(Number(seconds) / frameDuration);
  }

  function autoEditSnapshotFiniteTime(value, stage, code, label) {
    var seconds = timeSeconds(value, NaN);
    if (!isFinite(seconds)) {
      throw autoEditSnapshotError(stage, code, label + " is not finite.");
    }
    return seconds;
  }

  function autoEditSnapshotNodeId(item) {
    return safeValue(function () {
      if (!item) {
        return "";
      }
      if (item.nodeId !== undefined && item.nodeId !== null) {
        return String(item.nodeId || "");
      }
      if (item.nodeID !== undefined && item.nodeID !== null) {
        return String(item.nodeID || "");
      }
      return "";
    }, "");
  }

  function autoEditSnapshotMediaStatus(item, mediaPath) {
    var offline = autoEditSnapshotBooleanState(item, ["isOffline"], ["offline", "isOffline"]);
    var file;
    var exists;
    if (offline.known) {
      return {
        known: true,
        offline: offline.value,
        status: offline.value ? "offline" : "online",
        source: offline.source
      };
    }
    if (mediaPath) {
      file = safeValue(function () { return new File(mediaPath); }, null);
      if (file) {
        exists = safeValue(function () { return !!file.exists; }, null);
        if (exists === true || exists === false) {
          return {
            known: true,
            offline: !exists,
            status: exists ? "online" : "offline",
            source: "File.exists"
          };
        }
      }
    }
    return { known: false, offline: null, status: "unknown", source: "" };
  }

  function autoEditSnapshotTimeRemapState(clip) {
    var flag = autoEditSnapshotBooleanState(
      clip,
      ["isTimeRemapped", "hasTimeRemapping"],
      ["timeRemapped", "isTimeRemapped", "hasTimeRemapping"]
    );
    var components;
    var count;
    var component;
    var text;
    var i;
    if (flag.known && flag.value) {
      return { known: true, detected: true, source: flag.source };
    }
    try {
      components = clip && clip.components ? clip.components : null;
    } catch (ignoredComponents) {
      components = null;
    }
    if (!components) {
      return flag.known
        ? { known: true, detected: false, source: flag.source }
        : { known: false, detected: false, source: "" };
    }
    count = autoEditSnapshotCount(components, "snapshot.videoTracks.clip", 256, "clip component");
    for (i = 0; i < count; i += 1) {
      component = itemAt(components, i);
      text = lowerText(componentDisplayText(component)).replace(/[-_]+/g, " ");
      if (text.indexOf("time remap") >= 0 || text.indexOf("timeremap") >= 0) {
        return { known: true, detected: true, source: "component" };
      }
    }
    return { known: true, detected: false, source: "components" };
  }

  function autoEditSnapshotSpeed(clip, sourceDuration, timelineDuration) {
    var raw = safeValue(function () {
      return clip && clip.getSpeed ? Number(clip.getSpeed()) : NaN;
    }, NaN);
    var ratio;
    if (isFinite(raw) && raw !== 0) {
      ratio = Math.abs(raw) > 10 ? Math.abs(raw) / 100 : Math.abs(raw);
      return { ratio: ratio, raw: raw, source: "getSpeed" };
    }
    ratio = timelineDuration > 0 ? sourceDuration / timelineDuration : NaN;
    return {
      ratio: isFinite(ratio) && ratio > 0 ? ratio : 1,
      raw: null,
      source: isFinite(ratio) && ratio > 0 ? "sourceTimelineRatio" : "default"
    };
  }

  function autoEditSnapshotExplicitLinkId(clip) {
    var value = safeValue(function () {
      if (clip && clip.getLinkGroupId) {
        return clip.getLinkGroupId();
      }
      if (clip && clip.getLinkGroupID) {
        return clip.getLinkGroupID();
      }
      if (clip && clip.linkGroupId !== undefined) {
        return clip.linkGroupId;
      }
      if (clip && clip.linkGroupID !== undefined) {
        return clip.linkGroupID;
      }
      return "";
    }, "");
    return value === undefined || value === null ? "" : String(value);
  }

  function autoEditSnapshotClip(sequenceInfo, trackSnapshot, clip, clipIndex, state) {
    var stage = "snapshot." + trackSnapshot.mediaType + "Tracks.clip";
    var timelineStart = autoEditSnapshotFiniteTime(safeValue(function () { return clip.start; }, null), stage, "INVALID_CLIP_TIME", "Clip timeline start");
    var timelineEnd = autoEditSnapshotFiniteTime(safeValue(function () { return clip.end; }, null), stage, "INVALID_CLIP_TIME", "Clip timeline end");
    var sourceIn = autoEditSnapshotFiniteTime(safeValue(function () { return clip.inPoint; }, null), stage, "INVALID_SOURCE_RANGE", "Clip source In");
    var sourceOut = autoEditSnapshotFiniteTime(safeValue(function () { return clip.outPoint; }, null), stage, "INVALID_SOURCE_RANGE", "Clip source Out");
    var timelineInFrame;
    var timelineOutFrame;
    var sourceInFrame;
    var sourceOutFrame;
    var projectItem = safeValue(function () { return clip.projectItem || null; }, null);
    var clipNodeId = autoEditSnapshotNodeId(clip);
    var projectItemNodeId = autoEditSnapshotNodeId(projectItem);
    var occurrenceDiscriminator = clipNodeId ? "node:" + clipNodeId : "index:" + clipIndex;
    var mediaPath = projectItem ? projectItemMediaPath(projectItem) : "";
    var mediaStatus = autoEditSnapshotMediaStatus(projectItem, mediaPath);
    var nested = !!(projectItem && projectItemIsSequence(projectItem));
    var multicam = !!(projectItem && projectItemBooleanFlag(projectItem, "isMulticamClip"));
    var merged = !!(projectItem && projectItemBooleanFlag(projectItem, "isMergedClip"));
    var reverse = autoEditSnapshotBooleanState(clip, ["isSpeedReversed"], ["reverse", "reversed", "isSpeedReversed"]);
    var timeRemap = autoEditSnapshotTimeRemapState(clip);
    var speed;
    var occurrenceKey;
    var explicitLinkId;
    var derivedLinkKey;
    var eligibility = autoEditSnapshotEligibility();
    var snapshot;
    if (timelineStart < 0 || timelineEnd <= timelineStart) {
      throw autoEditSnapshotError(stage, "INVALID_CLIP_TIME", "Clip timeline range must be non-negative and increasing.");
    }
    if (sourceIn < 0 || sourceOut <= sourceIn) {
      throw autoEditSnapshotError(stage, "INVALID_SOURCE_RANGE", "Clip source range must be non-negative and increasing.");
    }
    timelineInFrame = autoEditSnapshotFrame(timelineStart, sequenceInfo.frameDuration);
    timelineOutFrame = autoEditSnapshotFrame(timelineEnd, sequenceInfo.frameDuration);
    sourceInFrame = autoEditSnapshotFrame(sourceIn, sequenceInfo.frameDuration);
    sourceOutFrame = autoEditSnapshotFrame(sourceOut, sequenceInfo.frameDuration);
    if (timelineOutFrame <= timelineInFrame || sourceOutFrame <= sourceInFrame) {
      throw autoEditSnapshotError(stage, "SUB_FRAME_CLIP_RANGE", "Clip range collapsed after frame snapping.");
    }
    if (timelineOutFrame > sequenceInfo.endFrame) {
      throw autoEditSnapshotError(stage, "CLIP_OUTSIDE_SEQUENCE", "Clip timeline range exceeds the active sequence end.");
    }
    timelineStart = timelineInFrame * sequenceInfo.frameDuration;
    timelineEnd = timelineOutFrame * sequenceInfo.frameDuration;
    sourceIn = sourceInFrame * sequenceInfo.frameDuration;
    sourceOut = sourceOutFrame * sequenceInfo.frameDuration;
    speed = autoEditSnapshotSpeed(clip, sourceOut - sourceIn, timelineEnd - timelineStart);
    occurrenceKey = [
      sequenceInfo.key,
      trackSnapshot.mediaType,
      String(trackSnapshot.index),
      projectItemNodeId,
      String(timelineInFrame),
      String(timelineOutFrame),
      String(sourceInFrame),
      String(sourceOutFrame),
      occurrenceDiscriminator
    ];
    for (var occurrencePartIndex = 0; occurrencePartIndex < occurrenceKey.length; occurrencePartIndex += 1) {
      occurrenceKey[occurrencePartIndex] = autoEditSnapshotIdentityPart(occurrenceKey[occurrencePartIndex]);
    }
    occurrenceKey = occurrenceKey.join("|");
    if (trackSnapshot.locked) {
      autoEditSnapshotAddReason(eligibility, "locked_track", "The containing track is locked.");
    } else if (!trackSnapshot.lockStateKnown) {
      autoEditSnapshotAddReason(eligibility, "lock_state_unknown", "The containing track lock state could not be read.");
    }
    if (!clipNodeId) {
      autoEditSnapshotAddReason(eligibility, "missing_clip_node_id", "TrackItem node identity is unavailable.");
    }
    if (!projectItemNodeId) {
      autoEditSnapshotAddReason(eligibility, "missing_project_item_node_id", "ProjectItem node identity is unavailable.");
    }
    if (mediaStatus.offline === true) {
      autoEditSnapshotAddReason(eligibility, "offline_media", "The clip media is offline.");
    } else if (!mediaStatus.known && !nested) {
      autoEditSnapshotAddReason(eligibility, "media_status_unknown", "The clip media online state could not be verified.");
    }
    if (!reverse.known) {
      autoEditSnapshotAddReason(eligibility, "reverse_state_unknown", "Reverse-speed state could not be read.");
    } else if (reverse.value || (speed.raw !== null && speed.raw < 0)) {
      autoEditSnapshotAddReason(eligibility, "reverse_speed_unsupported", "Reverse-speed clips are not structurally supported.");
    }
    if (!timeRemap.known) {
      autoEditSnapshotAddReason(eligibility, "time_remap_state_unknown", "Time-remapping state could not be read.");
    } else if (timeRemap.detected) {
      autoEditSnapshotAddReason(eligibility, "time_remap_unsupported", "Time-remapped clips are not structurally supported.");
    }
    if (nested) {
      autoEditSnapshotAddReason(eligibility, "nested_sequence_unsupported", "Nested sequence clips require an explicit disposable-work-sequence policy.");
    }
    if (multicam) {
      autoEditSnapshotAddReason(eligibility, "multicam_unsupported", "Multicam clips require an explicit angle policy.");
    }
    if (merged) {
      autoEditSnapshotAddReason(eligibility, "merged_clip_unsupported", "Merged clips require an explicit linked-media policy.");
    }
    explicitLinkId = autoEditSnapshotExplicitLinkId(clip);
    derivedLinkKey = projectItemNodeId
      ? [projectItemNodeId, timelineInFrame, timelineOutFrame, sourceInFrame, sourceOutFrame, String(speed.ratio)].join("|")
      : "";
    snapshot = {
      clipIndex: clipIndex,
      name: safeValue(function () { return String(clip.name || ""); }, ""),
      mediaType: trackSnapshot.mediaType,
      clipNodeId: clipNodeId,
      nodeFingerprint: clipNodeId ? autoEditSnapshotHash(sequenceInfo.key + "|node|" + clipNodeId) : "",
      projectItemNodeId: projectItemNodeId,
      projectItemFingerprint: projectItemNodeId ? autoEditSnapshotHash([
        projectItemNodeId,
        mediaPath,
        safeValue(function () { return String(projectItem.name || ""); }, ""),
        safeValue(function () { return String(projectItem.type); }, "")
      ].join("|")) : "",
      occurrenceDiscriminator: occurrenceDiscriminator,
      occurrenceKey: occurrenceKey,
      occurrenceFingerprint: autoEditSnapshotHash(occurrenceKey),
      identity: {
        strong: !!(clipNodeId && projectItemNodeId),
        clipNodeId: clipNodeId,
        projectItemNodeId: projectItemNodeId,
        occurrenceDiscriminator: occurrenceDiscriminator,
        occurrenceFingerprint: autoEditSnapshotHash(occurrenceKey)
      },
      timelineIn: timelineStart,
      timelineOut: timelineEnd,
      timelineStart: timelineStart,
      timelineEnd: timelineEnd,
      timelineInFrame: timelineInFrame,
      timelineOutFrame: timelineOutFrame,
      sourceIn: sourceIn,
      sourceOut: sourceOut,
      sourceInFrame: sourceInFrame,
      sourceOutFrame: sourceOutFrame,
      duration: timelineEnd - timelineStart,
      timeline: { start: timelineStart, end: timelineEnd, startFrame: timelineInFrame, endFrame: timelineOutFrame },
      source: { start: sourceIn, end: sourceOut, startFrame: sourceInFrame, endFrame: sourceOutFrame },
      speed: speed.ratio,
      speedSource: speed.source,
      mediaPath: mediaPath,
      mediaKind: projectItem ? projectItemMediaKind(projectItem) : "unknown",
      offline: mediaStatus.offline,
      media: {
        path: mediaPath,
        kind: projectItem ? projectItemMediaKind(projectItem) : "unknown",
        status: mediaStatus.status,
        offline: mediaStatus.offline,
        statusKnown: mediaStatus.known
      },
      nested: nested,
      multicam: multicam,
      merged: merged,
      reverse: !!reverse.value,
      timeRemapped: !!timeRemap.detected,
      unsupported: {
        reverse: !!reverse.value,
        timeRemap: !!timeRemap.detected,
        nested: nested,
        multicam: multicam,
        merged: merged
      },
      linkGroupId: "",
      linkGroupFingerprint: "",
      linkedOccurrenceFingerprints: [],
      link: { linked: false, state: "unlinked", basis: "", groupId: "", occurrenceFingerprints: [] },
      structuralEligibility: eligibility
    };
    state.clipEntries.push({
      snapshot: snapshot,
      track: trackSnapshot,
      explicitLinkId: explicitLinkId,
      derivedLinkKey: derivedLinkKey
    });
    return snapshot;
  }

  function autoEditSnapshotGap(sequenceInfo, trackSnapshot, startFrame, endFrame) {
    var gap = {
      mediaType: trackSnapshot.mediaType,
      trackIndex: trackSnapshot.index,
      startFrame: startFrame,
      endFrame: endFrame,
      start: startFrame * sequenceInfo.frameDuration,
      end: endFrame * sequenceInfo.frameDuration,
      durationFrames: endFrame - startFrame
    };
    gap.fingerprint = autoEditSnapshotHash([
      sequenceInfo.key,
      "gap",
      gap.mediaType,
      gap.trackIndex,
      startFrame,
      endFrame
    ].join("|"));
    return gap;
  }

  function autoEditSnapshotTrackGaps(sequenceInfo, trackSnapshot, state) {
    var ranges = [];
    var cursor = 0;
    var gap;
    var i;
    for (i = 0; i < trackSnapshot.clips.length; i += 1) {
      ranges.push({
        startFrame: trackSnapshot.clips[i].timelineInFrame,
        endFrame: trackSnapshot.clips[i].timelineOutFrame
      });
    }
    ranges.sort(function (left, right) {
      return left.startFrame === right.startFrame
        ? left.endFrame - right.endFrame
        : left.startFrame - right.startFrame;
    });
    for (i = 0; i < ranges.length; i += 1) {
      if (ranges[i].startFrame > cursor) {
        gap = autoEditSnapshotGap(sequenceInfo, trackSnapshot, cursor, ranges[i].startFrame);
        trackSnapshot.gaps.push(gap);
        state.gaps.push(gap);
      }
      if (ranges[i].endFrame > cursor) {
        cursor = ranges[i].endFrame;
      }
    }
    if (cursor < sequenceInfo.endFrame) {
      gap = autoEditSnapshotGap(sequenceInfo, trackSnapshot, cursor, sequenceInfo.endFrame);
      trackSnapshot.gaps.push(gap);
      state.gaps.push(gap);
    }
  }

  function autoEditSnapshotTrackList(sequence, sequenceInfo, mediaType, state) {
    var property = mediaType === "video" ? "videoTracks" : "audioTracks";
    var stage = "snapshot." + property;
    var tracks;
    var count;
    var track;
    var clips;
    var clipCount;
    var lockState;
    var muteState;
    var trackSnapshot;
    var clip;
    var result = [];
    var i;
    var j;
    try {
      tracks = sequence[property];
    } catch (tracksError) {
      throw autoEditSnapshotError(stage, "TRACK_COLLECTION_UNREADABLE", property + " could not be read.");
    }
    if (!tracks) {
      throw autoEditSnapshotError(stage, "TRACK_COLLECTION_UNREADABLE", property + " is unavailable.");
    }
    count = autoEditSnapshotCount(tracks, stage, AUTO_EDIT_SNAPSHOT_MAX_TRACKS, mediaType + " track");
    for (i = 0; i < count; i += 1) {
      track = itemAt(tracks, i);
      if (!track) {
        throw autoEditSnapshotError(stage, "TRACK_UNREADABLE", mediaType + " track " + i + " could not be read.");
      }
      try {
        clips = track.clips;
      } catch (clipsError) {
        throw autoEditSnapshotError(stage, "CLIP_COLLECTION_UNREADABLE", mediaType + " track " + i + " clips could not be read.");
      }
      if (!clips) {
        throw autoEditSnapshotError(stage, "CLIP_COLLECTION_UNREADABLE", mediaType + " track " + i + " clip collection is unavailable.");
      }
      clipCount = autoEditSnapshotCount(clips, stage, AUTO_EDIT_SNAPSHOT_MAX_CLIPS_PER_TRACK, mediaType + " track " + i + " clip");
      if (state.totalClips + clipCount > AUTO_EDIT_SNAPSHOT_MAX_CLIPS) {
        throw autoEditSnapshotError(stage, "SNAPSHOT_OVERFLOW", "Total clip count exceeds the complete-snapshot limit of " + AUTO_EDIT_SNAPSHOT_MAX_CLIPS + ".");
      }
      lockState = autoEditSnapshotBooleanState(track, ["isLocked"], ["locked", "isLocked"]);
      muteState = autoEditSnapshotBooleanState(track, ["isMuted", "isMute"], ["muted", "mute", "isMuted"]);
      trackSnapshot = {
        mediaType: mediaType,
        index: i,
        name: safeValue(function () { return String(track.name || ""); }, ""),
        fingerprint: autoEditSnapshotHash([sequenceInfo.key, mediaType, i, safeValue(function () { return String(track.name || ""); }, "")].join("|")),
        locked: lockState.value,
        lockStateKnown: lockState.known,
        muted: muteState.value,
        muteStateKnown: muteState.known,
        clipCount: clipCount,
        clips: [],
        gaps: [],
        structuralEligibility: autoEditSnapshotEligibility()
      };
      if (trackSnapshot.locked) {
        autoEditSnapshotAddReason(trackSnapshot.structuralEligibility, "locked_track", "The track is locked.");
      } else if (!trackSnapshot.lockStateKnown) {
        autoEditSnapshotAddReason(trackSnapshot.structuralEligibility, "lock_state_unknown", "The track lock state could not be read.");
      }
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        if (!clip) {
          throw autoEditSnapshotError(stage, "CLIP_UNREADABLE", mediaType + " track " + i + " clip " + j + " could not be read.");
        }
        trackSnapshot.clips.push(autoEditSnapshotClip(sequenceInfo, trackSnapshot, clip, j, state));
        autoEditSnapshotMergeEligibility(trackSnapshot.structuralEligibility, trackSnapshot.clips[j].structuralEligibility);
      }
      state.totalClips += clipCount;
      autoEditSnapshotTrackGaps(sequenceInfo, trackSnapshot, state);
      result.push(trackSnapshot);
    }
    return result;
  }

  function autoEditSnapshotResolveLinks(state) {
    var groups = {};
    var groupList = [];
    var entry;
    var key;
    var group;
    var fingerprints;
    var hasVideo;
    var hasAudio;
    var i;
    var j;
    for (i = 0; i < state.clipEntries.length; i += 1) {
      entry = state.clipEntries[i];
      key = entry.explicitLinkId
        ? "host|" + autoEditSnapshotIdentityPart(entry.explicitLinkId)
        : (entry.derivedLinkKey ? "derived|" + entry.derivedLinkKey : "");
      if (!key) {
        continue;
      }
      if (!groups["g|" + key]) {
        groups["g|" + key] = { key: key, explicit: !!entry.explicitLinkId, entries: [] };
        groupList.push(groups["g|" + key]);
      }
      groups["g|" + key].entries.push(entry);
    }
    for (i = 0; i < groupList.length; i += 1) {
      group = groupList[i];
      hasVideo = false;
      hasAudio = false;
      for (j = 0; j < group.entries.length; j += 1) {
        hasVideo = hasVideo || group.entries[j].snapshot.mediaType === "video";
        hasAudio = hasAudio || group.entries[j].snapshot.mediaType === "audio";
      }
      if (group.entries.length < 2 || (!group.explicit && !(hasVideo && hasAudio))) {
        continue;
      }
      fingerprints = [];
      for (j = 0; j < group.entries.length; j += 1) {
        fingerprints.push(group.entries[j].snapshot.occurrenceFingerprint);
      }
      fingerprints.sort();
      key = autoEditSnapshotHash("link|" + group.key + "|" + fingerprints.join("|"));
      for (j = 0; j < group.entries.length; j += 1) {
        entry = group.entries[j];
        entry.snapshot.linkGroupId = key;
        entry.snapshot.linkGroupFingerprint = key;
        entry.snapshot.linkedOccurrenceFingerprints = [];
        for (var linkedIndex = 0; linkedIndex < fingerprints.length; linkedIndex += 1) {
          if (fingerprints[linkedIndex] !== entry.snapshot.occurrenceFingerprint) {
            entry.snapshot.linkedOccurrenceFingerprints.push(fingerprints[linkedIndex]);
          }
        }
        entry.snapshot.link = {
          linked: true,
          state: group.explicit ? "linked" : "matched",
          basis: group.explicit ? "host-link-group" : "shared-project-item-and-ranges",
          groupId: key,
          occurrenceFingerprints: entry.snapshot.linkedOccurrenceFingerprints
        };
      }
    }
  }

  function autoEditSnapshotMarkDuplicateIdentities(state) {
    var occurrences = {};
    var lists = [];
    var entry;
    var key;
    var i;
    var j;
    for (i = 0; i < state.clipEntries.length; i += 1) {
      entry = state.clipEntries[i];
      key = "occurrence|" + entry.snapshot.occurrenceKey;
      if (!occurrences[key]) {
        occurrences[key] = [];
        lists.push(occurrences[key]);
      }
      occurrences[key].push(entry);
    }
    for (i = 0; i < lists.length; i += 1) {
      if (lists[i].length < 2) {
        continue;
      }
      for (j = 0; j < lists[i].length; j += 1) {
        autoEditSnapshotAddReason(
          lists[i][j].snapshot.structuralEligibility,
          "duplicate_occurrence_identity",
          "More than one clip produced the same strong occurrence identity."
        );
        autoEditSnapshotAddReason(
          lists[i][j].track.structuralEligibility,
          "duplicate_occurrence_identity",
          "The track contains duplicate clip occurrence identity."
        );
      }
    }
  }

  function autoEditSnapshotCaptionCollectionCount(collection, sources, stage, maximum, label) {
    var count = 0;
    var countKnown = false;
    var value;
    var readable;
    var propertyName;
    var numericIndex;
    var i;
    for (i = 0; i < sources.length; i += 1) {
      value = undefined;
      readable = false;
      try {
        if (collection) {
          value = collection[sources[i]];
          readable = value !== undefined && value !== null && value !== "" && typeof value !== "function";
        }
      } catch (ignoredCaptionItemCountSource) {}
      if (!readable) {
        continue;
      }
      value = Number(value);
      if (!isFinite(value) || value < 0 || Math.floor(value) !== value) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          sources[i] + " returned an invalid " + label + " count."
        );
      }
      if (value > maximum) {
        throw autoEditSnapshotError(
          stage,
          "SNAPSHOT_OVERFLOW",
          sources[i] + " " + label + " count exceeds the complete-snapshot limit of " + maximum + "."
        );
      }
      if (countKnown && value !== count) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          label + " count sources disagree."
        );
      }
      count = value;
      countKnown = true;
    }
    if (!countKnown) {
      throw autoEditSnapshotError(stage, "CAPTION_FINGERPRINT_INCOMPLETE", label + " count is unavailable.");
    }
    try {
      for (propertyName in collection) {
        if (!/^(0|[1-9][0-9]*)$/.test(String(propertyName))) {
          continue;
        }
        numericIndex = Number(propertyName);
        if (numericIndex >= count) {
          throw autoEditSnapshotError(
            stage,
            "CAPTION_FINGERPRINT_INCOMPLETE",
            label + " exposes numeric index " + numericIndex + " beyond declared count " + count + "."
          );
        }
      }
    } catch (numericShapeError) {
      if (numericShapeError && numericShapeError.snapshotCode) {
        throw numericShapeError;
      }
    }
    return count;
  }

  function autoEditSnapshotCaptionCollectionReads(collection, index) {
    var methods = ["getItemAt", "getEffectAt", "item"];
    var reads = [];
    var accessor;
    var value;
    var i;
    try {
      value = collection ? collection[index] : undefined;
      if (value !== undefined) {
        reads.push({ source: "numeric", item: value });
      }
    } catch (ignoredCaptionNumericItem) {}
    for (i = 0; i < methods.length; i += 1) {
      try {
        accessor = collection ? collection[methods[i]] : null;
        if (typeof accessor === "function") {
          value = accessor.call(collection, index);
          reads.push({ source: methods[i], item: value });
        }
      } catch (ignoredCaptionItemAccessor) {}
    }
    return reads;
  }

  function autoEditSnapshotCaptionItemSignature(item, index, sequenceInfo, stage) {
    var start;
    var end;
    if (!item) {
      throw autoEditSnapshotError(stage, "CAPTION_FINGERPRINT_INCOMPLETE", "Caption item " + index + " could not be read without caption text.");
    }
    start = captionItemTime(item, ["start", "startTime", "inPoint"], ["getStartTime", "getStart", "getInPoint"], NaN);
    end = captionItemTime(item, ["end", "endTime", "outPoint"], ["getEndTime", "getEnd", "getOutPoint"], NaN);
    if (!isFinite(start) || !isFinite(end) || end < start) {
      throw autoEditSnapshotError(stage, "CAPTION_FINGERPRINT_INCOMPLETE", "Caption item " + index + " timing could not be fingerprinted without caption text.");
    }
    return [
      autoEditSnapshotNodeId(item),
      autoEditSnapshotFrame(start, sequenceInfo.frameDuration),
      autoEditSnapshotFrame(end, sequenceInfo.frameDuration)
    ].join("|");
  }

  function autoEditSnapshotCaptionCollectionDescriptor(collection, sequenceInfo, stage) {
    var count = autoEditSnapshotCaptionCollectionCount(
      collection,
      ["numItems", "length", "numTracks"],
      stage,
      AUTO_EDIT_SNAPSHOT_MAX_CAPTION_ITEMS_PER_TRACK,
      "Caption item"
    );
    var items = [];
    var parts = [count];
    var reads;
    var item;
    var signature;
    var candidateSignature;
    var i;
    var j;
    for (i = 0; i < count; i += 1) {
      reads = autoEditSnapshotCaptionCollectionReads(collection, i);
      if (!reads.length) {
        throw autoEditSnapshotError(stage, "CAPTION_FINGERPRINT_INCOMPLETE", "Caption item " + i + " could not be read without caption text.");
      }
      item = null;
      signature = "";
      for (j = 0; j < reads.length; j += 1) {
        if (reads[j].item === undefined || reads[j].item === null) {
          throw autoEditSnapshotError(
            stage,
            "CAPTION_FINGERPRINT_INCOMPLETE",
            reads[j].source + " did not expose declared caption item " + i + "."
          );
        }
        candidateSignature = autoEditSnapshotCaptionItemSignature(reads[j].item, i, sequenceInfo, stage);
        if (signature && candidateSignature !== signature) {
          throw autoEditSnapshotError(
            stage,
            "CAPTION_FINGERPRINT_INCOMPLETE",
            "Caption item accessors disagree at item " + i + "."
          );
        }
        if (!item) {
          item = reads[j].item;
          signature = candidateSignature;
        }
      }
      items.push(item);
      parts.push(signature);
    }
    reads = autoEditSnapshotCaptionCollectionReads(collection, count);
    for (j = 0; j < reads.length; j += 1) {
      if (reads[j].item !== undefined && reads[j].item !== null) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          reads[j].source + " exposed a caption item beyond the declared count."
        );
      }
    }
    return {
      collection: collection,
      count: count,
      items: items,
      signature: parts.join("|")
    };
  }

  function autoEditSnapshotCaptionCollection(track, sequenceInfo) {
    var stage = "snapshot.captions";
    var candidates = [
      function () { return track && track.getTrackItems ? track.getTrackItems(1, false) : null; },
      function () { return track && track.getTrackItems ? track.getTrackItems(0, false) : null; },
      function () { return track && track.getTrackItems ? track.getTrackItems() : null; },
      function () { return track && track.clips !== undefined ? track.clips : null; },
      function () { return track && track.items !== undefined ? track.items : null; },
      function () { return track && track.captions !== undefined ? track.captions : null; }
    ];
    var value;
    var descriptor;
    var selected = null;
    var selectedSignature = "";
    var read;
    for (var i = 0; i < candidates.length; i += 1) {
      value = null;
      read = false;
      try {
        value = candidates[i]();
        read = true;
      } catch (ignoredCaptionCollectionSource) {}
      if (!read || value === undefined || value === null) {
        continue;
      }
      descriptor = autoEditSnapshotCaptionCollectionDescriptor(value, sequenceInfo, stage);
      if (!selected) {
        selected = descriptor;
        selectedSignature = descriptor.signature;
      } else if (descriptor.signature !== selectedSignature) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          "Caption accessors returned conflicting structural item collections."
        );
      }
    }
    return selected;
  }

  function autoEditSnapshotCaptionTrackCount(value, source) {
    var count = Number(value);
    if (!isFinite(count) || count < 0 || Math.floor(count) !== count) {
      throw autoEditSnapshotError(
        "snapshot.captions",
        "CAPTION_FINGERPRINT_INCOMPLETE",
        source + " returned an invalid caption track count."
      );
    }
    if (count > AUTO_EDIT_SNAPSHOT_MAX_CAPTION_TRACKS) {
      throw autoEditSnapshotError(
        "snapshot.captions",
        "SNAPSHOT_OVERFLOW",
        source + " caption track count exceeds the complete-snapshot limit of " + AUTO_EDIT_SNAPSHOT_MAX_CAPTION_TRACKS + "."
      );
    }
    return count;
  }

  function autoEditSnapshotCaptionTrackInventory(sequence, state) {
    var stage = "snapshot.captions";
    var propertySources = [
      { name: "captionTracks", collection: safeValue(function () { return sequence.captionTracks !== undefined ? sequence.captionTracks : null; }, null) },
      { name: "textTracks", collection: safeValue(function () { return sequence.textTracks !== undefined ? sequence.textTracks : null; }, null) },
      { name: "captions", collection: safeValue(function () { return sequence.captions !== undefined ? sequence.captions : null; }, null) }
    ];
    var collections = [];
    var count = 0;
    var countKnown = false;
    var countSource = "";
    var methodCount;
    var methodCountRead = false;
    var propertyCount;
    var i;
    try {
      if (sequence && typeof sequence.getCaptionTrackCount === "function") {
        methodCount = sequence.getCaptionTrackCount();
        if (methodCount !== undefined && methodCount !== null && methodCount !== "") {
          methodCountRead = true;
        }
      }
    } catch (ignoredCaptionTrackCount) {}
    if (methodCountRead) {
      count = autoEditSnapshotCaptionTrackCount(methodCount, "getCaptionTrackCount()");
      countKnown = true;
      countSource = "getCaptionTrackCount()";
    }
    for (i = 0; i < propertySources.length; i += 1) {
      if (propertySources[i].collection === undefined || propertySources[i].collection === null) {
        continue;
      }
      try {
        propertyCount = autoEditSnapshotCaptionCollectionCount(
          propertySources[i].collection,
          ["numTracks", "numItems", "length"],
          stage,
          AUTO_EDIT_SNAPSHOT_MAX_CAPTION_TRACKS,
          propertySources[i].name + " caption track"
        );
      } catch (collectionError) {
        if (collectionError && collectionError.snapshotCode) {
          throw collectionError;
        }
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          propertySources[i].name + " caption track count could not be read completely."
        );
      }
      if (countKnown && propertyCount !== count) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          countSource + " and " + propertySources[i].name + " disagree on caption track count."
        );
      }
      if (!countKnown) {
        count = propertyCount;
        countKnown = true;
        countSource = propertySources[i].name;
      }
      collections.push(propertySources[i]);
    }
    if (!countKnown) {
      state.protectedTimelineFingerprinting = false;
      state.protectedTimelineFingerprintReason = "captionFingerprintIncomplete";
      return { available: false, count: 0, collections: [], hasMethodAccessor: false };
    }
    return {
      available: true,
      count: count,
      collections: collections,
      hasMethodAccessor: safeValue(function () { return !!(sequence && typeof sequence.getCaptionTrack === "function"); }, false)
    };
  }

  function autoEditSnapshotCaptionTrackDescriptor(track, index, sequenceInfo, source) {
    var stage = "snapshot.captions";
    var itemDescriptor;
    if (!track) {
      throw autoEditSnapshotError(
        stage,
        "CAPTION_FINGERPRINT_INCOMPLETE",
        source + " did not expose caption track " + index + "."
      );
    }
    itemDescriptor = autoEditSnapshotCaptionCollection(track, sequenceInfo);
    if (!itemDescriptor) {
      throw autoEditSnapshotError(
        stage,
        "CAPTION_FINGERPRINT_INCOMPLETE",
        source + " caption track " + index + " item collection could not be read without caption text."
      );
    }
    return {
      track: track,
      items: itemDescriptor.items,
      itemCount: itemDescriptor.count,
      signature: [autoEditSnapshotNodeId(track), itemDescriptor.signature].join("|")
    };
  }

  function autoEditSnapshotCaptionTrackDescriptorAt(sequence, inventory, index, sequenceInfo) {
    var stage = "snapshot.captions";
    var descriptors = [];
    var methodTrack;
    var methodRead = false;
    var propertyTrack;
    var propertyReads;
    var descriptor;
    var i;
    var j;
    if (inventory.hasMethodAccessor) {
      try {
        methodTrack = sequence.getCaptionTrack(index);
        methodRead = true;
      } catch (ignoredCaptionTrackAccessor) {}
      if (methodRead) {
        descriptors.push(autoEditSnapshotCaptionTrackDescriptor(methodTrack, index, sequenceInfo, "getCaptionTrack()"));
      }
    }
    for (i = 0; i < inventory.collections.length; i += 1) {
      propertyReads = autoEditSnapshotCaptionCollectionReads(inventory.collections[i].collection, index);
      if (!propertyReads.length) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          inventory.collections[i].name + " did not expose caption track " + index + "."
        );
      }
      for (j = 0; j < propertyReads.length; j += 1) {
        propertyTrack = propertyReads[j].item;
        descriptors.push(autoEditSnapshotCaptionTrackDescriptor(
          propertyTrack,
          index,
          sequenceInfo,
          inventory.collections[i].name + "." + propertyReads[j].source
        ));
      }
    }
    if (!descriptors.length) {
      throw autoEditSnapshotError(
        stage,
        "CAPTION_FINGERPRINT_INCOMPLETE",
        "Caption track " + index + " has no readable accessor."
      );
    }
    descriptor = descriptors[0];
    for (i = 1; i < descriptors.length; i += 1) {
      if (descriptors[i].signature !== descriptor.signature) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          "Caption track accessors disagree on text-free structure at index " + index + "."
        );
      }
    }
    return descriptor;
  }

  function autoEditSnapshotAssertCaptionTrackBoundary(sequence, inventory) {
    var stage = "snapshot.captions";
    var beyondTrack;
    var boundaryReads;
    var methodRead = false;
    var i;
    var j;
    if (inventory.hasMethodAccessor) {
      try {
        beyondTrack = sequence.getCaptionTrack(inventory.count);
        methodRead = true;
      } catch (ignoredCaptionTrackBoundary) {}
      if (methodRead && beyondTrack) {
        throw autoEditSnapshotError(
          stage,
          "CAPTION_FINGERPRINT_INCOMPLETE",
          "getCaptionTrack() exposes a track beyond the declared caption track count."
        );
      }
    }
    for (i = 0; i < inventory.collections.length; i += 1) {
      boundaryReads = autoEditSnapshotCaptionCollectionReads(inventory.collections[i].collection, inventory.count);
      for (j = 0; j < boundaryReads.length; j += 1) {
        beyondTrack = boundaryReads[j].item;
        if (beyondTrack !== undefined && beyondTrack !== null) {
          throw autoEditSnapshotError(
            stage,
            "CAPTION_FINGERPRINT_INCOMPLETE",
            inventory.collections[i].name + "." + boundaryReads[j].source + " exposes a track beyond its declared caption track count."
          );
        }
      }
    }
  }

  function autoEditSnapshotProjectIdentity(project) {
    var documentId = trimText(safeValue(function () {
      return project && project.documentID !== undefined ? String(project.documentID || "") : "";
    }, ""));
    var root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    var rootItemNodeId = autoEditSnapshotNodeId(root);
    var id = documentId || rootItemNodeId;
    return {
      id: id,
      documentId: documentId,
      rootItemNodeId: rootItemNodeId,
      fingerprint: id ? autoEditSnapshotHash("project|" + documentId + "|" + rootItemNodeId) : "",
      strong: !!id
    };
  }

  function autoEditSnapshotCaptionTracks(sequence, sequenceInfo, state) {
    var stage = "snapshot.captions";
    var inventory = autoEditSnapshotCaptionTrackInventory(sequence, state);
    var count;
    var descriptor;
    var track;
    var items;
    var itemCount;
    var item;
    var itemNodeId;
    var itemStart;
    var itemEnd;
    var itemFingerprints;
    var trackSnapshot;
    var result = [];
    var i;
    var j;
    if (!inventory.available) {
      return result;
    }
    count = inventory.count;
    autoEditSnapshotAssertCaptionTrackBoundary(sequence, inventory);
    for (i = 0; i < count; i += 1) {
      descriptor = autoEditSnapshotCaptionTrackDescriptorAt(sequence, inventory, i, sequenceInfo);
      track = descriptor.track;
      items = descriptor.items;
      itemCount = descriptor.itemCount;
      if (state.totalCaptionItems + itemCount > AUTO_EDIT_SNAPSHOT_MAX_CAPTION_ITEMS) {
        throw autoEditSnapshotError(stage, "SNAPSHOT_OVERFLOW", "Total caption item count exceeds the complete-snapshot limit of " + AUTO_EDIT_SNAPSHOT_MAX_CAPTION_ITEMS + ".");
      }
      itemFingerprints = [];
      for (j = 0; j < itemCount; j += 1) {
        item = itemAt(items, j);
        if (!item) {
          throw autoEditSnapshotError(stage, "CAPTION_ITEM_UNREADABLE", "Caption track " + i + " item " + j + " could not be read.");
        }
        itemNodeId = autoEditSnapshotNodeId(item);
        itemStart = captionItemTime(item, ["start", "startTime", "inPoint"], ["getStartTime", "getStart", "getInPoint"], NaN);
        itemEnd = captionItemTime(item, ["end", "endTime", "outPoint"], ["getEndTime", "getEnd", "getOutPoint"], NaN);
        itemFingerprints.push(autoEditSnapshotHash([
          sequenceInfo.key,
          "caption",
          i,
          j,
          itemNodeId,
          isFinite(itemStart) ? autoEditSnapshotFrame(itemStart, sequenceInfo.frameDuration) : "?",
          isFinite(itemEnd) ? autoEditSnapshotFrame(itemEnd, sequenceInfo.frameDuration) : "?"
        ].join("|")));
      }
      state.totalCaptionItems += itemCount;
      trackSnapshot = {
        index: i,
        trackNodeId: autoEditSnapshotNodeId(track),
        itemCount: itemCount,
        itemFingerprints: itemFingerprints,
        fingerprint: "",
        immutable: true,
        textIncluded: false
      };
      trackSnapshot.fingerprint = autoEditSnapshotHash(
        sequenceInfo.key + "|caption-track|" + i + "|" + trackSnapshot.trackNodeId + "|" + itemFingerprints.join("|")
      );
      result.push(trackSnapshot);
    }
    return result;
  }

  function buildAutoEditSnapshot(payload) {
    var project = activeProject();
    var sequence = activeSequence(project);
    var projectInfo;
    var identity;
    var projectItem;
    var sequenceProjectItemNodeId;
    var frameDuration;
    var rawEnd;
    var rawZeroPoint;
    var sequenceInfo;
    var state = { clipEntries: [], gaps: [], totalClips: 0, totalCaptionItems: 0, protectedTimelineFingerprinting: true, protectedTimelineFingerprintReason: "" };
    var tracks;
    var captionTracks;
    var captionFingerprints = [];
    var overallEligibility = autoEditSnapshotEligibility();
    var snapshotParts = [];
    var blockedClipCount = 0;
    var blockedTrackCount = 0;
    var eligibleClipCount = 0;
    var result;
    var mediaTypes;
    var trackList;
    var track;
    var clip;
    var i;
    var j;
    var k;
    if (payload && (payload.sequenceIndex !== undefined || payload.sequenceID !== undefined || payload.sequenceName !== undefined || payload.openSequence !== undefined)) {
      throw autoEditSnapshotError("snapshot.request", "ACTIVE_SEQUENCE_ONLY", "Automatic-edit snapshot accepts only the currently active sequence.");
    }
    if (!project) {
      throw autoEditSnapshotError("snapshot.sequence", "NO_ACTIVE_PROJECT", "No Premiere Pro project is open.");
    }
    if (!sequence) {
      throw autoEditSnapshotError("snapshot.sequence", "NO_ACTIVE_SEQUENCE", "No active Premiere Pro sequence is available.");
    }
    projectInfo = autoEditSnapshotProjectIdentity(project);
    identity = sequenceIdentity(sequence);
    projectItem = safeValue(function () { return sequence.projectItem || null; }, null);
    sequenceProjectItemNodeId = autoEditSnapshotNodeId(projectItem);
    frameDuration = sequenceFrameDurationSeconds(sequence);
    if (!isFinite(frameDuration) || frameDuration <= 0 || frameDuration >= 1) {
      throw autoEditSnapshotError("snapshot.sequence", "INVALID_SEQUENCE_TIMEBASE", "Active sequence frame duration is invalid.");
    }
    rawEnd = autoEditSnapshotFiniteTime(safeValue(function () { return sequence.end; }, null), "snapshot.sequence", "INVALID_SEQUENCE_END", "Active sequence end");
    rawZeroPoint = autoEditSnapshotFiniteTime(safeValue(function () { return sequence.zeroPoint; }, 0), "snapshot.sequence", "INVALID_SEQUENCE_ZERO_POINT", "Active sequence zero point");
    if (rawEnd < 0) {
      throw autoEditSnapshotError("snapshot.sequence", "INVALID_SEQUENCE_END", "Active sequence end must be non-negative.");
    }
    sequenceInfo = {
      key: identity.sequenceKey,
      sequenceKey: identity.sequenceKey,
      id: identity.sequenceID,
      name: identity.sequenceName,
      projectItemNodeId: sequenceProjectItemNodeId,
      projectFingerprint: projectInfo.fingerprint,
      timebaseTicks: String(identity.sequenceTimebase || ""),
      frameRate: 1 / frameDuration,
      fps: 1 / frameDuration,
      frameDuration: frameDuration,
      duration: autoEditSnapshotFrame(rawEnd, frameDuration) * frameDuration,
      end: autoEditSnapshotFrame(rawEnd, frameDuration) * frameDuration,
      endFrame: autoEditSnapshotFrame(rawEnd, frameDuration),
      zeroPoint: autoEditSnapshotFrame(rawZeroPoint, frameDuration) * frameDuration,
      zeroPointFrame: autoEditSnapshotFrame(rawZeroPoint, frameDuration),
      fingerprint: ""
    };
    sequenceInfo.fingerprint = autoEditSnapshotHash([
      sequenceInfo.key,
      sequenceInfo.projectFingerprint,
      sequenceInfo.projectItemNodeId,
      sequenceInfo.timebaseTicks,
      sequenceInfo.endFrame,
      sequenceInfo.zeroPointFrame
    ].join("|"));
    if (!sequenceInfo.id) {
      autoEditSnapshotAddReason(overallEligibility, "missing_sequence_id", "The active sequence ID is unavailable.");
    }
    if (!projectInfo.strong) {
      autoEditSnapshotAddReason(overallEligibility, "missing_project_identity", "The containing Premiere project document/root identity is unavailable.");
    }
    if (!sequenceInfo.projectItemNodeId) {
      autoEditSnapshotAddReason(overallEligibility, "missing_sequence_project_item_id", "The active sequence ProjectItem identity is unavailable.");
    }
    if (!sequenceInfo.timebaseTicks) {
      autoEditSnapshotAddReason(overallEligibility, "missing_sequence_timebase", "The active sequence timebase is unavailable.");
    }
    tracks = {
      video: autoEditSnapshotTrackList(sequence, sequenceInfo, "video", state),
      audio: autoEditSnapshotTrackList(sequence, sequenceInfo, "audio", state)
    };
    autoEditSnapshotResolveLinks(state);
    autoEditSnapshotMarkDuplicateIdentities(state);
    captionTracks = autoEditSnapshotCaptionTracks(sequence, sequenceInfo, state);
    if (!state.protectedTimelineFingerprinting) {
      autoEditSnapshotAddReason(
        overallEligibility,
        "caption_fingerprint_incomplete",
        "Protected timeline track metadata could not be fingerprinted without reading text."
      );
    }
    for (i = 0; i < captionTracks.length; i += 1) {
      captionFingerprints.push(captionTracks[i].fingerprint);
    }
    mediaTypes = ["video", "audio"];
    for (i = 0; i < mediaTypes.length; i += 1) {
      trackList = tracks[mediaTypes[i]];
      for (j = 0; j < trackList.length; j += 1) {
        track = trackList[j];
        if (!track.structuralEligibility.eligible) {
          blockedTrackCount += 1;
        }
        autoEditSnapshotMergeEligibility(overallEligibility, track.structuralEligibility);
        snapshotParts.push(track.fingerprint + "|locked:" + track.locked + "|muted:" + track.muted);
        for (k = 0; k < track.clips.length; k += 1) {
          clip = track.clips[k];
          if (clip.structuralEligibility.eligible) {
            eligibleClipCount += 1;
          } else {
            blockedClipCount += 1;
          }
          autoEditSnapshotMergeEligibility(overallEligibility, clip.structuralEligibility);
          snapshotParts.push(clip.occurrenceFingerprint + "|eligible:" + clip.structuralEligibility.eligible + "|link:" + clip.linkGroupFingerprint);
        }
      }
    }
    result = {
      type: "autoEditSnapshot",
      schemaVersion: 1,
      activeSequenceOnly: true,
      project: projectInfo,
      sequence: sequenceInfo,
      tracks: tracks,
      captionTracks: captionTracks,
      captionFingerprint: state.protectedTimelineFingerprinting
        ? autoEditSnapshotHash(sequenceInfo.key + "|caption-tracks|" + captionFingerprints.join("|"))
        : "",
      gaps: state.gaps,
      counts: {
        videoTracks: tracks.video.length,
        audioTracks: tracks.audio.length,
        clips: state.totalClips,
        eligibleClips: eligibleClipCount,
        blockedClips: blockedClipCount,
        blockedTracks: blockedTrackCount,
        protectedTimelineTracks: state.protectedTimelineFingerprinting ? captionTracks.length : null,
        protectedTimelineItems: state.protectedTimelineFingerprinting ? state.totalCaptionItems : null
      },
      structuralEligibility: overallEligibility,
      capabilities: {
        completeSnapshot: state.protectedTimelineFingerprinting,
        activeSequenceOnly: true,
        frameSnappedRanges: true,
        sourceRanges: true,
        occurrenceFingerprints: true,
        linkedMedia: true,
        gaps: true,
        trackLockState: true,
        trackMuteState: true,
        mediaPathAndOfflineState: true,
        reverseSpeedDetection: true,
        timeRemapDetection: true,
        nestedSequenceDetection: true,
        multicamDetection: true,
        structuralEligibility: true,
        protectedTimelineFingerprints: state.protectedTimelineFingerprinting,
        protectedTimelineFingerprintStatus: {
          complete: state.protectedTimelineFingerprinting,
          reason: state.protectedTimelineFingerprinting ? "" : state.protectedTimelineFingerprintReason
        },
        protectedTimelineTextRead: false,
        speechAnalysisRead: false,
        mutatingSceneDetection: false,
        sceneBoundaries: {
          available: false,
          source: "external-non-mutating-media-analysis-only",
          mutatingApiUsed: false
        },
        limits: {
          tracksPerMediaType: AUTO_EDIT_SNAPSHOT_MAX_TRACKS,
          clipsPerTrack: AUTO_EDIT_SNAPSHOT_MAX_CLIPS_PER_TRACK,
          totalClips: AUTO_EDIT_SNAPSHOT_MAX_CLIPS,
          protectedTimelineTracks: AUTO_EDIT_SNAPSHOT_MAX_CAPTION_TRACKS,
          protectedItemsPerTrack: AUTO_EDIT_SNAPSHOT_MAX_CAPTION_ITEMS_PER_TRACK,
          totalProtectedItems: AUTO_EDIT_SNAPSHOT_MAX_CAPTION_ITEMS
        }
      },
      truncated: !state.protectedTimelineFingerprinting,
      snapshotFingerprint: ""
    };
    snapshotParts.push(result.captionFingerprint);
    for (i = 0; i < state.gaps.length; i += 1) {
      snapshotParts.push(state.gaps[i].fingerprint);
    }
    result.snapshotFingerprint = autoEditSnapshotHash(sequenceInfo.fingerprint + "|" + snapshotParts.join("|"));
    return result;
  }

  var AUTO_EDIT_TRANSACTION_MAX_OPERATIONS = 12;
  var AUTO_EDIT_TRANSACTION_MAX_BATCH = 4;
  var autoEditTransactions = {};
  var autoEditTransactionCounter = 0;

  function autoEditTransactionError(stage, code, reason, operation, operationIndex, transaction) {
    var error = new Error(String(reason || "Automatic-edit transaction failed."));
    error.autoEditStage = String(stage || "transaction.request");
    error.autoEditCode = String(code || "AUTO_EDIT_TRANSACTION_FAILED");
    error.autoEditReason = String(reason || "Automatic-edit transaction failed.");
    error.autoEditOperationId = operation && operation.id ? String(operation.id) : "";
    error.autoEditOperationIndex = operationIndex === undefined || operationIndex === null
      ? -1
      : Number(operationIndex);
    error.autoEditTransaction = transaction || null;
    return error;
  }

  function autoEditRequire(condition, stage, code, reason, operation, operationIndex, transaction) {
    if (!condition) {
      throw autoEditTransactionError(stage, code, reason, operation, operationIndex, transaction);
    }
  }

  function autoEditCanonical(value) {
    var keys = [];
    var parts = [];
    var key;
    var i;
    if (value === null) {
      return "null";
    }
    if (typeof value === "number") {
      autoEditRequire(isFinite(value), "transaction.preflight.planHash", "AUTO_EDIT_PLAN_HASH_MISMATCH", "Plan hash input contains a non-finite number.");
      return String(value);
    }
    if (typeof value === "string") {
      return "\"" + escapeString(value) + "\"";
    }
    if (typeof value === "boolean") {
      return value ? "true" : "false";
    }
    if (isArray(value)) {
      for (i = 0; i < value.length; i += 1) {
        parts.push(autoEditCanonical(value[i]));
      }
      return "[" + parts.join(",") + "]";
    }
    autoEditRequire(value && typeof value === "object", "transaction.preflight.planHash", "AUTO_EDIT_PLAN_HASH_MISMATCH", "Plan hash input must contain JSON values only.");
    for (key in value) {
      if (value.hasOwnProperty(key)) {
        autoEditRequire(typeof value[key] !== "undefined" && typeof value[key] !== "function", "transaction.preflight.planHash", "AUTO_EDIT_PLAN_HASH_MISMATCH", "Plan hash input must contain JSON values only.");
        keys.push(String(key));
      }
    }
    keys.sort();
    for (i = 0; i < keys.length; i += 1) {
      parts.push("\"" + escapeString(keys[i]) + "\":" + autoEditCanonical(value[keys[i]]));
    }
    return "{" + parts.join(",") + "}";
  }

  var AUTO_EDIT_SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function autoEditRotateRight(value, count) {
    return (value >>> count) | (value << (32 - count));
  }

  function autoEditStableHash(value) {
    var source = unescape(encodeURIComponent(autoEditCanonical(value)));
    var bytes = [];
    var words = [];
    var hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var bitLength = source.length * 8;
    var high;
    var low;
    var a;
    var b;
    var c;
    var d;
    var e;
    var f;
    var g;
    var h;
    var s0;
    var s1;
    var choice;
    var majority;
    var temp1;
    var temp2;
    var result = "";
    var i;
    var j;
    for (i = 0; i < source.length; i += 1) {
      bytes.push(source.charCodeAt(i));
    }
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) {
      bytes.push(0);
    }
    high = Math.floor(bitLength / 0x100000000);
    low = bitLength >>> 0;
    bytes.push((high >>> 24) & 255, (high >>> 16) & 255, (high >>> 8) & 255, high & 255);
    bytes.push((low >>> 24) & 255, (low >>> 16) & 255, (low >>> 8) & 255, low & 255);
    for (i = 0; i < bytes.length; i += 64) {
      for (j = 0; j < 16; j += 1) {
        words[j] = ((bytes[i + (j * 4)] << 24) |
          (bytes[i + (j * 4) + 1] << 16) |
          (bytes[i + (j * 4) + 2] << 8) |
          bytes[i + (j * 4) + 3]) >>> 0;
      }
      for (j = 16; j < 64; j += 1) {
        s0 = autoEditRotateRight(words[j - 15], 7) ^ autoEditRotateRight(words[j - 15], 18) ^ (words[j - 15] >>> 3);
        s1 = autoEditRotateRight(words[j - 2], 17) ^ autoEditRotateRight(words[j - 2], 19) ^ (words[j - 2] >>> 10);
        words[j] = (words[j - 16] + s0 + words[j - 7] + s1) >>> 0;
      }
      a = hash[0]; b = hash[1]; c = hash[2]; d = hash[3];
      e = hash[4]; f = hash[5]; g = hash[6]; h = hash[7];
      for (j = 0; j < 64; j += 1) {
        s1 = autoEditRotateRight(e, 6) ^ autoEditRotateRight(e, 11) ^ autoEditRotateRight(e, 25);
        choice = (e & f) ^ (~e & g);
        temp1 = (h + s1 + choice + AUTO_EDIT_SHA256_K[j] + words[j]) >>> 0;
        s0 = autoEditRotateRight(a, 2) ^ autoEditRotateRight(a, 13) ^ autoEditRotateRight(a, 22);
        majority = (a & b) ^ (a & c) ^ (b & c);
        temp2 = (s0 + majority) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      hash[0] = (hash[0] + a) >>> 0; hash[1] = (hash[1] + b) >>> 0;
      hash[2] = (hash[2] + c) >>> 0; hash[3] = (hash[3] + d) >>> 0;
      hash[4] = (hash[4] + e) >>> 0; hash[5] = (hash[5] + f) >>> 0;
      hash[6] = (hash[6] + g) >>> 0; hash[7] = (hash[7] + h) >>> 0;
    }
    for (i = 0; i < hash.length; i += 1) {
      result += ("00000000" + hash[i].toString(16)).slice(-8);
    }
    return "ae2-" + result;
  }

  function autoEditPlanHash(plan) {
    var hashInput = {};
    var key;
    for (key in (plan || {})) {
      if (plan.hasOwnProperty(key) && key !== "planHash") {
        hashInput[key] = plan[key];
      }
    }
    return autoEditStableHash(hashInput);
  }

  function autoEditIdentityRecord(sequence) {
    var identity = sequenceIdentity(sequence);
    var projectItem = safeValue(function () { return sequence && sequence.projectItem; }, null);
    return {
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      projectItemNodeId: autoEditSnapshotNodeId(projectItem)
    };
  }

  function autoEditIdentityMatches(sequence, identity) {
    var actual;
    if (!sequence || !identity) {
      return false;
    }
    actual = autoEditIdentityRecord(sequence);
    return actual.sequenceKey === identity.sequenceKey &&
      actual.sequenceID === identity.sequenceID &&
      actual.projectItemNodeId === identity.projectItemNodeId;
  }

  function autoEditSequenceByIdentity(project, identity) {
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var count = collectionCount(sequences);
    var match = null;
    var candidate;
    var i;
    for (i = 0; i < count; i += 1) {
      candidate = itemAt(sequences, i);
      if (autoEditIdentityMatches(candidate, identity)) {
        autoEditRequire(!match, "transaction.identity", "AUTO_EDIT_SEQUENCE_IDENTITY_AMBIGUOUS", "More than one sequence matches the exact transaction identity.");
        match = candidate;
      }
    }
    return match;
  }

  function autoEditOpenSequence(sequence) {
    var project = activeProject();
    var identity = autoEditIdentityRecord(sequence);
    autoEditRequire(project && project.openSequence && identity.sequenceID, "transaction.sequence", "AUTO_EDIT_SEQUENCE_OPEN_UNSUPPORTED", "Premiere Pro cannot open the exact automatic-edit sequence identity.");
    project.openSequence(identity.sequenceID);
    autoEditRequire(autoEditIdentityMatches(activeSequence(project), identity), "transaction.sequence", "AUTO_EDIT_SEQUENCE_OPEN_FAILED", "Premiere Pro did not activate the requested automatic-edit sequence.");
    return identity;
  }

  function autoEditSnapshotForSequence(sequence, restoreSequence) {
    var project = activeProject();
    var current = activeSequence(project);
    var restore = restoreSequence || current;
    var snapshot;
    if (!autoEditIdentityMatches(current, autoEditIdentityRecord(sequence))) {
      autoEditOpenSequence(sequence);
    }
    try {
      snapshot = buildAutoEditSnapshot({});
    } finally {
      if (restore && !autoEditIdentityMatches(activeSequence(project), autoEditIdentityRecord(restore))) {
        autoEditOpenSequence(restore);
      }
    }
    return snapshot;
  }

  function autoEditCaptionStructureFingerprint(sequence) {
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var sequenceInfo = { frameDuration: frameDuration };
    var state = { protectedTimelineFingerprinting: true, protectedTimelineFingerprintReason: "" };
    var inventory = autoEditSnapshotCaptionTrackInventory(sequence, state);
    var parts = [inventory.count];
    var descriptor;
    var item;
    var start;
    var end;
    var i;
    var j;
    autoEditRequire(inventory.available && state.protectedTimelineFingerprinting, "transaction.preflight.captions", "AUTO_EDIT_CAPTION_FINGERPRINT_INCOMPLETE", "Protected caption structure cannot be fingerprinted without reading text.");
    autoEditSnapshotAssertCaptionTrackBoundary(sequence, inventory);
    for (i = 0; i < inventory.count; i += 1) {
      descriptor = autoEditSnapshotCaptionTrackDescriptorAt(sequence, inventory, i, sequenceInfo);
      parts.push("track:" + i + ":" + autoEditSnapshotNodeId(descriptor.track) + ":" + descriptor.itemCount);
      for (j = 0; j < descriptor.itemCount; j += 1) {
        item = descriptor.items[j];
        start = captionItemTime(item, ["start", "startTime", "inPoint"], ["getStartTime", "getStart", "getInPoint"], NaN);
        end = captionItemTime(item, ["end", "endTime", "outPoint"], ["getEndTime", "getEnd", "getOutPoint"], NaN);
        autoEditRequire(isFinite(start) && isFinite(end) && end >= start, "transaction.preflight.captions", "AUTO_EDIT_CAPTION_FINGERPRINT_INCOMPLETE", "Protected caption timing cannot be fingerprinted without reading text.");
        parts.push(autoEditSnapshotNodeId(item) + ":" + autoEditSnapshotFrame(start, frameDuration) + ":" + autoEditSnapshotFrame(end, frameDuration));
      }
    }
    return autoEditSnapshotHash(parts.join("|"));
  }

  function autoEditStateTransition(transaction, state) {
    transaction.state = state;
    transaction.stateTransitions.push({ state: state, appliedCount: transaction.appliedCount });
  }

  function autoEditStateTransitions(transaction) {
    var result = [];
    var i;
    for (i = 0; i < transaction.stateTransitions.length; i += 1) {
      result.push({
        state: transaction.stateTransitions[i].state,
        appliedCount: transaction.stateTransitions[i].appliedCount
      });
    }
    return result;
  }

  function autoEditSnapshotClips(snapshot) {
    var result = [];
    var mediaTypes = ["video", "audio"];
    var tracks;
    var sourceClip;
    var clip;
    var property;
    var i;
    var j;
    var k;
    for (i = 0; i < mediaTypes.length; i += 1) {
      tracks = snapshot.tracks[mediaTypes[i]];
      for (j = 0; j < tracks.length; j += 1) {
        for (k = 0; k < tracks[j].clips.length; k += 1) {
          sourceClip = tracks[j].clips[k];
          clip = {};
          for (property in sourceClip) {
            if (sourceClip.hasOwnProperty(property)) {
              clip[property] = sourceClip[property];
            }
          }
          clip.trackIndex = tracks[j].index;
          result.push(clip);
        }
      }
    }
    return result;
  }

  function autoEditTrackSnapshot(snapshot, mediaType, trackIndex) {
    var tracks = snapshot && snapshot.tracks ? snapshot.tracks[mediaType] : null;
    var i;
    for (i = 0; tracks && i < tracks.length; i += 1) {
      if (tracks[i].index === trackIndex) {
        return tracks[i];
      }
    }
    return null;
  }

  function autoEditTargetFrame(target, containerName, frameName, flatName) {
    if (target && target[containerName] && target[containerName][frameName] !== undefined) {
      return Number(target[containerName][frameName]);
    }
    return Number(target && target[flatName]);
  }

  function autoEditTargetKey(target) {
    return String(target && (target.key || target.occurrenceKey) || "");
  }

  function autoEditTargetState(target) {
    return {
      key: autoEditTargetKey(target),
      mediaType: String(target && target.mediaType || "").toLowerCase(),
      trackIndex: Number(target && target.trackIndex),
      clipNodeId: String(target && target.clipNodeId || ""),
      projectItemNodeId: String(target && target.projectItemNodeId || ""),
      occurrenceDiscriminator: String(target && target.occurrenceDiscriminator || ""),
      timelineStartFrame: autoEditTargetFrame(target, "timeline", "startFrame", "timelineStartFrame"),
      timelineEndFrame: autoEditTargetFrame(target, "timeline", "endFrame", "timelineEndFrame"),
      sourceStartFrame: autoEditTargetFrame(target, "source", "startFrame", "sourceStartFrame"),
      sourceEndFrame: autoEditTargetFrame(target, "source", "endFrame", "sourceEndFrame"),
      linkGroupId: String(target && target.linkGroupId || ""),
      originalOccurrenceFingerprint: "",
      currentTrackIndex: Number(target && target.trackIndex),
      currentClipNodeId: "",
      currentTimelineStartFrame: autoEditTargetFrame(target, "timeline", "startFrame", "timelineStartFrame"),
      currentTimelineEndFrame: autoEditTargetFrame(target, "timeline", "endFrame", "timelineEndFrame"),
      currentSourceStartFrame: autoEditTargetFrame(target, "source", "startFrame", "sourceStartFrame"),
      currentSourceEndFrame: autoEditTargetFrame(target, "source", "endFrame", "sourceEndFrame"),
      completed: false
    };
  }

  function autoEditTargetMatchesSnapshot(target, clip, requireClipNodeId) {
    return !!(clip &&
      clip.mediaType === target.mediaType &&
      Number(clip.trackIndex) === target.trackIndex &&
      String(clip.projectItemNodeId || "") === target.projectItemNodeId &&
      (!requireClipNodeId || String(clip.clipNodeId || "") === target.clipNodeId) &&
      Number(clip.timelineInFrame) === target.timelineStartFrame &&
      Number(clip.timelineOutFrame) === target.timelineEndFrame &&
      Number(clip.sourceInFrame) === target.sourceStartFrame &&
      Number(clip.sourceOutFrame) === target.sourceEndFrame);
  }

  function autoEditDomTrack(sequence, mediaType, trackIndex) {
    var tracks = safeValue(function () {
      return sequence && sequence[mediaType + "Tracks"];
    }, null);
    return itemAt(tracks, trackIndex);
  }

  function autoEditDomClip(sequence, target, useCurrent) {
    var trackIndex = useCurrent ? target.currentTrackIndex : target.trackIndex;
    var nodeId = useCurrent ? target.currentClipNodeId : target.clipNodeId;
    var track = autoEditDomTrack(sequence, target.mediaType, trackIndex);
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var matches = [];
    var clip;
    var projectItem;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      projectItem = safeValue(function () { return clip && clip.projectItem; }, null);
      if (clip &&
          autoEditSnapshotNodeId(projectItem) === target.projectItemNodeId &&
          (!nodeId || autoEditSnapshotNodeId(clip) === nodeId)) {
        matches.push(clip);
      }
    }
    autoEditRequire(matches.length === 1, "transaction.preflight.identity", "AUTO_EDIT_OCCURRENCE_NOT_UNIQUE", "Strong occurrence identity did not resolve exactly once: " + target.key);
    return matches[0];
  }

  function autoEditFrameTimeMatches(seconds, frame, frameDuration) {
    return isFinite(Number(seconds)) && isFinite(Number(frame)) &&
      Math.floor(Number(frame)) === Number(frame) &&
      Math.abs(Number(seconds) - (Number(frame) * frameDuration)) <= 0.0000001;
  }

  function autoEditOperationOrder(left, right) {
    var phase = { split: 0, remove: 0, move: 1, place: 1 };
    var actionOrder = { split: 0, remove: 1, move: 0, place: 1 };
    var delta = phase[left.action] - phase[right.action];
    if (delta) {
      return delta;
    }
    if (phase[left.action] === 0) {
      delta = Number(right.sortFrame) - Number(left.sortFrame);
      if (delta) {
        return delta;
      }
    } else {
      delta = actionOrder[left.action] - actionOrder[right.action];
      if (delta) {
        return delta;
      }
      delta = Number(left.sortFrame) - Number(right.sortFrame);
      if (delta) {
        return delta;
      }
    }
    return String(left.id) < String(right.id) ? -1 : String(left.id) > String(right.id) ? 1 : 0;
  }

  function autoEditTargetMap(payload, snapshot, sequence) {
    var source = payload && payload.occurrences;
    var clips = autoEditSnapshotClips(snapshot);
    var result = {};
    var fingerprintTargets = {};
    var target;
    var state;
    var matches;
    var actual;
    var track;
    var i;
    var j;
    autoEditRequire(isArray(source), "transaction.preflight.targets", "AUTO_EDIT_TARGETS_REQUIRED", "A complete strong occurrence list is required.");
    for (i = 0; i < source.length; i += 1) {
      target = source[i];
      state = autoEditTargetState(target);
      autoEditRequire(state.key && (state.mediaType === "video" || state.mediaType === "audio") &&
        isFinite(state.trackIndex) && Math.floor(state.trackIndex) === state.trackIndex && state.trackIndex >= 0 &&
        state.clipNodeId && state.projectItemNodeId && state.occurrenceDiscriminator &&
        isFinite(state.timelineStartFrame) && isFinite(state.timelineEndFrame) &&
        isFinite(state.sourceStartFrame) && isFinite(state.sourceEndFrame) &&
        state.timelineEndFrame > state.timelineStartFrame && state.sourceEndFrame > state.sourceStartFrame,
      "transaction.preflight.targets", "AUTO_EDIT_OCCURRENCE_IDENTITY_INVALID", "Occurrence identity is incomplete or malformed.");
      autoEditRequire(!result[state.key], "transaction.preflight.targets", "AUTO_EDIT_OCCURRENCE_NOT_UNIQUE", "Occurrence key is duplicated: " + state.key);
      matches = [];
      for (j = 0; j < clips.length; j += 1) {
        if (autoEditTargetMatchesSnapshot(state, clips[j], true)) {
          matches.push(clips[j]);
        }
      }
      autoEditRequire(matches.length === 1, "transaction.preflight.identity", "AUTO_EDIT_OCCURRENCE_NOT_UNIQUE", "Strong occurrence identity did not resolve exactly once: " + state.key);
      actual = matches[0];
      track = autoEditTrackSnapshot(snapshot, state.mediaType, state.trackIndex);
      autoEditRequire(actual.identity && actual.identity.strong, "transaction.preflight.identity", "AUTO_EDIT_OCCURRENCE_IDENTITY_WEAK", "Target occurrence does not have strong TrackItem and ProjectItem identity.");
      state.originalOccurrenceFingerprint = actual.occurrenceFingerprint;
      state.linkGroupId = String(actual.linkGroupId || state.linkGroupId || "");
      state.actual = actual;
      state.domClip = autoEditDomClip(sequence, state, false);
      state.track = track;
      result[state.key] = state;
      fingerprintTargets[actual.occurrenceFingerprint] = state;
    }
    return { byKey: result, byFingerprint: fingerprintTargets };
  }

  function autoEditOperationTargets(operation, targetMap, operationIndex) {
    var keys = operation && operation.targetOccurrenceKeys;
    var targets = [];
    var seen = {};
    var key;
    var i;
    autoEditRequire(isArray(keys) && keys.length, "transaction.preflight.operation", "AUTO_EDIT_TARGETS_REQUIRED", "Operation must target at least one strong occurrence.", operation, operationIndex);
    for (i = 0; i < keys.length; i += 1) {
      key = String(keys[i] || "");
      autoEditRequire(key && targetMap.byKey[key] && !seen[key], "transaction.preflight.operation", "AUTO_EDIT_OCCURRENCE_NOT_UNIQUE", "Operation target is missing, unknown, or duplicated: " + key, operation, operationIndex);
      seen[key] = true;
      targets.push(targetMap.byKey[key]);
    }
    return targets;
  }

  function autoEditValidateSourceRanges(operation, targets, operationIndex) {
    var ranges = operation && operation.sourceRanges;
    var rangeMap = {};
    var range;
    var target;
    var i;
    autoEditRequire(isArray(ranges) && ranges.length === targets.length, "transaction.preflight.sourceRange", "AUTO_EDIT_SOURCE_RANGE_MISMATCH", "Operation source ranges must exactly cover every target occurrence.", operation, operationIndex);
    for (i = 0; i < ranges.length; i += 1) {
      range = ranges[i] || {};
      autoEditRequire(!rangeMap[String(range.occurrenceKey || "")], "transaction.preflight.sourceRange", "AUTO_EDIT_SOURCE_RANGE_MISMATCH", "Operation source range identity is duplicated.", operation, operationIndex);
      rangeMap[String(range.occurrenceKey || "")] = range;
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      range = rangeMap[target.key];
      autoEditRequire(range && Number(range.startFrame) === target.sourceStartFrame && Number(range.endFrame) === target.sourceEndFrame,
        "transaction.preflight.sourceRange", "AUTO_EDIT_SOURCE_RANGE_MISMATCH", "Operation source range changed from the analyzed occurrence.", operation, operationIndex);
    }
  }

  function autoEditValidateLinkedTargets(operation, targets, targetMap, operationIndex) {
    var selected = {};
    var linked;
    var linkedTarget;
    var i;
    var j;
    for (i = 0; i < targets.length; i += 1) {
      selected[targets[i].key] = true;
    }
    for (i = 0; i < targets.length; i += 1) {
      linked = targets[i].actual.linkedOccurrenceFingerprints || [];
      for (j = 0; j < linked.length; j += 1) {
        linkedTarget = targetMap.byFingerprint[linked[j]];
        autoEditRequire(linkedTarget && selected[linkedTarget.key], "transaction.preflight.links", "AUTO_EDIT_LINK_POLICY", "Operation would separate linked audio/video occurrences.", operation, operationIndex);
      }
    }
  }

  function autoEditValidateTargetEligibility(operation, targets, operationIndex) {
    var target;
    var i;
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      autoEditRequire(target.track && target.track.lockStateKnown && !target.track.locked,
        "transaction.preflight.track", "AUTO_EDIT_TRACK_LOCKED", "Target track is locked or its lock state is unavailable.", operation, operationIndex);
      autoEditRequire(target.actual.offline === false && target.actual.media && target.actual.media.statusKnown,
        "transaction.preflight.media", "AUTO_EDIT_MEDIA_OFFLINE", "Target media is offline or its online state cannot be verified.", operation, operationIndex);
      autoEditRequire(target.actual.structuralEligibility && target.actual.structuralEligibility.eligible &&
        !target.actual.reverse && !target.actual.timeRemapped && !target.actual.nested && !target.actual.multicam && !target.actual.merged,
      "transaction.preflight.support", "AUTO_EDIT_TARGET_UNSUPPORTED", "Target occurrence is not supported for structural mutation.", operation, operationIndex);
    }
  }

  function autoEditValidateRemoveCollision(snapshot, operation, targets, operationIndex) {
    var clips = autoEditSnapshotClips(snapshot);
    var selected = {};
    var startFrame = Number(operation.range.startFrame);
    var endFrame = Number(operation.range.endFrame);
    var clip;
    var i;
    for (i = 0; i < targets.length; i += 1) {
      selected[targets[i].originalOccurrenceFingerprint] = true;
    }
    for (i = 0; i < clips.length; i += 1) {
      clip = clips[i];
      if (startFrame < clip.timelineOutFrame && endFrame > clip.timelineInFrame && !selected[clip.occurrenceFingerprint]) {
        throw autoEditTransactionError("transaction.preflight.collision", "AUTO_EDIT_DESTINATION_COLLISION", "Removal intersects an occurrence outside its exact linked target set.", operation, operationIndex);
      }
    }
  }

  function autoEditValidateDestinationCollision(snapshot, operation, targets, destinationTracks, operationIndex) {
    var clips = autoEditSnapshotClips(snapshot);
    var selected = {};
    var target;
    var destinationTrack;
    var startFrame;
    var endFrame;
    var clip;
    var i;
    var j;
    for (i = 0; i < targets.length; i += 1) {
      selected[targets[i].originalOccurrenceFingerprint] = true;
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      destinationTrack = destinationTracks[target.key];
      startFrame = target.timelineStartFrame;
      if (operation.action === "move") {
        startFrame += Number(operation.destination.deltaFrames);
      }
      endFrame = startFrame + (target.timelineEndFrame - target.timelineStartFrame);
      autoEditRequire(startFrame >= 0 && endFrame <= snapshot.sequence.endFrame,
        "transaction.preflight.destination", "AUTO_EDIT_DESTINATION_UNAVAILABLE", "Destination range lies outside the active sequence.", operation, operationIndex);
      for (j = 0; j < clips.length; j += 1) {
        clip = clips[j];
        if (clip.mediaType === target.mediaType && Number(clip.trackIndex) === destinationTrack &&
            !selected[clip.occurrenceFingerprint] && startFrame < clip.timelineOutFrame && endFrame > clip.timelineInFrame) {
          throw autoEditTransactionError("transaction.preflight.collision", "AUTO_EDIT_DESTINATION_COLLISION", "Destination track/time range is not collision-free.", operation, operationIndex);
        }
      }
    }
  }

  function autoEditPreflightQeTrack(target) {
    var qeSequence;
    safeValue(function () {
      if (app && app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return typeof qe !== "undefined" && qe && qe.project && qe.project.getActiveSequence
        ? qe.project.getActiveSequence()
        : null;
    }, null);
    if (!qeSequence) {
      return null;
    }
    return target.mediaType === "video"
      ? safeValue(function () { return qeSequence.getVideoTrackAt(target.trackIndex); }, null)
      : safeValue(function () { return qeSequence.getAudioTrackAt(target.trackIndex); }, null);
  }

  function autoEditValidateOperation(sequence, snapshot, operation, targetMap, operationIndex) {
    var frameDuration = snapshot.sequence.frameDuration;
    var action = String(operation && operation.action || "");
    var targets;
    var sourceRanges;
    var destinationTracks = {};
    var destination;
    var mapping;
    var track;
    var clip;
    var qeTrack;
    var minimumStart = Infinity;
    var seenMappings = {};
    var i;
    var j;
    autoEditRequire(operation && typeof operation === "object" && operation.id && isFinite(Number(operation.sortFrame)),
      "transaction.preflight.operation", "AUTO_EDIT_OPERATION_INVALID", "Operation ID and deterministic sort frame are required.", operation, operationIndex);
    autoEditRequire(action === "split" || action === "remove" || action === "move" || action === "place",
      "transaction.preflight.operation", "AUTO_EDIT_UNKNOWN_OPERATION", "Unsupported automatic-edit structural operation: " + action, operation, operationIndex);
    targets = autoEditOperationTargets(operation, targetMap, operationIndex);
    autoEditValidateSourceRanges(operation, targets, operationIndex);
    autoEditValidateLinkedTargets(operation, targets, targetMap, operationIndex);
    autoEditValidateTargetEligibility(operation, targets, operationIndex);
    for (i = 0; i < targets.length; i += 1) {
      minimumStart = Math.min(minimumStart, targets[i].timelineStartFrame);
    }
    if (action === "split") {
      autoEditRequire(operation.range && autoEditFrameTimeMatches(operation.range.at, operation.range.atFrame, frameDuration),
        "transaction.preflight.range", "AUTO_EDIT_RANGE_NOT_SNAPPED", "Split point must exactly match an integer sequence frame.", operation, operationIndex);
      for (i = 0; i < targets.length; i += 1) {
        autoEditRequire(Number(operation.range.atFrame) > targets[i].timelineStartFrame && Number(operation.range.atFrame) < targets[i].timelineEndFrame,
          "transaction.preflight.range", "AUTO_EDIT_RANGE_OUTSIDE_TARGET", "Split point lies outside its exact target occurrence.", operation, operationIndex);
        qeTrack = autoEditPreflightQeTrack(targets[i]);
        autoEditRequire(qeTrack && qeTrack.razor,
          "transaction.preflight.capability", "AUTO_EDIT_RAZOR_UNSUPPORTED", "Target occurrence does not support exact targeted razor mutation.", operation, operationIndex);
      }
    } else if (action === "remove") {
      autoEditRequire(operation.range &&
        autoEditFrameTimeMatches(operation.range.start, operation.range.startFrame, frameDuration) &&
        autoEditFrameTimeMatches(operation.range.end, operation.range.endFrame, frameDuration) &&
        Number(operation.range.endFrame) > Number(operation.range.startFrame),
      "transaction.preflight.range", "AUTO_EDIT_RANGE_NOT_SNAPPED", "Removal range must exactly match increasing integer sequence frames.", operation, operationIndex);
      for (i = 0; i < targets.length; i += 1) {
        autoEditRequire(Number(operation.range.startFrame) >= targets[i].timelineStartFrame && Number(operation.range.endFrame) <= targets[i].timelineEndFrame,
          "transaction.preflight.range", "AUTO_EDIT_RANGE_OUTSIDE_TARGET", "Removal range lies outside its exact target occurrence.", operation, operationIndex);
        clip = targets[i].domClip;
        autoEditRequire(clip && clip.remove, "transaction.preflight.capability", "AUTO_EDIT_REMOVE_UNSUPPORTED", "Target occurrence does not support exact removal.", operation, operationIndex);
        qeTrack = autoEditPreflightQeTrack(targets[i]);
        autoEditRequire(qeTrack && qeTrack.razor,
          "transaction.preflight.capability", "AUTO_EDIT_RAZOR_UNSUPPORTED", "Target occurrence does not support exact targeted razor mutation.", operation, operationIndex);
      }
      autoEditValidateRemoveCollision(snapshot, operation, targets, operationIndex);
    } else if (action === "move") {
      destination = operation.destination;
      autoEditRequire(destination &&
        autoEditFrameTimeMatches(destination.timelineStart, destination.timelineStartFrame, frameDuration) &&
        isFinite(Number(destination.deltaFrames)) && Math.floor(Number(destination.deltaFrames)) === Number(destination.deltaFrames) &&
        minimumStart + Number(destination.deltaFrames) === Number(destination.timelineStartFrame),
      "transaction.preflight.destination", "AUTO_EDIT_DESTINATION_UNAVAILABLE", "Move destination is not exact frame-snapped geometry.", operation, operationIndex);
      for (i = 0; i < targets.length; i += 1) {
        autoEditRequire(targets[i].domClip && targets[i].domClip.move,
          "transaction.preflight.capability", "AUTO_EDIT_MOVE_UNSUPPORTED", "Target occurrence does not support temporal move.", operation, operationIndex);
        destinationTracks[targets[i].key] = targets[i].trackIndex;
      }
      autoEditValidateDestinationCollision(snapshot, operation, targets, destinationTracks, operationIndex);
    } else {
      destination = operation.destination;
      autoEditRequire(destination && isArray(destination.tracks) && destination.tracks.length,
        "transaction.preflight.destination", "AUTO_EDIT_DESTINATION_UNAVAILABLE", "Place operation requires destination track mappings.", operation, operationIndex);
      for (i = 0; i < destination.tracks.length; i += 1) {
        mapping = destination.tracks[i] || {};
        autoEditRequire((mapping.mediaType === "video" || mapping.mediaType === "audio") &&
          isFinite(Number(mapping.fromTrackIndex)) && isFinite(Number(mapping.toTrackIndex)) &&
          Math.floor(Number(mapping.fromTrackIndex)) === Number(mapping.fromTrackIndex) &&
          Math.floor(Number(mapping.toTrackIndex)) === Number(mapping.toTrackIndex) &&
          Number(mapping.fromTrackIndex) !== Number(mapping.toTrackIndex),
        "transaction.preflight.destination", "AUTO_EDIT_DESTINATION_UNAVAILABLE", "Place track mapping is invalid.", operation, operationIndex);
        autoEditRequire(!seenMappings[mapping.mediaType + ":" + mapping.fromTrackIndex],
          "transaction.preflight.destination", "AUTO_EDIT_DESTINATION_UNAVAILABLE", "Place track mapping is ambiguous.", operation, operationIndex);
        seenMappings[mapping.mediaType + ":" + mapping.fromTrackIndex] = true;
      }
      for (i = 0; i < targets.length; i += 1) {
        destinationTracks[targets[i].key] = targets[i].trackIndex;
        for (j = 0; j < destination.tracks.length; j += 1) {
          mapping = destination.tracks[j];
          if (mapping.mediaType === targets[i].mediaType && Number(mapping.fromTrackIndex) === targets[i].trackIndex) {
            destinationTracks[targets[i].key] = Number(mapping.toTrackIndex);
          }
        }
        autoEditRequire(destinationTracks[targets[i].key] !== targets[i].trackIndex,
          "transaction.preflight.destination", "AUTO_EDIT_DESTINATION_UNAVAILABLE", "Every place target must have one exact destination track mapping.", operation, operationIndex);
        track = autoEditTrackSnapshot(snapshot, targets[i].mediaType, destinationTracks[targets[i].key]);
        autoEditRequire(track && track.lockStateKnown && !track.locked && track.structuralEligibility && track.structuralEligibility.eligible,
          "transaction.preflight.destination", "AUTO_EDIT_DESTINATION_UNAVAILABLE", "Place destination track is unavailable or locked.", operation, operationIndex);
        autoEditRequire(autoEditDomTrack(sequence, targets[i].mediaType, destinationTracks[targets[i].key]) &&
          autoEditDomTrack(sequence, targets[i].mediaType, destinationTracks[targets[i].key]).overwriteClip,
        "transaction.preflight.capability", "AUTO_EDIT_PLACE_UNSUPPORTED", "Destination track does not support exact placement of an existing occurrence.", operation, operationIndex);
        clip = targets[i].domClip;
        autoEditRequire(clip && clip.remove && clip.projectItem && clip.projectItem.getInPoint && clip.projectItem.getOutPoint &&
          clip.projectItem.setInPoint && clip.projectItem.setOutPoint,
        "transaction.preflight.capability", "AUTO_EDIT_PLACE_UNSUPPORTED", "Existing occurrence source marks cannot be restored after placement.", operation, operationIndex);
      }
      autoEditValidateDestinationCollision(snapshot, operation, targets, destinationTracks, operationIndex);
    }
    sourceRanges = operation.sourceRanges;
    return { operation: operation, targets: targets, destinationTracks: destinationTracks, sourceRanges: sourceRanges };
  }

  function autoEditPreflight(payload, sequence, snapshot) {
    var plan = payload && payload.plan;
    var suppliedPlanHash = String(payload && payload.planHash || "");
    var computedPlanHash;
    var targetMap;
    var operations;
    var validated = [];
    var ordered;
    var seenOperationIds = {};
    var usedTargets = {};
    var details;
    var key;
    var i;
    var j;
    autoEditRequire(String(payload && payload.type || "") === "autoEditTransactionRequest" && Number(payload && payload.version) === 1,
      "transaction.preflight.request", "AUTO_EDIT_REQUEST_INVALID", "A version 1 autoEditTransactionRequest is required.");
    autoEditRequire(/^ae2-[0-9a-f]{64}$/.test(String(payload && payload.runHash || "")),
      "transaction.preflight.runHash", "AUTO_EDIT_RUN_HASH_INVALID", "A deterministic automatic-edit run hash is required.");
    autoEditRequire(plan && Number(plan.version) === 1 && String(plan.type || "") === "autoEditPlan" && isArray(plan.operations),
      "transaction.preflight.plan", "AUTO_EDIT_PLAN_INVALID", "A version 1 automatic-edit plan is required.");
    computedPlanHash = autoEditPlanHash(plan);
    autoEditRequire(suppliedPlanHash && suppliedPlanHash === String(plan.planHash || "") && suppliedPlanHash === computedPlanHash,
      "transaction.preflight.planHash", "AUTO_EDIT_PLAN_HASH_MISMATCH", "Automatic-edit plan hash does not match the exact supplied plan.");
    autoEditRequire(String(payload.sequenceKey || "") === snapshot.sequence.key,
      "transaction.preflight.sequence", "AUTO_EDIT_STALE_SEQUENCE", "Active original sequence identity changed. Refresh analysis.");
    autoEditRequire(String(payload.snapshotFingerprint || "") === snapshot.snapshotFingerprint,
      "transaction.preflight.snapshot", "AUTO_EDIT_STALE_SNAPSHOT", "Active original sequence fingerprint changed. Refresh analysis.");
    operations = plan.operations;
    autoEditRequire(operations.length > 0, "transaction.preflight.plan", "AUTO_EDIT_PLAN_EMPTY", "Automatic-edit plan has no structural operations.");
    autoEditRequire(operations.length <= AUTO_EDIT_TRANSACTION_MAX_OPERATIONS,
      "transaction.preflight.plan", "AUTO_EDIT_TOO_MANY_OPERATIONS", "Automatic-edit plan exceeds the maximum structural operation count.");
    targetMap = autoEditTargetMap(payload, snapshot, sequence);
    for (i = 0; i < operations.length; i += 1) {
      autoEditRequire(!seenOperationIds[String(operations[i] && operations[i].id || "")],
        "transaction.preflight.operation", "AUTO_EDIT_OPERATION_INVALID", "Operation ID is missing or duplicated.", operations[i], i);
      seenOperationIds[String(operations[i].id)] = true;
      details = autoEditValidateOperation(sequence, snapshot, operations[i], targetMap, i);
      for (j = 0; j < details.targets.length; j += 1) {
        key = details.targets[j].key;
        autoEditRequire(!usedTargets[key], "transaction.preflight.operation", "AUTO_EDIT_TARGET_REUSED", "One occurrence cannot be targeted by multiple structural operations in one host transaction.", operations[i], i);
        usedTargets[key] = true;
      }
      validated.push(details);
    }
    ordered = validated.slice(0);
    ordered.sort(function (left, right) {
      return autoEditOperationOrder(left.operation, right.operation);
    });
    return {
      plan: plan,
      planHash: computedPlanHash,
      targetMap: targetMap,
      operations: ordered
    };
  }

  function autoEditUniqueWorkName(project, transactionId) {
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var base = "TF Auto Edit Work " + transactionId;
    var name = base;
    var count = collectionCount(sequences);
    var candidate;
    var suffix = 1;
    var collision = true;
    var i;
    while (collision) {
      collision = false;
      for (i = 0; i < count; i += 1) {
        candidate = itemAt(sequences, i);
        if (candidate && safeValue(function () { return String(candidate.name || ""); }, "") === name) {
          collision = true;
          suffix += 1;
          name = base + "-" + suffix;
          break;
        }
      }
    }
    return name;
  }

  function autoEditCloneSequence(transaction) {
    var project = activeProject();
    var original = transaction.originalSequence;
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var before = {};
    var newSequences = [];
    var cloneResult;
    var candidate;
    var identity;
    var count;
    var name;
    var cloneResultKnown = false;
    var i;
    autoEditRequire(project && original && original.clone, "transaction.clone", "AUTO_EDIT_CLONE_UNSUPPORTED", "Premiere Pro cannot clone the active original sequence.", null, -1, transaction);
    count = collectionCount(sequences);
    for (i = 0; i < count; i += 1) {
      candidate = itemAt(sequences, i);
      identity = candidate ? autoEditIdentityRecord(candidate) : null;
      if (identity && identity.sequenceKey) {
        before[identity.sequenceKey] = true;
      }
    }
    cloneResult = original.clone();
    sequences = safeValue(function () { return project.sequences; }, null);
    count = collectionCount(sequences);
    for (i = 0; i < count; i += 1) {
      candidate = itemAt(sequences, i);
      identity = candidate ? autoEditIdentityRecord(candidate) : null;
      if (identity && identity.sequenceKey && !before[identity.sequenceKey]) {
        newSequences.push(candidate);
      }
    }
    for (i = 0; i < newSequences.length; i += 1) {
      if (newSequences[i] === cloneResult) {
        cloneResultKnown = true;
        break;
      }
    }
    if (cloneResult && typeof cloneResult === "object" &&
        !autoEditIdentityMatches(cloneResult, transaction.originalIdentity) && !cloneResultKnown) {
      newSequences.push(cloneResult);
    }
    autoEditRequire(newSequences.length === 1, "transaction.clone", "AUTO_EDIT_CLONE_IDENTITY_AMBIGUOUS", "Premiere Pro did not expose exactly one new staging sequence identity.", null, -1, transaction);
    candidate = newSequences[0];
    name = autoEditUniqueWorkName(project, transaction.transactionId);
    candidate.name = name;
    autoEditRequire(String(candidate.name || "") === name, "transaction.clone", "AUTO_EDIT_CLONE_RENAME_FAILED", "Premiere Pro could not assign the unique automatic-edit work sequence name.", null, -1, transaction);
    autoEditOpenSequence(candidate);
    transaction.stagingSequence = candidate;
    transaction.stagingIdentity = autoEditIdentityRecord(candidate);
    autoEditRequire(transaction.stagingIdentity.sequenceKey !== transaction.originalIdentity.sequenceKey,
      "transaction.clone", "AUTO_EDIT_CLONE_IDENTITY_AMBIGUOUS", "Staging sequence identity must be distinct from the original.", null, -1, transaction);
    return candidate;
  }

  function autoEditMapTargetsToStaging(transaction, stagingSnapshot) {
    var clips = autoEditSnapshotClips(stagingSnapshot);
    var target;
    var matches;
    var key;
    var i;
    for (key in transaction.targetMap.byKey) {
      if (!transaction.targetMap.byKey.hasOwnProperty(key)) {
        continue;
      }
      target = transaction.targetMap.byKey[key];
      matches = [];
      for (i = 0; i < clips.length; i += 1) {
        if (autoEditTargetMatchesSnapshot(target, clips[i], false)) {
          matches.push(clips[i]);
        }
      }
      autoEditRequire(matches.length === 1 && matches[0].identity && matches[0].identity.strong,
        "transaction.clone.identity", "AUTO_EDIT_CLONE_OCCURRENCE_MISMATCH", "Strong occurrence identity did not map exactly once into the staging clone: " + key, null, -1, transaction);
      target.currentTrackIndex = matches[0].trackIndex;
      target.currentClipNodeId = matches[0].clipNodeId;
      target.currentTimelineStartFrame = matches[0].timelineInFrame;
      target.currentTimelineEndFrame = matches[0].timelineOutFrame;
      target.currentSourceStartFrame = matches[0].sourceInFrame;
      target.currentSourceEndFrame = matches[0].sourceOutFrame;
    }
  }

  function beginAutoEditTransaction(payload) {
    var project = activeProject();
    var original = activeSequence(project);
    var originalSnapshot;
    var preflight;
    var transactionId;
    var transaction;
    var staging;
    var stagingSnapshot;
    var originalAfterClone;
    var orderedOperationIds = [];
    var i;
    autoEditRequire(project && original, "transaction.preflight.sequence", "AUTO_EDIT_NO_ACTIVE_SEQUENCE", "An active original sequence is required.");
    originalSnapshot = buildAutoEditSnapshot({});
    preflight = autoEditPreflight(payload || {}, original, originalSnapshot);
    autoEditTransactionCounter += 1;
    transactionId = "auto-edit-" + new Date().getTime() + "-" + autoEditTransactionCounter;
    transaction = {
      transactionId: transactionId,
      transactionHash: "",
      runHash: String(payload.runHash),
      planHash: preflight.planHash,
      originalSequence: original,
      originalIdentity: autoEditIdentityRecord(original),
      originalSequenceName: String(original.name || ""),
      originalFingerprint: originalSnapshot.snapshotFingerprint,
      originalSnapshot: originalSnapshot,
      originalCaptionFingerprint: autoEditCaptionStructureFingerprint(original),
      stagingSequence: null,
      stagingIdentity: null,
      stagingFingerprint: "",
      targetMap: preflight.targetMap,
      operations: preflight.operations,
      appliedCount: 0,
      appliedOperationIds: [],
      postconditions: [],
      resolutionTrace: [],
      state: "",
      stateTransitions: []
    };
    autoEditTransactions[transactionId] = transaction;
    autoEditStateTransition(transaction, "preflight");
    try {
      staging = autoEditCloneSequence(transaction);
      autoEditStateTransition(transaction, "staging");
      stagingSnapshot = buildAutoEditSnapshot({});
      autoEditRequire(autoEditCaptionStructureFingerprint(staging) === transaction.originalCaptionFingerprint,
        "transaction.clone.captions", "AUTO_EDIT_PROTECTED_CAPTION_CHANGED", "Cloned work sequence did not preserve protected caption structure.", null, -1, transaction);
      autoEditMapTargetsToStaging(transaction, stagingSnapshot);
      originalAfterClone = autoEditSnapshotForSequence(original, staging);
      autoEditRequire(originalAfterClone.snapshotFingerprint === transaction.originalFingerprint && String(original.name || "") === transaction.originalSequenceName,
        "transaction.clone.original", "AUTO_EDIT_ORIGINAL_CHANGED", "Original sequence changed while creating the staging clone.", null, -1, transaction);
      transaction.stagingFingerprint = stagingSnapshot.snapshotFingerprint;
      transaction.transactionHash = autoEditStableHash({
        transactionId: transactionId,
        runHash: transaction.runHash,
        planHash: transaction.planHash,
        originalIdentity: transaction.originalIdentity,
        stagingIdentity: transaction.stagingIdentity,
        originalFingerprint: transaction.originalFingerprint,
        stagingFingerprint: transaction.stagingFingerprint
      });
      autoEditStateTransition(transaction, "ready");
    } catch (error) {
      if (!error.autoEditTransaction) {
        error.autoEditTransaction = transaction;
      }
      throw error;
    }
    for (i = 0; i < transaction.operations.length; i += 1) {
      orderedOperationIds.push(String(transaction.operations[i].operation.id));
    }
    return {
      type: "autoEditTransaction",
      schemaVersion: 1,
      state: transaction.state,
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash,
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      originalIdentity: transaction.originalIdentity,
      stagingIdentity: transaction.stagingIdentity,
      originalFingerprint: transaction.originalFingerprint,
      stagingFingerprint: transaction.stagingFingerprint,
      orderedOperationIds: orderedOperationIds,
      totalOperations: transaction.operations.length,
      appliedCount: 0,
      maximumBatchSize: AUTO_EDIT_TRANSACTION_MAX_BATCH,
      processingOrder: "split-remove-back-to-front-then-move-place",
      rollbackMode: "delete-exact-staging-sequence",
      nextAction: "apply-batch",
      stateTransitions: autoEditStateTransitions(transaction)
    };
  }

  function autoEditTransactionForPayload(payload) {
    var transactionId = String(payload && payload.transactionId || "");
    var transaction = transactionId ? autoEditTransactions[transactionId] : null;
    autoEditRequire(transaction, "transaction.request", "AUTO_EDIT_TRANSACTION_NOT_FOUND", "Automatic-edit transaction was not found: " + transactionId);
    autoEditRequire(String(payload && payload.transactionHash || "") === transaction.transactionHash,
      "transaction.request", "AUTO_EDIT_TRANSACTION_HASH_MISMATCH", "Automatic-edit transaction hash does not match the active transaction.", null, -1, transaction);
    return transaction;
  }

  function autoEditOriginalStatus(transaction, restoreSequence) {
    var project = activeProject();
    var original = autoEditSequenceByIdentity(project, transaction.originalIdentity);
    var snapshot;
    var captionFingerprint = "";
    autoEditRequire(original, "transaction.verify.original", "AUTO_EDIT_ORIGINAL_MISSING", "Exact original sequence identity disappeared during automatic editing.", null, -1, transaction);
    snapshot = autoEditSnapshotForSequence(original, restoreSequence);
    captionFingerprint = autoEditCaptionStructureFingerprint(original);
    return {
      sequence: original,
      snapshot: snapshot,
      fingerprint: snapshot.snapshotFingerprint,
      name: String(original.name || ""),
      unchanged: snapshot.snapshotFingerprint === transaction.originalFingerprint,
      nameUnchanged: String(original.name || "") === transaction.originalSequenceName,
      captionFingerprint: captionFingerprint,
      captionUnchanged: captionFingerprint === transaction.originalCaptionFingerprint
    };
  }

  function autoEditStagingSequence(transaction) {
    var staging = autoEditSequenceByIdentity(activeProject(), transaction.stagingIdentity);
    autoEditRequire(staging, "transaction.staging", "AUTO_EDIT_STAGING_MISSING", "Exact automatic-edit staging sequence identity disappeared.", null, -1, transaction);
    return staging;
  }

  function autoEditAssertActiveStaging(transaction) {
    var staging = autoEditStagingSequence(transaction);
    autoEditRequire(autoEditIdentityMatches(activeSequence(activeProject()), transaction.stagingIdentity),
      "transaction.staging", "AUTO_EDIT_STAGING_NOT_ACTIVE", "The exact automatic-edit staging sequence is no longer active.", null, -1, transaction);
    return staging;
  }

  function autoEditClipGeometry(clip, frameDuration) {
    return {
      clipNodeId: autoEditSnapshotNodeId(clip),
      projectItemNodeId: autoEditSnapshotNodeId(safeValue(function () { return clip && clip.projectItem; }, null)),
      timelineStartFrame: autoEditSnapshotFrame(timeSeconds(safeValue(function () { return clip.start; }, null), NaN), frameDuration),
      timelineEndFrame: autoEditSnapshotFrame(timeSeconds(safeValue(function () { return clip.end; }, null), NaN), frameDuration),
      sourceStartFrame: autoEditSnapshotFrame(timeSeconds(safeValue(function () { return clip.inPoint; }, null), NaN), frameDuration),
      sourceEndFrame: autoEditSnapshotFrame(timeSeconds(safeValue(function () { return clip.outPoint; }, null), NaN), frameDuration)
    };
  }

  function autoEditRecordResolution(transaction, operation, operationIndex, target, purpose, geometry) {
    transaction.resolutionTrace.push({
      operationId: String(operation.id || ""),
      operationIndex: operationIndex,
      targetKey: target.key,
      purpose: purpose,
      mediaType: target.mediaType,
      trackIndex: target.currentTrackIndex,
      clipNodeId: geometry.clipNodeId,
      projectItemNodeId: geometry.projectItemNodeId,
      timelineStartFrame: geometry.timelineStartFrame,
      timelineEndFrame: geometry.timelineEndFrame,
      sourceStartFrame: geometry.sourceStartFrame,
      sourceEndFrame: geometry.sourceEndFrame
    });
  }

  function autoEditResolveExactOccurrence(transaction, operation, operationIndex, target, purpose) {
    var staging = autoEditAssertActiveStaging(transaction);
    var frameDuration = transaction.originalSnapshot.sequence.frameDuration;
    var track = autoEditDomTrack(staging, target.mediaType, target.currentTrackIndex);
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var matches = [];
    var clip;
    var geometry;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      geometry = autoEditClipGeometry(clip, frameDuration);
      if (geometry.clipNodeId && geometry.projectItemNodeId === target.projectItemNodeId &&
          geometry.clipNodeId === target.currentClipNodeId &&
          geometry.timelineStartFrame === target.currentTimelineStartFrame &&
          geometry.timelineEndFrame === target.currentTimelineEndFrame &&
          geometry.sourceStartFrame === target.currentSourceStartFrame &&
          geometry.sourceEndFrame === target.currentSourceEndFrame) {
        matches.push({ clip: clip, geometry: geometry });
      }
    }
    autoEditRequire(matches.length === 1, "transaction.apply.resolve", "AUTO_EDIT_OCCURRENCE_STALE", "Strong staging occurrence identity did not resolve exactly once immediately before mutation.", operation, operationIndex, transaction);
    autoEditRecordResolution(transaction, operation, operationIndex, target, purpose, matches[0].geometry);
    return matches[0];
  }

  function autoEditResolveCoveringOccurrence(transaction, operation, operationIndex, target, frame, purpose) {
    var staging = autoEditAssertActiveStaging(transaction);
    var frameDuration = transaction.originalSnapshot.sequence.frameDuration;
    var track = autoEditDomTrack(staging, target.mediaType, target.currentTrackIndex);
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var matches = [];
    var clip;
    var geometry;
    var sourceScale;
    var expectedSourceFrame;
    var actualSourceFrame;
    var i;
    sourceScale = (target.currentSourceEndFrame - target.currentSourceStartFrame) /
      (target.currentTimelineEndFrame - target.currentTimelineStartFrame);
    expectedSourceFrame = target.currentSourceStartFrame + ((frame - target.currentTimelineStartFrame) * sourceScale);
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      geometry = autoEditClipGeometry(clip, frameDuration);
      if (geometry.clipNodeId && geometry.projectItemNodeId === target.projectItemNodeId &&
          frame > geometry.timelineStartFrame && frame < geometry.timelineEndFrame) {
        actualSourceFrame = geometry.sourceStartFrame + ((frame - geometry.timelineStartFrame) *
          ((geometry.sourceEndFrame - geometry.sourceStartFrame) / (geometry.timelineEndFrame - geometry.timelineStartFrame)));
        if (Math.abs(actualSourceFrame - expectedSourceFrame) <= 0.01) {
          matches.push({ clip: clip, geometry: geometry });
        }
      }
    }
    autoEditRequire(matches.length === 1, "transaction.apply.resolve", "AUTO_EDIT_OCCURRENCE_STALE", "Strong staging occurrence identity did not resolve exactly once at the requested frame immediately before mutation.", operation, operationIndex, transaction);
    autoEditRecordResolution(transaction, operation, operationIndex, target, purpose, matches[0].geometry);
    return matches[0];
  }

  function autoEditBoundaryExists(transaction, target, frame) {
    var staging = autoEditAssertActiveStaging(transaction);
    var frameDuration = transaction.originalSnapshot.sequence.frameDuration;
    var track = autoEditDomTrack(staging, target.mediaType, target.currentTrackIndex);
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var hasEnd = false;
    var hasStart = false;
    var geometry;
    var i;
    for (i = 0; i < count; i += 1) {
      geometry = autoEditClipGeometry(itemAt(clips, i), frameDuration);
      if (geometry.projectItemNodeId !== target.projectItemNodeId) {
        continue;
      }
      if (geometry.timelineEndFrame === frame) {
        hasEnd = true;
      }
      if (geometry.timelineStartFrame === frame) {
        hasStart = true;
      }
    }
    return hasEnd && hasStart;
  }

  function autoEditRazorTarget(transaction, operation, operationIndex, target, frame, purpose) {
    var resolved;
    var qeSequence;
    var qeTrack;
    var timecode;
    if (frame === target.currentTimelineStartFrame || frame === target.currentTimelineEndFrame || autoEditBoundaryExists(transaction, target, frame)) {
      return false;
    }
    resolved = autoEditResolveCoveringOccurrence(transaction, operation, operationIndex, target, frame, purpose);
    autoEditRequire(resolved && resolved.clip, "transaction.apply.resolve", "AUTO_EDIT_OCCURRENCE_STALE", "Target occurrence could not be resolved before razor mutation.", operation, operationIndex, transaction);
    safeValue(function () {
      if (app && app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    autoEditRequire(qeSequence, "transaction.apply.razor", "AUTO_EDIT_RAZOR_UNSUPPORTED", "Premiere QE targeted razor sequence is unavailable.", operation, operationIndex, transaction);
    qeTrack = target.mediaType === "video"
      ? safeValue(function () { return qeSequence.getVideoTrackAt(target.currentTrackIndex); }, null)
      : safeValue(function () { return qeSequence.getAudioTrackAt(target.currentTrackIndex); }, null);
    autoEditRequire(qeTrack && qeTrack.razor, "transaction.apply.razor", "AUTO_EDIT_RAZOR_UNSUPPORTED", "Premiere QE targeted razor track is unavailable.", operation, operationIndex, transaction);
    timecode = qeRazorTimecode(transaction.stagingSequence, frame * transaction.originalSnapshot.sequence.frameDuration);
    autoEditRequire(razorTrack(qeTrack, timecode), "transaction.apply.razor", "AUTO_EDIT_RAZOR_FAILED", "Targeted razor did not create one exact staging boundary.", operation, operationIndex, transaction);
    autoEditRequire(autoEditBoundaryExists(transaction, target, frame), "transaction.apply.razor", "AUTO_EDIT_RAZOR_DOM_STALE", "Targeted razor boundary is not visible in the public staging DOM.", operation, operationIndex, transaction);
    return true;
  }

  function autoEditSourceFrameAt(target, timelineFrame) {
    var scale = (target.currentSourceEndFrame - target.currentSourceStartFrame) /
      (target.currentTimelineEndFrame - target.currentTimelineStartFrame);
    return Math.round(target.currentSourceStartFrame + ((timelineFrame - target.currentTimelineStartFrame) * scale));
  }

  function autoEditResolveRangeOccurrence(transaction, operation, operationIndex, target, startFrame, endFrame, purpose) {
    var staging = autoEditAssertActiveStaging(transaction);
    var frameDuration = transaction.originalSnapshot.sequence.frameDuration;
    var track = autoEditDomTrack(staging, target.mediaType, target.currentTrackIndex);
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var sourceStartFrame = autoEditSourceFrameAt(target, startFrame);
    var sourceEndFrame = autoEditSourceFrameAt(target, endFrame);
    var matches = [];
    var clip;
    var geometry;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      geometry = autoEditClipGeometry(clip, frameDuration);
      if (geometry.clipNodeId && geometry.projectItemNodeId === target.projectItemNodeId &&
          geometry.timelineStartFrame === startFrame && geometry.timelineEndFrame === endFrame &&
          geometry.sourceStartFrame === sourceStartFrame && geometry.sourceEndFrame === sourceEndFrame) {
        matches.push({ clip: clip, geometry: geometry });
      }
    }
    autoEditRequire(matches.length === 1, "transaction.apply.resolve", "AUTO_EDIT_OCCURRENCE_STALE", "Exact split range occurrence did not resolve once immediately before removal.", operation, operationIndex, transaction);
    autoEditRecordResolution(transaction, operation, operationIndex, target, purpose, matches[0].geometry);
    return matches[0];
  }

  function autoEditApplySplit(transaction, details, operationIndex) {
    var operation = details.operation;
    var frame = Number(operation.range.atFrame);
    var i;
    for (i = 0; i < details.targets.length; i += 1) {
      autoEditRazorTarget(transaction, operation, operationIndex, details.targets[i], frame, "split");
      details.targets[i].completed = true;
    }
  }

  function autoEditApplyRemove(transaction, details, operationIndex) {
    var operation = details.operation;
    var startFrame = Number(operation.range.startFrame);
    var endFrame = Number(operation.range.endFrame);
    var target;
    var resolved;
    var i;
    for (i = 0; i < details.targets.length; i += 1) {
      target = details.targets[i];
      autoEditRazorTarget(transaction, operation, operationIndex, target, endFrame, "remove-end");
      autoEditRazorTarget(transaction, operation, operationIndex, target, startFrame, "remove-start");
      resolved = autoEditResolveRangeOccurrence(transaction, operation, operationIndex, target, startFrame, endFrame, "remove-range");
      autoEditRequire(resolved.clip && resolved.clip.remove, "transaction.apply.remove", "AUTO_EDIT_REMOVE_UNSUPPORTED", "Resolved range occurrence cannot be removed.", operation, operationIndex, transaction);
      resolved.clip.remove(1, 1);
      target.completed = true;
    }
  }

  function autoEditApplyMove(transaction, details, operationIndex) {
    var operation = details.operation;
    var deltaFrames = Number(operation.destination.deltaFrames);
    var delta = deltaFrames * transaction.originalSnapshot.sequence.frameDuration;
    var target;
    var resolved;
    var i;
    for (i = 0; i < details.targets.length; i += 1) {
      target = details.targets[i];
      resolved = autoEditResolveExactOccurrence(transaction, operation, operationIndex, target, "move");
      autoEditRequire(resolved.clip && resolved.clip.move, "transaction.apply.move", "AUTO_EDIT_MOVE_UNSUPPORTED", "Resolved occurrence cannot be moved.", operation, operationIndex, transaction);
      resolved.clip.move(makeTime(delta));
      target.currentTimelineStartFrame += deltaFrames;
      target.currentTimelineEndFrame += deltaFrames;
      target.completed = true;
    }
  }

  function autoEditFindPlacedOccurrence(transaction, operation, operationIndex, target, destinationTrackIndex) {
    var staging = autoEditAssertActiveStaging(transaction);
    var frameDuration = transaction.originalSnapshot.sequence.frameDuration;
    var track = autoEditDomTrack(staging, target.mediaType, destinationTrackIndex);
    var clips = safeValue(function () { return track && track.clips; }, null);
    var count = collectionCount(clips);
    var matches = [];
    var clip;
    var geometry;
    var i;
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      geometry = autoEditClipGeometry(clip, frameDuration);
      if (geometry.clipNodeId && geometry.projectItemNodeId === target.projectItemNodeId &&
          geometry.timelineStartFrame === target.currentTimelineStartFrame &&
          geometry.timelineEndFrame === target.currentTimelineEndFrame &&
          geometry.sourceStartFrame === target.currentSourceStartFrame &&
          geometry.sourceEndFrame === target.currentSourceEndFrame) {
        matches.push({ clip: clip, geometry: geometry });
      }
    }
    autoEditRequire(matches.length === 1, "transaction.apply.place", "AUTO_EDIT_PLACE_POSTCONDITION_FAILED", "Placed occurrence did not resolve exactly once with exact source/timeline geometry.", operation, operationIndex, transaction);
    return matches[0];
  }

  function autoEditApplyPlace(transaction, details, operationIndex) {
    var operation = details.operation;
    var frameDuration = transaction.originalSnapshot.sequence.frameDuration;
    var target;
    var sourceResolved;
    var sourceClip;
    var projectItem;
    var destinationTrackIndex;
    var destinationTrack;
    var originalIn;
    var originalOut;
    var placementError;
    var placed;
    var removeResolved;
    var i;
    for (i = 0; i < details.targets.length; i += 1) {
      target = details.targets[i];
      destinationTrackIndex = details.destinationTracks[target.key];
      sourceResolved = autoEditResolveExactOccurrence(transaction, operation, operationIndex, target, "place-source");
      sourceClip = sourceResolved.clip;
      projectItem = sourceClip.projectItem;
      destinationTrack = autoEditDomTrack(transaction.stagingSequence, target.mediaType, destinationTrackIndex);
      originalIn = timeSeconds(projectItem.getInPoint(), NaN);
      originalOut = timeSeconds(projectItem.getOutPoint(), NaN);
      autoEditRequire(isFinite(originalIn) && isFinite(originalOut) && originalOut >= originalIn,
        "transaction.apply.place", "AUTO_EDIT_PLACE_UNSUPPORTED", "Existing ProjectItem source marks cannot be read for exact restoration.", operation, operationIndex, transaction);
      placementError = null;
      try {
        projectItem.setInPoint(target.currentSourceStartFrame * frameDuration, 4);
        projectItem.setOutPoint(target.currentSourceEndFrame * frameDuration, 4);
        destinationTrack.overwriteClip(projectItem, target.currentTimelineStartFrame * frameDuration);
      } catch (error) {
        placementError = error;
      }
      try {
        projectItem.setInPoint(originalIn, 4);
        projectItem.setOutPoint(originalOut, 4);
      } catch (restoreError) {
        if (!placementError) {
          placementError = restoreError;
        }
      }
      if (placementError) {
        throw placementError;
      }
      autoEditRequire(Math.abs(timeSeconds(projectItem.getInPoint(), NaN) - originalIn) <= 0.0000001 &&
        Math.abs(timeSeconds(projectItem.getOutPoint(), NaN) - originalOut) <= 0.0000001,
      "transaction.apply.place", "AUTO_EDIT_PLACE_SOURCE_RESTORE_FAILED", "Existing ProjectItem source marks were not restored after placement.", operation, operationIndex, transaction);
      placed = autoEditFindPlacedOccurrence(transaction, operation, operationIndex, target, destinationTrackIndex);
      removeResolved = autoEditResolveExactOccurrence(transaction, operation, operationIndex, target, "place-remove-source");
      target.removedStagingClipNodeId = removeResolved.geometry.clipNodeId;
      removeResolved.clip.remove(0, 1);
      target.currentTrackIndex = destinationTrackIndex;
      target.currentClipNodeId = placed.geometry.clipNodeId;
      target.completed = true;
    }
    autoEditRelinkPlacedTargets(transaction, details, operationIndex);
  }

  function autoEditRelinkPlacedTargets(transaction, details, operationIndex) {
    var operation = details.operation;
    var selected = [];
    var resolved;
    var i;
    if (!transaction.stagingSequence.linkSelection) {
      throw autoEditTransactionError("transaction.apply.place", "AUTO_EDIT_LINK_UNSUPPORTED", "Staging sequence cannot preserve linked audio/video placement.", operation, operationIndex, transaction);
    }
    for (i = 0; i < details.targets.length; i += 1) {
      resolved = autoEditResolveExactOccurrence(transaction, operation, operationIndex, details.targets[i], "place-relink");
      autoEditRequire(resolved.clip.setSelected, "transaction.apply.place", "AUTO_EDIT_LINK_UNSUPPORTED", "Placed occurrence cannot be selected for relinking.", operation, operationIndex, transaction);
      resolved.clip.setSelected(1, 0);
      selected.push(resolved.clip);
    }
    try {
      transaction.stagingSequence.linkSelection();
    } finally {
      for (i = 0; i < selected.length; i += 1) {
        selected[i].setSelected(0, 0);
      }
    }
  }

  function autoEditRefreshLiveTargets(transaction, snapshot) {
    var clips = autoEditSnapshotClips(snapshot);
    var target;
    var matches;
    var key;
    var i;
    for (key in transaction.targetMap.byKey) {
      if (!transaction.targetMap.byKey.hasOwnProperty(key)) {
        continue;
      }
      target = transaction.targetMap.byKey[key];
      if (target.completed) {
        continue;
      }
      matches = [];
      for (i = 0; i < clips.length; i += 1) {
        if (String(clips[i].clipNodeId || "") === target.currentClipNodeId &&
            String(clips[i].projectItemNodeId || "") === target.projectItemNodeId &&
            clips[i].mediaType === target.mediaType) {
          matches.push(clips[i]);
        }
      }
      autoEditRequire(matches.length === 1, "transaction.apply.refresh", "AUTO_EDIT_OCCURRENCE_STALE", "Unapplied strong occurrence could not be refreshed after the atomic operation.", null, -1, transaction);
      target.currentTrackIndex = matches[0].trackIndex;
      target.currentTimelineStartFrame = matches[0].timelineInFrame;
      target.currentTimelineEndFrame = matches[0].timelineOutFrame;
      target.currentSourceStartFrame = matches[0].sourceInFrame;
      target.currentSourceEndFrame = matches[0].sourceOutFrame;
    }
  }

  function autoEditLinkedPostcondition(transaction, details, snapshot, operationIndex) {
    var operation = details.operation;
    var clips = autoEditSnapshotClips(snapshot);
    var groups = {};
    var group;
    var target;
    var signatures;
    var clip;
    var key;
    var mediaType;
    var i;
    var j;
    for (i = 0; i < details.targets.length; i += 1) {
      target = details.targets[i];
      key = target.linkGroupId || target.key;
      if (!groups[key]) {
        groups[key] = { video: [], audio: [], media: {} };
      }
      groups[key].media[target.mediaType] = true;
      for (j = 0; j < clips.length; j += 1) {
        clip = clips[j];
        if (clip.mediaType === target.mediaType && clip.projectItemNodeId === target.projectItemNodeId &&
            clip.sourceOutFrame > target.sourceStartFrame && clip.sourceInFrame < target.sourceEndFrame) {
          groups[key][target.mediaType].push([
            clip.timelineInFrame,
            clip.timelineOutFrame,
            clip.sourceInFrame,
            clip.sourceOutFrame
          ]);
        }
      }
    }
    for (key in groups) {
      if (!groups.hasOwnProperty(key)) {
        continue;
      }
      group = groups[key];
      if (group.media.video && group.media.audio) {
        group.video.sort();
        group.audio.sort();
        autoEditRequire(stringify(group.video) === stringify(group.audio),
          "transaction.apply.postcondition", "AUTO_EDIT_LINK_POSTCONDITION_FAILED", "Linked audio/video source and timeline ranges diverged after the operation.", operation, operationIndex, transaction);
      }
    }
    signatures = [];
    for (i = 0; i < details.targets.length; i += 1) {
      target = details.targets[i];
      mediaType = target.mediaType;
      signatures.push({ targetKey: target.key, mediaType: mediaType, linked: !!target.linkGroupId });
    }
    return signatures;
  }

  function autoEditExactOperationPostcondition(transaction, details, snapshot, operationIndex) {
    var operation = details.operation;
    var clips = autoEditSnapshotClips(snapshot);
    var target;
    var clip;
    var startFrame;
    var endFrame;
    var sourceStartFrame;
    var sourceEndFrame;
    var exact = [];
    var hasLeft;
    var hasRight;
    var crossing;
    var matches;
    var oldNodePresent;
    var i;
    var j;
    for (i = 0; i < details.targets.length; i += 1) {
      target = details.targets[i];
      if (operation.action === "split") {
        startFrame = Number(operation.range.atFrame);
        sourceStartFrame = autoEditSourceFrameAt(target, startFrame);
        hasLeft = false;
        hasRight = false;
        crossing = false;
        for (j = 0; j < clips.length; j += 1) {
          clip = clips[j];
          if (clip.mediaType !== target.mediaType || clip.trackIndex !== target.currentTrackIndex ||
              clip.projectItemNodeId !== target.projectItemNodeId) {
            continue;
          }
          if (clip.timelineOutFrame === startFrame && clip.sourceOutFrame === sourceStartFrame) {
            hasLeft = true;
          }
          if (clip.timelineInFrame === startFrame && clip.sourceInFrame === sourceStartFrame) {
            hasRight = true;
          }
          if (clip.timelineInFrame < startFrame && clip.timelineOutFrame > startFrame) {
            crossing = true;
          }
        }
        autoEditRequire(hasLeft && hasRight && !crossing,
          "transaction.apply.postcondition", "AUTO_EDIT_SPLIT_POSTCONDITION_FAILED", "Split did not produce exact source/timeline boundaries.", operation, operationIndex, transaction);
        exact.push({ targetKey: target.key, boundaryFrame: startFrame, sourceBoundaryFrame: sourceStartFrame });
      } else if (operation.action === "remove") {
        startFrame = Number(operation.range.startFrame);
        endFrame = Number(operation.range.endFrame);
        sourceStartFrame = autoEditSourceFrameAt(target, startFrame);
        sourceEndFrame = autoEditSourceFrameAt(target, endFrame);
        matches = 0;
        for (j = 0; j < clips.length; j += 1) {
          clip = clips[j];
          if (clip.mediaType === target.mediaType && clip.trackIndex === target.currentTrackIndex &&
              clip.projectItemNodeId === target.projectItemNodeId &&
              clip.timelineOutFrame > target.currentTimelineStartFrame &&
              clip.timelineInFrame < target.currentTimelineEndFrame - (endFrame - startFrame) &&
              clip.sourceInFrame < sourceEndFrame && clip.sourceOutFrame > sourceStartFrame) {
            matches += 1;
          }
        }
        autoEditRequire(matches === 0,
          "transaction.apply.postcondition", "AUTO_EDIT_REMOVE_POSTCONDITION_FAILED", "Removed source range still exists in the staging sequence.", operation, operationIndex, transaction);
        exact.push({ targetKey: target.key, removedSourceStartFrame: sourceStartFrame, removedSourceEndFrame: sourceEndFrame });
      } else {
        matches = 0;
        oldNodePresent = false;
        for (j = 0; j < clips.length; j += 1) {
          clip = clips[j];
          if (target.removedStagingClipNodeId && clip.clipNodeId === target.removedStagingClipNodeId) {
            oldNodePresent = true;
          }
          if (clip.mediaType === target.mediaType && clip.trackIndex === target.currentTrackIndex &&
              clip.clipNodeId === target.currentClipNodeId && clip.projectItemNodeId === target.projectItemNodeId &&
              clip.timelineInFrame === target.currentTimelineStartFrame && clip.timelineOutFrame === target.currentTimelineEndFrame &&
              clip.sourceInFrame === target.currentSourceStartFrame && clip.sourceOutFrame === target.currentSourceEndFrame) {
            matches += 1;
          }
        }
        autoEditRequire(matches === 1 && !oldNodePresent,
          "transaction.apply.postcondition",
          operation.action === "move" ? "AUTO_EDIT_MOVE_POSTCONDITION_FAILED" : "AUTO_EDIT_PLACE_POSTCONDITION_FAILED",
          "Existing occurrence did not reach exactly one collision-free source/timeline destination.", operation, operationIndex, transaction);
        exact.push({
          targetKey: target.key,
          mediaType: target.mediaType,
          trackIndex: target.currentTrackIndex,
          timelineStartFrame: target.currentTimelineStartFrame,
          timelineEndFrame: target.currentTimelineEndFrame,
          sourceStartFrame: target.currentSourceStartFrame,
          sourceEndFrame: target.currentSourceEndFrame
        });
      }
    }
    return exact;
  }

  function autoEditApplyOperation(transaction, details, operationIndex) {
    var action = details.operation.action;
    if (action === "split") {
      autoEditApplySplit(transaction, details, operationIndex);
      return;
    }
    if (action === "remove") {
      autoEditApplyRemove(transaction, details, operationIndex);
      return;
    }
    if (action === "move") {
      autoEditApplyMove(transaction, details, operationIndex);
      return;
    }
    if (action === "place") {
      autoEditApplyPlace(transaction, details, operationIndex);
      return;
    }
    throw autoEditTransactionError("transaction.apply.operation", "AUTO_EDIT_UNKNOWN_OPERATION", "Unsupported automatic-edit operation reached mutation.", details.operation, operationIndex, transaction);
  }

  function autoEditValidateTransactionHashes(transaction, payload) {
    autoEditRequire(String(payload && payload.runHash || "") === transaction.runHash,
      "transaction.request", "AUTO_EDIT_RUN_HASH_MISMATCH", "Automatic-edit run hash does not match the active transaction.", null, -1, transaction);
    autoEditRequire(String(payload && payload.planHash || "") === transaction.planHash,
      "transaction.request", "AUTO_EDIT_PLAN_HASH_MISMATCH", "Automatic-edit plan hash does not match the active transaction.", null, -1, transaction);
  }

  function autoEditCurrentStagingSnapshot(transaction, payload) {
    var staging = autoEditAssertActiveStaging(transaction);
    var expected = String(payload && payload.expectedStagingFingerprint || "");
    var snapshot = buildAutoEditSnapshot({});
    autoEditRequire(expected && expected === transaction.stagingFingerprint && snapshot.snapshotFingerprint === transaction.stagingFingerprint,
      "transaction.apply.fingerprint", "AUTO_EDIT_STAGING_FINGERPRINT_MISMATCH", "Staging fingerprint changed since the last atomic batch.", null, -1, transaction);
    autoEditRequire(autoEditCaptionStructureFingerprint(staging) === transaction.originalCaptionFingerprint,
      "transaction.apply.captions", "AUTO_EDIT_PROTECTED_CAPTION_CHANGED", "Protected caption structure changed before the atomic batch.", null, -1, transaction);
    return snapshot;
  }

  function applyAutoEditBatch(payload) {
    var transaction = autoEditTransactionForPayload(payload || {});
    var batchSize = Number(payload && payload.batchSize);
    var remaining;
    var applyCount;
    var batchIds = [];
    var batchPostconditions = [];
    var details;
    var operation;
    var operationIndex;
    var snapshot;
    var originalStatus;
    var resolutionStart;
    var linkedPostcondition;
    var exactPostcondition;
    var cleanup;
    var i;
    autoEditValidateTransactionHashes(transaction, payload || {});
    autoEditRequire(transaction.state === "ready" || transaction.state === "applied",
      "transaction.apply.state", "AUTO_EDIT_TRANSACTION_STATE_INVALID", "Automatic-edit transaction is not ready for another atomic batch.", null, -1, transaction);
    autoEditRequire(isFinite(batchSize) && Math.floor(batchSize) === batchSize && batchSize >= 1,
      "transaction.apply.batch", "AUTO_EDIT_BATCH_INVALID", "Atomic batch size must be a positive integer.", null, -1, transaction);
    autoEditRequire(batchSize <= AUTO_EDIT_TRANSACTION_MAX_BATCH,
      "transaction.apply.batch", "AUTO_EDIT_BATCH_TOO_LARGE", "Atomic batch exceeds the maximum of " + AUTO_EDIT_TRANSACTION_MAX_BATCH + " operations.", null, -1, transaction);
    remaining = transaction.operations.length - transaction.appliedCount;
    autoEditRequire(remaining > 0, "transaction.apply.state", "AUTO_EDIT_TRANSACTION_ALREADY_APPLIED", "All automatic-edit operations are already applied.", null, -1, transaction);
    applyCount = Math.min(batchSize, remaining);
    autoEditCurrentStagingSnapshot(transaction, payload || {});
    originalStatus = autoEditOriginalStatus(transaction, transaction.stagingSequence);
    autoEditRequire(originalStatus.unchanged && originalStatus.nameUnchanged && originalStatus.captionUnchanged,
      "transaction.apply.original", "AUTO_EDIT_ORIGINAL_CHANGED", "Original sequence name, content, or protected caption fingerprint changed before the atomic batch.", null, -1, transaction);
    if (payload && payload.cancelRequested) {
      autoEditStateTransition(transaction, "stopping");
    } else {
      autoEditStateTransition(transaction, "applying");
    }
    for (i = 0; i < applyCount; i += 1) {
      operationIndex = transaction.appliedCount;
      details = transaction.operations[operationIndex];
      operation = details.operation;
      resolutionStart = transaction.resolutionTrace.length;
      try {
        autoEditApplyOperation(transaction, details, operationIndex);
        snapshot = buildAutoEditSnapshot({});
        autoEditRequire(autoEditCaptionStructureFingerprint(transaction.stagingSequence) === transaction.originalCaptionFingerprint,
          "transaction.apply.postcondition", "AUTO_EDIT_PROTECTED_CAPTION_CHANGED", "Protected caption structure changed during the atomic operation.", operation, operationIndex, transaction);
        exactPostcondition = autoEditExactOperationPostcondition(transaction, details, snapshot, operationIndex);
        linkedPostcondition = autoEditLinkedPostcondition(transaction, details, snapshot, operationIndex);
        autoEditRefreshLiveTargets(transaction, snapshot);
        originalStatus = autoEditOriginalStatus(transaction, transaction.stagingSequence);
        autoEditRequire(originalStatus.unchanged && originalStatus.nameUnchanged && originalStatus.captionUnchanged,
          "transaction.apply.postcondition", "AUTO_EDIT_ORIGINAL_CHANGED", "Original sequence changed during staging mutation.", operation, operationIndex, transaction);
      } catch (error) {
        if (error && error.autoEditCode) {
          if (!error.autoEditTransaction) {
            error.autoEditTransaction = transaction;
          }
          throw error;
        }
        throw autoEditTransactionError(
          "transaction.apply.operation",
          "AUTO_EDIT_OPERATION_FAILED",
          String(error && error.message ? error.message : error),
          operation,
          operationIndex,
          transaction
        );
      }
      transaction.appliedCount += 1;
      transaction.appliedOperationIds.push(String(operation.id));
      transaction.stagingFingerprint = snapshot.snapshotFingerprint;
      transaction.postconditions.push({
        operationId: String(operation.id),
        operationIndex: operationIndex,
        action: String(operation.action),
        stagingFingerprint: snapshot.snapshotFingerprint,
        linkedSourceTimelineRangesExact: true,
        protectedCaptionFingerprintUnchanged: true,
        originalUnchanged: true,
        resolutionCount: transaction.resolutionTrace.length - resolutionStart,
        exactTargets: exactPostcondition,
        linkedTargets: linkedPostcondition
      });
      batchIds.push(String(operation.id));
      batchPostconditions.push(transaction.postconditions[transaction.postconditions.length - 1]);
    }
    if (payload && payload.cancelRequested) {
      cleanup = autoEditCleanupTransaction(transaction, false);
      if (!cleanup.ok) {
        throw autoEditCleanupError(transaction, cleanup, "Automatic-edit cancellation finished its atomic batch, but exact staging cleanup failed.");
      }
      return {
        type: "autoEditTransactionBatch",
        schemaVersion: 1,
        state: "rolledBack",
        transactionId: transaction.transactionId,
        transactionHash: transaction.transactionHash,
        runHash: transaction.runHash,
        planHash: transaction.planHash,
        originalIdentity: transaction.originalIdentity,
        stagingIdentity: transaction.stagingIdentity,
        appliedOperationIds: batchIds,
        appliedInBatch: batchIds.length,
        appliedCount: transaction.appliedCount,
        totalOperations: transaction.operations.length,
        cancelled: true,
        completed: false,
        rollback: cleanup,
        nextAction: "refresh-analysis",
        stateTransitions: cleanup.stateTransitions
      };
    }
    autoEditStateTransition(transaction, transaction.appliedCount === transaction.operations.length ? "applied" : "ready");
    return {
      type: "autoEditTransactionBatch",
      schemaVersion: 1,
      state: transaction.state,
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash,
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      originalIdentity: transaction.originalIdentity,
      stagingIdentity: transaction.stagingIdentity,
      originalFingerprint: transaction.originalFingerprint,
      stagingFingerprint: transaction.stagingFingerprint,
      appliedOperationIds: batchIds,
      appliedInBatch: batchIds.length,
      appliedCount: transaction.appliedCount,
      totalOperations: transaction.operations.length,
      completed: transaction.appliedCount === transaction.operations.length,
      postconditions: batchPostconditions,
      resolutionCount: transaction.resolutionTrace.length,
      nextAction: transaction.appliedCount === transaction.operations.length ? "finalize" : "apply-batch",
      stateTransitions: autoEditStateTransitions(transaction)
    };
  }

  function inspectAutoEditTransaction(payload) {
    var transaction = autoEditTransactionForPayload(payload || {});
    var project = activeProject();
    var restore = activeSequence(project);
    var staging = autoEditStagingSequence(transaction);
    var stagingSnapshot = autoEditSnapshotForSequence(staging, restore);
    var originalStatus = autoEditOriginalStatus(transaction, restore);
    var captionFingerprint = autoEditCaptionStructureFingerprint(staging);
    return {
      type: "autoEditTransactionInspection",
      schemaVersion: 1,
      state: transaction.state,
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash,
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      originalIdentity: transaction.originalIdentity,
      stagingIdentity: transaction.stagingIdentity,
      originalFingerprint: originalStatus.fingerprint,
      expectedOriginalFingerprint: transaction.originalFingerprint,
      stagingFingerprint: stagingSnapshot.snapshotFingerprint,
      expectedStagingFingerprint: transaction.stagingFingerprint,
      originalUnchanged: originalStatus.unchanged,
      originalNameUnchanged: originalStatus.nameUnchanged,
      protectedCaptionFingerprintUnchanged: captionFingerprint === transaction.originalCaptionFingerprint && originalStatus.captionUnchanged,
      stagingExists: true,
      stagingActive: autoEditIdentityMatches(activeSequence(project), transaction.stagingIdentity),
      appliedCount: transaction.appliedCount,
      totalOperations: transaction.operations.length,
      resolutionCount: transaction.resolutionTrace.length,
      postconditions: transaction.postconditions.slice(0),
      rollbackMode: "delete-exact-staging-sequence",
      nextAction: transaction.appliedCount === transaction.operations.length ? "finalize" : "apply-batch",
      stateTransitions: autoEditStateTransitions(transaction)
    };
  }

  function autoEditCleanupTransaction(transaction, retry) {
    var project = activeProject();
    var original = autoEditSequenceByIdentity(project, transaction.originalIdentity);
    var staging = autoEditSequenceByIdentity(project, transaction.stagingIdentity);
    var receipt = {
      attempted: true,
      ok: false,
      cleanupRetried: !!retry,
      stagingDeleted: false,
      originalReopened: false,
      originalUnchanged: false,
      originalNameUnchanged: false,
      originalFingerprint: "",
      error: "",
      stateTransitions: []
    };
    var deleteResult;
    var originalStatus;
    autoEditStateTransition(transaction, "rollingBack");
    try {
      autoEditRequire(original, "transaction.cleanup.original", "AUTO_EDIT_ORIGINAL_MISSING", "Exact original sequence identity disappeared during cleanup.", null, -1, transaction);
      autoEditOpenSequence(original);
      receipt.originalReopened = true;
      if (staging) {
        if (staging.close) {
          staging.close();
        }
        autoEditRequire(project && project.deleteSequence, "transaction.cleanup.delete", "AUTO_EDIT_CLEANUP_UNSUPPORTED", "Premiere Pro cannot delete the exact failed staging sequence.", null, -1, transaction);
        deleteResult = project.deleteSequence(staging);
        autoEditRequire(deleteResult !== false, "transaction.cleanup.delete", "AUTO_EDIT_CLEANUP_FAILED", "Premiere Pro refused to delete the exact failed staging sequence.", null, -1, transaction);
        autoEditRequire(!autoEditSequenceByIdentity(project, transaction.stagingIdentity),
          "transaction.cleanup.delete", "AUTO_EDIT_CLEANUP_FAILED", "Exact failed staging sequence still exists after cleanup.", null, -1, transaction);
      }
      receipt.stagingDeleted = true;
      originalStatus = autoEditOriginalStatus(transaction, original);
      receipt.originalFingerprint = originalStatus.fingerprint;
      receipt.originalUnchanged = originalStatus.unchanged && originalStatus.captionUnchanged;
      receipt.originalNameUnchanged = originalStatus.nameUnchanged;
      autoEditRequire(receipt.originalUnchanged && receipt.originalNameUnchanged,
        "transaction.cleanup.original", "AUTO_EDIT_ORIGINAL_CHANGED", "Original sequence was not preserved during staging cleanup.", null, -1, transaction);
      receipt.ok = true;
      autoEditStateTransition(transaction, "rolledBack");
    } catch (error) {
      receipt.error = String(error && error.autoEditReason ? error.autoEditReason : error && error.message ? error.message : error);
      autoEditStateTransition(transaction, "cleanupFailed");
    }
    receipt.stateTransitions = autoEditStateTransitions(transaction);
    transaction.lastCleanupReceipt = receipt;
    if (receipt.ok) {
      delete autoEditTransactions[transaction.transactionId];
    }
    return receipt;
  }

  function autoEditCleanupError(transaction, receipt, reason) {
    var error = autoEditTransactionError(
      "transaction.cleanup",
      "AUTO_EDIT_CLEANUP_FAILED",
      String(reason || receipt.error || "Exact staging cleanup failed."),
      null,
      -1,
      transaction
    );
    error.autoEditCleanupReceipt = receipt;
    return error;
  }

  function rollbackAutoEditTransaction(payload) {
    var transaction = autoEditTransactionForPayload(payload || {});
    var receipt = autoEditCleanupTransaction(transaction, false);
    if (!receipt.ok) {
      throw autoEditCleanupError(transaction, receipt, receipt.error);
    }
    return {
      type: "autoEditTransactionRollback",
      schemaVersion: 1,
      state: "rolledBack",
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash,
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      originalIdentity: transaction.originalIdentity,
      stagingIdentity: transaction.stagingIdentity,
      originalFingerprint: receipt.originalFingerprint,
      originalUnchanged: receipt.originalUnchanged,
      originalNameUnchanged: receipt.originalNameUnchanged,
      appliedCount: transaction.appliedCount,
      rollback: receipt,
      nextAction: "refresh-analysis",
      stateTransitions: receipt.stateTransitions
    };
  }

  function retryAutoEditCleanup(payload) {
    var transaction = autoEditTransactionForPayload(payload || {});
    var receipt;
    autoEditRequire(transaction.state === "cleanupFailed",
      "transaction.cleanup.retry", "AUTO_EDIT_CLEANUP_RETRY_INVALID", "Cleanup retry is available only after an exact staging cleanup failure.", null, -1, transaction);
    receipt = autoEditCleanupTransaction(transaction, true);
    if (!receipt.ok) {
      throw autoEditCleanupError(transaction, receipt, receipt.error);
    }
    return {
      type: "autoEditTransactionCleanupRetry",
      schemaVersion: 1,
      state: "rolledBack",
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash,
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      originalIdentity: transaction.originalIdentity,
      stagingIdentity: transaction.stagingIdentity,
      originalFingerprint: receipt.originalFingerprint,
      originalUnchanged: receipt.originalUnchanged,
      originalNameUnchanged: receipt.originalNameUnchanged,
      appliedCount: transaction.appliedCount,
      cleanupRetried: true,
      rollback: receipt,
      nextAction: "refresh-analysis",
      stateTransitions: receipt.stateTransitions
    };
  }

  function finalizeAutoEditTransaction(payload) {
    var transaction = autoEditTransactionForPayload(payload || {});
    var staging;
    var snapshot;
    var originalStatus;
    var response;
    autoEditValidateTransactionHashes(transaction, payload || {});
    autoEditRequire(transaction.state === "applied" && transaction.appliedCount === transaction.operations.length,
      "transaction.finalize.state", "AUTO_EDIT_TRANSACTION_INCOMPLETE", "Every structural operation must pass its atomic batch before finalization.", null, -1, transaction);
    staging = autoEditAssertActiveStaging(transaction);
    snapshot = autoEditCurrentStagingSnapshot(transaction, payload || {});
    autoEditRequire(transaction.postconditions.length === transaction.operations.length,
      "transaction.finalize.postcondition", "AUTO_EDIT_POSTCONDITION_INCOMPLETE", "Not every structural operation has a verified postcondition.", null, -1, transaction);
    autoEditRequire(autoEditCaptionStructureFingerprint(staging) === transaction.originalCaptionFingerprint,
      "transaction.finalize.captions", "AUTO_EDIT_PROTECTED_CAPTION_CHANGED", "Protected caption structure changed before finalization.", null, -1, transaction);
    originalStatus = autoEditOriginalStatus(transaction, staging);
    autoEditRequire(originalStatus.unchanged && originalStatus.nameUnchanged && originalStatus.captionUnchanged,
      "transaction.finalize.original", "AUTO_EDIT_ORIGINAL_CHANGED", "Original sequence name, content, or fingerprint changed before finalization.", null, -1, transaction);
    autoEditStateTransition(transaction, "verifying");
    autoEditOpenSequence(staging);
    autoEditStateTransition(transaction, "finalized");
    response = {
      type: "autoEditTransactionFinalize",
      schemaVersion: 1,
      state: "finalized",
      closed: true,
      transactionId: transaction.transactionId,
      transactionHash: transaction.transactionHash,
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      originalIdentity: transaction.originalIdentity,
      stagingIdentity: transaction.stagingIdentity,
      originalFingerprint: originalStatus.fingerprint,
      stagingFingerprint: snapshot.snapshotFingerprint,
      originalUnchanged: true,
      originalNameUnchanged: true,
      protectedCaptionFingerprintUnchanged: true,
      stagingRetained: true,
      stagingActive: true,
      appliedCount: transaction.appliedCount,
      totalOperations: transaction.operations.length,
      postconditions: transaction.postconditions.slice(0),
      finalSnapshot: snapshot,
      rollbackMode: "delete-exact-staging-sequence-before-finalize-only",
      nextAction: "done",
      stateTransitions: autoEditStateTransitions(transaction)
    };
    delete autoEditTransactions[transaction.transactionId];
    return response;
  }

  function autoEditFailureEnvelope(error, payload) {
    var transaction = error && error.autoEditTransaction;
    var transactionId = String(payload && payload.transactionId || "");
    var rollback = error && error.autoEditCleanupReceipt ? error.autoEditCleanupReceipt : null;
    var observedOriginal = null;
    var observedOriginalIdentity = null;
    var observedOriginalFingerprint = "";
    var reason = String(error && error.autoEditReason ? error.autoEditReason : error && error.message ? error.message : error || "Automatic-edit transaction failed.");
    var code = String(error && error.autoEditCode || "AUTO_EDIT_TRANSACTION_FAILED");
    var stage = String(error && error.autoEditStage || "transaction.request");
    var nextAction = "fix-request";
    if (!transaction && transactionId && autoEditTransactions[transactionId]) {
      transaction = autoEditTransactions[transactionId];
    }
    if (!transaction) {
      observedOriginal = safeValue(function () { return activeSequence(activeProject()); }, null);
      if (observedOriginal) {
        observedOriginalIdentity = safeValue(function () { return autoEditIdentityRecord(observedOriginal); }, null);
        observedOriginalFingerprint = safeValue(function () { return buildAutoEditSnapshot({}).snapshotFingerprint; }, "");
      }
    }
    if (transaction && transaction.stagingIdentity && !rollback) {
      rollback = autoEditCleanupTransaction(transaction, false);
    }
    if (transaction && !transaction.stagingIdentity && autoEditTransactions[transaction.transactionId]) {
      delete autoEditTransactions[transaction.transactionId];
    }
    if (!rollback) {
      rollback = {
        attempted: false,
        ok: false,
        stagingDeleted: false,
        originalReopened: false,
        error: ""
      };
    }
    if (rollback.attempted && !rollback.ok) {
      nextAction = "retry-cleanup";
    } else if (stage.indexOf("transaction.preflight") === 0) {
      nextAction = code === "AUTO_EDIT_STALE_SNAPSHOT" || code === "AUTO_EDIT_STALE_SEQUENCE"
        ? "refresh-analysis"
        : "fix-plan";
    } else if (transaction) {
      nextAction = "refresh-analysis";
    }
    return {
      ok: false,
      type: "autoEditTransactionFailure",
      schemaVersion: 1,
      stage: stage,
      code: code,
      reason: reason,
      error: reason,
      transactionId: transaction ? transaction.transactionId : transactionId,
      transactionHash: transaction ? transaction.transactionHash : "",
      runHash: transaction ? transaction.runHash : String(payload && payload.runHash || ""),
      planHash: transaction ? transaction.planHash : String(payload && payload.planHash || ""),
      operationId: String(error && error.autoEditOperationId || ""),
      operationIndex: error && isFinite(Number(error.autoEditOperationIndex)) ? Number(error.autoEditOperationIndex) : -1,
      originalIdentity: transaction ? transaction.originalIdentity : observedOriginalIdentity || (payload && payload.sequenceKey ? {
        sequenceKey: String(payload.sequenceKey), sequenceID: "", sequenceName: "", sequenceTimebase: "", projectItemNodeId: ""
      } : null),
      stagingIdentity: transaction ? transaction.stagingIdentity : null,
      appliedCount: transaction ? transaction.appliedCount : 0,
      rollback: rollback,
      originalFingerprint: rollback.originalFingerprint || (transaction ? transaction.originalFingerprint : observedOriginalFingerprint || String(payload && payload.snapshotFingerprint || "")),
      expectedOriginalFingerprint: transaction ? transaction.originalFingerprint : String(payload && payload.snapshotFingerprint || ""),
      originalUnchanged: rollback.originalUnchanged !== undefined ? !!rollback.originalUnchanged : !transaction,
      nextAction: nextAction,
      stateTransitions: transaction ? autoEditStateTransitions(transaction) : []
    };
  }

  function autoEditProtocolResponse(jsonString, handler) {
    var payload;
    try {
      payload = parseJson(jsonString || "{}");
    } catch (parseError) {
      return stringify(autoEditFailureEnvelope(
        autoEditTransactionError("transaction.request", "AUTO_EDIT_INVALID_JSON", String(parseError && parseError.message ? parseError.message : parseError)),
        {}
      ));
    }
    try {
      return ok(handler(payload));
    } catch (error) {
      return stringify(autoEditFailureEnvelope(error, payload));
    }
  }

  function autoEditActionAllowedType(type) {
    return type === "addSequenceMarker" ||
      type === "setSequenceInOut" ||
      type === "setWorkArea" ||
      type === "selectClip";
  }

  function validateAutoEditActionForSequence(sequence, action) {
    var type = action && action.type ? String(action.type) : "";
    var time;
    var start;
    var end;
    if (type === "addSequenceMarker") {
      if (!safeValue(function () { return sequence.markers && sequence.markers.createMarker; }, null)) {
        throw new Error("Active sequence does not support marker creation.");
      }
      time = numeric(firstValue(action, ["time", "start", "seconds", "at"], null), NaN);
      if (isNaN(time) || time < 0) {
        throw new Error("Auto Edit marker action requires a non-negative time.");
      }
      return true;
    }
    if (type === "setSequenceInOut") {
      start = firstValue(action, ["inPoint", "in", "start"], null);
      end = firstValue(action, ["outPoint", "out", "end"], null);
      if (start === null && end === null) {
        throw new Error("Auto Edit In/Out action requires a range.");
      }
      if (start !== null && !sequence.setInPoint) {
        throw new Error("Active sequence does not support setting In point.");
      }
      if (end !== null && !sequence.setOutPoint) {
        throw new Error("Active sequence does not support setting Out point.");
      }
      return true;
    }
    if (type === "setWorkArea") {
      start = firstValue(action, ["start", "inPoint", "workAreaStart"], null);
      end = firstValue(action, ["end", "outPoint", "workAreaEnd"], null);
      if (start === null || end === null) {
        throw new Error("Auto Edit work area action requires start and end.");
      }
      if (!sequence.setWorkAreaInPoint || !sequence.setWorkAreaOutPoint) {
        throw new Error("Active sequence does not support work area changes.");
      }
      return true;
    }
    if (type === "selectClip") {
      clipByAction(sequence, action);
      return true;
    }
    throw new Error("Unsupported Auto Edit action type: " + type);
  }

  function applyAutoEditActions(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var expectedKey = String(firstValue(payload || {}, ["sequenceKey"], "") || "");
    var actions = payload && payload.actions ? payload.actions : [];
    var results = [];
    var allowedTypes = {
      addSequenceMarker: true,
      setSequenceInOut: true,
      setWorkArea: true,
      selectClip: true
    };
    var type;
    var i;
    if (!expectedKey || !identity.sequenceKey || expectedKey !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Run Auto Edit analysis again.");
    }
    if (!isArray(actions)) {
      throw new Error("Expected an Auto Edit action array.");
    }
    if (actions.length > 20) {
      throw new Error("Too many Auto Edit actions.");
    }
    for (i = 0; i < actions.length; i += 1) {
      type = actions[i] && actions[i].type ? String(actions[i].type) : "";
      if (!allowedTypes[type] || !autoEditActionAllowedType(type)) {
        throw new Error("Unsupported Auto Edit action type: " + type);
      }
      validateAutoEditActionForSequence(sequence, actions[i]);
    }
    for (i = 0; i < actions.length; i += 1) {
      results.push(applyAction(actions[i]));
    }
    return {
      type: "applyAutoEditActions",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      applied: results.length,
      failed: 0,
      errors: [],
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
    if (type === "removeTimelineRange") {
      return removeTimelineRange(action);
    }
    if (type === "splitTimelineAt") {
      return splitTimelineAt(action);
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
        var folder = Folder.selectDialog("Choose a library folder.");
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

    getAutoEditSnapshot: function (jsonString) {
      var payload;
      try {
        payload = parseJson(jsonString || "{}");
      } catch (parseError) {
        return autoEditSnapshotFailure(autoEditSnapshotError(
          "snapshot.request",
          "INVALID_JSON",
          String(parseError && parseError.message ? parseError.message : parseError)
        ));
      }
      try {
        return ok(buildAutoEditSnapshot(payload));
      } catch (error) {
        return autoEditSnapshotFailure(error);
      }
    },

    beginAutoEditTransaction: function (jsonString) {
      return autoEditProtocolResponse(jsonString, beginAutoEditTransaction);
    },

    applyAutoEditBatch: function (jsonString) {
      return autoEditProtocolResponse(jsonString, applyAutoEditBatch);
    },

    inspectAutoEditTransaction: function (jsonString) {
      return autoEditProtocolResponse(jsonString, inspectAutoEditTransaction);
    },

    finalizeAutoEditTransaction: function (jsonString) {
      return autoEditProtocolResponse(jsonString, finalizeAutoEditTransaction);
    },

    rollbackAutoEditTransaction: function (jsonString) {
      return autoEditProtocolResponse(jsonString, rollbackAutoEditTransaction);
    },

    retryAutoEditCleanup: function (jsonString) {
      return autoEditProtocolResponse(jsonString, retryAutoEditCleanup);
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

    applyAutoEditActions: function (jsonString) {
      try {
        return ok(applyAutoEditActions(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    listPremiereEffects: function (jsonString) {
      try {
        return ok(listPremiereEffects(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    previewPremiereEffectTargets: function (jsonString) {
      try {
        return ok(previewPremiereEffectTargets(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applyPremiereEffectToSelection: function (jsonString) {
      try {
        return ok(applyPremiereEffectToSelection(parseJson(jsonString || "{}")));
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

    beginSilenceRemovalTransaction: function (jsonString) {
      try {
        return ok(beginSilenceRemovalTransaction(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    inspectSilenceRemovalTransaction: function (jsonString) {
      try {
        return ok(inspectSilenceRemovalTransaction(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    rollbackSilenceRemovalTransaction: function (jsonString) {
      try {
        return ok(rollbackSilenceRemovalTransaction(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    commitSilenceRemovalTransaction: function (jsonString) {
      try {
        return ok(commitSilenceRemovalTransaction(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    listProjectSequences: function (jsonString) {
      try {
        return ok(listProjectSequences(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    listProjectMedia: function (jsonString) {
      try {
        return ok(listProjectMedia(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    selectProjectMediaItem: function (jsonString) {
      try {
        return ok(selectProjectMediaItem(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    openProjectSequence: function (jsonString) {
      try {
        return ok(openProjectSequence(parseJson(jsonString || "{}")));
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

    setSilenceSelectionInOut: function (jsonString) {
      try {
        return ok(setSilenceSelectionInOut(parseJson(jsonString || "{}")));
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

    inspectSilenceClipSelection: function (jsonString) {
      try {
        return ok(inspectSilenceClipSelection(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    resolveSilenceClipSelection: function (jsonString) {
      try {
        return ok(resolveSilenceClipSelection(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applySilenceRangesToSelectedClip: function (jsonString) {
      try {
        return ok(applySilenceRangesToSelectedClip(parseJson(jsonString || "{}")));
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

    readSequenceCaptions: function (jsonString) {
      try {
        return ok(readSequenceCaptions(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    listMulticamSequence: function (jsonString) {
      try {
        return ok(listMulticamSequence(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    analyzeMulticamSpeakers: function (jsonString) {
      try {
        return ok(analyzeMulticamSpeakers(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applyMulticamCutPlan: function (jsonString) {
      try {
        return ok(applyMulticamCutPlan(parseJson(jsonString || "{}")));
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

    captureCurrentFrameImage: function (jsonString) {
      try {
        return ok(captureCurrentFrameImage(parseJson(jsonString || "{}")));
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

    addPastedImageToTimeline: function (jsonString) {
      try {
        return ok(addPastedImageToTimeline(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    addFrameAiImageToTimeline: function (jsonString) {
      try {
        return ok(addFrameAiImageToTimeline(jsonString));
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
    },

    scanUtilityProjectLibrary: function (jsonString) {
      try {
        return ok(scanUtilityProjectLibrary(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    previewUtilityFolderOrganization: function (jsonString) {
      try {
        return ok(previewUtilityFolderOrganization(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applyUtilityFolderOrganization: function (jsonString) {
      try {
        return ok(applyUtilityFolderOrganization(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    scanUtilityCaptionMarkers: function (jsonString) {
      try {
        return ok(scanUtilityCaptionMarkers(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    scanUtilitySubtitleRemovalClips: function (jsonString) {
      try {
        return ok(scanUtilitySubtitleRemovalClips(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    importUtilitySubtitleRemovalAsset: function (jsonString) {
      try {
        return ok(importUtilitySubtitleRemovalAsset(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    addUtilitySubtitleRemovalAssetToTimeline: function (jsonString) {
      try {
        return ok(addUtilitySubtitleRemovalAssetToTimeline(jsonString));
      } catch (error) {
        return fail(error);
      }
    },

    previewUtilityChapterMarkers: function (jsonString) {
      try {
        return ok(previewUtilityChapterMarkers(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applyUtilityChapterMarkers: function (jsonString) {
      try {
        return ok(applyUtilityChapterMarkers(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    }
  };
})(this);
