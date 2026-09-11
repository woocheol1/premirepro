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

  function focusedTimelineSequence(project) {
    var fallback = activeSequence(project);
    var qeSequence;
    var qeID;
    var qeName;
    var sequences;
    var count;
    var sequence;
    var identity;
    var nameMatch = null;
    var nameMatchCount = 0;
    var i;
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
    if (!project || !qeSequence) {
      return fallback;
    }
    qeID = trimText(safeValue(function () {
      return firstValue(qeSequence, ["sequenceID", "guid", "id"], "");
    }, ""));
    qeName = trimText(safeValue(function () {
      return firstValue(qeSequence, ["name", "sequenceName"], "");
    }, ""));
    sequences = safeValue(function () { return project.sequences || null; }, null);
    count = sequenceCollectionCount(sequences);
    for (i = 0; i < count; i += 1) {
      sequence = itemAt(sequences, i);
      if (!sequence) {
        continue;
      }
      identity = sequenceIdentity(sequence);
      if (qeID && (identity.sequenceID === qeID || identity.sequenceKey === qeID || identity.sequenceKey === "id:" + qeID)) {
        return sequence;
      }
      if (qeName && identity.sequenceName === qeName) {
        nameMatch = sequence;
        nameMatchCount += 1;
      }
    }
    return nameMatchCount === 1 ? nameMatch : fallback;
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
    var sequenceSettings = safeValue(function () { return sequence && sequence.getSettings ? sequence.getSettings() : null; }, null);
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
        width: integerNumber(safeValue(function () { return sequenceSettings.videoFrameWidth; }, 1920), 1920, 16, 8192),
        height: integerNumber(safeValue(function () { return sequenceSettings.videoFrameHeight; }, 1080), 1080, 16, 8192),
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
      minDuration: clampNumber(options.minDuration, 0.3, 0.05, 10),
      padding: clampNumber(options.padding, 0.08, 0, 3),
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

  function getSilenceReviewSelection(payload) {
    var sequence = requireActiveSequence();
    var start;
    var end;
    var player;
    ensureSilencePayloadMatchesSequence(sequence, payload || {});
    start = sequencePointSeconds(safeValue(function () {
      return sequence.getInPoint ? sequence.getInPoint() : sequence.inPoint;
    }, null), NaN);
    end = sequencePointSeconds(safeValue(function () {
      return sequence.getOutPoint ? sequence.getOutPoint() : sequence.outPoint;
    }, null), NaN);
    player = sequencePointSeconds(safeValue(function () {
      return sequence.getPlayerPosition();
    }, null), NaN);
    return {
      sequenceKey: sequenceIdentity(sequence).sequenceKey,
      inOut: isFinite(start) && isFinite(end) && start >= 0 && end > start ? { start: start, end: end } : null,
      playhead: isFinite(player) && player >= 0 ? player : null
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

  function setSubtitleSelectionInOut(payload) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var expectedKey = String(firstValue(payload || {}, ["sequenceKey"], "") || "");
    var selected;
    if (expectedKey && identity.sequenceKey && expectedKey !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh subtitle ranges and try again.");
    }
    selected = selectedTimelineRange(sequence);
    if (!selected) {
      throw new Error("Select a clip in the active sequence, then choose the current subtitle selection again.");
    }
    if (!sequence.setInPoint || !sequence.setOutPoint) {
      throw new Error("This Premiere Pro host cannot set the active sequence In/Out range.");
    }
    sequence.setInPoint(Math.max(0, selected.start));
    sequence.setOutPoint(Math.max(0, selected.end));
    return {
      sequenceKey: identity.sequenceKey,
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

  function inspectTimelineSelection() {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var selected = selectedTimelineRange(sequence);
    var clips = selected && selected.selectedClips ? selected.selectedClips : [];
    var selectionParts = [];
    var clip;
    var i;
    for (i = 0; i < clips.length; i += 1) {
      clip = clips[i] || {};
      selectionParts.push([
        String(clip.id || ""),
        String(clip.projectItemNodeId || ""),
        String(clip.mediaType || ""),
        Math.round(Number(clip.timelineStart || 0) * 1000),
        Math.round(Number(clip.timelineEnd || 0) * 1000)
      ].join(":"));
    }
    selectionParts.sort();
    return {
      type: "timelineSelectionSnapshot",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      selectionKey: identity.sequenceKey + "|" + (selectionParts.length ? selectionParts.join("|") : "none"),
      selectedItemCount: selected ? Number(selected.selectedItemCount || 0) : 0,
      timelineStart: selected ? Number(selected.start || 0) : 0,
      timelineEnd: selected ? Number(selected.end || 0) : 0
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

  function silenceGeneratedSequenceRole(sequence) {
    var name = safeValue(function () { return String(sequence && sequence.name || ""); }, "");
    if (/^TF Silence staging silence-\d+-\d+/.test(name)) {
      return "staging";
    }
    if (/ \[TF silence original\]$/.test(name)) {
      return "backup";
    }
    if (/ \[TF silence review\]$/.test(name)) {
      return "review";
    }
    return "";
  }

  function listProjectSequences(payload) {
    var project = activeProject();
    var sequences;
    var count;
    var limit = integerNumber(firstValue(payload || {}, ["limit"], 500), 500, 1, 5000);
    var active = payload && payload.preferTimelineFocus === true
      ? focusedTimelineSequence(project)
      : activeSequence(project);
    var activeIdentity = active ? sequenceIdentity(active) : null;
    var activeKey = activeIdentity ? activeIdentity.sequenceKey : "";
    var silenceWorkflow = String(payload && payload.workflow || "") === "silence";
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
      if (sequence && (!silenceWorkflow || !silenceGeneratedSequenceRole(sequence))) {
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

  function sequenceVaultSequenceSummary(sequence, index) {
    var identity = sequenceIdentity(sequence);
    var settings = safeValue(function () { return sequence.getSettings ? sequence.getSettings() : null; }, null);
    var durationSeconds = Math.max(0, timeSeconds(safeValue(function () { return sequence.end; }, null), 0));
    return {
      index: index,
      name: identity.sequenceName,
      sequenceID: identity.sequenceID,
      sequenceKey: identity.sequenceKey,
      durationSeconds: durationSeconds,
      zeroPointSeconds: Math.max(0, timeSeconds(safeValue(function () { return sequence.zeroPoint; }, null), 0)),
      frameRate: sequenceFrameRate(sequence),
      width: integerNumber(safeValue(function () { return settings.videoFrameWidth; }, 0), 0, 0, 32768),
      height: integerNumber(safeValue(function () { return settings.videoFrameHeight; }, 0), 0, 0, 32768)
    };
  }

  function requireSequenceVaultSequence() {
    var project = activeProject();
    var sequence = activeSequence(project);
    if (!project) {
      throw new Error("Premiere 프로젝트를 먼저 열어 주세요.");
    }
    if (!sequence) {
      throw new Error("저장할 시퀀스를 타임라인에서 활성화해 주세요.");
    }
    return sequence;
  }

  function sequenceVaultDependencySummary(sequence) {
    var paths = {};
    var mediaCount = 0;
    var offlineCount = 0;
    var trackGroups = [
      safeValue(function () { return sequence.videoTracks; }, null),
      safeValue(function () { return sequence.audioTracks; }, null)
    ];
    var tracks;
    var clips;
    var clip;
    var projectItem;
    var path;
    var key;
    var i;
    var j;
    var k;
    for (i = 0; i < trackGroups.length; i += 1) {
      tracks = trackGroups[i];
      for (j = 0; j < collectionCount(tracks); j += 1) {
        clips = safeValue(function () { return itemAt(tracks, j).clips; }, null);
        for (k = 0; k < collectionCount(clips); k += 1) {
          clip = itemAt(clips, k);
          projectItem = safeValue(function () { return clip.projectItem || null; }, null);
          path = trimText(safeValue(function () {
            return projectItem && projectItem.getMediaPath ? String(projectItem.getMediaPath() || "") : "";
          }, ""));
          key = lowerText(path || safeValue(function () { return String(projectItem.nodeId || ""); }, ""));
          if (!key || paths[key]) {
            continue;
          }
          paths[key] = true;
          mediaCount += 1;
          if (safeValue(function () { return projectItem.isOffline ? projectItem.isOffline() : false; }, false)) {
            offlineCount += 1;
          }
        }
      }
    }
    return {
      mediaCount: mediaCount,
      offlineCount: offlineCount,
      warnings: ["폰트와 서드파티 플러그인 바이너리는 패키지에 포함되지 않습니다."]
    };
  }

  function getSequenceVaultContext() {
    var project = activeProject();
    var sequence = requireSequenceVaultSequence();
    var summary = sequenceVaultSequenceSummary(sequence, 0);
    var projectPath = trimText(safeValue(function () { return String(project.path || ""); }, ""));
    var playheadTime = Math.max(0, activePlayerSeconds(sequence));
    if (!projectPath) {
      throw new Error("시퀀스를 저장하기 전에 현재 Premiere 프로젝트를 먼저 저장해 주세요.");
    }
    return {
      type: "getSequenceVaultContext",
      projectName: safeValue(function () { return String(project.name || ""); }, ""),
      projectPath: projectPath,
      projectDocumentID: safeValue(function () { return String(project.documentID || ""); }, ""),
      premiereVersion: safeValue(function () { return String(app.version || ""); }, ""),
      premiereBuild: safeValue(function () { return String(app.build || ""); }, ""),
      sequence: summary,
      playheadTime: playheadTime,
      playheadTimecode: timecodeForSequence(sequence, playheadTime + summary.zeroPointSeconds),
      videoTrackCount: collectionCount(safeValue(function () { return sequence.videoTracks; }, null)),
      audioTrackCount: collectionCount(safeValue(function () { return sequence.audioTracks; }, null)),
      dependencies: sequenceVaultDependencySummary(sequence)
    };
  }

  function captureSequenceVaultPoster(payload) {
    var sequence = requireSequenceVaultSequence();
    var identity = sequenceIdentity(sequence);
    var outputPath = trimText(firstValue(payload, ["outputPath", "path"], ""));
    var requestedSeconds = numeric(firstValue(payload, ["timeSeconds", "seconds"], activePlayerSeconds(sequence)), activePlayerSeconds(sequence));
    var duration = Math.max(0, timeSeconds(safeValue(function () { return sequence.end; }, null), 0));
    var seconds = Math.max(0, Math.min(duration, snapSecondsToFrame(sequence, requestedSeconds)));
    var zeroPoint = timeSeconds(safeValue(function () { return sequence.zeroPoint; }, null), 0);
    var timecode = timecodeForSequence(sequence, seconds + Math.max(0, zeroPoint));
    var file;
    var folder;
    var qeSequence;
    var exportResult = null;
    var errors = [];
    if (!outputPath) {
      throw new Error("포스터 프레임 출력 경로가 필요합니다.");
    }
    file = new File(outputPath);
    folder = file.parent;
    if (folder && !folder.exists && !folder.create()) {
      throw new Error("포스터 프레임 폴더를 만들지 못했습니다: " + folder.fsName);
    }
    removeFrameExportFiles(outputPath);
    safeValue(function () {
      if (app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return typeof qe !== "undefined" && qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    if (!qeSequence || !qeSequence.exportFramePNG) {
      throw new Error("이 Premiere 버전에서는 포스터 프레임 PNG 내보내기를 사용할 수 없습니다.");
    }
    try {
      exportResult = qeSequence.exportFramePNG(timecode, file.fsName);
      if (exportResult === false) {
        errors.push("exportFramePNG returned false");
      }
    } catch (error) {
      errors.push(String(error));
    }
    file = resolveFrameExportFile(outputPath);
    if (!nonEmptyFile(file)) {
      throw new Error("포스터 프레임 PNG가 생성되지 않았습니다. timecode: " + timecode + "; " + errors.join(" / "));
    }
    return {
      type: "captureSequenceVaultPoster",
      path: file.fsName,
      sequenceName: identity.sequenceName,
      sequenceID: identity.sequenceID,
      timeSeconds: seconds,
      timecode: timecode,
      exportResult: String(exportResult)
    };
  }

  function findSequenceVaultProjectFiles(folder, depth, result) {
    var entries;
    var entry;
    var i;
    if (!folder || !folder.exists || depth > 6 || result.length > 40) {
      return;
    }
    entries = safeValue(function () { return folder.getFiles(); }, []);
    for (i = 0; i < entries.length && result.length <= 40; i += 1) {
      entry = entries[i];
      if (entry instanceof Folder) {
        findSequenceVaultProjectFiles(entry, depth + 1, result);
      } else if (/\.prproj$/i.test(String(entry.name || "")) && nonEmptyFile(entry)) {
        result.push(entry.fsName);
      }
    }
  }

  function exportSequenceVaultProject(payload) {
    var project = activeProject();
    var sequence = requireSequenceVaultSequence();
    var outputPath = trimText(firstValue(payload, ["outputPath", "path"], ""));
    var destinationPath = trimText(firstValue(payload, ["destinationPath", "outputRoot"], ""));
    var mode = lowerText(firstValue(payload, ["mode"], "project")) === "media" ? "media" : "project";
    var file;
    var folder;
    var exported;
    var pmo;
    var processResult;
    var errors;
    var projects = [];
    if (!project || !trimText(safeValue(function () { return String(project.path || ""); }, ""))) {
      throw new Error("현재 Premiere 프로젝트를 먼저 저장해 주세요.");
    }
    if (mode === "project") {
      if (!outputPath) {
        throw new Error("시퀀스 프로젝트 출력 경로가 필요합니다.");
      }
      file = new File(outputPath);
      folder = file.parent;
      if (folder && !folder.exists && !folder.create()) {
        throw new Error("시퀀스 프로젝트 폴더를 만들지 못했습니다: " + folder.fsName);
      }
      exported = sequence.exportAsProject(file.fsName);
      if (exported === false || !nonEmptyFile(file)) {
        throw new Error("Premiere가 시퀀스 프로젝트를 생성하지 못했습니다: " + file.fsName);
      }
      return {
        type: "exportSequenceVaultProject",
        mode: mode,
        projectPath: file.fsName,
        exportResult: String(exported),
        projectManagerErrors: []
      };
    }
    if (!destinationPath) {
      throw new Error("미디어 포함 패키지 출력 폴더가 필요합니다.");
    }
    folder = new Folder(destinationPath);
    if (!folder.exists && !folder.create()) {
      throw new Error("미디어 포함 패키지 폴더를 만들지 못했습니다: " + folder.fsName);
    }
    if (!app.projectManager || !app.projectManager.options || !app.projectManager.process) {
      throw new Error("이 Premiere 빌드에서는 Project Manager 자동 수집을 사용할 수 없습니다. 프로젝트만 모드를 사용해 주세요.");
    }
    pmo = app.projectManager.options;
    pmo.includeAllSequences = false;
    pmo.affectedSequences = [sequence];
    pmo.clipTransferOption = pmo.CLIP_TRANSFER_COPY;
    pmo.convertAECompsToClips = false;
    pmo.convertSyntheticsToClips = false;
    pmo.copyToPreventAlphaLoss = false;
    pmo.destinationPath = folder.fsName;
    pmo.excludeUnused = true;
    pmo.handleFrameCount = 0;
    pmo.includeConformedAudio = false;
    pmo.includePreviews = false;
    pmo.renameMedia = false;
    processResult = app.projectManager.process(project);
    errors = safeValue(function () { return app.projectManager.errors || []; }, []);
    findSequenceVaultProjectFiles(folder, 0, projects);
    if (errors.length || !projects.length) {
      throw new Error("미디어 수집 후 검증에 실패했습니다. " + (errors.length ? String(errors[0][0] || errors[0]) : "출력 프로젝트를 찾지 못했습니다."));
    }
    return {
      type: "exportSequenceVaultProject",
      mode: mode,
      projectPath: projects[0],
      exportResult: String(processResult),
      projectManagerErrors: [],
      collectedProjectCount: projects.length
    };
  }

  function sequenceVaultPathKey(value) {
    return lowerText(String(value || "").replace(/\\/g, "/").replace(/\/+$/g, ""));
  }

  function sequenceVaultSequenceMatch(sequences, expected) {
    var exact = [];
    var candidate;
    var score;
    var best = null;
    var bestScore = -1;
    var tied = false;
    var i;
    for (i = 0; i < sequences.length; i += 1) {
      candidate = sequences[i];
      if (candidate.name === expected.name) {
        exact.push(candidate);
      }
    }
    if (exact.length === 1) {
      return exact[0];
    }
    if (!exact.length && sequences.length === 1) {
      return sequences[0];
    }
    for (i = 0; i < exact.length; i += 1) {
      candidate = exact[i];
      score = 0;
      if (expected.width && candidate.width === expected.width) {
        score += 2;
      }
      if (expected.height && candidate.height === expected.height) {
        score += 2;
      }
      if (expected.durationSeconds !== undefined && Math.abs(candidate.durationSeconds - expected.durationSeconds) < 0.05) {
        score += 3;
      }
      if (expected.frameRate && Math.abs(candidate.frameRate - expected.frameRate) < 0.01) {
        score += 2;
      }
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
        tied = false;
      } else if (score === bestScore) {
        tied = true;
      }
    }
    return best && !tied ? best : null;
  }

  function inspectSequenceVaultProject(payload) {
    var originalProject = activeProject();
    var originalPath = trimText(firstValue(payload, ["originalProjectPath"], safeValue(function () { return String(originalProject.path || ""); }, "")));
    var originalDocumentID = trimText(firstValue(payload, ["originalProjectDocumentID"], safeValue(function () { return String(originalProject.documentID || ""); }, "")));
    var projectPath = trimText(firstValue(payload, ["projectPath", "path"], ""));
    var sourceFile = new File(projectPath);
    var exportedProject = null;
    var exportedDocumentID = "";
    var sequences = [];
    var target = null;
    var collection;
    var count;
    var restored;
    var i;
    if (!originalProject || !originalPath || !new File(originalPath).exists) {
      throw new Error("내보낸 프로젝트를 검사하려면 원본 Premiere 프로젝트가 저장되어 있어야 합니다.");
    }
    if (!projectPath || !nonEmptyFile(sourceFile)) {
      throw new Error("검사할 시퀀스 프로젝트 파일이 없습니다: " + projectPath);
    }
    if (sequenceVaultPathKey(projectPath) === sequenceVaultPathKey(originalPath)) {
      throw new Error("내보낸 프로젝트 경로가 원본 프로젝트와 같습니다. 원본 보호를 위해 검사를 중단했습니다.");
    }
    try {
      app.openDocument(sourceFile.fsName, true, true, true, true);
      exportedProject = activeProject();
      if (!exportedProject || sequenceVaultPathKey(safeValue(function () { return String(exportedProject.path || ""); }, "")) !== sequenceVaultPathKey(projectPath)) {
        throw new Error("내보낸 시퀀스 프로젝트를 열지 못했습니다.");
      }
      exportedDocumentID = safeValue(function () { return String(exportedProject.documentID || ""); }, "");
      collection = safeValue(function () { return exportedProject.sequences || null; }, null);
      count = sequenceCollectionCount(collection);
      for (i = 0; i < count; i += 1) {
        sequences.push(sequenceVaultSequenceSummary(itemAt(collection, i), i));
      }
      target = sequenceVaultSequenceMatch(sequences, payload.expected || {});
      if (!target || !target.sequenceID) {
        throw new Error("내보낸 프로젝트에서 저장 대상 시퀀스를 고유하게 식별하지 못했습니다.");
      }
    } finally {
      if (sequenceVaultPathKey(safeValue(function () { return String(activeProject().path || ""); }, "")) !== sequenceVaultPathKey(originalPath)) {
        app.openDocument(originalPath, true, true, true, true);
      }
      restored = activeProject();
      if (!restored || sequenceVaultPathKey(safeValue(function () { return String(restored.path || ""); }, "")) !== sequenceVaultPathKey(originalPath) ||
          (originalDocumentID && safeValue(function () { return String(restored.documentID || ""); }, "") !== originalDocumentID)) {
        throw new Error("원본 Premiere 프로젝트를 정확히 복원하지 못했습니다. 원본 프로젝트를 다시 열어 주세요.");
      }
      if (exportedProject && exportedProject !== restored &&
          (!exportedDocumentID || safeValue(function () { return String(exportedProject.documentID || ""); }, "") === exportedDocumentID) &&
          typeof exportedProject.closeDocument === "function") {
        safeValue(function () { return exportedProject.closeDocument(0, 0); }, null);
      }
    }
    return {
      type: "inspectSequenceVaultProject",
      projectPath: projectPath,
      exportedSequenceID: target.sequenceID,
      exportedSequence: target,
      sequenceCount: sequences.length,
      restoredProjectPath: originalPath,
      restoredProjectDocumentID: originalDocumentID
    };
  }

  function isolateSequenceVaultImportProject(payload) {
    var originalProject = activeProject();
    var originalPath = trimText(safeValue(function () { return String(originalProject.path || ""); }, ""));
    var originalDocumentID = trimText(safeValue(function () { return String(originalProject.documentID || ""); }, ""));
    var sourcePath = trimText(firstValue(payload, ["projectPath", "path"], ""));
    var isolatedPath = trimText(firstValue(payload, ["isolatedProjectPath"], ""));
    var ids = payload && isArray(payload.sequenceIDs) ? payload.sequenceIDs : [];
    var sourceProject = null;
    var sourceDocumentID = "";
    var sourceSequences = [];
    var targetSequence = null;
    var targetSummary = null;
    var collection;
    var count;
    var summary;
    var isolatedFile;
    var isolatedFolder;
    var exportResult;
    var restored;
    var i;
    if (!originalProject || !originalPath || !new File(originalPath).exists) {
      throw new Error("시퀀스를 가져오려면 현재 Premiere 프로젝트를 먼저 저장해 주세요.");
    }
    if (!sourcePath || !nonEmptyFile(new File(sourcePath))) {
      throw new Error("가져올 시퀀스 프로젝트 파일이 없습니다: " + sourcePath);
    }
    if (!ids.length) {
      throw new Error("가져올 시퀀스 GUID가 없습니다. 패키지를 다시 저장해 주세요.");
    }
    if (!isolatedPath || sequenceVaultPathKey(isolatedPath) === sequenceVaultPathKey(sourcePath) ||
        sequenceVaultPathKey(isolatedPath) === sequenceVaultPathKey(originalPath)) {
      throw new Error("선택 시퀀스를 격리할 임시 프로젝트 경로가 올바르지 않습니다.");
    }
    try {
      app.openDocument(sourcePath, true, true, true, true);
      sourceProject = activeProject();
      if (!sourceProject || sequenceVaultPathKey(safeValue(function () { return String(sourceProject.path || ""); }, "")) !== sequenceVaultPathKey(sourcePath)) {
        throw new Error("저장된 시퀀스 프로젝트를 열지 못했습니다.");
      }
      sourceDocumentID = safeValue(function () { return String(sourceProject.documentID || ""); }, "");
      collection = safeValue(function () { return sourceProject.sequences || null; }, null);
      count = sequenceCollectionCount(collection);
      for (i = 0; i < count; i += 1) {
        summary = sequenceVaultSequenceSummary(itemAt(collection, i), i);
        sourceSequences.push(summary);
        if (summary.sequenceID === String(ids[0])) {
          targetSequence = itemAt(collection, i);
          targetSummary = summary;
        }
      }
      if (!targetSequence || !targetSummary) {
        throw new Error("패키지에서 선택한 시퀀스 GUID를 찾지 못했습니다.");
      }
      if (typeof targetSequence.exportAsProject !== "function") {
        throw new Error("이 Premiere 버전에서는 선택 시퀀스 격리를 사용할 수 없습니다.");
      }
      isolatedFile = new File(isolatedPath);
      isolatedFolder = isolatedFile.parent;
      if (isolatedFolder && !isolatedFolder.exists && !isolatedFolder.create()) {
        throw new Error("선택 시퀀스 임시 폴더를 만들지 못했습니다: " + isolatedFolder.fsName);
      }
      if (isolatedFile.exists) {
        isolatedFile.remove();
      }
      exportResult = targetSequence.exportAsProject(isolatedFile.fsName);
      if (exportResult === false || !nonEmptyFile(isolatedFile)) {
        throw new Error("선택한 시퀀스만 포함된 임시 프로젝트를 생성하지 못했습니다.");
      }
    } finally {
      if (sequenceVaultPathKey(safeValue(function () { return String(activeProject().path || ""); }, "")) !== sequenceVaultPathKey(originalPath)) {
        app.openDocument(originalPath, true, true, true, true);
      }
      restored = activeProject();
      if (!restored || sequenceVaultPathKey(safeValue(function () { return String(restored.path || ""); }, "")) !== sequenceVaultPathKey(originalPath) ||
          (originalDocumentID && safeValue(function () { return String(restored.documentID || ""); }, "") !== originalDocumentID)) {
        throw new Error("시퀀스 격리 후 원본 Premiere 프로젝트를 정확히 복원하지 못했습니다.");
      }
      if (sourceProject && sourceProject !== restored &&
          (!sourceDocumentID || safeValue(function () { return String(sourceProject.documentID || ""); }, "") === sourceDocumentID) &&
          typeof sourceProject.closeDocument === "function") {
        safeValue(function () { return sourceProject.closeDocument(0, 0); }, null);
      }
    }
    return {
      projectPath: isolatedPath,
      expected: targetSummary,
      sourceSequenceCount: sourceSequences.length,
      originalProjectPath: originalPath,
      originalProjectDocumentID: originalDocumentID
    };
  }

  function sequenceVaultImportedMatch(sequences, expected) {
    var best = null;
    var bestScore = -1;
    var tied = false;
    var candidate;
    var score;
    var i;
    for (i = 0; i < sequences.length; i += 1) {
      candidate = sequences[i];
      score = 0;
      if (candidate.name === expected.name) {
        score += 5;
      }
      if (expected.durationSeconds !== undefined && Math.abs(candidate.durationSeconds - expected.durationSeconds) < 0.05) {
        score += 5;
      }
      if (expected.width && candidate.width === expected.width) {
        score += 2;
      }
      if (expected.height && candidate.height === expected.height) {
        score += 2;
      }
      if (expected.frameRate && Math.abs(candidate.frameRate - expected.frameRate) < 0.01) {
        score += 3;
      }
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
        tied = false;
      } else if (score === bestScore) {
        tied = true;
      }
    }
    return best && bestScore >= 5 && !tied ? best : null;
  }

  function importSequenceVaultProject(payload) {
    var isolation = isolateSequenceVaultImportProject(payload);
    var inspection = inspectSequenceVaultProject({
      projectPath: isolation.projectPath,
      originalProjectPath: isolation.originalProjectPath,
      originalProjectDocumentID: isolation.originalProjectDocumentID,
      expected: isolation.expected
    });
    var project = activeProject();
    var projectPath = isolation.projectPath;
    var ids = [inspection.exportedSequenceID];
    var before = {};
    var after = [];
    var imported = [];
    var importedSequences = [];
    var primaryImported = null;
    var destination;
    var collection;
    var count;
    var summary;
    var result;
    var i;
    if (!project || !project.importSequences) {
      throw new Error("현재 Premiere 프로젝트에서 시퀀스 가져오기를 사용할 수 없습니다.");
    }
    collection = safeValue(function () { return project.sequences || null; }, null);
    count = sequenceCollectionCount(collection);
    for (i = 0; i < count; i += 1) {
      summary = sequenceVaultSequenceSummary(itemAt(collection, i), i);
      before[summary.sequenceID || summary.sequenceKey] = true;
    }
    result = project.importSequences(projectPath, ids);
    collection = safeValue(function () { return project.sequences || null; }, null);
    count = sequenceCollectionCount(collection);
    for (i = 0; i < count; i += 1) {
      var importedSequence = itemAt(collection, i);
      summary = sequenceVaultSequenceSummary(importedSequence, i);
      after.push(summary);
      if (!before[summary.sequenceID || summary.sequenceKey]) {
        imported.push(summary);
        importedSequences.push(importedSequence);
      }
    }
    primaryImported = sequenceVaultImportedMatch(imported, isolation.expected);
    if (!primaryImported) {
      throw new Error("Premiere가 시퀀스를 가져왔는지 검증하지 못했습니다. 반환값: " + String(result) + ", 새 시퀀스: " + imported.length);
    }
    destination = organizeSequenceVaultImport(
      project,
      importedSequences,
      firstValue(payload, ["destinationBinName", "expectedName"], isolation.expected && isolation.expected.name)
    );
    return {
      type: "importSequenceVaultProject",
      projectPath: trimText(firstValue(payload, ["projectPath", "path"], "")),
      isolatedProjectPath: projectPath,
      importResult: result,
      imported: imported,
      importedCount: imported.length,
      primaryImported: primaryImported,
      dependencyImportedCount: Math.max(0, imported.length - 1),
      destinationBinPath: destination.path,
      destinationBinName: destination.name,
      sourceSequenceCount: isolation.sourceSequenceCount,
      isolatedSequenceCount: inspection.sequenceCount,
      sequenceCount: after.length
    };
  }

  function organizeSequenceVaultImport(project, sequences, requestedName) {
    var root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    var parent;
    var child;
    var baseName;
    var childName;
    var projectItem;
    var moveResult;
    var suffix = 2;
    var i;
    if (!root) {
      throw new Error("현재 프로젝트의 루트 빈을 찾지 못했습니다.");
    }
    parent = ensureChildBin(root, "TF 시퀀스 보관함");
    baseName = safeBinName(requestedName, "가져온 시퀀스");
    childName = baseName;
    while (findChildBin(parent.bin, childName)) {
      childName = baseName + " (" + suffix + ")";
      suffix += 1;
    }
    child = ensureChildBin(parent.bin, childName);
    for (i = 0; i < sequences.length; i += 1) {
      projectItem = safeValue(function () { return sequences[i] && sequences[i].projectItem ? sequences[i].projectItem : null; }, null);
      if (!projectItem || !projectItem.moveBin) {
        throw new Error("가져온 시퀀스를 전용 빈으로 이동할 수 없습니다.");
      }
      moveResult = projectItem.moveBin(child.bin);
      if (moveResult === false) {
        throw new Error("가져온 시퀀스 빈 이동이 실패했습니다.");
      }
    }
    return {
      name: childName,
      path: parent.name + " / " + childName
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

  function timelineRangesShareDuration(leftStart, leftEnd, rightStart, rightEnd) {
    if (isNaN(leftStart) || isNaN(leftEnd) || isNaN(rightStart) || isNaN(rightEnd)) {
      return false;
    }
    return Number(leftEnd) > Number(rightStart) && Number(leftStart) < Number(rightEnd);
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
    if (!audioItems.length || videoItems.length > 1 || (!videoItems.length && audioItems.length !== 1)) {
      throw new Error("Select one audio clip, or one linked video clip and its audio clip, in the active sequence.");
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
      selectedClipName: (videoItems.length ? videoItems[0].clipName : "") || audioItems[0].clipName || "Selected clip",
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
      minDuration: clampNumber(options.minDuration, 0.3, 0.05, 10),
      padding: clampNumber(options.padding, 0.08, 0, 3),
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
    var frameRate;
    if (/^\d+[:;]\d{2}[:;]\d{2}[:;]\d{2}$/.test(formatted)) {
      return formatted;
    }
    frameRate = 1 / sequenceFrameDurationSeconds(sequence);
    if (isNaN(frameRate) || Math.abs(frameRate - Math.round(frameRate)) > 0.001) {
      throw new Error("Premiere did not provide a formatted timecode for this fractional frame-rate sequence.");
    }
    return manualTimecode(sequence, seconds);
  }

  function qeRazorTimecode(sequence, qeSequence, seconds, zeroPointOverride) {
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var sequenceZeroPoint = timeSeconds(safeValue(function () { return sequence.zeroPoint; }, null), 0);
    var zeroPoint = zeroPointOverride !== undefined && zeroPointOverride !== null && !isNaN(Number(zeroPointOverride))
      ? Number(zeroPointOverride)
      : sequenceZeroPoint;
    var probeTimelineSeconds = Number(seconds) + (frameDuration * 0.25);
    var probeSeconds = Number(seconds) + (isNaN(zeroPoint) ? 0 : zeroPoint) + (frameDuration * 0.25);
    var originalPlayer = null;
    var originalTicks = "";
    var probeTime;
    var formatted = "";
    if (sequence && sequence.setPlayerPosition && qeSequence &&
      Math.abs((isNaN(sequenceZeroPoint) ? 0 : sequenceZeroPoint) - (isNaN(zeroPoint) ? 0 : zeroPoint)) < frameDuration * 0.5) {
      originalPlayer = safeValue(function () { return sequence.getPlayerPosition ? sequence.getPlayerPosition() : null; }, null);
      originalTicks = originalPlayer && originalPlayer.ticks !== undefined ? String(originalPlayer.ticks) : "";
      try {
        probeTime = makeTime(probeTimelineSeconds);
        sequence.setPlayerPosition(String(probeTime.ticks));
        formatted = safeValue(function () {
          return qeSequence.CTI && qeSequence.CTI.timecode ? String(qeSequence.CTI.timecode) : "";
        }, "");
      } finally {
        if (originalTicks) {
          safeValue(function () {
            sequence.setPlayerPosition(originalTicks);
            return true;
          }, false);
        }
      }
      if (/^\d+[:;]\d{2}[:;]\d{2}[:;]\d{2}$/.test(formatted)) {
        return formatted;
      }
    }
    return timecodeForSequence(sequence, probeSeconds);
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

  function ensureQeSequenceMatches(sequence, qeSequence) {
    var identity = sequenceIdentity(sequence);
    var qeID = trimText(safeValue(function () {
      return firstValue(qeSequence, ["sequenceID", "guid", "id"], "");
    }, ""));
    var qeName = trimText(safeValue(function () {
      return firstValue(qeSequence, ["name", "sequenceName"], "");
    }, ""));
    var comparable = false;
    var matched = false;
    if (qeID && identity.sequenceID) {
      comparable = true;
      matched = qeID === identity.sequenceID || qeID === identity.sequenceKey || "id:" + qeID === identity.sequenceKey;
    }
    if (qeName && identity.sequenceName) {
      comparable = true;
      matched = matched || qeName === identity.sequenceName;
    }
    if (comparable && !matched) {
      throw new Error("QE active sequence does not match the silence work sequence. Refresh the timeline and try again.");
    }
  }

  function razorAllTracks(sequence, seconds, zeroPointOverride) {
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
    ensureQeSequenceMatches(sequence, qeSequence);
    timecode = qeRazorTimecode(sequence, qeSequence, seconds, zeroPointOverride);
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

  function razorTargetTracks(sequence, range, seconds, targetMap, zeroPointOverride) {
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
      return razorAllTracks(sequence, seconds, zeroPointOverride);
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
    ensureQeSequenceMatches(sequence, qeSequence);
    timecode = qeRazorTimecode(sequence, qeSequence, seconds, zeroPointOverride);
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
        : clipStart >= start - tolerance && clipEnd <= end + tolerance && clipEnd > start + minimumOverlap && clipStart < end - minimumOverlap;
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

  function collectQeItemsFromTrack(qeTrack, mediaType, trackIndex, start, end, mode, result, seen) {
    var tolerance = 0.04;
    var minimumOverlap = 0.001;
    var count = Number(safeValue(function () { return qeTrack && qeTrack.numItems; }, 0));
    var clip;
    var typeText;
    var clipStart;
    var clipEnd;
    var include;
    var i;
    for (i = 0; qeTrack && i < count; i += 1) {
      clip = safeValue(function () { return qeTrack.getItemAt ? qeTrack.getItemAt(i) : null; }, null);
      typeText = lowerText(safeValue(function () { return String(clip && clip.type || ""); }, ""));
      if (!clip || typeText === "transition" || typeText === "empty" || typeText === "gap" || !clip.remove) {
        continue;
      }
      clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
      clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
      if (isNaN(clipStart) || isNaN(clipEnd)) {
        continue;
      }
      include = mode === "after"
        ? clipStart >= end - tolerance
        : clipStart >= start - tolerance && clipEnd <= end + tolerance && clipEnd > start + minimumOverlap && clipStart < end - minimumOverlap;
      if (include) {
        addTrackItem(result, seen, {
          mediaType: mediaType,
          trackIndex: trackIndex,
          clipIndex: i,
          clip: clip,
          name: safeValue(function () { return String(clip.name || ""); }, ""),
          start: clipStart,
          end: clipEnd
        });
      }
    }
  }

  function collectQeTargetTrackItems(sequence, range, start, end, mode, targetMap) {
    var ids = rangeTargetIdSet(range);
    var qeSequence;
    var result = [];
    var seen = {};
    var id;
    var target;
    var trackIndex;
    var videoTrackIndices;
    var videoTrackIndex;
    var v;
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
      return result;
    }
    ensureQeSequenceMatches(sequence, qeSequence);
    for (id in ids) {
      if (!ids.hasOwnProperty(id)) {
        continue;
      }
      target = targetMap && targetMap[id] ? targetMap[id] : null;
      if (!target || (Number(target.audioTrackIndex || 0) !== 0 && String(target.workMode || "") !== "clip")) {
        continue;
      }
      trackIndex = integerNumber(target.audioTrackIndex, 0, 0, 9999);
      collectQeItemsFromTrack(
        safeValue(function () { return qeSequence.getAudioTrackAt(trackIndex); }, null),
        "audio",
        trackIndex,
        start,
        end,
        mode,
        result,
        seen
      );
      videoTrackIndices = targetLinkedVideoTrackIndices(sequence, target);
      for (v = 0; v < videoTrackIndices.length; v += 1) {
        videoTrackIndex = videoTrackIndices[v];
        collectQeItemsFromTrack(
          safeValue(function () { return qeSequence.getVideoTrackAt(videoTrackIndex); }, null),
          "video",
          videoTrackIndex,
          start,
          end,
          mode,
          result,
          seen
        );
      }
    }
    return result;
  }

  function qeTargetTrackDiagnostics(sequence, range, targetMap) {
    var ids = rangeTargetIdSet(range);
    var qeSequence = safeValue(function () {
      return qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    var seenTracks = {};
    var details = [];
    var id;
    var target;
    var trackIndex;
    var qeTrack;
    var count;
    var clip;
    var typeText;
    var start;
    var end;
    var i;
    if (!qeSequence) {
      return "QE active sequence unavailable";
    }
    for (id in ids) {
      if (!ids.hasOwnProperty(id)) {
        continue;
      }
      target = targetMap && targetMap[id] ? targetMap[id] : null;
      if (!target || (Number(target.audioTrackIndex || 0) !== 0 && String(target.workMode || "") !== "clip")) {
        continue;
      }
      trackIndex = integerNumber(target.audioTrackIndex, 0, 0, 9999);
      if (seenTracks[String(trackIndex)]) {
        continue;
      }
      seenTracks[String(trackIndex)] = true;
      qeTrack = safeValue(function () { return qeSequence.getAudioTrackAt(trackIndex); }, null);
      count = Number(safeValue(function () { return qeTrack && qeTrack.numItems; }, 0));
      details.push("A" + (trackIndex + 1) + " QE items=" + count);
      for (i = 0; qeTrack && i < count && i < 8; i += 1) {
        clip = safeValue(function () { return qeTrack.getItemAt ? qeTrack.getItemAt(i) : null; }, null);
        typeText = safeValue(function () { return String(clip && clip.type || "unknown"); }, "unknown");
        start = timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN);
        end = timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN);
        details.push("#" + i + " " + typeText + " " + start + "-" + end + " remove=" + !!(clip && clip.remove));
      }
    }
    return details.join(", ");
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

  function silenceRangeLedgerKey(range) {
    return String(range && range.id || "") || [
      Math.round(numeric(range && range.start, 0) * 1000000),
      Math.round(numeric(range && range.end, 0) * 1000000),
      String(range && range.targetId || ""),
      stringify(range && range.targetIds ? range.targetIds : [])
    ].join("|");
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

  function verifySilenceAppliedRanges(requestedRanges, requestedRangeIds, appliedRangeIds) {
    var remainingMap = {};
    var remainingDetails = [];
    var i;
    for (i = 0; i < requestedRangeIds.length; i += 1) {
      if (!appliedRangeIds[requestedRangeIds[i]]) {
        remainingMap[requestedRangeIds[i]] = true;
        remainingDetails.push({ rangeId: requestedRangeIds[i], reason: "not-applied" });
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
      verified: remainingRangeIds.length === 0,
      requestedRanges: requestedRanges,
      remainingRanges: remainingRangeIds.length,
      remainingRangeIds: remainingRangeIds,
      remainingDetails: remainingDetails.slice(0, 100),
      alignmentIssues: []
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

  function silenceSequenceProjectItemNodeId(sequence) {
    var projectItem = safeValue(function () {
      return sequence && sequence.projectItem ? sequence.projectItem : null;
    }, null);
    return silenceProjectItemNodeId(projectItem);
  }

  function silenceSequenceByProjectItemNodeId(project, nodeId) {
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var count = collectionCount(sequences);
    var sequence;
    var i;
    if (!nodeId) {
      return null;
    }
    for (i = 0; i < count; i += 1) {
      sequence = itemAt(sequences, i);
      if (sequence && silenceSequenceProjectItemNodeId(sequence) === nodeId) {
        return sequence;
      }
    }
    return null;
  }

  function silenceSequencesAreDistinct(originalSequence, stagedSequence) {
    var originalNodeId = silenceSequenceProjectItemNodeId(originalSequence);
    var stagedNodeId = silenceSequenceProjectItemNodeId(stagedSequence);
    if (!originalSequence || !stagedSequence) {
      return false;
    }
    if (originalNodeId && stagedNodeId) {
      return originalNodeId !== stagedNodeId;
    }
    return originalSequence !== stagedSequence;
  }

  function silenceSequenceIsTransactionStage(sequence) {
    var identity = sequenceIdentity(sequence);
    var nodeId = silenceSequenceProjectItemNodeId(sequence);
    var transactionId;
    var transaction;
    for (transactionId in silenceRemovalTransactions) {
      if (!Object.prototype.hasOwnProperty.call(silenceRemovalTransactions, transactionId)) {
        continue;
      }
      transaction = silenceRemovalTransactions[transactionId];
      if (transaction && (transaction.stagedSequence === sequence ||
          (nodeId && transaction.stagedProjectItemNodeId === nodeId) ||
          (identity.sequenceKey && transaction.stagedSequenceKey === identity.sequenceKey))) {
        return true;
      }
    }
    return false;
  }

  function cleanupGeneratedSilenceSequences(project, backupName, keepSequence) {
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var count = collectionCount(sequences);
    var sequence;
    var role;
    var name;
    var shouldDelete;
    var deleteResult;
    var i;
    if (!project || !project.deleteSequence) {
      return;
    }
    for (i = count - 1; i >= 0; i -= 1) {
      sequence = itemAt(sequences, i);
      role = silenceGeneratedSequenceRole(sequence);
      name = safeValue(function () { return String(sequence && sequence.name || ""); }, "");
      shouldDelete = role === "staging" && !silenceSequenceIsTransactionStage(sequence);
      if (backupName && role === "backup" && name === backupName && sequence !== keepSequence) {
        shouldDelete = true;
      }
      if (!shouldDelete) {
        continue;
      }
      safeValue(function () {
        if (sequence.close) {
          sequence.close();
        }
        return true;
      }, false);
      deleteResult = project.deleteSequence(sequence);
      if (deleteResult === false) {
        throw new Error("Premiere Pro refused to clean up a generated silence sequence: " + name);
      }
    }
  }

  function createSilenceStagingSequence(originalSequence, transactionId) {
    var project = activeProject();
    var sequences = safeValue(function () { return project && project.sequences; }, null);
    var beforeKeys = {};
    var beforeNodeIds = {};
    var originalKey = sequenceIdentity(originalSequence).sequenceKey;
    var cloneResult;
    var stagedSequence = null;
    var candidate;
    var identity;
    var nodeId;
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
      nodeId = silenceSequenceProjectItemNodeId(candidate);
      if (nodeId) {
        beforeNodeIds[nodeId] = true;
      }
    }
    cloneResult = originalSequence.clone();
    if (cloneResult && typeof cloneResult === "object") {
      identity = sequenceIdentity(cloneResult);
      nodeId = silenceSequenceProjectItemNodeId(cloneResult);
      if ((nodeId && !beforeNodeIds[nodeId]) ||
          (identity.sequenceKey && identity.sequenceKey !== originalKey && !beforeKeys[identity.sequenceKey])) {
        stagedSequence = cloneResult;
      }
    }
    sequences = safeValue(function () { return project.sequences; }, null);
    count = collectionCount(sequences);
    if (!stagedSequence) {
      for (i = 0; i < count; i += 1) {
        candidate = itemAt(sequences, i);
        identity = candidate ? sequenceIdentity(candidate) : null;
        nodeId = silenceSequenceProjectItemNodeId(candidate);
        if ((nodeId && !beforeNodeIds[nodeId]) ||
            (identity && identity.sequenceKey && !beforeKeys[identity.sequenceKey])) {
          stagedSequence = candidate;
          break;
        }
      }
    }
    if (!stagedSequence) {
      candidate = safeValue(function () { return project.activeSequence; }, null);
      identity = candidate ? sequenceIdentity(candidate) : null;
      nodeId = silenceSequenceProjectItemNodeId(candidate);
      if (candidate && ((nodeId && !beforeNodeIds[nodeId]) ||
          (identity && identity.sequenceKey && identity.sequenceKey !== originalKey))) {
        stagedSequence = candidate;
      }
    }
    if (!stagedSequence) {
      throw new Error("Premiere Pro did not return the cloned silence staging sequence.");
    }
    stagedSequence.name = "TF Silence staging " + transactionId;
    if (sequenceIdentity(stagedSequence).sequenceKey !== originalKey) {
      openSilenceSequence(stagedSequence);
    }
    return stagedSequence;
  }

  function deleteSilenceStagingSequence(transaction) {
    var project = activeProject();
    var originalSequence = silenceSequenceByProjectItemNodeId(project, transaction.originalProjectItemNodeId) ||
      silenceSequenceByKey(project, transaction.originalSequenceKey) ||
      transaction.originalSequence;
    var stagedSequence = silenceSequenceByProjectItemNodeId(project, transaction.stagedProjectItemNodeId) ||
      (transaction.stagedSequenceKey !== transaction.originalSequenceKey
        ? silenceSequenceByKey(project, transaction.stagedSequenceKey)
        : null) ||
      transaction.stagedSequence;
    var deleted = false;
    if (!originalSequence) {
      throw new Error("The original sequence disappeared during silence removal.");
    }
    if (stagedSequence && !silenceSequencesAreDistinct(originalSequence, stagedSequence)) {
      throw new Error("The silence staging sequence could not be distinguished from the original sequence.");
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
      deleted = transaction.stagedProjectItemNodeId
        ? !silenceSequenceByProjectItemNodeId(project, transaction.stagedProjectItemNodeId)
        : !silenceSequenceByKey(project, transaction.stagedSequenceKey);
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
    var originalProjectItemNodeId;
    var stagedProjectItemNodeId;
    var identityReady;
    var originalSequenceName;
    var originalZeroPointSeconds;
    var requestedRangeItems;
    var requestedRangeIds = [];
    var i;
    ensureSilencePayloadMatchesSequence(sequence, payload || {});
    if (String(payload && payload.workMode || "") === "clip") {
      ensureSilenceClipSelectionMatches(selectedSilenceClipSnapshot(sequence, true), payload || {});
    }
    snapshot = silenceTimelineSnapshot(sequence);
    sourceChecks = silenceTargetSourceChecks(sequence, payload || {});
    requestedRangeItems = normalizeSilenceRanges(payload || {}, silencePayloadRangeCount(payload || {}) || 1);
    for (i = 0; i < requestedRangeItems.length; i += 1) {
      requestedRangeIds.push(silenceRangeLedgerKey(requestedRangeItems[i]));
    }
    originalProjectItemNodeId = silenceSequenceProjectItemNodeId(sequence);
    originalSequenceName = safeValue(function () { return String(sequence.name || ""); }, "");
    if (silenceGeneratedSequenceRole(sequence)) {
      throw new Error("A generated silence work sequence cannot be used as the original sequence. Return to the original sequence and refresh the silence sequence list.");
    }
    cleanupGeneratedSilenceSequences(activeProject(), "", sequence);
    originalZeroPointSeconds = timeSeconds(safeValue(function () { return sequence.zeroPoint; }, null), 0);
    silenceRemovalTransactionCounter += 1;
    transactionId = "silence-" + new Date().getTime() + "-" + silenceRemovalTransactionCounter;
    stagedSequence = createSilenceStagingSequence(sequence, transactionId);
    stagedIdentity = sequenceIdentity(stagedSequence);
    stagedProjectItemNodeId = silenceSequenceProjectItemNodeId(stagedSequence);
    identityReady = stagedIdentity.sequenceKey !== identity.sequenceKey &&
      (!originalProjectItemNodeId || !stagedProjectItemNodeId ||
        originalProjectItemNodeId !== stagedProjectItemNodeId);
    transaction = {
      transactionId: transactionId,
      originalSequence: sequence,
      originalSequenceKey: identity.sequenceKey,
      originalProjectItemNodeId: originalProjectItemNodeId,
      originalSequenceName: originalSequenceName,
      originalZeroPointSeconds: originalZeroPointSeconds,
      stagedSequence: stagedSequence,
      stagedSequenceKey: stagedIdentity.sequenceKey,
      stagedProjectItemNodeId: stagedProjectItemNodeId,
      beforeSnapshot: snapshot,
      beforeFingerprint: stringify(snapshot),
      sourceChecks: sourceChecks,
      requestedRanges: silencePayloadRangeCount(payload || {}),
      requestedRangeIds: requestedRangeIds,
      appliedRangeIds: {}
    };
    silenceRemovalTransactions[transactionId] = transaction;
    return {
      transactionId: transactionId,
      originalSequenceKey: transaction.originalSequenceKey,
      stagedSequenceKey: transaction.stagedSequenceKey,
      stagedSequenceName: safeValue(function () { return String(stagedSequence.name || ""); }, ""),
      identityReady: identityReady,
      beforeFingerprint: transaction.beforeFingerprint,
      rollbackMode: "delete-staging-sequence"
    };
  }

  function inspectSilenceRemovalTransaction(payload) {
    var transaction = silenceTransaction(payload, true);
    var project = activeProject();
    var originalSequence = silenceSequenceByProjectItemNodeId(project, transaction.originalProjectItemNodeId) ||
      silenceSequenceByKey(project, transaction.originalSequenceKey) ||
      transaction.originalSequence;
    var stagedSequence = silenceSequenceByProjectItemNodeId(project, transaction.stagedProjectItemNodeId) ||
      (transaction.stagedSequenceKey !== transaction.originalSequenceKey
        ? silenceSequenceByKey(project, transaction.stagedSequenceKey)
        : null) ||
      transaction.stagedSequence;
    var stagedIdentity = stagedSequence ? sequenceIdentity(stagedSequence) : null;
    var identityReady = !!(stagedIdentity && stagedIdentity.sequenceKey &&
      stagedIdentity.sequenceKey !== transaction.originalSequenceKey &&
      silenceSequencesAreDistinct(originalSequence, stagedSequence));
    var originalFingerprint = originalSequence ? silenceTimelineFingerprint(originalSequence) : "";
    if (identityReady) {
      transaction.stagedSequenceKey = stagedIdentity.sequenceKey;
      transaction.stagedSequence = stagedSequence;
    }
    return {
      transactionId: transaction.transactionId,
      originalUnchanged: originalFingerprint === transaction.beforeFingerprint,
      originalFingerprint: originalFingerprint,
      stagingSequenceExists: !!stagedSequence,
      stagedSequenceKey: stagedIdentity ? stagedIdentity.sequenceKey : transaction.stagedSequenceKey,
      identityReady: identityReady,
      rollbackMode: "delete-staging-sequence"
    };
  }

  function refreshSilenceRemovalTransaction(payload) {
    var transaction = silenceTransaction(payload, true);
    var project = activeProject();
    var stagedSequence = silenceSequenceByProjectItemNodeId(project, transaction.stagedProjectItemNodeId) ||
      silenceSequenceByKey(project, transaction.stagedSequenceKey) ||
      transaction.stagedSequence;
    if (!stagedSequence) {
      throw new Error("The silence staging sequence is no longer available for DOM refresh.");
    }
    openSilenceSequence(transaction.originalSequence);
    openSilenceSequence(stagedSequence);
    return {
      transactionId: transaction.transactionId,
      refreshed: true,
      stagedSequenceKey: sequenceIdentity(stagedSequence).sequenceKey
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

  function retainSilenceRemovalTransaction(payload) {
    var transaction = silenceTransaction(payload, true);
    var project = activeProject();
    var originalSequence = silenceSequenceByProjectItemNodeId(project, transaction.originalProjectItemNodeId) ||
      silenceSequenceByKey(project, transaction.originalSequenceKey) ||
      transaction.originalSequence;
    var stagedSequence = silenceSequenceByProjectItemNodeId(project, transaction.stagedProjectItemNodeId) ||
      silenceSequenceByKey(project, transaction.stagedSequenceKey) ||
      transaction.stagedSequence;
    var retainedName = transaction.originalSequenceName + " [TF silence review]";
    if (!originalSequence || silenceTimelineFingerprint(originalSequence) !== transaction.beforeFingerprint) {
      throw new Error("The original sequence changed before the failed silence result could be retained.");
    }
    if (!stagedSequence || !silenceSequencesAreDistinct(originalSequence, stagedSequence)) {
      throw new Error("The failed silence staging sequence is no longer available for review.");
    }
    stagedSequence.name = retainedName;
    openSilenceSequence(stagedSequence);
    delete silenceRemovalTransactions[transaction.transactionId];
    return {
      transactionId: transaction.transactionId,
      retained: true,
      originalUnchanged: true,
      originalSequenceKey: sequenceIdentity(originalSequence).sequenceKey,
      originalSequenceName: safeValue(function () { return String(originalSequence.name || ""); }, ""),
      retainedSequenceKey: sequenceIdentity(stagedSequence).sequenceKey,
      retainedSequenceName: retainedName,
      rollbackMode: "user-approved"
    };
  }

  function commitSilenceRemovalTransaction(payload) {
    var transaction = silenceTransaction(payload, true);
    var project = activeProject();
    var originalSequence = silenceSequenceByProjectItemNodeId(project, transaction.originalProjectItemNodeId) ||
      silenceSequenceByKey(project, transaction.originalSequenceKey) ||
      transaction.originalSequence;
    var stagedSequence = silenceSequenceByProjectItemNodeId(project, transaction.stagedProjectItemNodeId) ||
      silenceSequenceByKey(project, transaction.stagedSequenceKey) ||
      transaction.stagedSequence;
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var verification;
    var backupName;
    if (transaction.stagedSequenceKey === transaction.originalSequenceKey) {
      throw new Error("The silence staging sequence identity is not ready.");
    }
    if (!originalSequence) {
      throw new Error("The original sequence disappeared before silence removal could be committed.");
    }
    if (!stagedSequence || identity.sequenceKey !== transaction.stagedSequenceKey) {
      throw new Error("The silence staging sequence is no longer active.");
    }
    verification = verifySilenceAppliedRanges(
      transaction.requestedRanges,
      transaction.requestedRangeIds,
      transaction.appliedRangeIds
    );
    if (verification.verified) {
      backupName = transaction.originalSequenceName + " [TF silence original]";
      cleanupGeneratedSilenceSequences(project, backupName, originalSequence);
      try {
        originalSequence.name = backupName;
        stagedSequence.name = transaction.originalSequenceName;
        safeValue(function () {
          if (originalSequence.close) {
            originalSequence.close();
          }
          return true;
        }, false);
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
      finalSnapshot: null,
      preservedOriginalSnapshot: verification.verified ? transaction.beforeSnapshot : null,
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
      if (transaction.stagedSequenceKey === transaction.originalSequenceKey) {
        throw new Error("The silence staging sequence identity is not ready.");
      }
      if (sequenceIdentity(sequence).sequenceKey !== transaction.stagedSequenceKey) {
        throw new Error("The silence staging sequence is no longer active.");
      }
    }
    var ranges = normalizeSilenceRanges(payload || {}, maxRanges);
    var ripple = booleanValue(options.ripple, true);
    var stats = {
      thresholdDb: clampNumber(options.thresholdDb, -35, -70, -10),
      minDuration: clampNumber(options.minDuration, 0.3, 0.05, 10),
      padding: clampNumber(options.padding, 0.08, 0, 3),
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
      qeFallbackRanges: 0,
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
    var razorHits;
    var razorZeroPoint = transaction ? transaction.originalZeroPointSeconds : undefined;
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
      start = Math.max(0, Math.ceil(range.start / frameDuration - 0.0000001) * frameDuration);
      end = Math.max(0, Math.floor(range.end / frameDuration + 0.0000001) * frameDuration);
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
      razorHits = 0;
      if (!items.length) {
        try {
          try {
            razorHits += razorTargetTracks(sequence, range, end, targetMap, razorZeroPoint);
          } catch (endRazorError) {
            endCutFailed = true;
            throw endRazorError;
          }
          if (start > 0.001) {
            razorHits += razorTargetTracks(sequence, range, start, targetMap, razorZeroPoint);
          } else {
            startCutSkipped = true;
          }
        } catch (razorError) {
          stats.errors.push("razor " + start + "-" + end + ": " + String(razorError));
          appendRangeSuffix(stats.failedRanges, i);
          break;
        }
        if (razorHits > 0) {
          stats.razoredRanges += 1;
        }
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
        items = collectQeTargetTrackItems(sequence, range, start, end, "inside", targetMap);
        if (targetItemsCoverRange(items, expectedKeys, start, end, frameDuration * 1.5)) {
          stats.qeFallbackRanges += 1;
        } else {
          items = [];
        }
      }
      if (!items.length) {
        stats.domRefreshMisses += 1;
        stats.retryDiagnostics.push("No timeline items found inside " + start + "-" + end + ". " +
          qeTargetTrackDiagnostics(sequence, range, targetMap));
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
      if (transaction) {
        transaction.appliedRangeIds[silenceRangeLedgerKey(range)] = true;
      }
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

  function requireAudioTimelineSequence() {
    var project = activeProject();
    var sequence = focusedTimelineSequence(project);
    if (!project) {
      throw new Error("Premiere Pro project is not available.");
    }
    if (!sequence) {
      throw new Error("The focused Premiere timeline is not available.");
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

  function collectUtilityNestedSequenceItems(index, tracks) {
    var trackCount = collectionCount(tracks);
    var track;
    var clips;
    var clipCount;
    var projectItem;
    var nodeId;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        projectItem = safeValue(function () {
          var clip = itemAt(clips, j);
          return clip && clip.projectItem ? clip.projectItem : null;
        }, null);
        nodeId = safeValue(function () { return projectItem && projectItem.nodeId ? String(projectItem.nodeId) : ""; }, "");
        if (nodeId && projectItemIsSequence(projectItem)) {
          index["node:" + nodeId] = true;
        }
      }
    }
  }

  function utilityNestedSequenceIndex(project) {
    var index = {};
    var sequences = safeValue(function () { return project && project.sequences ? project.sequences : null; }, null);
    var count = sequenceCollectionCount(sequences);
    var sequence;
    var i;
    for (i = 0; i < count; i += 1) {
      sequence = itemAt(sequences, i);
      collectUtilityNestedSequenceItems(index, safeValue(function () { return sequence && sequence.videoTracks; }, null));
      collectUtilityNestedSequenceItems(index, safeValue(function () { return sequence && sequence.audioTracks; }, null));
    }
    return index;
  }

  function utilityProjectSignature(project, items, options, nestedSequenceIndex) {
    var root = safeValue(function () { return project && project.rootItem ? project.rootItem : null; }, null);
    var nestedIndex = nestedSequenceIndex || utilityNestedSequenceIndex(project);
    var entries = [];
    var nestedSequenceNodeIds = [];
    var item;
    var nodeId;
    var i;
    for (i = 0; items && i < items.length; i += 1) {
      item = items[i];
      nodeId = safeValue(function () { return String(item && item.nodeId ? item.nodeId : ""); }, "");
      if (nodeId && projectItemIsSequence(item) && nestedIndex["node:" + nodeId]) {
        nestedSequenceNodeIds.push(nodeId);
      }
      entries.push(stringify({
        nodeId: nodeId,
        name: safeValue(function () { return String(item && item.name ? item.name : ""); }, ""),
        treePath: safeValue(function () { return String(item && item.treePath ? item.treePath : ""); }, ""),
        mediaPath: projectItemMediaPath(item),
        type: projectItemType(item),
        sequence: projectItemIsSequence(item)
      }));
    }
    entries.sort();
    nestedSequenceNodeIds.sort();
    return "utility-v2-" + autoEditSnapshotHash(stringify({
      projectPath: safeValue(function () { return String(project.path || ""); }, ""),
      projectName: safeValue(function () { return String(project.name || ""); }, ""),
      itemCount: items ? items.length : 0,
      rootChildCount: childCount(root),
      entries: entries,
      nestedSequenceNodeIds: nestedSequenceNodeIds,
      organizationOptions: options ? {
        organizeMode: options.organizeMode,
        rootBinName: utilityResolvedRootBinName(root, options),
        createEmptyBins: options.createEmptyBins,
        skipSequences: options.skipSequences,
        includeOffline: options.includeOffline,
        groupPathlessByProjectFolder: options.groupPathlessByProjectFolder,
        archiveExistingFolders: options.archiveExistingFolders,
        removeEmptyBins: options.removeEmptyBins
      } : null
    }));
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

  function collectProjectMediaTrackUsages(context) {
    var trackCount = collectionCount(context.tracks);
    var track;
    var clips;
    var clipCount;
    var clip;
    var projectItem;
    var projectItemId;
    var usages;
    var start;
    var end;
    var i;
    var j;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(context.tracks, i);
      clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        projectItem = safeValue(function () { return clip && clip.projectItem ? clip.projectItem : null; }, null);
        projectItemId = safeValue(function () { return projectItem && projectItem.nodeId ? String(projectItem.nodeId) : ""; }, "");
        start = timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN);
        end = timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN);
        if (!projectItemId || !isFinite(start) || !isFinite(end) || start < 0 || end < start) {
          continue;
        }
        usages = context.index["node:" + projectItemId] || [];
        usages.push({
          sequenceKey: context.identity.sequenceKey,
          sequenceID: context.identity.sequenceID,
          sequenceName: context.identity.sequenceName,
          trackType: context.trackType,
          trackIndex: i,
          trackName: safeValue(function () { return String(track.name || ""); }, ""),
          clipIndex: j,
          timelineStart: start,
          timelineEnd: end
        });
        context.index["node:" + projectItemId] = usages;
      }
    }
  }

  function projectMediaUsageIndex(project) {
    var index = {};
    var sequences = safeValue(function () { return project && project.sequences ? project.sequences : null; }, null);
    var count = sequenceCollectionCount(sequences);
    var sequence;
    var identity;
    var i;
    for (i = 0; i < count; i += 1) {
      sequence = itemAt(sequences, i);
      if (!sequence) {
        continue;
      }
      identity = sequenceIdentity(sequence);
      collectProjectMediaTrackUsages({ index: index, identity: identity, trackType: "video", tracks: safeValue(function () { return sequence.videoTracks; }, null) });
      collectProjectMediaTrackUsages({ index: index, identity: identity, trackType: "audio", tracks: safeValue(function () { return sequence.audioTracks; }, null) });
    }
    return index;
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
    var usageIndex;
    var usages;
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
    usageIndex = safeValue(function () { return projectMediaUsageIndex(project); }, {});
    scanCount = Math.min(scanned.length, limit);
    for (i = 0; i < scanCount; i += 1) {
      candidate = safeValue(function () {
        return projectMediaCandidate(scanned[i].item, i, scanned[i].binPath);
      }, null);
      if (candidate) {
        usages = usageIndex["node:" + candidate.projectItemId] || [];
        candidate.usages = usages;
        candidate.usageCount = usages.length;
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
    var projectPanelName = projectName.replace(/\.prproj$/i, "");
    var binNames = trimText(binPath || "").replace(/\\/g, "/").split("/");
    var normalizedBinPath = trimText(binPath || "").replace(/\//g, "\\");
    var binName;
    var labels = [];
    var commandId;
    var i;
    if (!app || !app.findMenuCommandId || !app.executeCommand) {
      return false;
    }
    if (projectName && normalizedBinPath) {
      labels.push(projectName + "\\" + normalizedBinPath);
    }
    if (projectName) {
      labels.push(projectName);
    }
    for (i = binNames.length - 1; i >= 0; i -= 1) {
      binName = trimText(binNames[i]);
      if (binName) {
        labels.push("Bin: " + binName);
        labels.push("저장소: " + binName);
      }
    }
    if (projectName) {
      if (projectPanelName && projectPanelName !== projectName) {
        labels.push("Project: " + projectPanelName);
        labels.push("프로젝트: " + projectPanelName);
      }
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

  function openProjectItemInSourceMonitor(projectItem) {
    var sourceMonitor = safeValue(function () { return app && app.sourceMonitor; }, null);
    var opened;
    if (!sourceMonitor || !sourceMonitor.openProjectItem) {
      throw new Error("현재 Premiere 호스트가 소스 모니터 열기 기능을 제공하지 않습니다.");
    }
    opened = safeValue(function () {
      sourceMonitor.openProjectItem(projectItem);
      return true;
    }, false);
    if (!opened) {
      throw new Error("대상 미디어를 소스 모니터에 열지 못했습니다.");
    }
    return true;
  }

  function selectProjectMediaItem(payload) {
    var projectItemId = trimText(firstValue(payload || {}, ["projectItemId", "nodeId"], ""));
    var project = activeProject();
    var root;
    var scanned;
    var entry = null;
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
    focusProjectPanel(project, entry.binPath || "");
    openProjectItemInSourceMonitor(entry.item);
    return {
      type: "selectProjectMediaItem",
      projectItemId: projectItemId,
      name: safeValue(function () { return String(entry.item.name || ""); }, ""),
      binPath: entry.binPath || "",
      prepared: true
    };
  }

  function confirmProjectMediaItemSelection(payload) {
    var projectItemId = trimText(firstValue(payload || {}, ["projectItemId", "nodeId"], ""));
    var project = activeProject();
    var viewIds;
    var viewProject;
    var selection;
    var selectedNodeId;
    var i;
    var j;
    if (!projectItemId) {
      throw new Error("프로젝트 미디어 선택 확인에 사용할 ProjectItem nodeId가 없습니다.");
    }
    if (!project || !app.getProjectViewIDs || !app.getProjectViewSelection) {
      throw new Error("현재 Premiere 호스트가 프로젝트 패널 선택 확인 기능을 제공하지 않습니다.");
    }
    viewIds = safeValue(function () { return app.getProjectViewIDs(); }, null);
    if (!viewIds || !viewIds.length) {
      throw new Error("활성 프로젝트의 프로젝트 패널 보기를 찾을 수 없습니다.");
    }
    for (i = 0; i < viewIds.length; i += 1) {
      viewProject = safeValue(function () { return app.getProjectFromViewID ? app.getProjectFromViewID(viewIds[i]) : project; }, project);
      if (!projectViewMatchesProject(viewProject, project)) {
        continue;
      }
      selection = safeValue(function () { return app.getProjectViewSelection(viewIds[i]); }, null);
      if (!selection || !selection.length) {
        continue;
      }
      for (j = 0; j < selection.length; j += 1) {
        selectedNodeId = trimText(safeValue(function () { return String(selection[j].nodeId || ""); }, ""));
        if (selectedNodeId === projectItemId) {
          return {
            type: "confirmProjectMediaItemSelection",
            projectItemId: projectItemId,
            selected: true,
            viewId: viewIds[i]
          };
        }
      }
    }
    return {
      type: "confirmProjectMediaItemSelection",
      projectItemId: projectItemId,
      selected: false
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
    if (mode === "numbered") {
      return [];
    }
    if (mode === "mediaType") {
      return ["Video", "Audio", "Images", "MOGRT", "Premiere Pro", "After Effects", "Captions", "Sequences", "Other"];
    }
    if (mode === "offline") {
      return ["Offline or Missing", "프로젝트 항목"];
    }
    return [];
  }

  function utilityNumberedGroupName(item) {
    var kind = projectItemMediaKind(item);
    if (kind === "premiere" || kind === "afterEffects") {
      return "프로젝트";
    }
    if (kind === "sequence") {
      return "Sequences";
    }
    if (kind === "video") {
      return "영상";
    }
    if (kind === "image") {
      return "이미지";
    }
    if (kind === "audio") {
      return "오디오";
    }
    return "기타";
  }

  function utilityExistingNumberedGroups(root, rootBinName, groupOrder) {
    var result = { names: {}, maxPosition: 0 };
    var targetRoot = findChildBin(root, rootBinName);
    var count;
    var child;
    var childName;
    var match;
    var position;
    var label;
    var i;
    var j;
    if (!targetRoot) {
      return result;
    }
    count = childCount(targetRoot);
    for (i = 0; i < count; i += 1) {
      child = childAt(targetRoot, i);
      childName = safeValue(function () { return child && child.name ? String(child.name || "") : ""; }, "");
      if (!child || !projectItemIsBin(child)) {
        continue;
      }
      match = /^(\d+)\.\s*(.+)$/.exec(trimText(childName));
      if (!match) {
        continue;
      }
      position = integerNumber(match[1], 0, 0, 999999);
      if (position > result.maxPosition) {
        result.maxPosition = position;
      }
      label = trimText(match[2]);
      for (j = 0; j < groupOrder.length; j += 1) {
        if (lowerText(label) === lowerText(groupOrder[j]) && !result.names[groupOrder[j]]) {
          result.names[groupOrder[j]] = trimText(childName);
          break;
        }
      }
    }
    return result;
  }

  function utilityItemIsInTargetBin(item, targetBinPath) {
    var itemName = trimText(safeValue(function () { return String(item && item.name ? item.name : ""); }, ""));
    var itemParts = safeValue(function () { return String(item && item.treePath ? item.treePath : ""); }, "").replace(/\\/g, "/").split("/");
    var targetParts = String(targetBinPath || "").replace(/\\/g, "/").split("/");
    var cleanItemParts = [];
    var cleanTargetParts = [];
    var offset;
    var i;
    for (i = 0; i < itemParts.length; i += 1) {
      if (trimText(itemParts[i])) {
        cleanItemParts.push(trimText(itemParts[i]));
      }
    }
    for (i = 0; i < targetParts.length; i += 1) {
      if (trimText(targetParts[i])) {
        cleanTargetParts.push(trimText(targetParts[i]));
      }
    }
    if (!itemName || !cleanTargetParts.length || !cleanItemParts.length || lowerText(cleanItemParts[cleanItemParts.length - 1]) !== lowerText(itemName)) {
      return false;
    }
    cleanItemParts.pop();
    if (cleanItemParts.length < cleanTargetParts.length) {
      return false;
    }
    offset = cleanItemParts.length - cleanTargetParts.length;
    for (i = 0; i < cleanTargetParts.length; i += 1) {
      if (lowerText(cleanItemParts[offset + i]) !== lowerText(cleanTargetParts[i])) {
        return false;
      }
    }
    return true;
  }

  function utilityGroupName(item, options) {
    var mode = options.organizeMode;
    var fileState = utilityFileState(item);
    if (mode === "numbered") {
      return utilityNumberedGroupName(item);
    }
    if (projectItemIsSequence(item)) {
      return "Sequences";
    }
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

  function utilityLegacyRootBinName(name, rootBinName) {
    var normalizedName = lowerText(name);
    var prefix = lowerText(rootBinName) + "-";
    var suffix;
    if (!normalizedName || !prefix || normalizedName.indexOf(prefix) !== 0) {
      return false;
    }
    suffix = normalizedName.substr(prefix.length);
    return !!suffix && /^\d+$/.test(suffix);
  }

  function utilityItemIsInsideLegacyRoot(item, rootBinName) {
    var treePath = safeValue(function () { return String(item && item.treePath ? item.treePath : ""); }, "");
    var parts = treePath.replace(/\\/g, "/").split("/");
    var i;
    for (i = 0; i < parts.length; i += 1) {
      if (utilityLegacyRootBinName(trimText(parts[i]), rootBinName)) {
        return true;
      }
    }
    return false;
  }

  function utilityLegacyRootBins(root, rootBinName) {
    var result = [];
    var count = childCount(root);
    var child;
    var childName;
    var i;
    for (i = 0; i < count; i += 1) {
      child = childAt(root, i);
      childName = safeValue(function () { return child && child.name ? String(child.name || "") : ""; }, "");
      if (child && projectItemIsBin(child) && utilityLegacyRootBinName(childName, rootBinName)) {
        result.push(child);
      }
    }
    return result;
  }

  function utilityBinTreeHasProjectItems(bin) {
    var count = childCount(bin);
    var child;
    var i;
    for (i = 0; i < count; i += 1) {
      child = childAt(bin, i);
      if (!child) {
        continue;
      }
      if (!projectItemIsBin(child) || utilityBinTreeHasProjectItems(child)) {
        return true;
      }
    }
    return false;
  }

  function utilityRemoveEmptyLegacyRootBins(root, rootBinName, result) {
    var legacyRoots = utilityLegacyRootBins(root, rootBinName);
    var legacyRoot;
    var legacyName;
    var deleteResult;
    var i;
    for (i = 0; i < legacyRoots.length; i += 1) {
      legacyRoot = legacyRoots[i];
      legacyName = safeValue(function () { return String(legacyRoot.name || ""); }, "");
      if (utilityBinTreeHasProjectItems(legacyRoot)) {
        result.legacyRootBinsPreserved += 1;
        continue;
      }
      try {
        if (!legacyRoot.deleteBin) {
          throw new Error("Project folder does not support deleteBin().");
        }
        deleteResult = legacyRoot.deleteBin();
        if (deleteResult === false) {
          throw new Error("deleteBin() returned false.");
        }
        result.legacyRootBinsRemoved += 1;
      } catch (deleteError) {
        result.legacyRootBinsPreserved += 1;
        result.warnings.push("Could not remove empty legacy organization folder " + legacyName + ": " + String(deleteError));
      }
    }
  }

  function utilityRemoveEmptyBins(parent, protectedBin, result) {
    var count = childCount(parent);
    var child;
    var childName;
    var deleteResult;
    var i;
    for (i = count - 1; i >= 0; i -= 1) {
      child = childAt(parent, i);
      if (!child || !projectItemIsBin(child)) {
        continue;
      }
      utilityRemoveEmptyBins(child, protectedBin, result);
      if (child === protectedBin || childCount(child) > 0) {
        continue;
      }
      childName = safeValue(function () { return String(child.name || ""); }, "");
      try {
        if (!child.deleteBin) {
          throw new Error("Project folder does not support deleteBin().");
        }
        deleteResult = child.deleteBin();
        if (deleteResult === false) {
          throw new Error("deleteBin() returned false.");
        }
        result.emptyBinsRemoved += 1;
      } catch (deleteError) {
        result.emptyBinRemovalFailed += 1;
        result.warnings.push("Could not remove empty Project folder " + childName + ": " + String(deleteError));
      }
    }
  }

  function utilityResolvedRootBinName(root, options) {
    var rootName = safeBinName(options.rootBinName, "Forder");
    if (!rootName) {
      return "";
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
      if (utilityLegacyRootBinName(childName, rootBinName)) {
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
    var rootBinName = safeBinName(firstValue(payload || {}, ["rootBinName"], "Forder"), "Forder");
    var removeEmptyBins = booleanValue(firstValue(payload || {}, ["removeEmptyBins"], false), false);
    var createEmptyBins = booleanValue(firstValue(payload || {}, ["createEmptyBins"], false), false) && !removeEmptyBins;
    if (rawMode === "numbered" || rawMode === "ordered") {
      mode = "numbered";
    } else if (rawMode === "mediatype" || rawMode === "type") {
      mode = "mediaType";
    } else if (rawMode === "sourcefolder" || rawMode === "source") {
      mode = "sourceFolder";
    } else if (rawMode === "date" || rawMode === "modified") {
      mode = "date";
    } else if (rawMode === "offline" || rawMode === "missing") {
      mode = "offline";
    }
    if (utilityLegacyRootBinName(rootBinName, "TF Organized")) {
      rootBinName = "TF Organized";
    } else if (utilityLegacyRootBinName(rootBinName, "Forder")) {
      rootBinName = "Forder";
    }
    return {
      organizeMode: mode,
      rootBinName: rootBinName,
      reuseExistingBins: true,
      createEmptyBins: createEmptyBins,
      skipSequences: booleanValue(firstValue(payload || {}, ["skipSequences"], false), false),
      includeOffline: booleanValue(firstValue(payload || {}, ["includeOffline"], true), true),
      groupPathlessByProjectFolder: booleanValue(firstValue(payload || {}, ["groupPathlessByProjectFolder"], true), true),
      archiveExistingFolders: booleanValue(firstValue(payload || {}, ["archiveExistingFolders"], false), false),
      removeEmptyBins: removeEmptyBins,
      limit: integerNumber(firstValue(payload || {}, ["limit", "maxItems"], 5000), 5000, 1, 20000)
    };
  }

  function utilityOrganizationPlan(payload, shouldApply) {
    var project = activeProject();
    var root;
    var options = utilityOptions(payload || {});
    var items;
    var nestedSequenceIndex;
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
    var parentGroup;
    var parentGroupKey;
    var binInfo;
    var moveResult;
    var targetBinPath;
    var nestedSequence;
    var nestedBinName = "중첩";
    var identity;
    var archiveCandidates;
    var archiveName;
    var legacyRoots;
    var numberedGroupOrder = ["프로젝트", "Sequences", "영상", "이미지", "오디오", "기타"];
    var numberedGroupPresent = {};
    var numberedGroupNames = {};
    var existingNumberedGroups;
    var numberedPosition = 0;
    var i;
    if (!project) {
      throw new Error("Premiere Pro project is not open.");
    }
    root = safeValue(function () { return project.rootItem; }, null);
    if (!root) {
      throw new Error("Project root item is unavailable.");
    }
    items = projectItemsForOrganize(payload || {}, options.limit);
    nestedSequenceIndex = utilityNestedSequenceIndex(project);
    signature = utilityProjectSignature(project, items, options, nestedSequenceIndex);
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
      removeEmptyBins: options.removeEmptyBins,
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
      legacyRootBinsFound: 0,
      legacyRootBinsRemoved: 0,
      legacyRootBinsPreserved: 0,
      emptyBinsRemoved: 0,
      emptyBinRemovalFailed: 0,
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
    legacyRoots = utilityLegacyRootBins(root, result.rootBinName);
    result.legacyRootBinsFound = legacyRoots.length;
    archiveCandidates = options.archiveExistingFolders ? utilityExistingRootFolderCandidates(root, targetRoot, result.rootBinName) : [];
    if (options.archiveExistingFolders && archiveCandidates.length) {
      archiveName = safeBinName("기존 폴더", "Existing Folders");
      result.archiveFolderName = archiveName;
      result.archiveFolderPath = result.rootBinName ? result.rootBinName + "/" + archiveName : archiveName;
      result.existingFolderArchiveCount = archiveCandidates.length;
      targetBins.push({ name: archiveName, path: result.archiveFolderPath, count: archiveCandidates.length, archive: true });
    }
    if (options.organizeMode === "numbered") {
      existingNumberedGroups = utilityExistingNumberedGroups(root, result.rootBinName, numberedGroupOrder);
      numberedPosition = existingNumberedGroups.maxPosition;
      for (i = 0; i < items.length; i += 1) {
        item = items[i];
        if (!item || projectItemIsBin(item)) {
          continue;
        }
        if (options.skipSequences && projectItemIsSequence(item) && !utilityItemIsInsideLegacyRoot(item, result.rootBinName)) {
          continue;
        }
        groupName = utilityNumberedGroupName(item);
        numberedGroupPresent[groupName] = true;
      }
      for (i = 0; i < numberedGroupOrder.length; i += 1) {
        groupName = numberedGroupOrder[i];
        if (!numberedGroupPresent[groupName]) {
          continue;
        }
        safeName = existingNumberedGroups.names[groupName];
        if (!safeName) {
          numberedPosition += 1;
          safeName = safeBinName(String(numberedPosition) + ". " + groupName, "Other");
        }
        numberedGroupNames[groupName] = safeName;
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
      targetBins.sort(function (left, right) {
        return integerNumber(String(left && left.name || "").split(".")[0], 0, 0, 999999) - integerNumber(String(right && right.name || "").split(".")[0], 0, 0, 999999);
      });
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
      if (options.skipSequences && projectItemIsSequence(item) && !utilityItemIsInsideLegacyRoot(item, result.rootBinName)) {
        result.skipped += 1;
        continue;
      }
      groupName = utilityGroupName(item, options);
      if (!groupName) {
        result.unchangedCount += 1;
        continue;
      }
      if (options.organizeMode === "numbered") {
        groupName = numberedGroupNames[groupName] || groupName;
      }
      safeName = safeBinName(groupName, "Other");
      identity = utilityItemIdentity(item, i);
      nestedSequence = !!(identity.isSequence && identity.nodeId && nestedSequenceIndex["node:" + identity.nodeId]);
      targetBinPath = result.rootBinName + "/" + safeName;
      parentGroupKey = safeName.toLowerCase();
      parentGroup = groups[parentGroupKey];
      if (nestedSequence) {
        if (!parentGroup) {
          parentGroup = { name: safeName, count: 0, bin: null, binEntry: { name: safeName, path: targetBinPath, count: 0 } };
          groups[parentGroupKey] = parentGroup;
          targetBins.push(parentGroup.binEntry);
        }
        targetBinPath += "/" + nestedBinName;
        key = targetBinPath.toLowerCase();
      } else {
        key = parentGroupKey;
      }
      group = groups[key];
      if (!group) {
        group = {
          name: nestedSequence ? nestedBinName : safeName,
          parentName: nestedSequence ? safeName : "",
          count: 0,
          bin: null,
          binEntry: { name: nestedSequence ? nestedBinName : safeName, path: targetBinPath, count: 0 }
        };
        groups[key] = group;
        targetBins.push(group.binEntry);
      }
      if (utilityItemIsInTargetBin(item, targetBinPath)) {
        result.unchangedCount += 1;
        continue;
      }
      group.count += 1;
      group.binEntry.count = group.count;
      result.plannedMoves.push({
        sourceProjectItem: identity,
        name: identity.name,
        treePath: identity.treePath,
        mediaPath: identity.mediaPath,
        extension: identity.extension,
        mediaKind: identity.mediaKind,
        targetBin: group.name,
        targetBinPath: targetBinPath
      });
      result.plannedMoveCount += 1;
      if (shouldApply) {
        try {
          if (!group.bin) {
            if (group.parentName) {
              parentGroup = groups[group.parentName.toLowerCase()];
              if (!parentGroup.bin) {
                binInfo = ensureChildBin(targetRoot, group.parentName);
                parentGroup.bin = binInfo.bin;
                if (binInfo.created) {
                  result.binsCreated += 1;
                } else {
                  result.binsReused += 1;
                }
              }
              binInfo = ensureChildBin(parentGroup.bin, group.name);
            } else {
              binInfo = ensureChildBin(targetRoot, group.name);
            }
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
            targetBinPath: targetBinPath,
            error: String(moveError)
          });
        }
      }
    }
    if (shouldApply && options.archiveExistingFolders) {
      utilityArchiveExistingFolders(root, targetRoot, result);
    }
    if (shouldApply) {
      utilityRemoveEmptyLegacyRootBins(root, result.rootBinName, result);
      if (options.removeEmptyBins) {
        utilityRemoveEmptyBins(root, targetRoot, result);
      }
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
    if (!payload || !isArray(payload.plannedMoves) || !payload.projectSignature) {
      throw new Error("Utility folder organization requires reviewed plannedMoves and projectSignature from preview.");
    }
    return utilityOrganizationPlan(payload || {}, true);
  }

  // Disabled utility host implementations are stored in host/utility-chapter.disabled.jsx and host/utility-subtitle-removal.disabled.jsx; they are intentionally not evaluated.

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

  function removeFrameExportFiles(outputPath) {
    var files = [new File(outputPath), new File(outputPath + ".png")];
    var file;
    var i;
    for (i = 0; i < files.length; i += 1) {
      file = files[i];
      if (file.exists && !file.remove()) {
        throw new Error("기존 재생 헤드 미리보기 이미지를 교체하지 못했습니다: " + file.fsName);
      }
    }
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

  function zoomInSequenceFormat(sequence) {
    var settings = safeValue(function () { return sequence && sequence.getSettings ? sequence.getSettings() : null; }, null) || {};
    return {
      frameWidth: Math.max(1, numeric(firstValue(settings, ["videoFrameWidth", "frameWidth"], 1920), 1920)),
      frameHeight: Math.max(1, numeric(firstValue(settings, ["videoFrameHeight", "frameHeight"], 1080), 1080)),
      frameRate: sequenceFrameRate(sequence)
    };
  }

  function zoomInPlayheadTarget(sequence) {
    var targets = selectedTimelineClips(sequence);
    var tracks = safeValue(function () { return sequence.videoTracks; }, null);
    var trackCount = collectionCount(tracks);
    var track;
    var clips;
    var clipCount;
    var clip;
    var target = null;
    var start;
    var end;
    var playhead = activePlayerSeconds(sequence);
    var tolerance = sequenceFrameDurationSeconds(sequence) * 0.5;
    var trackIndex;
    var clipIndex;
    for (clipIndex = 0; clipIndex < targets.length; clipIndex += 1) {
      start = timeSeconds(safeValue(function () { return targets[clipIndex].clip.start; }, null), NaN);
      end = timeSeconds(safeValue(function () { return targets[clipIndex].clip.end; }, null), NaN);
      if (!isNaN(start) && !isNaN(end) && playhead >= start - tolerance && playhead <= end + tolerance &&
          (!target || targets[clipIndex].trackIndex > target.trackIndex)) {
        target = targets[clipIndex];
      }
    }
    if (!target && targets.length) {
      target = targets[0];
      for (clipIndex = 1; clipIndex < targets.length; clipIndex += 1) {
        if (targets[clipIndex].trackIndex > target.trackIndex) target = targets[clipIndex];
      }
    }
    if (!target) {
      for (trackIndex = trackCount - 1; trackIndex >= 0; trackIndex -= 1) {
        track = itemAt(tracks, trackIndex);
        clips = safeValue(function () { return track && track.clips; }, null);
        clipCount = collectionCount(clips);
        for (clipIndex = 0; clipIndex < clipCount; clipIndex += 1) {
          clip = itemAt(clips, clipIndex);
          start = timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN);
          end = timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN);
          if (!isNaN(start) && !isNaN(end) && playhead >= start - tolerance && playhead <= end + tolerance) {
            target = { mediaType: "video", trackIndex: trackIndex, clipIndex: clipIndex, clip: clip };
            break;
          }
        }
        if (target) {
          break;
        }
      }
    }
    if (!target) {
      throw new Error("현재 타임라인 인디케이터 위치에 비디오 클립이 없습니다.");
    }
    target.timelineStart = timeSeconds(safeValue(function () { return target.clip.start; }, null), NaN);
    target.timelineEnd = timeSeconds(safeValue(function () { return target.clip.end; }, null), NaN);
    target.clipName = safeValue(function () { return String(target.clip.name || ""); }, "Selected clip");
    start = target.timelineStart;
    end = target.timelineEnd;
    if (isNaN(start) || isNaN(end) || end <= start) {
      throw new Error("인디케이터 위치 클립의 타임라인 범위를 확인하지 못했습니다.");
    }
    return target;
  }

  function maskToMotionComponent(clip) {
    var components = safeValue(function () { return clip && clip.components; }, null);
    var count = collectionCount(components);
    var component;
    var text;
    var i;
    for (i = 0; i < count; i += 1) {
      component = itemAt(components, i);
      text = zoomInComponentText(component);
      if ((text.indexOf("adbe motion") >= 0 || text.indexOf("모션") >= 0 || text.indexOf("モーション") >= 0 || trimText(text) === "motion") &&
          text.indexOf("transform") < 0 && text.indexOf("변형") < 0 && findZoomInProperty(component, "position")) {
        return component;
      }
    }
    return null;
  }

  function maskToMotionPositionPair(value, fallback) {
    if (!isArray(value) || value.length < 2 || !isFinite(Number(value[0])) || !isFinite(Number(value[1]))) {
      return fallback;
    }
    return [Number(value[0]), Number(value[1])];
  }

  function maskToMotionScalar(value, fallback) {
    var number = Number(value);
    return isFinite(number) ? number : fallback;
  }

  function maskToMotionCornerPinComponent(clip) {
    var components = safeValue(function () { return clip && clip.components; }, null);
    var count = collectionCount(components);
    var component;
    var text;
    var i;
    for (i = count - 1; i >= 0; i -= 1) {
      component = itemAt(components, i);
      text = zoomInComponentText(component);
      if (text.indexOf("corner pin") >= 0 || text.indexOf("cornerpin") >= 0 || text.indexOf("모퉁이 고정") >= 0 || text.indexOf("コーナーピン") >= 0) {
        return component;
      }
    }
    return null;
  }

  function maskToMotionCornerProperty(component, corner) {
    var patterns = {
      upperLeft: ["upper left", "왼쪽 위", "좌측 상단", "左上"],
      upperRight: ["upper right", "오른쪽 위", "우측 상단", "右上"],
      lowerRight: ["lower right", "오른쪽 아래", "우측 하단", "右下"],
      lowerLeft: ["lower left", "왼쪽 아래", "좌측 하단", "左下"]
    };
    var properties = safeValue(function () { return component && component.properties; }, null);
    var count = collectionCount(properties);
    var names = patterns[corner] || [];
    var property;
    var text;
    var i;
    var j;
    for (i = 0; i < count; i += 1) {
      property = itemAt(properties, i);
      text = zoomInPropertyText(property);
      for (j = 0; j < names.length; j += 1) {
        if (text.indexOf(names[j]) >= 0) return property;
      }
    }
    return null;
  }

  function inspectMaskToMotionTarget(payload) {
    var options = payload || {};
    var sequence = requireAudioTimelineSequence();
    var hasExplicitTarget = options.trackIndex !== undefined && options.clipIndex !== undefined;
    var target = hasExplicitTarget ? maskToMotionTargetFromPayload(sequence, options) : zoomInPlayheadTarget(sequence);
    var format = zoomInSequenceFormat(sequence);
    var component = maskToMotionComponent(target.clip);
    var positionProperty;
    var playheadSeconds;
    var positionAtStart;
    var positionAtPlayhead;
    var scaleProperty;
    var rotationProperty;
    var scaleAtStart;
    var scaleAtPlayhead;
    var rotationAtStart;
    var rotationAtPlayhead;
    var transformComponent;
    var ensuredTransform;
    var transformAdded = false;
    var transformPosition;
    var transformScale;
    var transformRotation;
    var transformSnapshot;
    var cornerComponent;
    var cornerProperties;
    var cornerValues;
    var positionSpace;
    var hasCornerValues;
    var i;
    var fallback = [format.frameWidth / 2, format.frameHeight / 2];
    var nodeId;
    if (!component) {
      throw new Error("선택 클립의 내장 Motion 효과를 찾지 못했습니다.");
    }
    positionProperty = findZoomInProperty(component, "position");
    if (!positionProperty) {
      throw new Error("선택 클립의 Motion > Position 속성을 찾지 못했습니다.");
    }
    playheadSeconds = Math.max(target.timelineStart, Math.min(target.timelineEnd, activePlayerSeconds(sequence)));
    positionAtStart = maskToMotionPositionPair(zoomInPropertyValue(positionProperty, makeTime(target.timelineStart), fallback), fallback);
    positionAtPlayhead = maskToMotionPositionPair(zoomInPropertyValue(positionProperty, makeTime(playheadSeconds), positionAtStart), positionAtStart);
    scaleProperty = findZoomInProperty(component, "scale");
    rotationProperty = findZoomInProperty(component, "rotation");
    scaleAtStart = maskToMotionScalar(zoomInPropertyValue(scaleProperty, makeTime(target.timelineStart), 100), 100);
    scaleAtPlayhead = maskToMotionScalar(zoomInPropertyValue(scaleProperty, makeTime(playheadSeconds), scaleAtStart), scaleAtStart);
    rotationAtStart = maskToMotionScalar(zoomInPropertyValue(rotationProperty, makeTime(target.timelineStart), 0), 0);
    rotationAtPlayhead = maskToMotionScalar(zoomInPropertyValue(rotationProperty, makeTime(playheadSeconds), rotationAtStart), rotationAtStart);
    positionSpace = Math.abs(positionAtStart[0]) <= 2 && Math.abs(positionAtStart[1]) <= 2 ? "normalized" : "pixels";
    if (options.ensureTransform) {
      ensuredTransform = ensureZoomInTransformComponent(sequence, target);
      transformComponent = ensuredTransform.component;
      transformAdded = Boolean(ensuredTransform.added);
    } else {
      transformComponent = zoomInTransformComponent(target.clip);
    }
    transformPosition = transformComponent ? findZoomInProperty(transformComponent, "position") : null;
    transformScale = transformComponent ? findZoomInProperty(transformComponent, "scale") : null;
    transformRotation = transformComponent ? findZoomInProperty(transformComponent, "rotation") : null;
    transformSnapshot = {
      available: Boolean(transformComponent && transformPosition && transformScale && transformRotation),
      positionSpace: transformPosition ? (Math.abs(maskToMotionPositionPair(zoomInPropertyValue(transformPosition, makeTime(target.timelineStart), fallback), fallback)[0]) <= 2 ? "normalized" : "pixels") : "pixels",
      positionAtStart: transformPosition ? maskToMotionPositionPair(zoomInPropertyValue(transformPosition, makeTime(target.timelineStart), fallback), fallback) : fallback,
      positionAtPlayhead: transformPosition ? maskToMotionPositionPair(zoomInPropertyValue(transformPosition, makeTime(playheadSeconds), fallback), fallback) : fallback,
      scaleAtStart: transformScale ? maskToMotionScalar(zoomInPropertyValue(transformScale, makeTime(target.timelineStart), 100), 100) : 100,
      scaleAtPlayhead: transformScale ? maskToMotionScalar(zoomInPropertyValue(transformScale, makeTime(playheadSeconds), 100), 100) : 100,
      rotationAtStart: transformRotation ? maskToMotionScalar(zoomInPropertyValue(transformRotation, makeTime(target.timelineStart), 0), 0) : 0,
      rotationAtPlayhead: transformRotation ? maskToMotionScalar(zoomInPropertyValue(transformRotation, makeTime(playheadSeconds), 0), 0) : 0
    };
    if (options.ensureTransform) transformSnapshot.added = transformAdded;
    cornerComponent = maskToMotionCornerPinComponent(target.clip);
    cornerProperties = cornerComponent ? [
      maskToMotionCornerProperty(cornerComponent, "upperLeft"),
      maskToMotionCornerProperty(cornerComponent, "upperRight"),
      maskToMotionCornerProperty(cornerComponent, "lowerRight"),
      maskToMotionCornerProperty(cornerComponent, "lowerLeft")
    ] : [];
    hasCornerValues = cornerProperties.length === 4;
    for (i = 0; i < cornerProperties.length; i += 1) {
      if (!cornerProperties[i]) hasCornerValues = false;
    }
    cornerValues = [];
    if (hasCornerValues) {
      for (i = 0; i < cornerProperties.length; i += 1) {
        cornerValues.push(maskToMotionPositionPair(zoomInPropertyValue(cornerProperties[i], makeTime(target.timelineStart), [0, 0]), [0, 0]));
      }
    }
    nodeId = safeValue(function () {
      return target.clip && target.clip.projectItem ? String(target.clip.projectItem.nodeId || "") : "";
    }, "");
    return {
      type: "inspectMaskToMotionTarget",
      clipName: target.clipName,
      trackIndex: target.trackIndex,
      clipIndex: target.clipIndex,
      nodeId: nodeId,
      clipStartTicks: Math.round(target.timelineStart * TICKS_PER_SECOND),
      clipEndTicks: Math.round(target.timelineEnd * TICKS_PER_SECOND),
      playheadTicks: Math.round(playheadSeconds * TICKS_PER_SECOND),
      projectPath: safeValue(function () { return String(app.project.path || ""); }, ""),
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      sequenceID: sequenceIdentity(sequence).sequenceID,
      frameWidth: format.frameWidth,
      frameHeight: format.frameHeight,
      positionSpace: positionSpace,
      positionAtStart: positionAtStart,
      positionAtPlayhead: positionAtPlayhead,
      motion: {
        positionSpace: positionSpace,
        positionAtStart: positionAtStart,
        positionAtPlayhead: positionAtPlayhead,
        scaleAtStart: scaleAtStart,
        scaleAtPlayhead: scaleAtPlayhead,
        rotationAtStart: rotationAtStart,
        rotationAtPlayhead: rotationAtPlayhead
      },
      transform: transformSnapshot,
      cornerPin: {
        available: cornerValues.length === 4,
        positionSpace: cornerValues.length && Math.abs(cornerValues[0][0]) <= 2 && Math.abs(cornerValues[0][1]) <= 2 ? "normalized" : "pixels",
        cornersAtStart: cornerValues
      }
    };
  }

  function saveMaskToMotionProject() {
    var project = activeProject();
    var projectPath;
    var saved;
    if (!project) {
      throw new Error("열린 Premiere 프로젝트가 없습니다.");
    }
    projectPath = trimText(safeValue(function () { return String(project.path || ""); }, ""));
    if (!projectPath) {
      throw new Error("Premiere 프로젝트를 먼저 이름을 지정해 저장하세요.");
    }
    if (typeof project.save !== "function") {
      throw new Error("현재 Premiere 호스트에서 프로젝트 저장 기능을 사용할 수 없습니다.");
    }
    saved = project.save();
    if (saved === false) {
      throw new Error("Premiere 프로젝트 저장이 취소되었거나 실패했습니다.");
    }
    return {
      type: "saveMaskToMotionProject",
      projectPath: projectPath
    };
  }

  function maskToMotionTargetFromPayload(sequence, options) {
    var identity = sequenceIdentity(sequence);
    var trackIndex = Math.floor(numeric(options.trackIndex, -1));
    var clipIndex = Math.floor(numeric(options.clipIndex, -1));
    var tracks;
    var track;
    var clips;
    var clip;
    var nodeId;
    if (options.sequenceID && String(options.sequenceID) !== identity.sequenceID) {
      throw new Error("활성 시퀀스가 마스크를 불러온 시퀀스와 다릅니다.");
    }
    tracks = safeValue(function () { return sequence.videoTracks; }, null);
    track = itemAt(tracks, trackIndex);
    clips = safeValue(function () { return track && track.clips; }, null);
    clip = itemAt(clips, clipIndex);
    if (!clip) {
      throw new Error("마스크를 불러온 타임라인 클립을 찾지 못했습니다.");
    }
    nodeId = safeValue(function () {
      return clip.projectItem ? String(clip.projectItem.nodeId || "") : "";
    }, "");
    if (options.nodeId && nodeId && String(options.nodeId) !== nodeId) {
      throw new Error("선택 클립이 마스크를 불러온 원본 클립과 다릅니다.");
    }
    return {
      clip: clip,
      trackIndex: trackIndex,
      clipIndex: clipIndex,
      nodeId: nodeId,
      timelineStart: timeSeconds(safeValue(function () { return clip.start; }, null), NaN),
      timelineEnd: timeSeconds(safeValue(function () { return clip.end; }, null), NaN),
      sourceIn: timeSeconds(safeValue(function () { return clip.inPoint; }, null), 0),
      clipName: safeValue(function () { return String(clip.name || ""); }, "Selected clip")
    };
  }

  function listMaskToMotionLayerTargets(payload) {
    var options = payload || {};
    var sequence = requireAudioTimelineSequence();
    var identity = sequenceIdentity(sequence);
    var tracks;
    var track;
    var clips;
    var clip;
    var rangeStart = Number(options.rangeStartTicks) / TICKS_PER_SECOND;
    var rangeEnd = Number(options.rangeEndTicks) / TICKS_PER_SECOND;
    var clipStart;
    var clipEnd;
    var nodeId;
    var targets = [];
    var trackIndex;
    var clipIndex;
    if (options.sequenceID && String(options.sequenceID) !== identity.sequenceID) {
      throw new Error("활성 시퀀스가 마스크를 불러온 시퀀스와 다릅니다.");
    }
    if (!isFinite(rangeStart) || !isFinite(rangeEnd) || rangeEnd <= rangeStart) {
      throw new Error("레이어 부착 범위가 올바르지 않습니다.");
    }
    tracks = safeValue(function () { return sequence.videoTracks; }, null);
    for (trackIndex = 0; trackIndex < collectionCount(tracks); trackIndex += 1) {
      track = itemAt(tracks, trackIndex);
      clips = safeValue(function () { return track && track.clips; }, null);
      for (clipIndex = 0; clipIndex < collectionCount(clips); clipIndex += 1) {
        if (trackIndex === Math.floor(numeric(options.sourceTrackIndex, -1)) &&
            clipIndex === Math.floor(numeric(options.sourceClipIndex, -1))) {
          continue;
        }
        clip = itemAt(clips, clipIndex);
        clipStart = timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN);
        clipEnd = timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN);
        if (!clip || !isFinite(clipStart) || !isFinite(clipEnd) || clipStart >= rangeEnd || clipEnd <= rangeStart) {
          continue;
        }
        nodeId = safeValue(function () {
          return clip.projectItem ? String(clip.projectItem.nodeId || "") : "";
        }, "");
        targets.push({
          clipName: safeValue(function () { return String(clip.name || ""); }, "Video clip"),
          trackName: "V" + String(trackIndex + 1),
          trackIndex: trackIndex,
          clipIndex: clipIndex,
          nodeId: nodeId,
          sequenceID: identity.sequenceID,
          clipStartTicks: Math.round(clipStart * TICKS_PER_SECOND),
          clipEndTicks: Math.round(clipEnd * TICKS_PER_SECOND),
          selected: Boolean(safeValue(function () { return clip.isSelected(); }, false))
        });
      }
    }
    return {
      type: "listMaskToMotionLayerTargets",
      sequenceID: identity.sequenceID,
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      targets: targets
    };
  }

  function maskToMotionTime(ticks) {
    var time = new Time();
    time.ticks = String(Math.round(Number(ticks)));
    return time;
  }

  function applyMaskToMotionPosition(payload) {
    var options = payload || {};
    var sequence = requireAudioTimelineSequence();
    var target = maskToMotionTargetFromPayload(sequence, options);
    var component = maskToMotionComponent(target.clip);
    var positionProperty;
    var inputKeyframes = isArray(options.keyframes) ? options.keyframes : [];
    var keyframes = [];
    var removal;
    var keyframe;
    var value;
    var ticks;
    var clipStartTicks = Math.round(target.timelineStart * TICKS_PER_SECOND);
    var clipEndTicks = Math.round(target.timelineEnd * TICKS_PER_SECOND);
    var i;
    if (!component) {
      throw new Error("선택 클립의 내장 Motion 효과를 찾지 못했습니다.");
    }
    positionProperty = findZoomInProperty(component, "position");
    if (!positionProperty || typeof positionProperty.setTimeVarying !== "function" || typeof positionProperty.setValueAtKey !== "function") {
      throw new Error("Motion > Position 속성이 키프레임 API를 제공하지 않습니다.");
    }
    for (i = 0; i < inputKeyframes.length; i += 1) {
      ticks = Number(inputKeyframes[i] && inputKeyframes[i].ticks);
      value = maskToMotionPositionPair(inputKeyframes[i] && inputKeyframes[i].value, null);
      if (!isFinite(ticks) || !value || ticks < clipStartTicks || ticks > clipEndTicks) {
        throw new Error("변환할 Motion Position 키프레임 데이터가 올바르지 않습니다.");
      }
      keyframes.push({ ticks: ticks, time: maskToMotionTime(ticks), value: value });
    }
    keyframes.sort(function (left, right) { return left.ticks - right.ticks; });
    if (!keyframes.length) {
      throw new Error("변환할 Motion Position 키프레임이 없습니다.");
    }
    removal = removeZoomInKeyframes(positionProperty, keyframes[0].time, keyframes[keyframes.length - 1].time, "replace-range");
    positionProperty.setTimeVarying(true);
    for (i = 0; i < keyframes.length; i += 1) {
      keyframe = keyframes[i];
      if (typeof positionProperty.addKey === "function") {
        try { positionProperty.addKey(keyframe.time); } catch (_) {}
      }
      positionProperty.setValueAtKey(keyframe.time, keyframe.value, i === keyframes.length - 1 ? 1 : 0);
    }
    if (typeof positionProperty.setInterpolationTypeAtKey === "function") {
      for (i = 0; i < keyframes.length; i += 1) {
        positionProperty.setInterpolationTypeAtKey(keyframes[i].time, 0, i === keyframes.length - 1 ? 1 : 0);
      }
    }
    return {
      type: "applyMaskToMotionPosition",
      clipName: target.clipName,
      trackIndex: target.trackIndex,
      clipIndex: target.clipIndex,
      keyframeCount: keyframes.length,
      removedKeyframeCount: removal.removedCount,
      preservedKeyframeCount: removal.preservedCount,
      startTicks: keyframes[0].ticks,
      endTicks: keyframes[keyframes.length - 1].ticks,
      message: target.clipName + "의 Motion > Position에 마스크 추적 키 " + keyframes.length + "개를 적용했습니다."
    };
  }

  function maskToMotionTrackKeyframes(input, kind, target) {
    var source = isArray(input) ? input : [];
    var result = [];
    var startTicks = Math.round(target.timelineStart * TICKS_PER_SECOND);
    var endTicks = Math.round(target.timelineEnd * TICKS_PER_SECOND);
    var sourceInTicks = Math.round(target.sourceIn * TICKS_PER_SECOND);
    var ticks;
    var value;
    var i;
    for (i = 0; i < source.length; i += 1) {
      ticks = Number(source[i] && source[i].ticks);
      value = source[i] && source[i].value;
      if (kind === "point") value = maskToMotionPositionPair(value, null);
      if (kind === "number") value = maskToMotionScalar(value, NaN);
      if (!isFinite(ticks) || value === null || typeof value === "undefined" || (kind === "number" && isNaN(value)) || ticks < startTicks || ticks > endTicks) {
        throw new Error("변환할 모션 키프레임 데이터가 올바르지 않습니다.");
      }
      result.push({ ticks: ticks, time: maskToMotionTime(sourceInTicks + ticks - startTicks), value: value, interpolation: 0 });
    }
    result.sort(function (left, right) { return left.ticks - right.ticks; });
    if (!result.length) throw new Error("변환할 모션 키프레임이 없습니다.");
    return result;
  }

  function maskToMotionApplyProperty(property, input, kind, target, label) {
    var keyframes;
    if (!property) throw new Error(label + " 속성을 찾지 못했습니다.");
    keyframes = maskToMotionTrackKeyframes(input, kind, target);
    return setMaskToMotionKeyframes(property, keyframes, label);
  }

  function setMaskToMotionKeyframes(property, keyframes, label) {
    var removal;
    var keyframe;
    var keySeconds;
    var expectedCount;
    var i;
    if (!property || typeof property.setTimeVarying !== "function" || typeof property.addKey !== "function" || typeof property.setValueAtKey !== "function" || typeof property.getKeys !== "function") {
      throw new Error(label + " 속성이 키프레임 API를 제공하지 않습니다.");
    }
    if (typeof property.areKeyframesSupported === "function" && !property.areKeyframesSupported()) {
      throw new Error(label + " 속성은 키프레임을 지원하지 않습니다.");
    }
    removal = removeZoomInKeyframes(property, keyframes[0].time, keyframes[keyframes.length - 1].time, "replace-range");
    property.setTimeVarying(true);
    if (typeof property.isTimeVarying === "function" && !property.isTimeVarying()) {
      throw new Error(label + " 속성의 키프레임 모드를 켜지 못했습니다.");
    }
    for (i = 0; i < keyframes.length; i += 1) {
      keyframe = keyframes[i];
      keySeconds = timeSeconds(keyframe.time, NaN);
      property.addKey(keySeconds);
      property.setValueAtKey(keySeconds, keyframe.value, i === keyframes.length - 1 ? 1 : 0);
    }
    if (typeof property.setInterpolationTypeAtKey !== "function") {
      throw new Error(label + " 속성이 시간 보간 API를 제공하지 않습니다.");
    }
    for (i = 0; i < keyframes.length; i += 1) {
      property.setInterpolationTypeAtKey(timeSeconds(keyframes[i].time, NaN), keyframes[i].interpolation, i === keyframes.length - 1 ? 1 : 0);
    }
    expectedCount = removal.preservedCount + keyframes.length;
    if (zoomInKeyframeCount(property) !== expectedCount) {
      throw new Error(label + " 키프레임이 Premiere에 저장되지 않았습니다. 대상 클립을 다시 선택한 뒤 변환하세요.");
    }
    return {
      writtenCount: keyframes.length,
      removedCount: removal.removedCount,
      preservedCount: removal.preservedCount
    };
  }

  function maskToMotionMergeStats(summary, result) {
    summary.propertyCount += 1;
    summary.keyframeCount = Math.max(summary.keyframeCount, result.writtenCount);
    summary.writtenKeyframeCount += result.writtenCount;
    summary.removedKeyframeCount += result.removedCount;
    summary.preservedKeyframeCount += result.preservedCount;
  }

  function applyMaskToMotion(payload) {
    var options = payload || {};
    var sequence = requireAudioTimelineSequence();
    var target = maskToMotionTargetFromPayload(sequence, options);
    var outputMode = String(options.outputMode || "motion");
    var tracks = options.tracks || {};
    var component;
    var ensured;
    var cornerKeys;
    var cornerTracks;
    var cornerNames;
    var cornerProperty;
    var singleTrack;
    var scaleProperties;
    var summary = {
      propertyCount: 0,
      keyframeCount: 0,
      writtenKeyframeCount: 0,
      removedKeyframeCount: 0,
      preservedKeyframeCount: 0
    };
    var i;
    var j;
    if (outputMode === "motion") {
      component = maskToMotionComponent(target.clip);
      if (!component) throw new Error("선택 클립의 내장 Motion 효과를 찾지 못했습니다.");
    } else if (outputMode === "transform") {
      ensured = ensureZoomInTransformComponent(sequence, target);
      component = ensured.component;
    } else if (outputMode === "cornerPin") {
      component = maskToMotionCornerPinComponent(target.clip);
      if (!component) throw new Error("선택 클립에 Corner Pin 효과를 먼저 추가하세요.");
    } else {
      throw new Error("지원하지 않는 마스크 모션 출력 방식입니다.");
    }
    if (outputMode === "cornerPin") {
      cornerKeys = maskToMotionTrackKeyframes(tracks.cornerPin, "corners", target);
      cornerTracks = [[], [], [], []];
      cornerNames = ["upperLeft", "upperRight", "lowerRight", "lowerLeft"];
      for (i = 0; i < cornerKeys.length; i += 1) {
        if (!isArray(cornerKeys[i].value) || cornerKeys[i].value.length !== 4) {
          throw new Error("Corner Pin 꼭짓점 키프레임 데이터가 올바르지 않습니다.");
        }
        for (j = 0; j < 4; j += 1) {
          singleTrack = maskToMotionPositionPair(cornerKeys[i].value[j], null);
          if (!singleTrack) throw new Error("Corner Pin 꼭짓점 키프레임 데이터가 올바르지 않습니다.");
          cornerTracks[j].push({ ticks: cornerKeys[i].ticks, value: singleTrack });
        }
      }
      for (i = 0; i < 4; i += 1) {
        cornerProperty = maskToMotionCornerProperty(component, cornerNames[i]);
        maskToMotionMergeStats(summary, maskToMotionApplyProperty(cornerProperty, cornerTracks[i], "point", target, "Corner Pin"));
      }
    } else {
      if (isArray(tracks.position) && tracks.position.length) {
        maskToMotionMergeStats(summary, maskToMotionApplyProperty(findZoomInProperty(component, "position"), tracks.position, "point", target, "Position"));
      }
      if (isArray(tracks.scale) && tracks.scale.length) {
        if (outputMode === "transform") {
          scaleProperties = zoomInTransformScaleProperties(component);
          if (!scaleProperties.length) {
            maskToMotionApplyProperty(null, tracks.scale, "number", target, "Scale");
          }
          for (i = 0; i < scaleProperties.length; i += 1) {
            maskToMotionMergeStats(summary, maskToMotionApplyProperty(scaleProperties[i], tracks.scale, "number", target, "Scale"));
          }
        } else {
          maskToMotionMergeStats(summary, maskToMotionApplyProperty(findZoomInProperty(component, "scale"), tracks.scale, "number", target, "Scale"));
        }
      }
      if (isArray(tracks.rotation) && tracks.rotation.length) {
        maskToMotionMergeStats(summary, maskToMotionApplyProperty(findZoomInProperty(component, "rotation"), tracks.rotation, "number", target, "Rotation"));
      }
      if (!summary.propertyCount) throw new Error("적용할 Position, Scale 또는 Rotation 키프레임이 없습니다.");
    }
    return {
      type: "applyMaskToMotion",
      outputMode: outputMode,
      clipName: target.clipName,
      trackIndex: target.trackIndex,
      clipIndex: target.clipIndex,
      propertyCount: summary.propertyCount,
      keyframeCount: summary.keyframeCount,
      writtenKeyframeCount: summary.writtenKeyframeCount,
      removedKeyframeCount: summary.removedKeyframeCount,
      preservedKeyframeCount: summary.preservedKeyframeCount,
      transformAdded: outputMode === "transform" && ensured ? ensured.added : false,
      message: target.clipName + "에 마스크 모션 " + summary.keyframeCount + "개를 적용했습니다."
    };
  }

  function setMaskToMotionTargetSelection(payload) {
    var options = payload || {};
    var sequence = requireAudioTimelineSequence();
    var target = maskToMotionTargetFromPayload(sequence, options);
    var selected = options.selected === false ? 0 : 1;
    if (!target.clip || typeof target.clip.setSelected !== "function") {
      throw new Error("마스크 모션 타깃 선택을 갱신할 수 없습니다.");
    }
    target.clip.setSelected(selected, 1);
    return {
      type: "setMaskToMotionTargetSelection",
      clipName: target.clipName,
      selected: selected === 1
    };
  }

  function utilityZoomTimeEqual(left, right) {
    return typeof left === "number" && isFinite(left) && isFinite(right) && Math.abs(left - right) < 0.0000001;
  }

  function utilityZoomTarget(payload, strict) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence).sequenceID;
    var snapshot = payload.target || payload;
    var targets = selectedTimelineClips(sequence);
    var videos = [];
    for (var i = 0; i < targets.length; i += 1) {
      if (targets[i].mediaType === "video" && targets[i].trackIndex >= 0) videos.push(targets[i]);
    }
    if (videos.length !== 1) throw new Error("타임라인에서 비디오 클립 하나만 선택해 주세요.");
    var target = videos[0];
    target.sequence = sequence;
    target.sequenceID = identity;
    target.clipStart = timeSeconds(target.clip.start, NaN);
    target.clipEnd = timeSeconds(target.clip.end, NaN);
    target.timelineStart = target.clipStart;
    target.timelineEnd = target.clipEnd;
    target.clipNodeId = String(target.clip.nodeId || "");
    if (!target.clipNodeId || !isFinite(target.clipStart) || !(target.clipEnd > target.clipStart)) throw new Error("선택 클립의 고유 ID 또는 타임라인 길이를 확인할 수 없습니다.");
    if ((snapshot.sequenceID && String(snapshot.sequenceID) !== String(identity)) ||
        (strict && (!snapshot.sequenceID || snapshot.clipNodeId !== target.clipNodeId ||
         snapshot.trackIndex !== target.trackIndex || snapshot.clipIndex !== target.clipIndex ||
         !utilityZoomTimeEqual(snapshot.clipStart, target.clipStart) || !utilityZoomTimeEqual(snapshot.clipEnd, target.clipEnd)))) {
      throw new Error("시퀀스 또는 선택 클립이 변경되었습니다. 시퀀스 사용으로 다시 불러오세요.");
    }
    if (strict) {
      var format = zoomInSequenceFormat(sequence);
      if (snapshot.frameWidth !== format.frameWidth || snapshot.frameHeight !== format.frameHeight || !utilityZoomTimeEqual(snapshot.frameRate, format.frameRate)) {
        throw new Error("시퀀스 화면 크기 또는 프레임 속도가 변경되었습니다. 시퀀스 사용으로 다시 불러오세요.");
      }
    }
    return target;
  }

  function utilityZoomProperties(component) {
    if (!component) throw new Error("선택 클립의 모션 또는 Transform을 찾을 수 없습니다.");
    var anchor = null;
    for (var i = 0; i < collectionCount(component.properties); i += 1) {
      var property = itemAt(component.properties, i);
      if (/anchor|기준점|고정점|アンカー/.test(zoomInPropertyText(property))) anchor = property;
      if (property.isTimeVarying && property.isTimeVarying()) throw new Error("모션 또는 Transform 키프레임이 있는 클립은 지원하지 않습니다. 기존 애니메이션을 먼저 확인해 주세요.");
      if (/skew|기울이기|왜곡|スキュー/.test(zoomInPropertyText(property)) && Math.abs(Number(property.getValue())) > 0.000001) throw new Error("기울이기가 설정된 Transform은 지원하지 않습니다.");
    }
    var result = { position: findZoomInProperty(component, "position"), scale: findZoomInProperty(component, "scale"),
      scales: zoomInTransformScaleProperties(component), uniform: findZoomInProperty(component, "uniform"), rotation: findZoomInProperty(component, "rotation"), anchor: anchor };
    if (!result.position || !result.scale || !result.anchor || !result.uniform || !result.rotation) throw new Error("모션의 위치·비율·중앙 앵커 속성을 확인할 수 없습니다.");
    var rotation = Number(result.rotation.getValue());
    if (!isFinite(rotation) || Math.abs(rotation) > 0.00001) throw new Error("회전된 클립은 지원하지 않습니다. 모션 회전을 0도로 설정해 주세요.");
    if (!result.uniform.getValue()) throw new Error("균일 비율이 해제된 클립은 먼저 모션의 균일 비율을 켜 주세요.");
    return result;
  }

  function utilityZoomPixelAspect(value) {
    var text = String(value === undefined || value === null ? "" : value).replace(/\s/g, "");
    var pair = text.match(/^(\d+(?:\.\d+)?)[\/:](\d+(?:\.\d+)?)$/);
    var number = pair ? Number(pair[1]) / Number(pair[2]) : Number(text);
    return isFinite(number) && number > 0 ? number : null;
  }

  function utilityZoomSource(target, format) {
    var item = target.clip.projectItem;
    var metadata = safeValue(function () { return String(item.getProjectMetadata()); }, "");
    var info = metadata.match(/<(?:[\w.-]+:)?Column\.Intrinsic\.VideoInfo\b[^>]*>([^<]+)</i) ||
      metadata.match(/(?:[\w.-]+:)?Column\.Intrinsic\.VideoInfo\s*=\s*["']([^"']+)["']/i);
    var videoInfo = info ? info[1] : "";
    if (!videoInfo && item && item.getProjectColumnsMetadata) {
      var columns = safeValue(function () { return parseJson(item.getProjectColumnsMetadata()); }, []);
      for (var i = 0; i < columns.length; i += 1) {
        if (/VideoInfo/i.test(String(columns[i].ColumnID || ""))) videoInfo = String(columns[i].ColumnValue || "");
      }
    }
    var dimensions = videoInfo.replace(/,/g, "").replace(/&times;|&#215;/g, "x").match(/(\d+)\s*[x×]\s*(\d+)/i);
    var width = dimensions ? Number(dimensions[1]) : null;
    var height = dimensions ? Number(dimensions[2]) : null;
    if (!(width > 0 && height > 0)) {
      var xmp = safeValue(function () { return String(item.getXMPMetadata()); }, "");
      var frame = xmp.match(/<(?:[\w.-]+:)?videoFrameSize\b[\s\S]*?(?:<\/(?:[\w.-]+:)?videoFrameSize>|\/>)/i);
      var body = frame ? frame[0] : "";
      var w = body.match(/(?:[\w.-]+:)?w\s*=\s*["'](\d+)["']/i) || body.match(/<(?:[\w.-]+:)?w>(\d+)</i);
      var h = body.match(/(?:[\w.-]+:)?h\s*=\s*["'](\d+)["']/i) || body.match(/<(?:[\w.-]+:)?h>(\d+)</i);
      width = w ? Number(w[1]) : null;
      height = h ? Number(h[1]) : null;
    }
    var interpretation = safeValue(function () { return item.getFootageInterpretation(); }, null);
    var sourcePAR = utilityZoomPixelAspect(interpretation && interpretation.pixelAspectRatio);
    var sequencePAR = utilityZoomPixelAspect(target.sequence.getSettings().videoPixelAspectRatio) || 1;
    if (!sourcePAR) {
      var parMatch = videoInfo.match(/\(([\d.\/:]+)\)/);
      if (parMatch) sourcePAR = utilityZoomPixelAspect(parMatch[1]);
    }
    if (!(width > 0 && height > 0)) throw new Error("원본 클립의 해상도를 읽지 못했습니다. Project 패널의 비디오 정보와 원본 미디어 연결 상태를 확인해 주세요.");
    if (!sourcePAR) throw new Error("원본 클립의 픽셀 비율을 읽지 못했습니다. 푸티지 해석 설정을 확인해 주세요.");
    return { sourceWidth: width, sourceHeight: height, sourcePixelAspectRatio: sourcePAR,
      sequencePixelAspectRatio: sequencePAR,
      coverageWidth: width * sourcePAR / (format.frameWidth * sequencePAR), coverageHeight: height / format.frameHeight };
  }

  function utilityZoomTransform(target) {
    var found = null;
    for (var i = 0; i < collectionCount(target.clip.components); i += 1) {
      var component = itemAt(target.clip.components, i);
      var name = lowerText(String(component.matchName || "")).replace(/^ae\./, "");
      if (name !== "adbe geometry2" && name !== "adbe transform") continue;
      if (found) throw new Error("Transform이 여러 개인 클립은 지원하지 않습니다. 클립을 중첩한 뒤 다시 사용해 주세요.");
      found = component;
    }
    return found;
  }

  function utilityZoomPoint(value, format, anchorSpace) {
    if (!isArray(value) || value.length < 2 || !isFinite(Number(value[0])) || !isFinite(Number(value[1]))) {
      throw new Error("모션 또는 Transform 좌표를 읽을 수 없습니다.");
    }
    var normalized = Math.abs(Number(value[0])) <= 2 && Math.abs(Number(value[1])) <= 2;
    var unitWidth = anchorSpace ? anchorSpace.unitWidth : (normalized ? 1 : format.frameWidth);
    var unitHeight = anchorSpace ? anchorSpace.unitHeight : (normalized ? 1 : format.frameHeight);
    return { value: [Number(value[0]) / unitWidth, Number(value[1]) / unitHeight], unitWidth: unitWidth, unitHeight: unitHeight };
  }

  function utilityZoomSnapshot(target) {
    var format = zoomInSequenceFormat(target.sequence);
    var base = utilityZoomProperties(maskToMotionComponent(target.clip));
    var source = utilityZoomSource(target, format);
    var sourceFormat = { frameWidth: source.sourceWidth, frameHeight: source.sourceHeight };
    var baseAnchor = utilityZoomPoint(base.anchor.getValue(), sourceFormat);
    var basePositionSpace = { unitWidth: baseAnchor.unitWidth === 1 ? 1 : format.frameWidth,
      unitHeight: baseAnchor.unitHeight === 1 ? 1 : format.frameHeight };
    var basePosition = utilityZoomPoint(base.position.getValue(), format, basePositionSpace).value;
    var baseScale = Number(base.scale.getValue());
    if (!isFinite(baseScale) || !(baseScale > 0)) throw new Error("기본 모션 비율을 확인할 수 없습니다.");
    var component = utilityZoomTransform(target);
    var transform = component ? utilityZoomProperties(component) : null;
    var transformAnchor = transform ? utilityZoomPoint(transform.anchor.getValue(), sourceFormat) : null;
    var position = transform ? utilityZoomPoint(transform.position.getValue(), sourceFormat, transformAnchor).value : [0.5, 0.5];
    var anchor = transformAnchor ? transformAnchor.value : [0.5, 0.5];
    var scale = transform ? Number(transform.scale.getValue()) : 100;
    if (!isArray(position) || !isArray(anchor) || !isFinite(Number(position[0])) || !isFinite(Number(position[1])) ||
        !isFinite(Number(anchor[0])) || !isFinite(Number(anchor[1])) || !(scale > 0)) throw new Error("Transform 좌표를 읽을 수 없습니다.");
    var baseFactor = baseScale / 100;
    var coverageX = source.coverageWidth * baseFactor;
    var coverageY = source.coverageHeight * baseFactor;
    var centerX = basePosition[0] + (Number(position[0]) + (0.5 - anchor[0]) * scale / 100 - baseAnchor.value[0]) * coverageX;
    var centerY = basePosition[1] + (Number(position[1]) + (0.5 - anchor[1]) * scale / 100 - baseAnchor.value[1]) * coverageY;
    return { sequenceID: target.sequenceID, sequenceName: String(target.sequence.name || ""), clipNodeId: target.clipNodeId,
      trackIndex: target.trackIndex, clipIndex: target.clipIndex, clipStart: target.clipStart, clipEnd: target.clipEnd,
      clipName: String(target.clip.name || ""), frameWidth: format.frameWidth, frameHeight: format.frameHeight, frameRate: format.frameRate,
      positionX: centerX, positionY: centerY, scale: scale, sourceWidth: source.sourceWidth, sourceHeight: source.sourceHeight,
      sourcePixelAspectRatio: source.sourcePixelAspectRatio, sequencePixelAspectRatio: source.sequencePixelAspectRatio,
      coverageWidth: coverageX, coverageHeight: coverageY, guardCoverageWidth: coverageX, guardCoverageHeight: coverageY,
      basePositionX: basePosition[0], basePositionY: basePosition[1], baseAnchorX: baseAnchor.value[0], baseAnchorY: baseAnchor.value[1],
      baseMotionScale: baseScale, transformPresent: !!component, transformEngine: "premiere-transform-static",
      coverageNote: "원본 " + source.sourceWidth + " × " + source.sourceHeight + " → 시퀀스 " + format.frameWidth + " × " + format.frameHeight + ". 기본 모션을 유지해 배치를 계산합니다.",
      playheadTime: activePlayerSeconds(target.sequence), maxOffsetSeconds: utilityZoomSeekBounds(target).last - target.clipStart,
      projectPath: safeValue(function () { return String(app.project.path || ""); }, "") };
  }

  function inspectUtilityZoomTarget(payload) {
    return utilityZoomSnapshot(utilityZoomTarget(payload, false));
  }

  function utilityZoomValuesEqual(actual, expected) {
    if (isArray(expected)) {
      return isArray(actual) && actual.length === expected.length &&
        Math.abs(Number(actual[0]) - expected[0]) < 0.000001 && Math.abs(Number(actual[1]) - expected[1]) < 0.000001;
    }
    return isFinite(Number(actual)) && Math.abs(Number(actual) - Number(expected)) < 0.000001;
  }

  function applyUtilityZoomTransform(payload) {
    var target = utilityZoomTarget(payload, true);
    var snapshot = utilityZoomSnapshot(target);
    var scale = Number(payload.scale);
    var x = Number(payload.positionX);
    var y = Number(payload.positionY);
    if (!isFinite(scale) || scale < 50 || scale > 200 || !isFinite(x) || !isFinite(y)) throw new Error("비율은 50~200%, 위치는 유효한 좌표여야 합니다.");
    if (payload.preventMargins !== false) {
      if (!snapshot.guardCoverageWidth || !snapshot.guardCoverageHeight) throw new Error("원본 해상도와 픽셀 비율을 확인하지 못해 여백 방지를 계산할 수 없습니다.");
      scale = Math.max(scale, 100 / snapshot.guardCoverageWidth, 100 / snapshot.guardCoverageHeight);
      if (scale > 200.000001) throw new Error("이 원본은 200% 이내에서 화면을 채울 수 없습니다. 여백 방지를 해제하거나 다른 클립을 사용해 주세요.");
      scale = Math.min(scale, 200);
      var halfWidth = snapshot.guardCoverageWidth * scale / 200;
      var halfHeight = snapshot.guardCoverageHeight * scale / 200;
      x = Math.max(1 - halfWidth, Math.min(halfWidth, x));
      y = Math.max(1 - halfHeight, Math.min(halfHeight, y));
    }
    var ensured = ensureZoomInTransformComponent(target.sequence, target, function (clip) {
      return utilityZoomTransform({ clip: clip });
    });
    var motion;
    try { motion = utilityZoomProperties(ensured.component); }
    catch (propertyError) { throw new Error(String(propertyError) + (ensured.added ? " / 추가된 Transform 효과는 타임라인에 남아 있습니다." : "")); }
    var effectX = snapshot.baseAnchorX + (x - snapshot.basePositionX) / snapshot.coverageWidth;
    var effectY = snapshot.baseAnchorY + (y - snapshot.basePositionY) / snapshot.coverageHeight;
    var effectFormat = { frameWidth: snapshot.sourceWidth, frameHeight: snapshot.sourceHeight };
    var anchorPoint = utilityZoomPoint(motion.anchor.getValue(), effectFormat);
    var positionPoint = utilityZoomPoint(motion.position.getValue(), effectFormat, anchorPoint);
    var writes = [{ property: motion.anchor, value: [0.5 * anchorPoint.unitWidth, 0.5 * anchorPoint.unitHeight], name: "중앙 앵커" },
      { property: motion.uniform, value: true, name: "균일 비율" }];
    var i;
    for (i = 0; i < motion.scales.length; i += 1) {
      writes.push({ property: motion.scales[i], value: scale, name: "비율 " + (i + 1) });
    }
    writes.push({ property: motion.position, value: [effectX * positionPoint.unitWidth, effectY * positionPoint.unitHeight], name: "위치" });
    for (i = 0; i < writes.length; i += 1) {
      if (typeof writes[i].property.setValue !== "function") throw new Error(writes[i].name + " 속성을 변경할 수 없습니다.");
      writes[i].oldValue = writes[i].property.getValue();
    }
    try {
      for (i = 0; i < writes.length; i += 1) {
        var result = writes[i].property.setValue(writes[i].value, i === writes.length - 1 ? 1 : 0);
        if (result !== undefined && result !== 0 && result !== true) throw new Error(writes[i].name + " 설정 실패: " + result);
        if (!utilityZoomValuesEqual(writes[i].property.getValue(), writes[i].value)) throw new Error(writes[i].name + " 설정값 검증 실패");
      }
    } catch (error) {
      var rollbackError = "";
      for (var j = Math.min(i, writes.length - 1); j >= 0; j -= 1) {
        try {
          writes[j].property.setValue(writes[j].oldValue, 1);
          if (!utilityZoomValuesEqual(writes[j].property.getValue(), writes[j].oldValue)) throw new Error("복원값 불일치");
        } catch (restoreError) { rollbackError += " / " + writes[j].name + " 복원 실패: " + restoreError; }
      }
      throw new Error(String(error) + rollbackError + (ensured.added ? " / 추가된 Transform 효과는 타임라인에 남아 있습니다." : ""));
    }
    var applied = utilityZoomSnapshot(target);
    applied.transformAdded = ensured.added;
    return applied;
  }

  function utilityZoomSeekBounds(target) {
    var duration = sequenceFrameDurationSeconds(target.sequence);
    var first = Math.ceil(target.clipStart / duration - 0.000001) * duration;
    var last = (Math.ceil(target.clipEnd / duration - 0.000001) - 1) * duration;
    if (last < first) throw new Error("선택 클립 범위에 미리보기 가능한 시퀀스 프레임이 없습니다.");
    return { first: first, last: last, duration: duration };
  }

  function seekUtilityZoomTarget(payload) {
    var target = utilityZoomTarget(payload, true);
    var bounds = utilityZoomSeekBounds(target);
    var offset = Number(payload.offsetSeconds);
    if (!isFinite(offset)) throw new Error("미리보기 위치가 올바르지 않습니다.");
    var maxOffset = bounds.last - target.clipStart;
    var seconds = Math.max(bounds.first, Math.min(bounds.last, Math.round((target.clipStart + offset) / bounds.duration) * bounds.duration));
    offset = seconds - target.clipStart;
    var time = new Time();
    time.seconds = seconds;
    var result = target.sequence.setPlayerPosition(String(time.ticks));
    if (result !== undefined && result !== 0 && result !== true) throw new Error("타임라인 미리보기 이동 실패: " + result);
    return { playheadTime: time.seconds, offsetSeconds: offset, maxOffsetSeconds: maxOffset };
  }

  function inspectZoomInTarget() {
    var sequence = requireActiveSequence();
    var target = zoomInPlayheadTarget(sequence);
    var format = zoomInSequenceFormat(sequence);
    return {
      type: "inspectZoomInTarget",
      clipName: target.clipName,
      trackIndex: target.trackIndex,
      clipIndex: target.clipIndex,
      clipStart: target.timelineStart,
      clipEnd: target.timelineEnd,
      playheadTime: activePlayerSeconds(sequence),
      projectPath: safeValue(function () { return String(app.project.path || ""); }, ""),
      sequenceName: safeValue(function () { return String(sequence.name || ""); }, ""),
      sequenceID: sequenceIdentity(sequence).sequenceID,
      frameWidth: format.frameWidth,
      frameHeight: format.frameHeight,
      frameRate: format.frameRate
    };
  }

  function refreshZoomInTargetClip(sequence, target) {
    var tracks = safeValue(function () { return sequence.videoTracks; }, null);
    var track = itemAt(tracks, target.trackIndex);
    var clips = safeValue(function () { return track.clips; }, null);
    var clip = itemAt(clips, target.clipIndex);
    var count = collectionCount(clips);
    var i;
    if (sameTimelineClip(clip, target.clip)) {
      target.clip = clip;
      return clip;
    }
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      if (sameTimelineClip(clip, target.clip)) {
        target.clip = clip;
        target.clipIndex = i;
        return clip;
      }
    }
    return target.clip;
  }

  function zoomInComponentText(component) {
    return lowerText(
      safeValue(function () { return String(component.displayName || ""); }, "") + " " +
      safeValue(function () { return String(component.name || ""); }, "") + " " +
      safeValue(function () { return String(component.matchName || ""); }, "")
    );
  }

  function zoomInPropertyText(property) {
    return lowerText(
      safeValue(function () { return String(property.displayName || ""); }, "") + " " +
      safeValue(function () { return String(property.name || ""); }, "") + " " +
      safeValue(function () { return String(property.matchName || ""); }, "")
    );
  }

  function findZoomInProperty(component, kind) {
    var properties = safeValue(function () { return component.properties; }, null);
    var count = collectionCount(properties);
    var property;
    var text;
    var scaleFallback = null;
    var i;
    for (i = 0; i < count; i += 1) {
      property = itemAt(properties, i);
      text = zoomInPropertyText(property);
      if (kind === "uniform" && ((text.indexOf("uniform") >= 0 && text.indexOf("scale") >= 0) ||
          (text.indexOf("균일") >= 0 && text.indexOf("비율") >= 0) || text.indexOf("縦横比") >= 0)) {
        return property;
      }
      if (kind === "position" && (text.indexOf("position") >= 0 || text.indexOf("위치") >= 0 || text.indexOf("位置") >= 0)) {
        return property;
      }
      if (kind === "rotation" && (text.indexOf("rotation") >= 0 || text.indexOf("회전") >= 0 || text.indexOf("回転") >= 0)) {
        return property;
      }
      if (kind === "scale" && (text.indexOf("scale") >= 0 || text.indexOf("비율") >= 0 || text.indexOf("スケール") >= 0)) {
        if (text.indexOf("uniform") >= 0 || text.indexOf("균일") >= 0 || text.indexOf("縦横比") >= 0) {
          continue;
        }
        if (text.indexOf("width") >= 0 || text.indexOf("폭") >= 0 || text.indexOf("幅") >= 0) {
          continue;
        }
        if (text.indexOf("height") >= 0 || text.indexOf("높이") >= 0 || text.indexOf("高さ") >= 0) {
          scaleFallback = scaleFallback || property;
          continue;
        }
        return property;
      }
      if (kind === "shutter" && ((text.indexOf("shutter") >= 0 && text.indexOf("angle") >= 0) || text.indexOf("셔터 각도") >= 0 || text.indexOf("シャッター角度") >= 0) &&
          text.indexOf("use ") < 0 && text.indexOf("composition") < 0 && text.indexOf("사용") < 0 && text.indexOf("コンポジション") < 0) {
        return property;
      }
    }
    return kind === "scale" ? scaleFallback : null;
  }

  function zoomInTransformScaleProperties(component) {
    var properties = safeValue(function () { return component.properties; }, null);
    var count = collectionCount(properties);
    var property;
    var text;
    var genericProperty = null;
    var heightProperty = null;
    var widthProperty = null;
    var i;
    for (i = 0; i < count; i += 1) {
      property = itemAt(properties, i);
      text = zoomInPropertyText(property);
      if (text.indexOf("scale") < 0 && text.indexOf("비율") < 0 && text.indexOf("スケール") < 0) continue;
      if (text.indexOf("uniform") >= 0 || text.indexOf("균일") >= 0 || text.indexOf("縦横比") >= 0) continue;
      if (text.indexOf("width") >= 0 || text.indexOf("폭") >= 0 || text.indexOf("너비") >= 0 || text.indexOf("幅") >= 0) {
        widthProperty = widthProperty || property;
      } else if (text.indexOf("height") >= 0 || text.indexOf("높이") >= 0 || text.indexOf("高さ") >= 0) {
        heightProperty = heightProperty || property;
      } else {
        genericProperty = genericProperty || property;
      }
    }
    if (heightProperty && widthProperty) return [heightProperty, widthProperty];
    if (genericProperty) return [genericProperty];
    if (heightProperty) return [heightProperty];
    if (widthProperty) return [widthProperty];
    return [];
  }

  function zoomInTransformComponent(clip) {
    var components = safeValue(function () { return clip.components; }, null);
    var count = collectionCount(components);
    var component;
    var text;
    var i;
    for (i = count - 1; i >= 0; i -= 1) {
      component = itemAt(components, i);
      text = zoomInComponentText(component);
      if (text.indexOf("geometry2") >= 0 || text.indexOf("adbe geometry") >= 0 || text.indexOf("adbe transform") >= 0 || text.indexOf("transform") >= 0 || text.indexOf("변형") >= 0 || text.indexOf("トランスフォーム") >= 0) {
        if (findZoomInProperty(component, "position") && findZoomInProperty(component, "scale")) {
          return component;
        }
      }
    }
    return null;
  }

  function zoomInQeVideoTarget(target) {
    var qeSequence;
    var qeTrack;
    var qeClip;
    var count;
    var i;
    if (app && app.enableQE) {
      app.enableQE();
    }
    if (typeof qe === "undefined" || !qe || !qe.project || !qe.project.getActiveSequence) {
      return { ok: false, error: "Premiere QE DOM을 사용할 수 없어 Transform 효과를 추가하지 못했습니다." };
    }
    qeSequence = safeValue(function () { return qe.project.getActiveSequence(); }, null);
    qeTrack = safeValue(function () { return qeSequence && qeSequence.getVideoTrackAt ? qeSequence.getVideoTrackAt(target.trackIndex) : null; }, null);
    if (!qeTrack) {
      return { ok: false, error: "선택 클립의 QE 비디오 트랙을 찾지 못했습니다." };
    }
    qeClip = safeValue(function () { return qeTrack.getItemAt ? qeTrack.getItemAt(target.clipIndex) : null; }, null);
    if (qeTrackItemMatchesTarget(qeClip, target)) {
      return { ok: true, clip: qeClip, itemIndex: target.clipIndex };
    }
    count = Number(safeValue(function () { return qeTrack.numItems; }, 0));
    for (i = 0; i < count; i += 1) {
      qeClip = safeValue(function () { return qeTrack.getItemAt ? qeTrack.getItemAt(i) : null; }, null);
      if (qeTrackItemMatchesTarget(qeClip, target)) {
        return { ok: true, clip: qeClip, itemIndex: i };
      }
    }
    return { ok: false, error: "선택 비디오 클립을 QE 타임라인에서 찾지 못했습니다." };
  }

  function zoomInTransformEffectName(value) {
    var name = lowerText(value);
    return name === "transform" || name === "변형" || name === "トランスフォーム";
  }

  function addZoomInTransformFromCatalog(sequence, target, findComponent) {
    var module;
    var catalog;
    var effects;
    var effect;
    var name;
    var clip;
    var component;
    var errors = [];
    var i;
    try {
      module = loadPremiereEffectsModule();
      catalog = module.listPremiereEffects({});
      effects = catalog && catalog.effects ? catalog.effects : [];
    } catch (error) {
      return { component: null, errors: [String(error)] };
    }
    for (i = 0; i < effects.length; i += 1) {
      effect = effects[i];
      name = firstValue(effect || {}, ["name", "displayName", "label"], "");
      if (!zoomInTransformEffectName(name) || lowerText(effect && effect.effectType) === "audio" || lowerText(effect && effect.itemType) === "preset") {
        continue;
      }
      try {
        module.applyPremiereEffectToSelection({ effect: effect });
      } catch (applyError) {
        errors.push(name + ": " + String(applyError));
      }
      clip = refreshZoomInTargetClip(sequence, target);
      component = (findComponent || zoomInTransformComponent)(clip);
      if (component) {
        return { component: component, errors: errors };
      }
    }
    return { component: null, errors: errors };
  }

  function addZoomInTransformComponent(sequence, target, findComponent) {
    var qeTarget = zoomInQeVideoTarget(target);
    var names = ["AE.ADBE Geometry2", "ADBE Geometry2", "Transform", "변형", "トランスフォーム"];
    var catalogResult;
    var effect = null;
    var beforeCount;
    var clip;
    var component;
    var addResult;
    var attempts = [];
    var i;
    if (!qeTarget.ok) {
      throw new Error(qeTarget.error);
    }
    if (PREMIERE_EFFECTS_ENABLED) {
      catalogResult = addZoomInTransformFromCatalog(sequence, target, findComponent);
      if (catalogResult.component) {
        return { component: catalogResult.component, added: true };
      }
      attempts = attempts.concat(catalogResult.errors || []);
    }
    if (qe.project.getVideoEffectByName) {
      for (i = 0; i < names.length; i += 1) {
        effect = safeValue(function () { return i < 2 ? qe.project.getVideoEffectByName(names[i], true) : qe.project.getVideoEffectByName(names[i]); }, null);
        if (!effect) {
          attempts.push(names[i] + ": 찾지 못함");
          continue;
        }
        beforeCount = componentCountForClip(target.clip);
        try {
          if (typeof qeTarget.clip.addVideoEffect === "function") {
            addResult = qeTarget.clip.addVideoEffect(effect);
          } else if (typeof qeTarget.clip.addEffect === "function") {
            addResult = qeTarget.clip.addEffect(effect);
          } else {
            throw new Error("선택 클립이 효과 추가 메서드를 제공하지 않습니다.");
          }
        } catch (addError) {
          attempts.push(names[i] + ": " + String(addError));
          continue;
        }
        clip = refreshZoomInTargetClip(sequence, target);
        component = (findComponent || zoomInTransformComponent)(clip);
        if (!component && !findComponent && componentCountForClip(clip) > beforeCount) {
          component = componentAtClip(clip, componentCountForClip(clip) - 1);
          if (!findZoomInProperty(component, "position") || !findZoomInProperty(component, "scale")) {
            component = null;
          }
        }
        if (component) {
          return { component: component, added: true };
        }
        attempts.push(names[i] + ": 반환값 " + String(addResult) + ", 컴포넌트 변화 없음");
      }
    }
    throw new Error("Premiere가 Transform 효과를 추가하지 않았습니다. 시도: " + attempts.join(" / "));
  }

  function ensureZoomInTransformComponent(sequence, target, findComponent) {
    var component = (findComponent || zoomInTransformComponent)(target.clip);
    return component ? { component: component, added: false } : addZoomInTransformComponent(sequence, target, findComponent);
  }

  function zoomInNativeComponent(clip) {
    var components = safeValue(function () { return clip.components; }, null);
    var count = collectionCount(components);
    var component;
    var text;
    var i;
    for (i = count - 1; i >= 0; i -= 1) {
      component = itemAt(components, i);
      text = zoomInComponentText(component);
      if (text.indexOf("tf agent zoom") >= 0) {
        return component;
      }
    }
    return null;
  }

  function ensureZoomInNativeComponent(sequence, target) {
    var component = zoomInNativeComponent(target.clip);
    var qeTarget;
    var effect;
    var clip;
    if (component) {
      return { component: component, added: false };
    }
    qeTarget = zoomInQeVideoTarget(target);
    if (!qeTarget.ok || !qe.project.getVideoEffectByName) {
      return null;
    }
    effect = safeValue(function () { return qe.project.getVideoEffectByName("TF Agent Zoom"); }, null);
    if (!effect || typeof qeTarget.clip.addVideoEffect !== "function") {
      return null;
    }
    safeValue(function () { return qeTarget.clip.addVideoEffect(effect); }, null);
    clip = refreshZoomInTargetClip(sequence, target);
    component = zoomInNativeComponent(clip);
    return component ? { component: component, added: true } : null;
  }

  function setZoomInNativeProperty(component, name, value) {
    var properties = safeValue(function () { return component.properties; }, null);
    var count = collectionCount(properties);
    var property;
    var propertyName;
    var i;
    for (i = 0; i < count; i += 1) {
      property = itemAt(properties, i);
      propertyName = safeValue(function () { return String(property.displayName || property.name || ""); }, "");
      if (propertyName === name && typeof property.setValue === "function") {
        property.setValue(value, 1);
        return true;
      }
    }
    return false;
  }

  function neutralizeZoomInNativeComponent(clip) {
    var component = zoomInNativeComponent(clip);
    if (!component) {
      return false;
    }
    if (!setZoomInNativeProperty(component, "Scale", 100)) {
      throw new Error("기존 TF Agent Zoom 효과를 비활성화하지 못했습니다.");
    }
    return true;
  }

  function applyZoomInNativeComponent(sequence, target, values) {
    var ensured = ensureZoomInNativeComponent(sequence, target);
    var names = [
      "Mode", "Curve Mode", "Start", "Zoom In End", "Hold End", "Zoom Out End", "Target X", "Target Y",
      "Scale", "Shutter Angle", "Zoom In Frames", "Zoom Out Frames"
    ];
    var applied = [];
    var i;
    if (!ensured) {
      return null;
    }
    for (i = 0; i < names.length; i += 1) {
      if (!setZoomInNativeProperty(ensured.component, names[i], values[names[i]])) {
        throw new Error("TF Agent Zoom 효과의 " + names[i] + " 값을 적용하지 못했습니다.");
      }
      applied.push(names[i]);
    }
    return { added: ensured.added, applied: applied };
  }

  function zoomInPropertyValue(property, time, fallback) {
    var value;
    value = safeValue(function () {
      if (property && property.isTimeVarying && property.isTimeVarying() && property.getValueAtTime) {
        return property.getValueAtTime(time);
      }
      return property && property.getValue ? property.getValue() : fallback;
    }, fallback);
    return value === null || typeof value === "undefined" ? fallback : value;
  }

  function zoomInCenteredPosition(basePosition, format, transform) {
    var normalized = isArray(basePosition) && basePosition.length >= 2 && Math.abs(Number(basePosition[0])) <= 2 && Math.abs(Number(basePosition[1])) <= 2;
    if (normalized) {
      return [transform.positionX, transform.positionY];
    }
    return [transform.positionX * format.frameWidth, transform.positionY * format.frameHeight];
  }

  function removeZoomInKeyframes(property, startTime, endTime, mode) {
    var keys = safeValue(function () {
      return property && typeof property.getKeys === "function" ? property.getKeys() : null;
    }, null);
    var count = collectionCount(keys);
    var removeAll = mode === "replace-all";
    var startSeconds = timeSeconds(startTime, NaN);
    var endSeconds = timeSeconds(endTime, NaN);
    var matchedCount = 0;
    var key;
    var keySeconds;
    var firstKey;
    var lastKey;
    var i;
    if (!count) {
      return { existingCount: 0, removedCount: 0, preservedCount: 0 };
    }
    for (i = 0; i < count; i += 1) {
      key = itemAt(keys, i);
      keySeconds = timeSeconds(key, NaN);
      if (removeAll || (!isNaN(keySeconds) && keySeconds >= startSeconds - 0.000001 && keySeconds <= endSeconds + 0.000001)) {
        matchedCount += 1;
      }
    }
    if (!matchedCount) {
      return { existingCount: count, removedCount: 0, preservedCount: count };
    }
    if (typeof property.removeKey === "function") {
      for (i = count - 1; i >= 0; i -= 1) {
        key = itemAt(keys, i);
        keySeconds = timeSeconds(key, NaN);
        if (removeAll || (!isNaN(keySeconds) && keySeconds >= startSeconds - 0.000001 && keySeconds <= endSeconds + 0.000001)) {
          property.removeKey(key, 0);
        }
      }
    } else if (typeof property.removeKeyRange === "function") {
      firstKey = itemAt(keys, 0);
      lastKey = itemAt(keys, count - 1);
      property.removeKeyRange(removeAll ? firstKey : startTime, removeAll ? lastKey : endTime, 0);
    } else {
      throw new Error("Transform의 기존 키프레임을 제거할 수 없습니다.");
    }
    return {
      existingCount: count,
      removedCount: matchedCount,
      preservedCount: count - matchedCount
    };
  }

  function zoomInKeyframeCount(property) {
    return collectionCount(safeValue(function () {
      return property && typeof property.getKeys === "function" ? property.getKeys() : null;
    }, null));
  }

  function setZoomInKeyframes(property, keyframes, existingKeyframes) {
    var keyframe;
    var removal;
    var i;
    if (!property || typeof property.setTimeVarying !== "function" || typeof property.setValueAtKey !== "function") {
      throw new Error("Transform 속성이 키프레임 API를 제공하지 않습니다.");
    }
    removal = removeZoomInKeyframes(
      property,
      keyframes[0].time,
      keyframes[keyframes.length - 1].time,
      existingKeyframes
    );
    property.setTimeVarying(true);
    for (i = 0; i < keyframes.length; i += 1) {
      keyframe = keyframes[i];
      if (typeof property.addKey === "function") {
        try { property.addKey(keyframe.time); } catch (_) {}
      }
      property.setValueAtKey(keyframe.time, keyframe.value, i === keyframes.length - 1 ? 1 : 0);
    }
    if (typeof property.setInterpolationTypeAtKey !== "function") {
      throw new Error("Transform 속성이 시간 보간 API를 제공하지 않습니다.");
    }
    for (i = 0; i < keyframes.length; i += 1) {
      keyframe = keyframes[i];
      property.setInterpolationTypeAtKey(
        keyframe.time,
        keyframe.interpolation,
        i === keyframes.length - 1 ? 1 : 0
      );
    }
    return {
      writtenCount: keyframes.length,
      removedCount: removal.removedCount,
      preservedCount: removal.preservedCount
    };
  }

  function zoomInInterpolationTypes(mode) {
    if (mode === "linear") {
      return [0, 0];
    }
    if (mode === "bezier") {
      return [5, 5];
    }
    return [5, 5];
  }

  function setZoomInShutterAngle(property, startTime, endTime, value) {
    var angle = Math.max(0, Math.min(360, numeric(value, 180)));
    var timeVarying;
    if (!property) {
      return false;
    }
    timeVarying = safeValue(function () {
      return property.isTimeVarying && property.isTimeVarying();
    }, false);
    if (timeVarying && typeof property.setValueAtKey === "function") {
      if (typeof property.addKey === "function") {
        try { property.addKey(startTime); } catch (_) {}
        try { property.addKey(endTime); } catch (_) {}
      }
      property.setValueAtKey(startTime, angle, 0);
      property.setValueAtKey(endTime, angle, 1);
      return true;
    }
    if (typeof property.setValue === "function") {
      property.setValue(angle, 1);
      return true;
    }
    return false;
  }

  function setZoomInUniformScale(property) {
    var value;
    if (!property || typeof property.setValue !== "function") {
      return false;
    }
    try {
      property.setValue(true, 1);
    } catch (_) {
      try {
        property.setValue(1, 1);
      } catch (__error) {
        return false;
      }
    }
    value = safeValue(function () {
      return typeof property.getValue === "function" ? property.getValue() : true;
    }, true);
    if (value === false || Number(value) === 0) {
      try {
        property.setValue(1, 1);
        value = safeValue(function () { return property.getValue(); }, true);
      } catch (retryError) {
        return false;
      }
    }
    return !(value === false || Number(value) === 0);
  }

  function applyZoomInTransform(payload) {
    var options = payload || {};
    var selection = options.selection || {};
    var sequence = requireActiveSequence();
    var target = zoomInPlayheadTarget(sequence);
    var format = zoomInSequenceFormat(sequence);
    var ensured;
    var component;
    var positionProperty;
    var scaleProperty;
    var uniformScaleProperty;
    var shutterProperty;
    var playhead = Math.max(target.timelineStart, Math.min(target.timelineEnd, activePlayerSeconds(sequence)));
    var frameDuration = sequenceFrameDurationSeconds(sequence);
    var zoomOut = lowerText(options.mode) === "out";
    var zoomInDurationFrames = Math.max(1, Math.round(Math.max(frameDuration, Math.min(30, numeric(options.zoomInDurationSeconds, numeric(options.durationSeconds, 0.5)))) / frameDuration));
    var holdDurationFrames = zoomOut ? Math.max(1, Math.round(Math.max(frameDuration, Math.min(30, numeric(options.holdDurationSeconds, 1))) / frameDuration)) : 0;
    var zoomOutDurationFrames = zoomOut ? Math.max(1, Math.round(Math.max(frameDuration, Math.min(30, numeric(options.zoomOutDurationSeconds, 0.5))) / frameDuration)) : 0;
    var durationFrames = zoomInDurationFrames + holdDurationFrames + zoomOutDurationFrames;
    var durationSeconds = durationFrames * frameDuration;
    var startSeconds;
    var zoomInEndSeconds;
    var holdEndSeconds;
    var endSeconds;
    var startTime;
    var zoomInEndTime;
    var holdEndTime;
    var endTime;
    var width = Math.max(0.04, Math.min(1, numeric(selection.width, 0.4)));
    var height = Math.max(0.04, Math.min(1, numeric(selection.height, width)));
    var x = Math.max(0, Math.min(1 - width, numeric(selection.x, (1 - width) / 2)));
    var y = Math.max(0, Math.min(1 - height, numeric(selection.y, (1 - height) / 2)));
    var maxScale = Math.max(100, Math.min(2000, numeric(options.maxScale, 150)));
    var targetScale = Math.min(maxScale, 100 / Math.min(width, height));
    var factor = targetScale / 100;
    var minimumPosition = 1 - factor / 2;
    var maximumPosition = factor / 2;
    var centerX = x + width / 2;
    var centerY = y + height / 2;
    var transform = {
      positionX: Math.max(minimumPosition, Math.min(maximumPosition, 0.5 + factor * (0.5 - centerX))),
      positionY: Math.max(minimumPosition, Math.min(maximumPosition, 0.5 + factor * (0.5 - centerY)))
    };
    var hadExistingZoomKeys;
    var basePosition;
    var baseScale;
    var targetPosition;
    var positionKeyframes;
    var scaleKeyframes;
    var positionKeyframeResult;
    var scaleKeyframeResult;
    var interpolationMode = lowerText(options.interpolationMode);
    var requestedEngine = lowerText(options.keyframeEngine);
    var keyframeEngine;
    var existingKeyframes = lowerText(options.existingKeyframes) === "replace-all" ? "replace-all" : "replace-range";
    var interpolationPair;
    var interpolationTypes;
    var nativeResult;
    var existingTransform;
    var existingPositionProperty;
    var existingScaleProperty;
    var editableKeysPresent = false;
    var clipDuration;
    var shutterAngle = Math.max(0, Math.min(360, numeric(options.shutterAngle, 180)));
    if (requestedEngine !== "keyframes" && requestedEngine !== "native") {
      requestedEngine = "auto";
    }
    keyframeEngine = requestedEngine;
    if (interpolationMode !== "bezier" && interpolationMode !== "linear") {
      interpolationMode = "ease";
    }
    interpolationPair = zoomInInterpolationTypes(interpolationMode);
    if (playhead + durationSeconds <= target.timelineEnd - frameDuration) {
      startSeconds = playhead;
      endSeconds = playhead + durationSeconds;
    } else if (playhead - durationSeconds >= target.timelineStart) {
      startSeconds = playhead - durationSeconds;
      endSeconds = playhead;
    } else {
      throw new Error("선택한 줌 인·대기·줌 아웃 시간을 적용하기에 클립 길이가 부족합니다.");
    }
    zoomInEndSeconds = startSeconds + zoomInDurationFrames * frameDuration;
    holdEndSeconds = zoomInEndSeconds + holdDurationFrames * frameDuration;
    startTime = makeTime(startSeconds);
    zoomInEndTime = makeTime(zoomInEndSeconds);
    holdEndTime = makeTime(holdEndSeconds);
    endTime = makeTime(endSeconds);
    clipDuration = Math.max(frameDuration, target.timelineEnd - target.timelineStart);
    existingTransform = zoomInTransformComponent(target.clip);
    if (existingTransform) {
      existingPositionProperty = findZoomInProperty(existingTransform, "position");
      existingScaleProperty = findZoomInProperty(existingTransform, "scale");
      editableKeysPresent = zoomInKeyframeCount(existingPositionProperty) > 0 || zoomInKeyframeCount(existingScaleProperty) > 0;
    }
    if (keyframeEngine === "auto" && editableKeysPresent) {
      keyframeEngine = "keyframes";
    }
    if (keyframeEngine === "native" && editableKeysPresent) {
      throw new Error("이 클립에는 편집 가능한 Transform 키프레임이 있습니다. 중복 줌을 막기 위해 곡선 엔진을 자동 선택 또는 편집 가능한 키프레임으로 변경하세요.");
    }
    if (keyframeEngine === "keyframes") {
      neutralizeZoomInNativeComponent(target.clip);
    }
    nativeResult = keyframeEngine === "keyframes" ? null : applyZoomInNativeComponent(sequence, target, {
        "Mode": zoomOut ? 1 : 0,
        "Curve Mode": interpolationMode === "linear" ? 2 : (interpolationMode === "bezier" ? 1 : 0),
        "Start": (startSeconds - target.timelineStart) * 100 / clipDuration,
        "Zoom In End": (zoomInEndSeconds - target.timelineStart) * 100 / clipDuration,
        "Hold End": (holdEndSeconds - target.timelineStart) * 100 / clipDuration,
        "Zoom Out End": (endSeconds - target.timelineStart) * 100 / clipDuration,
        "Target X": centerX * 100,
        "Target Y": centerY * 100,
        "Scale": targetScale,
        "Shutter Angle": shutterAngle,
        "Zoom In Frames": zoomInDurationFrames,
        "Zoom Out Frames": zoomOutDurationFrames || zoomInDurationFrames
      });
    if (keyframeEngine === "native" && !nativeResult) {
      throw new Error("TF Agent Zoom 네이티브 효과가 설치되어 있지 않습니다. 곡선 엔진을 자동 선택 또는 편집 가능한 키프레임으로 변경하세요.");
    }
    if (nativeResult) {
      return {
        type: "applyZoomInTransform",
        clipName: target.clipName,
        trackIndex: target.trackIndex,
        mode: zoomOut ? "out" : "in",
        scale: Math.round(targetScale * 100) / 100,
        position: [transform.positionX, transform.positionY],
        startTime: startSeconds,
        endTime: endSeconds,
        durationSeconds: Math.round((endSeconds - startSeconds) * 1000) / 1000,
        durationFrames: durationFrames,
        zoomInDurationFrames: zoomInDurationFrames,
        holdDurationFrames: holdDurationFrames,
        zoomOutDurationFrames: zoomOutDurationFrames,
        interpolationMode: interpolationMode,
        requestedEngine: requestedEngine,
        curveEngine: "native-tf-agent-zoom",
        curveControlPoints: [0.19230648187611621, 0.50378702462781844, 0.19230648187611266, 0.96184923397049793],
        shutterAngle: shutterAngle,
        uniformScale: true,
        maxScale: maxScale,
        transformAdded: nativeResult.added,
        message: target.clipName + "에 네이티브 " + (zoomOut ? "줌 아웃" : "줌 인") + " 곡선을 적용했습니다."
      };
    }
    ensured = ensureZoomInTransformComponent(sequence, target);
    component = ensured.component;
    positionProperty = findZoomInProperty(component, "position");
    scaleProperty = findZoomInProperty(component, "scale");
    uniformScaleProperty = findZoomInProperty(component, "uniform");
    shutterProperty = findZoomInProperty(component, "shutter");
    if (!positionProperty || !scaleProperty) {
      throw new Error("Transform의 Position 또는 Scale 속성을 찾지 못했습니다.");
    }
    if (!setZoomInUniformScale(uniformScaleProperty)) {
      throw new Error("Transform의 Uniform Scale(균일 비율)을 활성화하지 못했습니다.");
    }
    if (!shutterProperty) {
      throw new Error("Transform의 Shutter Angle 속성을 찾지 못했습니다.");
    }
    hadExistingZoomKeys = zoomInKeyframeCount(positionProperty) > 0 || zoomInKeyframeCount(scaleProperty) > 0;
    basePosition = zoomInPropertyValue(positionProperty, startTime, [0.5, 0.5]);
    baseScale = Number(zoomInPropertyValue(scaleProperty, startTime, 100));
    if (!isArray(basePosition) || basePosition.length < 2) {
      basePosition = [0.5, 0.5];
    }
    if (!isFinite(baseScale)) {
      baseScale = 100;
    }
    if (hadExistingZoomKeys && existingKeyframes === "replace-all") {
      basePosition = Math.abs(Number(basePosition[0])) <= 2 && Math.abs(Number(basePosition[1])) <= 2
        ? [0.5, 0.5]
        : [format.frameWidth / 2, format.frameHeight / 2];
      baseScale = 100;
    }
    targetPosition = zoomInCenteredPosition(basePosition, format, transform);
    positionKeyframes = [
      { time: startTime, value: basePosition, interpolation: interpolationPair[0] },
      { time: zoomInEndTime, value: targetPosition, interpolation: interpolationPair[1] }
    ];
    scaleKeyframes = [
      { time: startTime, value: baseScale, interpolation: interpolationPair[0] },
      { time: zoomInEndTime, value: targetScale, interpolation: interpolationPair[1] }
    ];
    if (zoomOut) {
      positionKeyframes.push({ time: holdEndTime, value: targetPosition, interpolation: interpolationPair[0] });
      positionKeyframes.push({ time: endTime, value: basePosition, interpolation: interpolationPair[1] });
      scaleKeyframes.push({ time: holdEndTime, value: targetScale, interpolation: interpolationPair[0] });
      scaleKeyframes.push({ time: endTime, value: baseScale, interpolation: interpolationPair[1] });
    }
    interpolationTypes = zoomOut
      ? [interpolationPair[0], interpolationPair[1], interpolationPair[0], interpolationPair[1]]
      : [interpolationPair[0], interpolationPair[1]];
    positionKeyframeResult = setZoomInKeyframes(positionProperty, positionKeyframes, existingKeyframes);
    scaleKeyframeResult = setZoomInKeyframes(scaleProperty, scaleKeyframes, existingKeyframes);
    if (!setZoomInShutterAngle(shutterProperty, startTime, endTime, shutterAngle)) {
      throw new Error("Transform의 Shutter Angle 값을 적용하지 못했습니다.");
    }
    return {
      type: "applyZoomInTransform",
      clipName: target.clipName,
      trackIndex: target.trackIndex,
      mode: zoomOut ? "out" : "in",
      scale: Math.round(targetScale * 100) / 100,
      position: targetPosition,
      startTime: startSeconds,
      endTime: endSeconds,
      durationSeconds: Math.round((endSeconds - startSeconds) * 1000) / 1000,
      durationFrames: durationFrames,
      zoomInDurationFrames: zoomInDurationFrames,
      holdDurationFrames: holdDurationFrames,
      zoomOutDurationFrames: zoomOutDurationFrames,
      interpolationMode: interpolationMode,
      requestedEngine: requestedEngine,
      curveEngine: "premiere-transform-keyframes",
      existingKeyframes: existingKeyframes,
      interpolationTypes: interpolationTypes,
      keyframeCount: positionKeyframes.length,
      positionKeyframeCount: positionKeyframeResult.writtenCount,
      scaleKeyframeCount: scaleKeyframeResult.writtenCount,
      preservedKeyframeCount: positionKeyframeResult.preservedCount + scaleKeyframeResult.preservedCount,
      removedKeyframeCount: positionKeyframeResult.removedCount + scaleKeyframeResult.removedCount,
      spatialInterpolation: "premiere-auto-bezier-default",
      shutterAngle: shutterAngle,
      uniformScale: true,
      maxScale: maxScale,
      transformAdded: ensured.added,
      message: target.clipName + "에 " + (zoomOut ? "줌 아웃" : "줌 인") + " 키프레임을 적용했습니다." +
        (positionKeyframeResult.preservedCount + scaleKeyframeResult.preservedCount > 0
          ? " 구간 밖 기존 키 " + (positionKeyframeResult.preservedCount + scaleKeyframeResult.preservedCount) + "개를 보존했습니다."
          : "")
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
    removeFrameExportFiles(outputPath);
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

  function createSubtitleGraphicTrack(action) {
    var sequence = requireActiveSequence();
    var identity = sequenceIdentity(sequence);
    var requestedKey = String(firstValue(action || {}, ["sequenceKey"], "") || "");
    var requestedID = String(firstValue(action || {}, ["sequenceID"], "") || "");
    var items = action && isArray(action.items) ? action.items : [];
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var createdIndex;
    var track;
    var item;
    var file;
    var imported;
    var projectItem;
    var start;
    var duration;
    var clip;
    var results = [];
    var i;
    if ((requestedKey && requestedKey !== identity.sequenceKey) || (requestedID && requestedID !== identity.sequenceID)) {
      throw new Error("선택한 자막 시퀀스와 현재 활성 시퀀스가 다릅니다. 자막 탭에서 시퀀스를 다시 연결하세요.");
    }
    if (!items.length) {
      throw new Error("그래픽으로 적용할 자막이 없습니다.");
    }
    if (items.length > 5000) {
      throw new Error("한 번에 적용할 수 있는 그래픽 자막은 5,000개 이하입니다.");
    }
    createdIndex = createVideoTrackIfSupported(sequence, videoTracks);
    videoTracks = safeValue(function () { return sequence.videoTracks; }, videoTracks);
    track = itemAt(videoTracks, createdIndex);
    if (!track || !track.overwriteClip) {
      throw new Error("그래픽 자막을 넣을 새 비디오 트랙을 만들지 못했습니다.");
    }
    safeValue(function () {
      track.name = trimText(action.trackName || "TF agent 서식 자막") || "TF agent 서식 자막";
      return true;
    }, false);
    for (i = 0; i < items.length; i += 1) {
      item = items[i] || {};
      file = new File(String(item.path || ""));
      if (!item.path || !file.exists) {
        throw new Error("그래픽 자막 이미지 파일을 찾지 못했습니다: " + String(item.path || ""));
      }
      start = Math.max(0, numeric(item.start, 0));
      duration = clampNumber(numeric(item.duration, 0), 0.1, 0.04, 24 * 60 * 60);
      imported = importOrFindPath(item.path, true);
      projectItem = imported.item;
      setProjectItemDuration(projectItem, duration);
      clip = track.overwriteClip(projectItem, ticksFromSeconds(start));
      setClipDuration(clip, start, duration);
      results.push({
        path: String(item.path),
        start: start,
        duration: duration,
        clip: clip ? clipSummary(clip, "video") : null
      });
    }
    return {
      type: "createSubtitleGraphicTrack",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      videoTrackIndex: createdIndex,
      trackName: safeValue(function () { return String(track.name || ""); }, "TF agent 서식 자막"),
      count: results.length,
      items: results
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

  function sameLinkedTimelineClip(sequence, left, right) {
    var leftProjectItem = clipProjectItem(left);
    var rightProjectItem = clipProjectItem(right);
    var leftProjectItemNodeId;
    var rightProjectItemNodeId;
    var leftMediaPath;
    var rightMediaPath;
    var sameSource;
    var leftStart;
    var rightStart;
    var leftEnd;
    var rightEnd;
    if (!leftProjectItem || !rightProjectItem) {
      return false;
    }
    leftProjectItemNodeId = safeValue(function () { return String(leftProjectItem.nodeId || ""); }, "");
    rightProjectItemNodeId = safeValue(function () { return String(rightProjectItem.nodeId || ""); }, "");
    sameSource = leftProjectItem === rightProjectItem ||
      !!(leftProjectItemNodeId && leftProjectItemNodeId === rightProjectItemNodeId);
    if (!sameSource) {
      leftMediaPath = normalizeMediaPath(mediaPathFromClip(left));
      rightMediaPath = normalizeMediaPath(mediaPathFromClip(right));
      sameSource = leftMediaPath && rightMediaPath
        ? leftMediaPath === rightMediaPath
        : sameText(safeValue(function () { return String(leftProjectItem.name || ""); }, ""),
          safeValue(function () { return String(rightProjectItem.name || ""); }, ""));
    }
    if (!sameSource) {
      return false;
    }
    leftStart = timeSeconds(safeValue(function () { return left.start; }, null), NaN);
    rightStart = timeSeconds(safeValue(function () { return right.start; }, null), NaN);
    leftEnd = timeSeconds(safeValue(function () { return left.end; }, null), NaN);
    rightEnd = timeSeconds(safeValue(function () { return right.end; }, null), NaN);
    return !isNaN(leftStart) && !isNaN(rightStart) && !isNaN(leftEnd) && !isNaN(rightEnd) &&
      timelineRangesShareDuration(leftStart, leftEnd, rightStart, rightEnd);
  }

  function audioClipMatchesSelectedTimelineRange(clip, selectedRange) {
    var selectedClips = selectedRange && selectedRange.selectedClips ? selectedRange.selectedClips : [];
    var projectItem = clipProjectItem(clip);
    var projectItemNodeId = safeValue(function () { return String(projectItem && projectItem.nodeId || ""); }, "");
    var clipStart = timeSeconds(safeValue(function () { return clip.start; }, null), NaN);
    var clipEnd = timeSeconds(safeValue(function () { return clip.end; }, null), NaN);
    var selectedClip;
    var selectedProjectItemNodeId;
    var i;
    if (!projectItemNodeId || isNaN(clipStart) || isNaN(clipEnd)) {
      return false;
    }
    for (i = 0; i < selectedClips.length; i += 1) {
      selectedClip = selectedClips[i] || {};
      selectedProjectItemNodeId = String(selectedClip.projectItemNodeId || "");
      if (selectedProjectItemNodeId === projectItemNodeId &&
          timelineRangesShareDuration(clipStart, clipEnd, Number(selectedClip.timelineStart), Number(selectedClip.timelineEnd))) {
        return true;
      }
    }
    return false;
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

  function insertSceneSplitSegments(payload) {
    var sequence = requireActiveSequence();
    var initialIdentity = sequenceIdentity(sequence);
    var path = String(firstValue(payload || {}, ["path", "sourcePath"], ""));
    var item = projectItemByMediaPath(path) || projectItemForTimelineAction({ path: path });
    var source = isArray(payload && payload.segments) ? payload.segments.slice(0, 1000) : [];
    var cursor = actionTimeSeconds(payload || {}, true);
    var preferredVideoTrackIndex = integerNumber(firstValue(payload || {}, ["videoTrackIndex"], 0), 0, 0, 999);
    var preferredAudioTrackIndex = integerNumber(firstValue(payload || {}, ["audioTrackIndex"], 0), 0, 0, 999);
    var preferEmptyVideoTrack = booleanValue(firstValue(payload || {}, ["preferEmptyVideoTrack"], true), true);
    var preferEmptyAudioTrack = booleanValue(firstValue(payload || {}, ["preferEmptyAudioTrack"], true), true);
    var requireEmptyTimelineTrack = booleanValue(firstValue(payload || {}, ["requireEmptyTimelineTrack"], true), true);
    var allowCreateVideoTrack = booleanValue(firstValue(payload || {}, ["allowCreateVideoTrack"], true), true);
    var allowMoveToNextTimelineGap = booleanValue(firstValue(payload || {}, ["allowMoveToNextTimelineGap"], true), true);
    var videoTracks = safeValue(function () { return sequence.videoTracks; }, null);
    var audioTracks = safeValue(function () { return sequence.audioTracks; }, null);
    var placementPayload;
    var videoTrackIndex;
    var audioTrackIndex;
    var totalDuration = 0;
    var originalIn = timeSeconds(safeValue(function () { return item.getInPoint(); }, null), NaN);
    var originalOut = timeSeconds(safeValue(function () { return item.getOutPoint(); }, null), NaN);
    var results = [];
    var errors = [];
    var segment;
    var currentIdentity;
    var start;
    var end;
    var placementError;
    var restoreError;
    var i;
    if (!path || !source.length) {
      throw new Error("장면 분할 소스 경로와 하나 이상의 구간이 필요합니다.");
    }
    if (!sequence.insertClip) {
      throw new Error("활성 시퀀스가 구간 삽입을 지원하지 않습니다.");
    }
    if (isNaN(originalIn) || isNaN(originalOut)) {
      throw new Error("원본 미디어의 In/Out을 읽을 수 없어 안전하게 복원할 수 없습니다.");
    }
    source.sort(function (left, right) {
      return numeric(left && left.startSeconds, 0) - numeric(right && right.startSeconds, 0);
    });
    for (i = 0; i < source.length; i += 1) {
      start = numeric(source[i] && source[i].startSeconds, -1);
      end = numeric(source[i] && source[i].endSeconds, -1);
      if (start >= 0 && end > start) {
        totalDuration += end - start;
      }
    }
    placementPayload = {
      mode: "insert",
      videoTrackIndex: preferredVideoTrackIndex,
      audioTrackIndex: preferredAudioTrackIndex,
      allowMoveToNextTimelineGap: allowMoveToNextTimelineGap,
      allowCreateVideoTrack: allowCreateVideoTrack
    };
    cursor = findNextTimelinePlacementSeconds(
      sequence,
      videoTracks,
      audioTracks,
      cursor,
      totalDuration,
      placementPayload,
      "video",
      preferEmptyVideoTrack,
      false,
      preferEmptyAudioTrack,
      requireEmptyTimelineTrack
    );
    videoTrackIndex = preferEmptyVideoTrack
      ? findEmptyVideoTrackIndexForSequence(sequence, videoTracks, cursor, totalDuration, preferredVideoTrackIndex, requireEmptyTimelineTrack, allowCreateVideoTrack)
      : optionalBoundedTrackIndex(videoTracks, preferredVideoTrackIndex, "V", true);
    videoTracks = safeValue(function () { return sequence.videoTracks; }, videoTracks);
    audioTrackIndex = preferEmptyAudioTrack
      ? findEmptyTrackIndex(audioTracks, cursor, totalDuration, preferredAudioTrackIndex, "A", false, requireEmptyTimelineTrack)
      : optionalBoundedTrackIndex(audioTracks, preferredAudioTrackIndex, "A", false);
    for (i = 0; i < source.length; i += 1) {
      segment = source[i] || {};
      start = numeric(segment.startSeconds, -1);
      end = numeric(segment.endSeconds, -1);
      currentIdentity = sequenceIdentity(requireActiveSequence());
      if (currentIdentity.sequenceKey !== initialIdentity.sequenceKey) {
        errors.push({ id: String(segment.id || i), index: i, error: "적용 중 활성 시퀀스가 변경되었습니다." });
        break;
      }
      if (start < 0 || end <= start) {
        errors.push({ id: String(segment.id || i), index: i, error: "장면 구간의 시작·종료 시간이 올바르지 않습니다." });
        break;
      }
      placementError = null;
      restoreError = null;
      try {
        item.setInPoint(start, 4);
        item.setOutPoint(end, 4);
        sequence.insertClip(item, timeFromSeconds(cursor), videoTrackIndex, audioTrackIndex);
      } catch (error) {
        placementError = error;
      } finally {
        try {
          item.setInPoint(originalIn, 4);
          item.setOutPoint(originalOut, 4);
        } catch (errorDuringRestore) {
          restoreError = errorDuringRestore;
        }
      }
      if (placementError || restoreError) {
        errors.push({
          id: String(segment.id || i),
          index: i,
          error: String(restoreError || placementError)
        });
        break;
      }
      results.push({
        id: String(segment.id || i),
        index: i,
        sourceStart: start,
        sourceEnd: end,
        timelineStart: cursor,
        timelineEnd: cursor + (end - start)
      });
      cursor += end - start;
    }
    return {
      sequenceKey: initialIdentity.sequenceKey,
      sequenceID: initialIdentity.sequenceID,
      sequenceName: initialIdentity.sequenceName,
      applied: results.length,
      failed: errors.length,
      results: results,
      errors: errors,
      videoTrackIndex: videoTrackIndex,
      audioTrackIndex: audioTrackIndex,
      endTime: cursor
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

  function captionTrackLabel(track, index) {
    var name = safeValue(function () {
      if (track && track.getName) {
        return String(track.getName() || "");
      }
      return track && track.name !== undefined ? String(track.name || "") : "";
    }, "");
    return trimText(name) || ("Caption " + String(index + 1));
  }

  function captionEntriesFingerprint(entries) {
    var source = isArray(entries) ? entries : [];
    var hash = 2166136261;
    var text = "";
    var i;
    var j;
    for (i = 0; i < source.length; i += 1) {
      text += String(source[i].start) + "|" + String(source[i].end) + "|" + String(source[i].text || "") + "\u001e";
    }
    for (j = 0; j < text.length; j += 1) {
      hash ^= text.charCodeAt(j);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return String(source.length) + ":" + String(hash >>> 0);
  }

  function exportTimelineCaptionSnapshot(payload) {
    var sequence = requireActiveSequence();
    var project = activeProject();
    var identity = sequenceIdentity(sequence);
    var expectedKey = String(firstValue(payload || {}, ["sequenceKey"], "") || "");
    var projectPath = safeValue(function () { return String(project.path || ""); }, "");
    var documentID = safeValue(function () { return String(project.documentID || ""); }, "");
    var outputPath = trimText(firstValue(payload || {}, ["outputPath"], ""));
    var file;
    var exported;
    var currentProject;
    var currentSequence;
    if (!trimText(projectPath)) {
      throw new Error("먼저 Premiere 프로젝트를 저장해 주세요. 저장 후 타임라인 캡션을 다시 가져오세요.");
    }
    if (!expectedKey || expectedKey !== identity.sequenceKey) {
      throw new Error("Active sequence changed. Refresh subtitle ranges and try again.");
    }
    if (!/\.prproj$/i.test(outputPath)) {
      throw new Error("캡션을 읽을 임시 프로젝트 경로가 필요합니다.");
    }
    file = new File(outputPath);
    if (projectPath && sequenceVaultPathKey(file.fsName) === sequenceVaultPathKey(new File(projectPath).fsName)) {
      throw new Error("원본 프로젝트를 캡션 임시 파일로 사용할 수 없습니다.");
    }
    if (file.exists) {
      throw new Error("캡션 임시 프로젝트가 이미 존재합니다: " + file.fsName);
    }
    if (typeof sequence.exportAsProject !== "function") {
      throw new Error("이 Premiere 버전에서는 타임라인 캡션 바로 가져오기를 지원하지 않습니다.");
    }
    if (file.parent && !file.parent.exists && !file.parent.create()) {
      throw new Error("캡션 임시 폴더를 만들지 못했습니다: " + file.parent.fsName);
    }
    exported = sequence.exportAsProject(file.fsName);
    if (exported === false || !nonEmptyFile(new File(file.fsName))) {
      throw new Error("Premiere가 캡션 임시 프로젝트를 생성하지 못했습니다: " + file.fsName);
    }
    currentProject = activeProject();
    currentSequence = activeSequence(currentProject);
    if (!currentProject || !currentSequence ||
        sequenceVaultPathKey(safeValue(function () { return String(currentProject.path || ""); }, "")) !== sequenceVaultPathKey(projectPath) ||
        (documentID && safeValue(function () { return String(currentProject.documentID || ""); }, "") !== documentID) ||
        sequenceIdentity(currentSequence).sequenceKey !== identity.sequenceKey) {
      throw new Error("Active project or sequence changed while reading timeline captions. Try again.");
    }
    return {
      projectPath: projectPath,
      snapshotPath: file.fsName,
      sequenceID: identity.sequenceID,
      sequenceKey: identity.sequenceKey,
      sequenceName: identity.sequenceName,
      sequenceTimebase: identity.sequenceTimebase,
      sequenceZeroPoint: identity.sequenceZeroPoint,
      sequenceEnd: identity.sequenceEnd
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
    var tracks = [];
    var track;
    var items;
    var entry;
    var trackCaptions;
    var filteredTrackCaptions;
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
        captionTrackCount: 0,
        tracks: [],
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
      trackCaptions = [];
      for (j = 0; j < items.length; j += 1) {
        entry = captionEntryFromTrackItem(items[j], i, j);
        if (entry) {
          captions.push(entry);
          trackCaptions.push(entry);
        }
      }
      trackCaptions.sort(function (a, b) {
        return a.start === b.start ? a.end - b.end : a.start - b.start;
      });
      if (target) {
        filteredTrackCaptions = [];
        for (j = 0; j < trackCaptions.length; j += 1) {
          if (trackCaptions[j].end > target.timelineStart && trackCaptions[j].start < target.timelineEnd) {
            filteredTrackCaptions.push(trackCaptions[j]);
          }
        }
        trackCaptions = filteredTrackCaptions;
      }
      for (j = 0; j < trackCaptions.length; j += 1) {
        trackCaptions[j].index = j + 1;
      }
      tracks.push({
        index: i,
        name: captionTrackLabel(track, i),
        captionCount: trackCaptions.length,
        fingerprint: captionEntriesFingerprint(trackCaptions),
        captions: trackCaptions
      });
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
      tracks: tracks,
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
    var expectedKey = String(firstValue(action, ["sequenceKey"], "") || "");
    if (expectedKey && expectedKey !== sequenceIdentity(sequence).sequenceKey) {
      throw new Error("Active sequence changed. Refresh timeline captions and try again.");
    }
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
    var selection = safeValue(function () { return sequence.getSelection ? sequence.getSelection() : null; }, null);
    var selectedRange = selectedTimelineRange(sequence);
    var selectedVideoTargets = selectedTimelineClips(sequence);
    var selectionCount = collectionCount(selection);
    var trackCount = collectionCount(tracks);
    var result = [];
    var track;
    var clips;
    var clip;
    var selectedClip;
    var selectedInSequence;
    var clipCount;
    var target;
    var i;
    var j;
    var k;
    for (i = 0; i < trackCount; i += 1) {
      track = itemAt(tracks, i);
      clips = safeValue(function () { return track.clips; }, null);
      clipCount = collectionCount(clips);
      for (j = 0; j < clipCount; j += 1) {
        clip = itemAt(clips, j);
        selectedInSequence = audioClipMatchesSelectedTimelineRange(clip, selectedRange);
        for (k = 0; clip && k < selectionCount; k += 1) {
          selectedClip = itemAt(selection, k);
          if ((timelineSelectionMediaType(sequence, selectedClip) === "audio" && sameTimelineClip(clip, selectedClip)) ||
              sameLinkedTimelineClip(sequence, clip, selectedClip)) {
            selectedInSequence = true;
            break;
          }
        }
        for (k = 0; clip && !selectedInSequence && k < selectedVideoTargets.length; k += 1) {
          if (sameLinkedTimelineClip(sequence, clip, selectedVideoTargets[k].clip)) {
            selectedInSequence = true;
          }
        }
        if (!clip || (!selectedInSequence && !clipIsSelected(clip))) {
          continue;
        }
        try {
          target = clipTarget(sequence, clip, i, j, true);
          target.clip = clip;
          target.mediaType = "audio";
          target.trackIndex = i;
          result.push(target);
        } catch (_) {}
      }
    }
    return result;
  }

  function audioSelectionContext() {
    var parentSequence = requireAudioTimelineSequence();
    var targets = selectedAudioClipTargets(parentSequence);
    var selectedRange;
    var nestedProjectItemIds;
    var project;
    var sequences;
    var count;
    var sequence;
    var sequenceProjectItemId;
    var i;
    var j;
    if (targets.length) {
      return { sequence: parentSequence, parentSequence: parentSequence, targets: targets, nested: false };
    }
    selectedRange = selectedTimelineRange(parentSequence);
    nestedProjectItemIds = selectedRange && selectedRange.nestedSequence
      ? (selectedRange.sourceProjectItemNodeIds || [])
      : [];
    project = activeProject();
    sequences = safeValue(function () { return project && project.sequences ? project.sequences : null; }, null);
    count = sequenceCollectionCount(sequences);
    for (i = 0; i < count && nestedProjectItemIds.length; i += 1) {
      sequence = itemAt(sequences, i);
      sequenceProjectItemId = safeValue(function () {
        return String(sequence && sequence.projectItem && sequence.projectItem.nodeId || "");
      }, "");
      for (j = 0; sequenceProjectItemId && j < nestedProjectItemIds.length; j += 1) {
        if (sequenceProjectItemId !== String(nestedProjectItemIds[j] || "")) {
          continue;
        }
        targets = selectedAudioClipTargets(sequence);
        if (targets.length) {
          return { sequence: sequence, parentSequence: parentSequence, targets: targets, nested: true };
        }
      }
    }
    return { sequence: parentSequence, parentSequence: parentSequence, targets: [], nested: !!nestedProjectItemIds.length };
  }

  function inspectSelectedAudioClips() {
    var context = audioSelectionContext();
    var sequence = context.sequence;
    var targets = context.targets;
    var selectedRange = targets.length ? null : selectedTimelineRange(sequence);
    var nestedSelection = !!(context.nested || (selectedRange && selectedRange.nestedSequence));
    var selectionMessage = nestedSelection
      ? "선택한 중첩 클립과 연결된 오디오 트랙을 찾지 못했습니다. 중첩 클립의 비디오와 오디오가 함께 타임라인에 있는지 확인하세요."
      : "";
    var clips = [];
    var speedState;
    var pitchComponents;
    var pitchParameter;
    var rawPitchValue;
    var pitchRatio;
    var i;
    for (i = 0; i < targets.length; i += 1) {
      speedState = autoEditSnapshotSpeed(targets[i].clip, NaN, targets[i].duration);
      pitchComponents = findExistingPitchComponents(targets[i].clip);
      pitchParameter = pitchComponents.length ? findPitchParameter(pitchComponents[0]) : null;
      rawPitchValue = pitchParameter && pitchParameter.property && typeof pitchParameter.property.getValue === "function"
        ? numeric(pitchParameter.property.getValue(), NaN)
        : NaN;
      pitchRatio = isFinite(rawPitchValue) ? pitchParameterValueToRatio(rawPitchValue) : NaN;
      clips.push({
        clipName: targets[i].clipName,
        audioTrackIndex: targets[i].audioTrackIndex,
        clipIndex: targets[i].clipIndex,
        timelineStart: targets[i].timelineStart,
        timelineEnd: targets[i].timelineEnd,
        duration: targets[i].duration,
        speedPercent: Math.round(speedState.ratio * 10000) / 100,
        pitchApplied: isFinite(pitchRatio),
        pitchRatio: isFinite(pitchRatio) ? Math.round(pitchRatio * 10000) / 10000 : null,
        pitchEffectCount: pitchComponents.length
      });
    }
    return {
      type: "inspectSelectedAudioClips",
      selectedCount: targets.length,
      nestedSelection: nestedSelection,
      selectionMessage: selectionMessage,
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

  function findExistingPitchComponents(clip) {
    var components = safeValue(function () { return clip.components; }, null);
    var count = collectionCount(components);
    var matches = [];
    var component;
    var text;
    var i;
    for (i = 0; i < count; i += 1) {
      component = itemAt(components, i);
      text = lowerText(componentDisplayText(component));
      if (text.indexOf("pitch") >= 0 || text.indexOf("피치") >= 0 || text.indexOf("??깊뒄") >= 0 || text.indexOf("transpose") >= 0) {
        matches.push(component);
      } else if (findPitchParameter(component)) {
        matches.push(component);
      }
    }
    return matches;
  }

  function findExistingPitchComponent(clip) {
    var components = findExistingPitchComponents(clip);
    return components.length ? components[0] : null;
  }

  function findPitchParameter(component) {
    var properties = safeValue(function () { return component.properties; }, null);
    var count = collectionCount(properties);
    var property;
    var text;
    var i;
    for (i = 0; i < count; i += 1) {
      property = itemAt(properties, i);
      text = lowerText(propertyDisplayText(property));
      if (text.indexOf("bypass") >= 0 || text.indexOf("mix") >= 0) {
        continue;
      }
      if (text.indexOf("ratio") >= 0 || text.indexOf("비율") >= 0) {
        return { property: property, units: "ratio", name: propertyDisplayText(property) };
      }
    }
    return null;
  }

  function qeTrackItemMatchesTarget(qeClip, target) {
    var typeText = lowerText(safeValue(function () { return String(qeClip.type || ""); }, ""));
    var qeStart = timeSeconds(safeValue(function () { return qeClip.start; }, null), NaN);
    var qeEnd = timeSeconds(safeValue(function () { return qeClip.end; }, null), NaN);
    var targetStart = numeric(target && target.timelineStart, NaN);
    var targetEnd = numeric(target && target.timelineEnd, NaN);
    if (!qeClip) {
      return false;
    }
    if (typeText && typeText !== "clip") {
      return false;
    }
    if (!isNaN(qeStart) && !isNaN(targetStart)) {
      return Math.abs(qeStart - targetStart) <= 0.08;
    }
    if (!isNaN(qeEnd) && !isNaN(targetEnd)) {
      return Math.abs(qeEnd - targetEnd) <= 0.08;
    }
    return false;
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
    var sequence = requireAudioTimelineSequence();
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

  function qeAudioClipForTarget(target, requireExactMatch) {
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
    if (!requireExactMatch && qeClip && lowerText(safeValue(function () { return String(qeClip.type || ""); }, "")) === "clip") {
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
      if (!requireExactMatch && !fallbackClip && qeClip && lowerText(safeValue(function () { return String(qeClip.type || ""); }, "")) === "clip") {
        fallbackClip = qeClip;
      }
    }
    if (!requireExactMatch && fallbackClip && typeof fallbackClip.setSpeed === "function") {
      return { ok: true, clip: fallbackClip, qeItemIndex: -1, matchedBy: "fallback" };
    }
    return { ok: false, error: "QE ??삳탵???????筌≪뼚? 筌륁궢六??щ빍?? ?紐껋삌 ?????? " + count };
  }

  function qePitchParameterNames(qeComponent) {
    var raw = safeValue(function () { return qeComponent.getParamList(); }, null);
    var names = [];
    var seen = {};
    var count;
    var item;
    var parts;
    var name;
    var i;

    function addName(value) {
      var cleaned = trimText(value === null || typeof value === "undefined" ? "" : String(value));
      var key = lowerText(cleaned);
      if (cleaned && !seen[key]) {
        seen[key] = true;
        names.push(cleaned);
      }
    }

    if (typeof raw === "string") {
      parts = raw.replace(/[\r\n;|]+/g, ",").split(",");
      for (i = 0; i < parts.length; i += 1) {
        addName(parts[i]);
      }
    } else if (raw) {
      count = collectionCount(raw);
      for (i = 0; i < count; i += 1) {
        item = itemAt(raw, i);
        name = typeof item === "string" ? item : firstValue(item, ["name", "displayName", "matchName", "parameterName"], "");
        addName(name);
      }
    }

    return { names: names, rawText: raw === null || typeof raw === "undefined" ? "" : String(raw) };
  }

  function qePitchComponentForTarget(target) {
    var qeTarget = qeAudioClipForTarget(target, true);
    var fallback = null;
    var componentNames = [];
    var qeComponent;
    var parameters;
    var componentText;
    var parameterText;
    var count;
    var i;
    if (!qeTarget.ok) {
      return qeTarget;
    }
    count = Number(safeValue(function () { return qeTarget.clip.numComponents; }, 0));
    for (i = 0; i < count; i += 1) {
      qeComponent = safeValue(function () { return qeTarget.clip.getComponentAt(i); }, null);
      if (!qeComponent) {
        continue;
      }
      componentText = lowerText(firstValue(qeComponent, ["name", "displayName", "matchName"], ""));
      componentNames.push(componentText || "component " + i);
      parameters = qePitchParameterNames(qeComponent);
      parameterText = lowerText(parameters.names.join(" ") + " " + parameters.rawText);
      if (componentText.indexOf("pitch") >= 0 || componentText.indexOf("피치") >= 0 || componentText.indexOf("transpose") >= 0) {
        return { ok: true, component: qeComponent, qeTarget: qeTarget, componentIndex: i, parameterInfo: parameters };
      }
      if (!fallback && (parameterText.indexOf("ratio") >= 0 || parameterText.indexOf("비율") >= 0 || parameterText.indexOf("semitone") >= 0 || parameterText.indexOf("semi-tone") >= 0 || parameterText.indexOf("transpose") >= 0 || parameterText.indexOf("반음") >= 0)) {
        fallback = { ok: true, component: qeComponent, qeTarget: qeTarget, componentIndex: i, parameterInfo: parameters };
      }
    }
    return fallback || { ok: false, error: "Pitch Shifter QE component was not found. Components: " + componentNames.join(", ") };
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
        qeTarget.clip.setSpeed(factor, "", false, false, true);
        return { ok: true, method: "qe.setSpeed", speedFactor: factor, qeItemIndex: qeTarget.qeItemIndex, matchedBy: qeTarget.matchedBy };
      } catch (firstError) {
        lastError = String(firstError);
      }
      variants = [
        [factor, "", false, false, true],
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

  function qeVideoClipForAudioTarget(target, videoTrackIndex) {
    var qeSequence;
    var qeTrack;
    var qeClip;
    var count;
    var i;
    if (app && app.enableQE) {
      app.enableQE();
    }
    if (typeof qe === "undefined" || !qe || !qe.project || !qe.project.getActiveSequence) {
      return { ok: false, error: "Premiere QE DOM is unavailable." };
    }
    qeSequence = safeValue(function () { return qe.project.getActiveSequence(); }, null);
    qeTrack = safeValue(function () {
      return qeSequence && qeSequence.getVideoTrackAt ? qeSequence.getVideoTrackAt(videoTrackIndex) : null;
    }, null);
    if (!qeTrack) {
      return { ok: false, error: "Linked QE video track was not found: V" + (videoTrackIndex + 1) };
    }
    count = Number(safeValue(function () { return qeTrack.numItems; }, 0));
    for (i = 0; i < count; i += 1) {
      qeClip = safeValue(function () { return qeTrack.getItemAt ? qeTrack.getItemAt(i) : null; }, null);
      if (qeTrackItemMatchesTarget(qeClip, target)) {
        return { ok: true, clip: qeClip, videoTrackIndex: videoTrackIndex, qeItemIndex: i };
      }
    }
    return { ok: false, error: "Linked QE video clip was not found on V" + (videoTrackIndex + 1) };
  }

  function applyLinkedVideoSpeedWithQe(sequence, target, speedPercent, seenVideoItems) {
    var normalized = numeric(speedPercent, 100);
    var factor = Math.round((normalized / 100) * 10000) / 10000;
    var trackIndices = target && target.linkedVideoTrackIndices && target.linkedVideoTrackIndices.length
      ? target.linkedVideoTrackIndices
      : linkedVideoTrackIndicesForAudioTarget(sequence, target);
    var variants;
    var qeTarget;
    var key;
    var lastError = "";
    var applied = 0;
    var i;
    var j;
    if (Math.abs(normalized - 100) < 0.0001 || !trackIndices.length) {
      return { ok: true, method: "unchanged", applied: 0 };
    }
    for (i = 0; i < trackIndices.length; i += 1) {
      qeTarget = qeVideoClipForAudioTarget(target, trackIndices[i]);
      if (!qeTarget.ok) {
        return qeTarget;
      }
      key = qeTarget.videoTrackIndex + ":" + qeTarget.qeItemIndex;
      if (seenVideoItems[key]) {
        continue;
      }
      if (typeof qeTarget.clip.setSpeed !== "function") {
        return { ok: false, error: "Linked QE video clip does not expose setSpeed()." };
      }
      try {
        qeTarget.clip.setSpeed(factor, "", false, false, true);
        seenVideoItems[key] = true;
        applied += 1;
        continue;
      } catch (firstError) {
        lastError = String(firstError);
      }
      variants = [
        [factor, "", false, false, true],
        [factor, "", false, false, false],
        [factor]
      ];
      for (j = 0; j < variants.length; j += 1) {
        try {
          qeTarget.clip.setSpeed.apply(qeTarget.clip, variants[j]);
          seenVideoItems[key] = true;
          applied += 1;
          lastError = "";
          break;
        } catch (error) {
          lastError = String(error);
        }
      }
      if (lastError) {
        return { ok: false, error: "Linked video speed could not be applied. " + lastError };
      }
    }
    return { ok: true, method: "qe.video.setSpeed", applied: applied };
  }

  function addAudioPitchEffectWithQe(target, effectName) {
    var qeTarget = qeAudioClipForTarget(target, true);
    var effect = null;
    var names = ["피치 변환", effectName || "Pitch Shifter", "Pitch Shifter", "PitchShifter"];
    var beforeCount;
    var afterCount;
    var addResult;
    var resolved;
    var audioAddError = "";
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
    beforeCount = Number(safeValue(function () { return qeTarget.clip.numComponents; }, 0));
    if (typeof qeTarget.clip.addAudioEffect === "function") {
      try {
        addResult = qeTarget.clip.addAudioEffect(effect);
        if (addResult === false) {
          audioAddError = "Premiere rejected addAudioEffect.";
        } else {
          afterCount = Number(safeValue(function () { return qeTarget.clip.numComponents; }, 0));
          resolved = qePitchComponentForTarget(target);
          if (resolved.ok || afterCount > beforeCount) {
            return { ok: true, method: "qe.addAudioEffect", qeComponent: resolved.ok ? resolved.component : null, beforeCount: beforeCount, afterCount: afterCount };
          }
          audioAddError = "addAudioEffect did not create a Pitch Shifter component.";
        }
      } catch (error) {
        audioAddError = "addAudioEffect failed: " + String(error);
      }
    }
    if (typeof qeTarget.clip.addEffect === "function") {
      try {
        addResult = qeTarget.clip.addEffect(effect);
        if (addResult === false) {
          return { ok: false, error: "Premiere rejected both Pitch Shifter effect requests. " + audioAddError };
        }
        afterCount = Number(safeValue(function () { return qeTarget.clip.numComponents; }, 0));
        resolved = qePitchComponentForTarget(target);
        if (!resolved.ok && afterCount <= beforeCount) {
          return { ok: false, error: "Pitch Shifter was not added to the selected clip." };
        }
        return { ok: true, method: "qe.addEffect", qeComponent: resolved.ok ? resolved.component : null, beforeCount: beforeCount, afterCount: afterCount };
      } catch (error2) {
        return { ok: false, error: "Pitch Shifter ??ｋ궢 ?곕떽? ??쎈솭: " + String(error2) };
      }
    }
    return { ok: false, error: audioAddError || "The selected QE clip does not expose an effect-add method." };
  }

  var PREMIERE_EFFECTS_ENABLED = false;
  var premiereEffectsModuleCache = null;

  function loadPremiereEffectsModule() {
    var moduleFile;
    if (!PREMIERE_EFFECTS_ENABLED) {
      throw new Error("Effects feature is disabled.");
    }
    if (premiereEffectsModuleCache) {
      return premiereEffectsModuleCache;
    }
    if (typeof $ === "undefined" || !$ || typeof $.evalFile !== "function" || !$.fileName) {
      throw new Error("Effects module loader is unavailable.");
    }
    moduleFile = new File(new File($.fileName).parent.fsName + "/effects.jsx");
    if (!moduleFile.exists) {
      throw new Error("Effects module file is missing.");
    }
    global.TFAgentPremiereEffectsDependencies = {
      isArray: isArray,
      ok: ok,
      fail: fail,
      safeValue: safeValue,
      collectionCount: collectionCount,
      itemAt: itemAt,
      trimText: trimText,
      lowerText: lowerText,
      booleanValue: booleanValue,
      firstValue: firstValue,
      timeSeconds: timeSeconds,
      fileNameFromPath: fileNameFromPath,
      requireActiveSequence: requireActiveSequence,
      selectedTimelineClips: selectedTimelineClips,
      sameTimelineClip: sameTimelineClip,
      selectedAudioClipTargets: selectedAudioClipTargets,
      qeTrackItemMatchesTarget: qeTrackItemMatchesTarget,
      refreshAudioTargetClip: refreshAudioTargetClip,
      qeAudioClipForTarget: qeAudioClipForTarget
    };
    $.evalFile(moduleFile);
    premiereEffectsModuleCache = global.TFAgentPremiereEffectsModule || null;
    if (!premiereEffectsModuleCache) {
      throw new Error("Effects module failed to initialize.");
    }
    return premiereEffectsModuleCache;
  }

  function callPremiereEffectsModule(methodName, payload) {
    var module = loadPremiereEffectsModule();
    if (!module || typeof module[methodName] !== "function") {
      throw new Error("Effects module method is unavailable: " + methodName);
    }
    return module[methodName](payload || {});
  }

  function pitchRatioToParameterValue(pitchRatio) {
    var value = Number(pitchRatio);
    return (value - 0.5) / 1.5;
  }

  function pitchParameterValueToRatio(parameterValue) {
    return 0.5 + Number(parameterValue) * 1.5;
  }

  function ensurePitchEffect(target) {
    var components = findExistingPitchComponents(target.clip);
    var component;
    var beforeCount = componentCountForClip(target.clip);
    var qePitch;
    var added;
    if (components.length) {
      return { ok: true, components: components, added: false };
    }
    qePitch = qePitchComponentForTarget(target);
    if (qePitch.ok) {
      refreshAudioTargetClip(target);
      components = findExistingPitchComponents(target.clip);
      if (components.length) {
        return { ok: true, components: components, added: false, method: "standard.existing" };
      }
      return { ok: false, error: "Pitch Shifter exists, but Premiere did not expose its standard Ratio control. No pitch value was changed." };
    }
    added = addAudioPitchEffectWithQe(target, "Pitch Shifter");
    if (!added.ok) {
      return added;
    }
    component = findPitchComponentAfterAdd(target, beforeCount);
    if (component) {
      components = findExistingPitchComponents(target.clip);
      return { ok: true, components: components.length ? components : [component], added: true, method: added.method };
    }
    return { ok: false, error: "Pitch Shifter was added, but Premiere did not expose its standard Ratio control. No pitch value was changed." };
  }

  function setPitchComponentValue(component, pitchParamValue) {
    var parameter = findPitchParameter(component);
    var value;
    var parameterValue;
    var rawReadBack;
    var readBack;
    var lastError = "";
    if (!parameter || !parameter.property || typeof parameter.property.setValue !== "function") {
      return { ok: false, error: "Pitch Shifter Ratio parameter is not writable." };
    }
    value = Number(pitchParamValue || 1);
    if (!isFinite(value) || value <= 0) {
      return { ok: false, error: "Pitch Shifter Ratio must be greater than zero." };
    }
    value = Math.round(value * 100) / 100;
    parameterValue = pitchRatioToParameterValue(value);
    try {
      parameter.property.setValue(parameterValue, 1);
      if (typeof parameter.property.getValue === "function") {
        rawReadBack = parameter.property.getValue();
        readBack = numeric(firstValue(rawReadBack, ["value", "currentValue", "paramValue"], rawReadBack), NaN);
        if (!isNaN(readBack) && Math.abs(readBack - parameterValue) <= 0.005) {
          return { ok: true, parameterName: parameter.name, value: value, parameterValue: parameterValue, readBack: readBack, units: parameter.units };
        }
      }
    } catch (error) {
      lastError = String(error);
    }
    return { ok: false, error: "Pitch Shifter Ratio write was not confirmed by Premiere read-back." + (lastError ? " " + lastError : "") };
  }

  function applyPitchToTarget(target, pitchParamValue) {
    var ensured = ensurePitchEffect(target);
    var setResult;
    var component;
    var i;
    if (!ensured.ok) {
      return ensured;
    }
    if (ensured.components && ensured.components.length) {
      for (i = 0; i < ensured.components.length; i += 1) {
        component = ensured.components[i];
        setResult = setPitchComponentValue(component, pitchParamValue);
        if (!setResult.ok) {
          return { ok: false, error: "Pitch Shifter effect " + (i + 1) + " Ratio could not be set. " + (setResult.error || "") };
        }
      }
      setResult.componentCount = ensured.components.length;
    } else {
      return { ok: false, error: "Pitch Shifter Ratio control was not resolved. No pitch value was changed." };
    }
    setResult.addedEffect = !!ensured.added;
    setResult.effectName = component ? componentDisplayText(component) : "Pitch Shifter";
    return setResult;
  }

  function applyAudioSpeedPitch(action) {
    var context = audioSelectionContext();
    var sequence = context.sequence;
    var speedPercent = numeric(firstValue(action, ["speedPercent"], 100), 100);
    var pitchRatio = numeric(firstValue(action, ["pitchRatio", "pitchParamValue"], 100 / speedPercent), 100 / speedPercent);
    var pitchParamValue = numeric(firstValue(action, ["pitchParamValue"], pitchRatio), pitchRatio);
    var targets = context.targets;
    var selectedRange;
    var results = [];
    var applied = 0;
    var skipped = 0;
    var warnings = [];
    var seenVideoItems = {};
    var speedResult;
    var videoSpeedResult;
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
      selectedRange = selectedTimelineRange(sequence);
      if (selectedRange && selectedRange.nestedSequence) {
        throw new Error("선택한 중첩 클립과 연결된 오디오 트랙을 찾지 못했습니다. 중첩 클립의 비디오와 오디오가 함께 타임라인에 있는지 확인하세요.");
      }
      throw new Error("선택된 오디오 클립이 필요합니다.");
    }
    if (context.nested && sequence !== context.parentSequence) {
      openProjectSequence({ sequenceID: sequenceIdentity(sequence).sequenceID });
    }
    for (i = 0; i < targets.length; i += 1) {
      target = targets[i];
      pitchResult = applyPitchToTarget(target, pitchParamValue);
      speedResult = pitchResult.ok ? applySpeedWithQe(target, speedPercent) : { ok: false, error: pitchResult.error };
      videoSpeedResult = speedResult.ok ? applyLinkedVideoSpeedWithQe(sequence, target, speedPercent, seenVideoItems) : { ok: false, error: speedResult.error };
      ok = !!(speedResult.ok && videoSpeedResult.ok && pitchResult.ok);
      if (ok) {
        applied += 1;
      } else {
        skipped += 1;
        warnings.push((target.clipName || "Audio clip") + ": " + (pitchResult.error || speedResult.error || videoSpeedResult.error || "Apply failed"));
      }
      results.push({
        ok: ok,
        clipName: target.clipName,
        audioTrackIndex: target.audioTrackIndex,
        clipIndex: target.clipIndex,
        speedApplied: !!speedResult.ok,
        speedMethod: speedResult.method || "",
        videoSpeedApplied: !!videoSpeedResult.ok,
        videoSpeedMethod: videoSpeedResult.method || "",
        pitchApplied: !!pitchResult.ok,
        pitchParameter: pitchResult.parameterName || "",
        addedPitchEffect: !!pitchResult.addedEffect,
        error: ok ? "" : (pitchResult.error || speedResult.error || videoSpeedResult.error || "?怨몄뒠 ??쎈솭")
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

  function multicamNativeSequenceContext(sequence) {
    var result = { detected: false, count: 0, names: [] };
    var seen = {};
    var trackGroups = [
      safeValue(function () { return sequence && sequence.videoTracks ? sequence.videoTracks : null; }, null),
      safeValue(function () { return sequence && sequence.audioTracks ? sequence.audioTracks : null; }, null)
    ];
    var projectItem;
    var tracks;
    var track;
    var clips;
    var clip;
    var key;
    var name;
    var trackCount;
    var clipCount;
    var groupIndex;
    var trackIndex;
    var clipIndex;

    function addNativeItem(item, fallbackName) {
      if (!item || !projectItemBooleanFlag(item, "isMulticamClip")) {
        return;
      }
      name = trimText(safeValue(function () { return String(item.name || fallbackName || "Native multicam clip"); }, fallbackName || "Native multicam clip"));
      key = trimText(safeValue(function () { return String(item.nodeId || ""); }, "")) || name;
      if (seen[key]) {
        return;
      }
      seen[key] = true;
      result.detected = true;
      result.count += 1;
      result.names.push(name || "Native multicam clip");
    }

    addNativeItem(safeValue(function () { return sequence && sequence.projectItem ? sequence.projectItem : null; }, null), safeValue(function () { return String(sequence.name || ""); }, ""));
    for (groupIndex = 0; groupIndex < trackGroups.length; groupIndex += 1) {
      tracks = trackGroups[groupIndex];
      trackCount = collectionCount(tracks);
      for (trackIndex = 0; trackIndex < trackCount; trackIndex += 1) {
        track = itemAt(tracks, trackIndex);
        clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
        clipCount = collectionCount(clips);
        for (clipIndex = 0; clipIndex < clipCount; clipIndex += 1) {
          clip = itemAt(clips, clipIndex);
          projectItem = safeValue(function () { return clip && clip.projectItem ? clip.projectItem : null; }, null);
          addNativeItem(projectItem, safeValue(function () { return String(clip.name || ""); }, ""));
        }
      }
    }
    return result;
  }

  function speakerCameraCutNativeWarning(context) {
    if (!context || !context.detected) {
      return "";
    }
    return "Adobe native multicam clips will be cut at their current angle. Internal native angle switching is not changed.";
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
      nativeMulticam: multicamNativeSequenceContext(sequence),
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
    var seenSpeakers = {};
    var seenAudioTracks = {};
    var mapping;
    var speakerId;
    var speakerLabel;
    var videoTrackIndex;
    var audioTrackIndex;
    var audioKey;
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
      if (seenSpeakers[speakerId]) {
        throw new Error("Each enabled Speaker Camera Cut mapping must use a unique speaker.");
      }
      audioKey = String(audioTrackIndex);
      if (seenAudioTracks[audioKey]) {
        throw new Error("Each enabled speaker must use a unique file-backed audio track. Choose a different microphone track before analysis or application.");
      }
      seenSpeakers[speakerId] = true;
      seenAudioTracks[audioKey] = true;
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
    var nativeContext = multicamNativeSequenceContext(sequence);
    var nativeWarning = speakerCameraCutNativeWarning(nativeContext);
    var sourceMode = String(firstValue(payload || {}, ["sourceMode"], "separateAudio") || "separateAudio");
    var requireDiarization = booleanValue(firstValue(payload || {}, ["requireDiarization"], false), false);
    var mappings = normalizeMulticamMappings(payload || {}, sequence);
    var range = multicamRangeFromPayload(sequence, payload || {});
    var segments;
    var warnings;
    if (sourceMode === "diarization" || requireDiarization) {
      throw new Error("Speaker diarization setup is required before mixed-audio multicam analysis. Configure WhisperX diarization with the required GPU and Hugging Face token, then retry.");
    }
    segments = collectMulticamAudioSegments(sequence, mappings, range);
    warnings = segments.length ? ["Client must run ffmpeg silence detection on these mapped audio track clips before cuts are applied."] : ["No audio clips matched the enabled speaker mappings."];
    if (nativeWarning) {
      warnings.push(nativeWarning);
    }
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
      nativeMulticam: nativeContext,
      nativeMulticamPassthrough: nativeContext.detected,
      speakerMappings: mappings,
      segments: segments,
      engineStatus: segments.length ? "Mapped audio track clip candidates collected for ffmpeg audio activity analysis." : "No mapped audio track clip candidates were found in the selected range.",
      warnings: warnings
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
        conflict: !!segment.conflict,
        reviewIndex: i
      });
    }
    if (!result.length) {
      throw new Error("No reviewed multicam segments were selected for application.");
    }
    return sortMulticamSegments(result);
  }

  function multicamExecutionWinner(candidates, previousWinner) {
    var winner = candidates[0];
    var candidate;
    var score;
    var winnerScore;
    var i;
    for (i = 1; i < candidates.length; i += 1) {
      candidate = candidates[i];
      score = Number(candidate.confidence || 0);
      winnerScore = Number(winner.confidence || 0);
      if (score > winnerScore + 0.000001) {
        winner = candidate;
      } else if (Math.abs(score - winnerScore) <= 0.000001) {
        if (previousWinner && candidate.speakerId === previousWinner.speakerId && winner.speakerId !== previousWinner.speakerId) {
          winner = candidate;
        } else if ((!previousWinner || winner.speakerId !== previousWinner.speakerId) && candidate.reviewIndex < winner.reviewIndex) {
          winner = candidate;
        }
      }
    }
    return winner;
  }

  function resolveMulticamExecutionSegments(reviewedSegments, frameDuration) {
    var tolerance = Math.max(0.02, Number(frameDuration || 0.04));
    var minimumSpan = Math.max(0.001, tolerance * 0.25);
    var boundaries = [];
    var unique = [];
    var execution = [];
    var candidates;
    var distinctSpeakers;
    var winner;
    var previousWinner = null;
    var intervalStart;
    var intervalEnd;
    var midpoint;
    var last;
    var value;
    var resolvedConflictIntervals = 0;
    var i;
    var j;
    for (i = 0; i < reviewedSegments.length; i += 1) {
      boundaries.push(reviewedSegments[i].start);
      boundaries.push(reviewedSegments[i].end);
    }
    boundaries.sort(function (a, b) { return a - b; });
    for (i = 0; i < boundaries.length; i += 1) {
      value = boundaries[i];
      if (!unique.length || Math.abs(value - unique[unique.length - 1]) > tolerance) {
        unique.push(value);
      }
    }
    for (i = 0; i < unique.length - 1; i += 1) {
      intervalStart = unique[i];
      intervalEnd = unique[i + 1];
      if (intervalEnd - intervalStart < minimumSpan) {
        continue;
      }
      midpoint = intervalStart + ((intervalEnd - intervalStart) / 2);
      candidates = [];
      distinctSpeakers = {};
      for (j = 0; j < reviewedSegments.length; j += 1) {
        if (reviewedSegments[j].start <= midpoint + tolerance && reviewedSegments[j].end >= midpoint - tolerance) {
          candidates.push(reviewedSegments[j]);
          distinctSpeakers[reviewedSegments[j].speakerId] = true;
        }
      }
      if (!candidates.length) {
        previousWinner = null;
        continue;
      }
      winner = multicamExecutionWinner(candidates, previousWinner);
      if (candidates.length > 1) {
        for (value in distinctSpeakers) {
          if (distinctSpeakers.hasOwnProperty(value) && value !== winner.speakerId) {
            resolvedConflictIntervals += 1;
            break;
          }
        }
      }
      last = execution.length ? execution[execution.length - 1] : null;
      if (last && last.speakerId === winner.speakerId && last.videoTrackIndex === winner.videoTrackIndex && last.audioTrackIndex === winner.audioTrackIndex && Math.abs(last.end - intervalStart) <= tolerance) {
        last.end = intervalEnd;
        last.timelineEnd = intervalEnd;
      } else {
        execution.push({
          id: winner.id + "-resolved-" + i,
          start: intervalStart,
          end: intervalEnd,
          timelineStart: intervalStart,
          timelineEnd: intervalEnd,
          speakerId: winner.speakerId,
          speakerLabel: winner.speakerLabel,
          videoTrackIndex: winner.videoTrackIndex,
          audioTrackIndex: winner.audioTrackIndex,
          confidence: winner.confidence,
          conflict: candidates.length > 1
        });
      }
      previousWinner = winner;
    }
    if (!execution.length) {
      throw new Error("No executable multicam segments remained after overlap resolution.");
    }
    return {
      segments: execution,
      resolvedConflictIntervals: resolvedConflictIntervals,
      resolutionPolicy: "confidenceThenContinuity"
    };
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

  function multicamBoundaryTolerance(sequence) {
    return Math.max(0.02, Number(sequenceFrameDurationSeconds(sequence) || 0.04));
  }

  function preflightMulticamTrackLocks(sequence, set) {
    var mediaTypes = ["video", "audio"];
    var mediaType;
    var tracks;
    var track;
    var state;
    var key;
    var trackIndex;
    var mediaIndex;
    for (mediaIndex = 0; mediaIndex < mediaTypes.length; mediaIndex += 1) {
      mediaType = mediaTypes[mediaIndex];
      tracks = safeValue(function () {
        return mediaType === "video" ? sequence.videoTracks : sequence.audioTracks;
      }, null);
      for (key in set[mediaType]) {
        if (!set[mediaType].hasOwnProperty(key)) {
          continue;
        }
        trackIndex = integerNumber(key, 0, 0, 9999);
        track = itemAt(tracks, trackIndex);
        if (!track) {
          throw new Error("A mapped Speaker Camera Cut track is unavailable.");
        }
        state = autoEditSnapshotBooleanState(track, ["isLocked"], ["locked"]);
        if (state.known && state.value) {
          throw new Error("Mapped Speaker Camera Cut track " + (mediaType === "video" ? "V" : "A") + (trackIndex + 1) + " is locked. Unlock it before applying cuts.");
        }
      }
    }
  }

  function multicamTrackBoundaryState(sequence, mediaType, trackIndex, seconds) {
    var tracks = safeValue(function () {
      return mediaType === "video" ? sequence.videoTracks : sequence.audioTracks;
    }, null);
    var track = itemAt(tracks, trackIndex);
    var clips = safeValue(function () { return track && track.clips ? track.clips : null; }, null);
    var count = collectionCount(clips);
    var tolerance = multicamBoundaryTolerance(sequence);
    var clip;
    var start;
    var end;
    var i;
    var state = { exists: false, needsCut: false };
    for (i = 0; i < count; i += 1) {
      clip = itemAt(clips, i);
      start = timeSeconds(safeValue(function () { return clip && clip.start; }, null), NaN);
      end = timeSeconds(safeValue(function () { return clip && clip.end; }, null), NaN);
      if (isNaN(start) || isNaN(end)) {
        continue;
      }
      if (Math.abs(start - seconds) <= tolerance || Math.abs(end - seconds) <= tolerance) {
        state.exists = true;
      }
      if (start < seconds - tolerance && end > seconds + tolerance) {
        state.needsCut = true;
      }
    }
    if (state.exists) {
      state.needsCut = false;
    }
    return state;
  }

  function multicamQeSequence() {
    var qeSequence;
    safeValue(function () {
      if (app.enableQE) {
        app.enableQE();
      }
      return true;
    }, false);
    qeSequence = safeValue(function () {
      return typeof qe !== "undefined" && qe && qe.project && qe.project.getActiveSequence ? qe.project.getActiveSequence() : null;
    }, null);
    if (!qeSequence) {
      throw new Error("Premiere QE timeline API is not available for Speaker Camera Cut boundaries.");
    }
    return qeSequence;
  }

  function multicamQeTrack(qeSequence, mediaType, trackIndex) {
    return safeValue(function () {
      return mediaType === "video"
        ? qeSequence.getVideoTrackAt(trackIndex)
        : qeSequence.getAudioTrackAt(trackIndex);
    }, null);
  }

  function prepareMulticamBoundaryList(sequence, boundaries, set) {
    var result = {
      uniqueBoundaries: boundaries.length,
      existingBoundaries: 0,
      skippedBoundaries: 0,
      razorCuts: 0
    };
    var jobs = [];
    var mediaTypes = ["video", "audio"];
    var mediaType;
    var state;
    var key;
    var trackIndex;
    var qeSequence;
    var qeTrack;
    var refreshed;
    var cut;
    var boundaryIndex;
    var mediaIndex;
    var jobIndex;
    for (boundaryIndex = 0; boundaryIndex < boundaries.length; boundaryIndex += 1) {
      for (mediaIndex = 0; mediaIndex < mediaTypes.length; mediaIndex += 1) {
        mediaType = mediaTypes[mediaIndex];
        for (key in set[mediaType]) {
          if (!set[mediaType].hasOwnProperty(key)) {
            continue;
          }
          trackIndex = integerNumber(key, 0, 0, 9999);
          state = multicamTrackBoundaryState(sequence, mediaType, trackIndex, boundaries[boundaryIndex]);
          if (state.exists) {
            result.existingBoundaries += 1;
          } else if (state.needsCut) {
            jobs.push({ mediaType: mediaType, trackIndex: trackIndex, seconds: boundaries[boundaryIndex], qeTrack: null });
          } else {
            result.skippedBoundaries += 1;
          }
        }
      }
    }
    if (!jobs.length) {
      return result;
    }
    qeSequence = multicamQeSequence();
    for (jobIndex = 0; jobIndex < jobs.length; jobIndex += 1) {
      qeTrack = multicamQeTrack(qeSequence, jobs[jobIndex].mediaType, jobs[jobIndex].trackIndex);
      if (!qeTrack || !qeTrack.razor) {
        throw new Error("A mapped Speaker Camera Cut track is unavailable in the Premiere QE timeline.");
      }
      jobs[jobIndex].qeTrack = qeTrack;
    }
    for (jobIndex = 0; jobIndex < jobs.length; jobIndex += 1) {
      cut = razorTrack(jobs[jobIndex].qeTrack, timecodeForSequence(sequence, jobs[jobIndex].seconds));
      refreshed = multicamTrackBoundaryState(sequence, jobs[jobIndex].mediaType, jobs[jobIndex].trackIndex, jobs[jobIndex].seconds);
      if (!cut && !refreshed.exists) {
        throw new Error("Premiere did not create the requested Speaker Camera Cut boundary.");
      }
      if (cut) {
        result.razorCuts += 1;
      } else {
        result.existingBoundaries += 1;
      }
    }
    return result;
  }

  function multicamUniqueBoundaries(segments, range, frameDuration) {
    var tolerance = Math.max(0.02, Number(frameDuration || 0.04));
    var values = [];
    var result = [];
    var value;
    var i;
    for (i = 0; i < segments.length; i += 1) {
      if (segments[i].start > range.start + tolerance && segments[i].start < range.end - tolerance) {
        values.push(segments[i].start);
      }
      if (segments[i].end > range.start + tolerance && segments[i].end < range.end - tolerance) {
        values.push(segments[i].end);
      }
    }
    values.sort(function (a, b) { return a - b; });
    for (i = 0; i < values.length; i += 1) {
      value = values[i];
      if (!result.length || Math.abs(value - result[result.length - 1]) > tolerance) {
        result.push(value);
      }
    }
    return result;
  }

  function razorMulticamTracksAt(sequence, seconds, set) {
    return prepareMulticamBoundaryList(sequence, [seconds], set).razorCuts;
  }

  function razorMulticamMappedTracks(sequence, segment, set) {
    var boundaries = multicamUniqueBoundaries([segment], { start: 0, end: sequenceDurationEnd(sequence) }, sequenceFrameDurationSeconds(sequence));
    return prepareMulticamBoundaryList(sequence, boundaries, set).razorCuts;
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

  function multicamDesiredTrackStates(segment, mappings, mediaType) {
    var states = {};
    var mapping;
    var trackIndex;
    var key;
    var i;
    for (i = 0; i < mappings.length; i += 1) {
      mapping = mappings[i];
      trackIndex = mediaType === "video" ? mapping.videoTrackIndex : mapping.audioTrackIndex;
      key = String(trackIndex);
      if (!states.hasOwnProperty(key)) {
        states[key] = false;
      }
      if (mapping.speakerId === segment.speakerId) {
        states[key] = true;
      }
    }
    return states;
  }

  function disableMulticamNonSpeakerClips(sequence, segment, mappings, stats) {
    var seen = {};
    var mediaTypes = stats.editPolicy === "switchVideoAndAudio" ? ["video", "audio"] : ["video"];
    var states;
    var mediaType;
    var disabled;
    var changed;
    var key;
    var mediaIndex;
    for (mediaIndex = 0; mediaIndex < mediaTypes.length; mediaIndex += 1) {
      mediaType = mediaTypes[mediaIndex];
      states = multicamDesiredTrackStates(segment, mappings, mediaType);
      for (key in states) {
        if (!states.hasOwnProperty(key)) {
          continue;
        }
        disabled = !states[key];
        changed = disableMulticamTrackItems(sequence, mediaType, integerNumber(key, 0, 0, 9999), segment.start, segment.end, disabled, seen);
        if (disabled) {
          stats.disabledClips += changed;
        } else {
          stats.enabledClips += changed;
        }
      }
    }
  }

  function multicamVisibilitySnapshot(sequence, set, range) {
    var mediaTypes = ["video", "audio"];
    var snapshot = [];
    var seen = {};
    var mediaType;
    var items;
    var item;
    var key;
    var trackKey;
    var trackIndex;
    var mediaIndex;
    var itemIndex;
    for (mediaIndex = 0; mediaIndex < mediaTypes.length; mediaIndex += 1) {
      mediaType = mediaTypes[mediaIndex];
      for (trackKey in set[mediaType]) {
        if (!set[mediaType].hasOwnProperty(trackKey)) {
          continue;
        }
        trackIndex = integerNumber(trackKey, 0, 0, 9999);
        items = collectMulticamTrackItems(sequence, mediaType, trackIndex, range.start, range.end);
        for (itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
          item = items[itemIndex];
          key = item.mediaType + ":" + item.trackIndex + ":" + item.clipIndex + ":" + Math.round(item.start * 1000) + ":" + Math.round(item.end * 1000);
          if (seen[key]) {
            continue;
          }
          seen[key] = true;
          snapshot.push({ clip: item.clip, disabled: !!safeValue(function () { return item.clip.disabled; }, false) });
        }
      }
    }
    return snapshot;
  }

  function restoreMulticamVisibility(snapshot) {
    var errors = [];
    var i;
    for (i = 0; i < snapshot.length; i += 1) {
      try {
        snapshot[i].clip.disabled = snapshot[i].disabled;
      } catch (error) {
        errors.push(String(error));
      }
    }
    return errors;
  }

  function applyMulticamCutPlan(payload) {
    var sequence = requireActiveSequence();
    var identity = ensureMulticamPayloadMatchesSequence(sequence, payload || {});
    var nativeContext = multicamNativeSequenceContext(sequence);
    var mappings;
    var range;
    var reviewedSegments;
    var resolution;
    var segments;
    var editPolicy = String(firstValue(payload || {}, ["editPolicy"], "videoOnly") || "videoOnly");
    var trackSet;
    var boundaries;
    var prepared;
    var snapshot;
    var rollbackErrors;
    var stats;
    var i;
    if (editPolicy !== "videoOnly" && editPolicy !== "switchVideoAndAudio") {
      throw new Error("Unsupported Speaker Camera Cut edit policy. Use videoOnly or switchVideoAndAudio.");
    }
    mappings = normalizeMulticamMappings(payload || {}, sequence);
    range = multicamRangeFromPayload(sequence, payload || {});
    reviewedSegments = normalizeMulticamReviewedSegments(payload || {}, mappings, range);
    resolution = resolveMulticamExecutionSegments(reviewedSegments, sequenceFrameDurationSeconds(sequence));
    segments = resolution.segments;
    trackSet = multicamTrackSet(mappings, editPolicy);
    preflightMulticamTrackLocks(sequence, trackSet);
    boundaries = multicamUniqueBoundaries(segments, range, sequenceFrameDurationSeconds(sequence));
    prepared = prepareMulticamBoundaryList(sequence, boundaries, trackSet);
    stats = {
      type: "applyMulticamCutPlan",
      sequenceKey: identity.sequenceKey,
      sequenceID: identity.sequenceID,
      sequenceName: identity.sequenceName,
      editPolicy: editPolicy,
      audioPreserved: editPolicy === "videoOnly",
      nativeMulticam: nativeContext,
      nativeMulticamPassthrough: nativeContext.detected,
      requestedSegments: reviewedSegments.length,
      reviewedSegments: reviewedSegments.length,
      executionSegments: segments.length,
      resolvedConflictIntervals: resolution.resolvedConflictIntervals,
      resolutionPolicy: resolution.resolutionPolicy,
      appliedSegments: 0,
      failedSegments: 0,
      disabledClips: 0,
      enabledClips: 0,
      uniqueBoundaries: prepared.uniqueBoundaries,
      existingBoundaries: prepared.existingBoundaries,
      skippedBoundaries: prepared.skippedBoundaries,
      razorCuts: prepared.razorCuts,
      errors: [],
      results: [],
      analysisMeta: payload && payload.analysisMeta ? payload.analysisMeta : {}
    };
    snapshot = multicamVisibilitySnapshot(sequence, trackSet, range);
    try {
      for (i = 0; i < segments.length; i += 1) {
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
      }
    } catch (applyError) {
      rollbackErrors = restoreMulticamVisibility(snapshot);
      throw new Error("Speaker Camera Cut visibility application failed: " + String(applyError) + (rollbackErrors.length ? " Visibility rollback also failed: " + rollbackErrors[0] : " Clip visibility was restored."));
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
    if (item && projectItemIsSequence(item)) {
      return { known: true, offline: false, status: "sequence", source: "ProjectItem.isSequence" };
    }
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

  function timelineInventorySequenceCatalog(project, sequence) {
    var identity = sequenceIdentity(sequence);
    var listed = listProjectSequences({ limit: 500 });
    var result = [];
    var activeSummary = null;
    var summary;
    var i;
    for (i = 0; i < listed.sequences.length; i += 1) {
      summary = listed.sequences[i];
      if (summary.sequenceKey === identity.sequenceKey) {
        activeSummary = summary;
      } else {
        summary.inventoryStatus = "catalogOnly";
        summary.hasStructureSnapshot = false;
        result.push(summary);
      }
    }
    if (!activeSummary) {
      activeSummary = projectSequenceSummary(sequence, -1, identity.sequenceKey);
    }
    activeSummary.inventoryStatus = "available";
    activeSummary.hasStructureSnapshot = true;
    result.unshift(activeSummary);
    return result;
  }

  function buildTimelineInventory(payload) {
    var project = activeProject();
    var sequence = activeSequence(project);
    var snapshot = buildAutoEditSnapshot(payload || {});
    var projectKey = snapshot.project.id || snapshot.project.fingerprint;
    var catalog = timelineInventorySequenceCatalog(project, sequence);
    snapshot.type = "timelineStructureSnapshot";
    return {
      type: "timelineInventory",
      schemaVersion: 1,
      projectKey: projectKey,
      project: snapshot.project,
      projectName: safeValue(function () { return String(project.name || ""); }, ""),
      activeSequenceKey: snapshot.sequence.key,
      sequenceCatalog: catalog,
      activeSequence: {
        sequenceKey: snapshot.sequence.key,
        sequenceID: snapshot.sequence.id,
        sequenceName: snapshot.sequence.name,
        structureFingerprint: snapshot.snapshotFingerprint,
        snapshot: snapshot
      },
      contentPolicy: {
        structureOnly: true,
        clipContent: "onDemand",
        captionText: "onDemand",
        transcript: "onDemand"
      },
      capabilities: {
        projectScoped: true,
        sequenceScoped: true,
        activeSequenceCollected: true,
        inactiveSequencesCataloged: true,
        contentDeferred: true
      },
      inventoryFingerprint: autoEditSnapshotHash(
        projectKey + "|" + snapshot.sequence.key + "|" + snapshot.snapshotFingerprint
      )
    };
  }

  var AUTO_EDIT_TRANSACTION_MAX_OPERATIONS = 12;
  var AUTO_EDIT_TRANSACTION_MAX_BATCH = 4;
  var autoEditTransactions = {};
  var autoEditCompletedRuns = {};
  var autoEditAuthorizations = {};
  var autoEditTransactionCounter = 0;
  var autoEditAuthorizationCounter = 0;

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
        !target.actual.reverse && !target.actual.timeRemapped && !target.actual.multicam && !target.actual.merged,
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

  function autoEditQeSequenceMatches(sequence, qeSequence) {
    var identity = sequenceIdentity(sequence);
    var qeID = trimText(safeValue(function () {
      return firstValue(qeSequence, ["sequenceID", "guid", "id"], "");
    }, ""));
    var qeName = trimText(safeValue(function () {
      return firstValue(qeSequence, ["name", "sequenceName"], "");
    }, ""));
    if (qeID && identity.sequenceID) {
      return qeID === identity.sequenceID || qeID === identity.sequenceKey || "id:" + qeID === identity.sequenceKey;
    }
    return !!(qeName && identity.sequenceName && qeName === identity.sequenceName);
  }

  function autoEditPreflightQeTrack(sequence, target) {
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
    autoEditRequire(autoEditQeSequenceMatches(sequence, qeSequence),
      "transaction.preflight.capability", "AUTO_EDIT_QE_SEQUENCE_MISMATCH", "Premiere QE active sequence does not match the exact automatic-edit target sequence.");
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
        qeTrack = autoEditPreflightQeTrack(sequence, targets[i]);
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
        qeTrack = autoEditPreflightQeTrack(sequence, targets[i]);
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
    var expectedAnalysisHash;
    var expectedRunHash;
    var targetMap;
    var operations;
    var validated = [];
    var ordered;
    var seenOperationIds = {};
    var usedTargets = {};
    var details;
    var priorUse;
    var priorUses;
    var reuseAllowed;
    var key;
    var i;
    var j;
    var useIndex;
    autoEditRequire(String(payload && payload.type || "") === "autoEditTransactionRequest" && Number(payload && payload.version) === 1,
      "transaction.preflight.request", "AUTO_EDIT_REQUEST_INVALID", "A version 1 autoEditTransactionRequest is required.");
    autoEditRequire(/^ae2-[0-9a-f]{64}$/.test(String(payload && payload.runHash || "")),
      "transaction.preflight.runHash", "AUTO_EDIT_RUN_HASH_INVALID", "A deterministic automatic-edit run hash is required.");
    autoEditRequire(plan && Number(plan.version) === 1 && String(plan.type || "") === "autoEditPlan" && isArray(plan.operations),
      "transaction.preflight.plan", "AUTO_EDIT_PLAN_INVALID", "A version 1 automatic-edit plan is required.");
    computedPlanHash = autoEditPlanHash(plan);
    autoEditRequire(suppliedPlanHash && suppliedPlanHash === String(plan.planHash || "") && suppliedPlanHash === computedPlanHash,
      "transaction.preflight.planHash", "AUTO_EDIT_PLAN_HASH_MISMATCH", "Automatic-edit plan hash does not match the exact supplied plan.");
    autoEditRequire(String(payload.sequenceHash || "") === String(plan.sequenceHash || "") && /^ae2-[0-9a-f]{64}$/.test(String(plan.sequenceHash || "")),
      "transaction.preflight.provenance", "AUTO_EDIT_SEQUENCE_HASH_MISMATCH", "Automatic-edit sequence hash does not match the supplied plan.");
    expectedAnalysisHash = autoEditStableHash({
      version: 1,
      sequenceHash: String(plan.sequenceHash || ""),
      candidateHash: String(plan.candidateHash || "")
    });
    autoEditRequire(String(plan.analysisHash || "") === expectedAnalysisHash,
      "transaction.preflight.provenance", "AUTO_EDIT_ANALYSIS_HASH_MISMATCH", "Automatic-edit analysis hash does not match the plan provenance.");
    autoEditRequire(/^ae2-[0-9a-f]{64}$/.test(String(payload.proposalHash || "")),
      "transaction.preflight.provenance", "AUTO_EDIT_PROPOSAL_HASH_INVALID", "A validated automatic-edit proposal hash is required.");
    expectedRunHash = autoEditStableHash({
      type: "autoEditTransactionRun",
      sequenceHash: String(payload.sequenceHash || ""),
      snapshotFingerprint: String(payload.snapshotFingerprint || ""),
      proposalHash: String(payload.proposalHash || ""),
      planHash: suppliedPlanHash
    });
    autoEditRequire(String(payload.runHash || "") === expectedRunHash,
      "transaction.preflight.runHash", "AUTO_EDIT_RUN_HASH_MISMATCH", "Automatic-edit run hash does not match the exact plan, proposal, and sequence snapshot.");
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
        priorUses = usedTargets[key] || [];
        reuseAllowed = true;
        for (useIndex = 0; useIndex < priorUses.length; useIndex += 1) {
          priorUse = priorUses[useIndex];
          reuseAllowed = operations[i].action === "remove" && priorUse.action === "remove" &&
            (Number(operations[i].range.endFrame) <= Number(priorUse.range.startFrame) ||
              Number(operations[i].range.startFrame) >= Number(priorUse.range.endFrame));
          if (!reuseAllowed) {
            break;
          }
        }
        autoEditRequire(reuseAllowed, "transaction.preflight.operation", "AUTO_EDIT_TARGET_REUSED", "One occurrence can be reused only by disjoint removal ranges in one host transaction.", operations[i], i);
        priorUses.push(operations[i]);
        usedTargets[key] = priorUses;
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

  function autoEditRequireUnusedRun(runHash) {
    var key;
    var transaction;
    autoEditRequire(!autoEditCompletedRuns[runHash],
      "transaction.preflight.runHash", "AUTO_EDIT_PLAN_ALREADY_APPLIED", "This exact automatic-edit plan has already been finalized.");
    for (key in autoEditTransactions) {
      if (!autoEditTransactions.hasOwnProperty(key)) {
        continue;
      }
      transaction = autoEditTransactions[key];
      autoEditRequire(!transaction || transaction.runHash !== runHash,
        "transaction.preflight.runHash", "AUTO_EDIT_RUN_ALREADY_ACTIVE", "This exact automatic-edit plan already has an active transaction.");
    }
  }

  function autoEditTransactionByRunHash(runHash) {
    var key;
    for (key in autoEditTransactions) {
      if (autoEditTransactions.hasOwnProperty(key) && autoEditTransactions[key] && autoEditTransactions[key].runHash === runHash) {
        return autoEditTransactions[key];
      }
    }
    return null;
  }

  function autoEditBeginReceipt(transaction, recovered) {
    var orderedOperationIds = [];
    var i;
    for (i = 0; i < transaction.operations.length; i += 1) {
      orderedOperationIds.push(String(transaction.operations[i].operation.id));
    }
    return {
      type: "autoEditTransaction",
      schemaVersion: 1,
      state: transaction.state,
      recovered: !!recovered,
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
      appliedCount: transaction.appliedCount,
      maximumBatchSize: AUTO_EDIT_TRANSACTION_MAX_BATCH,
      processingOrder: "split-remove-back-to-front-then-move-place",
      rollbackMode: "delete-exact-staging-sequence",
      nextAction: transaction.appliedCount === transaction.operations.length ? "finalize" : "apply-batch",
      stateTransitions: autoEditStateTransitions(transaction)
    };
  }

  function autoEditRegisterCompletedRun(transaction, snapshot) {
    autoEditCompletedRuns[transaction.runHash] = {
      runHash: transaction.runHash,
      planHash: transaction.planHash,
      originalIdentity: transaction.originalIdentity,
      stagingIdentity: transaction.stagingIdentity,
      finalSnapshotFingerprint: snapshot.snapshotFingerprint
    };
  }

  function autoEditAuthorizationDigest(payload) {
    return autoEditStableHash({
      type: String(payload && payload.type || ""),
      version: Number(payload && payload.version),
      sequenceKey: String(payload && payload.sequenceKey || ""),
      snapshotFingerprint: String(payload && payload.snapshotFingerprint || ""),
      sequenceHash: String(payload && payload.sequenceHash || ""),
      proposalHash: String(payload && payload.proposalHash || ""),
      runHash: String(payload && payload.runHash || ""),
      planHash: String(payload && payload.planHash || ""),
      occurrences: payload && payload.occurrences ? payload.occurrences : [],
      plan: payload && payload.plan ? payload.plan : null
    });
  }

  function authorizeAutoEditTransaction(payload) {
    var project = activeProject();
    var sequence = activeSequence(project);
    var existing = autoEditTransactionByRunHash(String(payload && payload.runHash || ""));
    var snapshot;
    var preflight;
    var authorizationId;
    var authorizationHash;
    if (existing) {
      autoEditRequire(String(payload && payload.planHash || "") === existing.planHash &&
        String(payload && payload.sequenceHash || "") === existing.sequenceHash &&
        String(payload && payload.proposalHash || "") === existing.proposalHash &&
        String(payload && payload.snapshotFingerprint || "") === existing.originalFingerprint &&
        String(payload && payload.sequenceKey || "") === existing.originalIdentity.sequenceKey &&
        payload && payload.plan && autoEditPlanHash(payload.plan) === existing.planHash,
      "transaction.authorization", "AUTO_EDIT_RUN_ALREADY_ACTIVE", "The authorization recovery request does not match the active automatic-edit transaction.");
      return {
        type: "autoEditTransactionAuthorization",
        schemaVersion: 1,
        authorizationId: existing.transactionId,
        authorizationHash: existing.transactionHash,
        runHash: existing.runHash,
        planHash: existing.planHash,
        sequenceIdentity: existing.originalIdentity,
        snapshotFingerprint: existing.originalFingerprint,
        authorized: true,
        recovered: true,
        nextAction: "begin"
      };
    }
    autoEditRequire(!autoEditCompletedRuns[String(payload && payload.runHash || "")],
      "transaction.authorization", "AUTO_EDIT_PLAN_ALREADY_APPLIED", "This exact automatic-edit plan has already been finalized.");
    autoEditRequire(project && sequence, "transaction.authorization.sequence", "AUTO_EDIT_NO_ACTIVE_SEQUENCE", "An active sequence is required for automatic-edit authorization.");
    snapshot = buildAutoEditSnapshot({});
    autoEditRequire(snapshot.sequence && snapshot.sequence.id && String(snapshot.sequence.key || "").indexOf("id:") === 0,
      "transaction.authorization.sequence", "AUTO_EDIT_SEQUENCE_ID_UNAVAILABLE", "The active Premiere sequence has no stable sequence ID.");
    preflight = autoEditPreflight(payload || {}, sequence, snapshot);
    autoEditRequireUnusedRun(String(payload && payload.runHash || ""));
    autoEditAuthorizationCounter += 1;
    authorizationId = "auto-edit-authorization-" + new Date().getTime() + "-" + autoEditAuthorizationCounter;
    authorizationHash = autoEditStableHash({
      authorizationId: authorizationId,
      requestDigest: autoEditAuthorizationDigest(payload || {}),
      sequenceIdentity: autoEditIdentityRecord(sequence),
      snapshotFingerprint: snapshot.snapshotFingerprint,
      planHash: preflight.planHash
    });
    autoEditAuthorizations[authorizationId] = {
      authorizationId: authorizationId,
      authorizationHash: authorizationHash,
      requestDigest: autoEditAuthorizationDigest(payload || {}),
      runHash: String(payload.runHash),
      planHash: preflight.planHash,
      sequenceIdentity: autoEditIdentityRecord(sequence),
      snapshotFingerprint: snapshot.snapshotFingerprint
    };
    return {
      type: "autoEditTransactionAuthorization",
      schemaVersion: 1,
      authorizationId: authorizationId,
      authorizationHash: authorizationHash,
      runHash: String(payload.runHash),
      planHash: preflight.planHash,
      sequenceIdentity: autoEditIdentityRecord(sequence),
      snapshotFingerprint: snapshot.snapshotFingerprint,
      authorized: true,
      nextAction: "begin"
    };
  }

  function autoEditAuthorizationForPayload(payload) {
    var authorizationId = String(payload && payload.authorizationId || "");
    var authorization = authorizationId ? autoEditAuthorizations[authorizationId] : null;
    autoEditRequire(authorization && String(payload && payload.authorizationHash || "") === authorization.authorizationHash,
      "transaction.authorization", "AUTO_EDIT_AUTHORIZATION_REQUIRED", "A current host-issued automatic-edit authorization is required before cloning.");
    autoEditRequire(authorization.requestDigest === autoEditAuthorizationDigest(payload || {}) &&
      authorization.runHash === String(payload.runHash || "") &&
      authorization.planHash === String(payload.planHash || "") &&
      authorization.snapshotFingerprint === String(payload.snapshotFingerprint || "") &&
      authorization.sequenceIdentity.sequenceKey === String(payload.sequenceKey || ""),
    "transaction.authorization", "AUTO_EDIT_AUTHORIZATION_MISMATCH", "Automatic-edit request changed after host authorization.");
    return authorization;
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
    var existing = autoEditTransactionByRunHash(String(payload && payload.runHash || ""));
    var originalSnapshot;
    var preflight;
    var authorization;
    var transactionId;
    var transaction;
    var staging;
    var stagingSnapshot;
    var originalAfterClone;
    if (existing) {
      autoEditRequire(String(payload && payload.planHash || "") === existing.planHash &&
        String(payload && payload.sequenceHash || "") === existing.sequenceHash &&
        String(payload && payload.proposalHash || "") === existing.proposalHash &&
        String(payload && payload.snapshotFingerprint || "") === existing.originalFingerprint &&
        String(payload && payload.sequenceKey || "") === existing.originalIdentity.sequenceKey &&
        payload && payload.plan && autoEditPlanHash(payload.plan) === existing.planHash,
      "transaction.preflight.runHash", "AUTO_EDIT_RUN_ALREADY_ACTIVE", "An active automatic-edit transaction exists, but the recovery request does not match it exactly.");
      return autoEditBeginReceipt(existing, true);
    }
    autoEditRequire(!autoEditCompletedRuns[String(payload && payload.runHash || "")],
      "transaction.preflight.runHash", "AUTO_EDIT_PLAN_ALREADY_APPLIED", "This exact automatic-edit plan has already been finalized.");
    autoEditRequire(project && original, "transaction.preflight.sequence", "AUTO_EDIT_NO_ACTIVE_SEQUENCE", "An active original sequence is required.");
    originalSnapshot = buildAutoEditSnapshot({});
    autoEditRequire(originalSnapshot.sequence && originalSnapshot.sequence.id && String(originalSnapshot.sequence.key || "").indexOf("id:") === 0,
      "transaction.preflight.sequence", "AUTO_EDIT_SEQUENCE_ID_UNAVAILABLE", "The active Premiere sequence has no stable sequence ID. Save or recreate the sequence, then refresh analysis.");
    preflight = autoEditPreflight(payload || {}, original, originalSnapshot);
    autoEditRequireUnusedRun(String(payload.runHash || ""));
    authorization = autoEditAuthorizationForPayload(payload || {});
    autoEditTransactionCounter += 1;
    transactionId = "auto-edit-" + new Date().getTime() + "-" + autoEditTransactionCounter;
    transaction = {
      transactionId: transactionId,
      transactionHash: "",
      runHash: String(payload.runHash),
      planHash: preflight.planHash,
      sequenceHash: String(payload.sequenceHash),
      proposalHash: String(payload.proposalHash),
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
      delete autoEditAuthorizations[authorization.authorizationId];
    } catch (error) {
      if (!error.autoEditTransaction) {
        error.autoEditTransaction = transaction;
      }
      throw error;
    }
    return autoEditBeginReceipt(transaction, false);
  }

  function autoEditTransactionForPayload(payload) {
    var transactionId = String(payload && payload.transactionId || "");
    var transaction = transactionId ? autoEditTransactions[transactionId] : null;
    autoEditRequire(transaction, "transaction.request", "AUTO_EDIT_TRANSACTION_NOT_FOUND", "Automatic-edit transaction was not found: " + transactionId);
    autoEditRequire(String(payload && payload.transactionHash || "") === transaction.transactionHash,
      "transaction.request", "AUTO_EDIT_TRANSACTION_HASH_MISMATCH", "Automatic-edit transaction hash does not match the active transaction.");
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
    autoEditRequire(autoEditQeSequenceMatches(transaction.stagingSequence, qeSequence),
      "transaction.apply.razor", "AUTO_EDIT_QE_SEQUENCE_MISMATCH", "Premiere QE active sequence does not match the exact automatic-edit staging sequence.", operation, operationIndex, transaction);
    qeTrack = target.mediaType === "video"
      ? safeValue(function () { return qeSequence.getVideoTrackAt(target.currentTrackIndex); }, null)
      : safeValue(function () { return qeSequence.getAudioTrackAt(target.currentTrackIndex); }, null);
    autoEditRequire(qeTrack && qeTrack.razor, "transaction.apply.razor", "AUTO_EDIT_RAZOR_UNSUPPORTED", "Premiere QE targeted razor track is unavailable.", operation, operationIndex, transaction);
    timecode = qeRazorTimecode(transaction.stagingSequence, qeSequence, frame * transaction.originalSnapshot.sequence.frameDuration);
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
    var frameDuration = transaction.originalSnapshot.sequence.frameDuration;
    var start = startFrame * frameDuration;
    var end = endFrame * frameDuration;
    var afterSnapshots = snapshotTimelineItems(collectTimelineItemsAfterRange(transaction.stagingSequence, end));
    var rippleStats = { errors: [] };
    var tolerance = Math.max(0.04, frameDuration * 1.5);
    var currentStart;
    var currentEnd;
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
    closeTimelineRippleGap(transaction.stagingSequence, afterSnapshots, start, end, rippleStats);
    autoEditRequire(rippleStats.errors.length === 0,
      "transaction.apply.remove", "AUTO_EDIT_RIPPLE_FAILED", "Premiere could not close the full sequence-wide ripple gap: " + rippleStats.errors.join(" / "), operation, operationIndex, transaction);
    for (i = 0; i < afterSnapshots.length; i += 1) {
      currentStart = currentClipStartSeconds(afterSnapshots[i].clip, NaN);
      currentEnd = currentClipEndSeconds(afterSnapshots[i].clip, NaN);
      autoEditRequire(!isNaN(currentStart) && !isNaN(currentEnd) &&
        Math.abs(currentStart - (afterSnapshots[i].start - (end - start))) <= tolerance &&
        Math.abs(currentEnd - (afterSnapshots[i].end - (end - start))) <= tolerance,
      "transaction.apply.remove", "AUTO_EDIT_RIPPLE_POSTCONDITION_FAILED", "A later timeline clip did not reach its exact sequence-wide ripple destination.", operation, operationIndex, transaction);
    }
  }

  function autoEditApplyMove(transaction, details, operationIndex) {
    var operation = details.operation;
    var plannedDeltaFrames = Number(operation.destination.deltaFrames);
    var deltaFrames;
    var delta;
    var destinationStartFrame;
    var target;
    var resolved;
    var i;
    for (i = 0; i < details.targets.length; i += 1) {
      target = details.targets[i];
      resolved = autoEditResolveExactOccurrence(transaction, operation, operationIndex, target, "move");
      autoEditRequire(resolved.clip && resolved.clip.move, "transaction.apply.move", "AUTO_EDIT_MOVE_UNSUPPORTED", "Resolved occurrence cannot be moved.", operation, operationIndex, transaction);
      destinationStartFrame = target.timelineStartFrame + plannedDeltaFrames;
      deltaFrames = destinationStartFrame - target.currentTimelineStartFrame;
      delta = deltaFrames * transaction.originalSnapshot.sequence.frameDuration;
      if (deltaFrames !== 0) {
        resolved.clip.move(makeTime(delta));
        target.currentTimelineStartFrame += deltaFrames;
        target.currentTimelineEndFrame += deltaFrames;
      }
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
    autoEditRegisterCompletedRun(transaction, snapshot);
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
    if (type === "createSubtitleGraphicTrack") {
      return createSubtitleGraphicTrack(action);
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
        premiereHost: true,
        utilityOrganizationRootPolicy: "canonical-reuse-v2"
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

    inspectTimelineSelection: function () {
      try {
        return ok(inspectTimelineSelection());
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

    getTimelineInventory: function (jsonString) {
      var payload;
      try {
        payload = parseJson(jsonString || "{}");
      } catch (parseError) {
        return autoEditSnapshotFailure(autoEditSnapshotError(
          "inventory.request",
          "INVALID_JSON",
          String(parseError && parseError.message ? parseError.message : parseError)
        ));
      }
      try {
        return ok(buildTimelineInventory(payload));
      } catch (error) {
        return autoEditSnapshotFailure(error);
      }
    },

    authorizeAutoEditTransaction: function (jsonString) {
      return autoEditProtocolResponse(jsonString, authorizeAutoEditTransaction);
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

    insertSceneSplitSegments: function (jsonString) {
      try {
        return ok(insertSceneSplitSegments(parseJson(jsonString || "{}")));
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
        return ok(callPremiereEffectsModule("listPremiereEffects", parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    previewPremiereEffectTargets: function (jsonString) {
      try {
        return ok(callPremiereEffectsModule("previewPremiereEffectTargets", parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applyPremiereEffectToSelection: function (jsonString) {
      try {
        return ok(callPremiereEffectsModule("applyPremiereEffectToSelection", parseJson(jsonString || "{}")));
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

    refreshSilenceRemovalTransaction: function (jsonString) {
      try {
        return ok(refreshSilenceRemovalTransaction(parseJson(jsonString || "{}")));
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

    retainSilenceRemovalTransaction: function (jsonString) {
      try {
        return ok(retainSilenceRemovalTransaction(parseJson(jsonString || "{}")));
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

    confirmProjectMediaItemSelection: function (jsonString) {
      try {
        return ok(confirmProjectMediaItemSelection(parseJson(jsonString || "{}")));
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

    getSequenceVaultContext: function () {
      try {
        return ok(getSequenceVaultContext());
      } catch (error) {
        return fail(error);
      }
    },

    captureSequenceVaultPoster: function (jsonString) {
      try {
        return ok(captureSequenceVaultPoster(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    exportSequenceVaultProject: function (jsonString) {
      try {
        return ok(exportSequenceVaultProject(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    inspectSequenceVaultProject: function (jsonString) {
      try {
        return ok(inspectSequenceVaultProject(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    importSequenceVaultProject: function (jsonString) {
      try {
        return ok(importSequenceVaultProject(parseJson(jsonString || "{}")));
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

    getSilenceReviewSelection: function (jsonString) {
      try {
        return ok(getSilenceReviewSelection(parseJson(jsonString || "{}")));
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

    setSubtitleSelectionInOut: function (jsonString) {
      try {
        return ok(setSubtitleSelectionInOut(parseJson(jsonString || "{}")));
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

    exportTimelineCaptionSnapshot: function (jsonString) {
      try {
        return ok(exportTimelineCaptionSnapshot(parseJson(jsonString || "{}")));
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

    inspectUtilityZoomTarget: function (jsonString) {
      try { return ok(inspectUtilityZoomTarget(parseJson(jsonString || "{}"))); }
      catch (error) { return fail(error); }
    },

    applyUtilityZoomTransform: function (jsonString) {
      try { return ok(applyUtilityZoomTransform(parseJson(jsonString || "{}"))); }
      catch (error) { return fail(error); }
    },

    seekUtilityZoomTarget: function (jsonString) {
      try { return ok(seekUtilityZoomTarget(parseJson(jsonString || "{}"))); }
      catch (error) { return fail(error); }
    },

    inspectZoomInTarget: function () {
      try {
        return ok(inspectZoomInTarget());
      } catch (error) {
        return fail(error);
      }
    },

    inspectMaskToMotionTarget: function (jsonString) {
      try {
        return ok(inspectMaskToMotionTarget(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    listMaskToMotionLayerTargets: function (jsonString) {
      try {
        return ok(listMaskToMotionLayerTargets(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    saveMaskToMotionProject: function () {
      try {
        return ok(saveMaskToMotionProject());
      } catch (error) {
        return fail(error);
      }
    },

    applyMaskToMotionPosition: function (jsonString) {
      try {
        return ok(applyMaskToMotionPosition(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applyMaskToMotion: function (jsonString) {
      try {
        return ok(applyMaskToMotion(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    setMaskToMotionTargetSelection: function (jsonString) {
      try {
        return ok(setMaskToMotionTargetSelection(parseJson(jsonString || "{}")));
      } catch (error) {
        return fail(error);
      }
    },

    applyZoomInTransform: function (jsonString) {
      try {
        return ok(applyZoomInTransform(parseJson(jsonString || "{}")));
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
    }
  };
})(this);
