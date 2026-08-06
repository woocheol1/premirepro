// Disabled: intentionally not evaluated by host/index.jsx.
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
