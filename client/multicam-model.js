(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TFAgentMulticamModel = factory();
  }
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULT_EDIT_POLICY = "videoOnly";
  var DEFAULT_SOURCE_MODE = "separateAudio";
  var DEFAULT_SPEAKER_COUNT = 2;
  var GPU_ONLY = true;

  function numberValue(value, fallback) {
    var parsed = Number(value);
    return isFinite(parsed) ? parsed : fallback;
  }

  function integerValue(value, fallback, min, max) {
    var parsed;
    var text = String(value || "").toLowerCase();
    if (/^[av]\d+$/.test(text)) {
      parsed = Number(text.slice(1)) - 1;
    } else {
      parsed = Math.round(numberValue(value, fallback));
    }
    if (!isFinite(parsed)) {
      parsed = fallback;
    }
    parsed = Math.max(min, Math.min(max, parsed));
    return parsed;
  }

  function parsedTrackIndex(value, fallback) {
    var parsed;
    var text = String(value === undefined || value === null ? "" : value).toLowerCase();
    if (/^[av]\d+$/.test(text)) {
      parsed = Number(text.slice(1)) - 1;
    } else {
      parsed = Math.round(numberValue(value, fallback));
    }
    if (!isFinite(parsed)) {
      parsed = fallback;
    }
    return Math.max(0, parsed);
  }

  function trimText(value) {
    return String(value || "").replace(/^\s+|\s+$/g, "");
  }

  function speakerLabelForIndex(index) {
    return "\uD654\uC790 " + (index + 1);
  }

  function sequenceKeyFromContext(context) {
    return trimText(context && (context.sequenceKey || context.sequenceID))
      || (context && context.sequenceID ? "id:" + trimText(context.sequenceID) : "");
  }

  function contextTrackGroup(context, mediaType) {
    return context && (mediaType === "video" ? context.videoTracks : context.audioTracks);
  }

  function hasTrackGroup(context, mediaType) {
    var group = contextTrackGroup(context, mediaType);
    return !!(group && (group.count !== undefined || group.tracks !== undefined));
  }

  function trackCount(context, mediaType) {
    var group = contextTrackGroup(context, mediaType);
    var tracks = group && group.tracks && group.tracks.length ? group.tracks : [];
    return Math.max(0, integerValue(group && group.count !== undefined ? group.count : tracks.length, tracks.length, 0, 999));
  }

  function trackIndexes(context, mediaType) {
    var group = contextTrackGroup(context, mediaType);
    var tracks = group && group.tracks && group.tracks.length ? group.tracks : [];
    var count = trackCount(context, mediaType);
    var indexes = [];
    var value;
    var i;
    if (tracks.length) {
      for (i = 0; i < tracks.length; i += 1) {
        value = integerValue(tracks[i] && tracks[i].index, i, 0, 999);
        if (indexes.indexOf(value) === -1) {
          indexes.push(value);
        }
      }
      return indexes;
    }
    for (i = 0; i < count; i += 1) {
      indexes.push(i);
    }
    return indexes;
  }

  function trackIndexExists(context, mediaType, index) {
    var indexes = trackIndexes(context, mediaType);
    return indexes.indexOf(parsedTrackIndex(index, -1)) !== -1;
  }

  function sameSequenceContext(a, b) {
    var aKey = sequenceKeyFromContext(a);
    var bKey = sequenceKeyFromContext(b);
    return !!(aKey && bKey && aKey === bKey);
  }

  function speakerMappingCapacity(context) {
    var audioIndexes = trackIndexes(context, "audio");
    var videoIndexes = trackIndexes(context, "video");
    if (!audioIndexes.length || !videoIndexes.length) {
      return 0;
    }
    return audioIndexes.length;
  }

  function defaultSpeakerMappingsForContext(context) {
    var audioIndexes = trackIndexes(context, "audio");
    var videoIndexes = trackIndexes(context, "video");
    var limit = Math.min(DEFAULT_SPEAKER_COUNT, speakerMappingCapacity(context));
    var mappings = [];
    var i;
    if (!limit) {
      return [];
    }
    for (i = 0; i < limit; i += 1) {
      mappings.push({
        speakerId: "speaker-" + (i + 1),
        speakerLabel: speakerLabelForIndex(i),
        videoTrackIndex: videoIndexes[i % videoIndexes.length],
        audioTrackIndex: audioIndexes[i],
        enabled: true
      });
    }
    return normalizeSpeakerMappings(mappings, context);
  }

  function reconcileSpeakerMappingsForContext(mappings, previousContext, nextContext) {
    var preserve = sameSequenceContext(previousContext, nextContext);
    var source = mappings && mappings.length ? mappings : [];
    var result = [];
    var usedAudio = {};
    var defaults;
    var item;
    var i;
    if (preserve) {
      source = normalizeSpeakerMappings(source, nextContext);
      for (i = 0; i < source.length; i += 1) {
        item = source[i] || {};
        result.push(item);
        usedAudio[String(item.audioTrackIndex)] = true;
      }
    }
    defaults = defaultSpeakerMappingsForContext(nextContext);
    for (i = 0; i < defaults.length; i += 1) {
      if (!usedAudio[String(defaults[i].audioTrackIndex)]) {
        result.push(defaults[i]);
        usedAudio[String(defaults[i].audioTrackIndex)] = true;
      }
    }
    return normalizeSpeakerMappings(result, nextContext);
  }

  function normalizeSpeakerMappings(mappings, context) {
    var source = mappings && mappings.length ? mappings : [];
    var hasTrackContext = hasTrackGroup(context, "video") || hasTrackGroup(context, "audio");
    var capacity = hasTrackContext ? speakerMappingCapacity(context) : source.length;
    var result = [];
    var item;
    var speakerId;
    var label;
    var videoTrackIndex;
    var audioTrackIndex;
    var i;
    if (hasTrackContext && !capacity) {
      return [];
    }
    for (i = 0; i < source.length; i += 1) {
      item = source[i] || {};
      videoTrackIndex = parsedTrackIndex(item.videoTrackIndex, i);
      audioTrackIndex = parsedTrackIndex(item.audioTrackIndex, i);
      if (hasTrackContext && (!trackIndexExists(context, "video", videoTrackIndex) || !trackIndexExists(context, "audio", audioTrackIndex))) {
        continue;
      }
      label = trimText(item.speakerLabel || item.label || item.name) || speakerLabelForIndex(i);
      speakerId = trimText(item.speakerId || item.id) || "speaker-" + (i + 1);
      result.push({
        speakerId: speakerId,
        speakerLabel: label,
        videoTrackIndex: hasTrackContext ? videoTrackIndex : integerValue(item.videoTrackIndex, i, 0, 999),
        audioTrackIndex: hasTrackContext ? audioTrackIndex : integerValue(item.audioTrackIndex, i, 0, 999),
        enabled: item.enabled === false ? false : true
      });
    }
    return result;
  }

  function speakerMappingConflicts(mappings) {
    var source = mappings && mappings.length ? mappings : [];
    var groups = {};
    var order = [];
    var result = [];
    var item;
    var key;
    var i;
    for (i = 0; i < source.length; i += 1) {
      item = source[i] || {};
      if (item.enabled === false) {
        continue;
      }
      key = String(parsedTrackIndex(item.audioTrackIndex, i));
      if (!groups[key]) {
        groups[key] = {
          type: "duplicateAudioTrack",
          audioTrackIndex: parsedTrackIndex(item.audioTrackIndex, i),
          speakerIds: []
        };
        order.push(key);
      }
      groups[key].speakerIds.push(trimText(item.speakerId || item.id) || "speaker-" + (i + 1));
    }
    for (i = 0; i < order.length; i += 1) {
      if (groups[order[i]].speakerIds.length > 1) {
        result.push(groups[order[i]]);
      }
    }
    return result;
  }

  function nextSpeakerMappingForContext(mappings, context) {
    var current = normalizeSpeakerMappings(mappings, context);
    var audioIndexes = trackIndexes(context, "audio");
    var videoIndexes = trackIndexes(context, "video");
    var usedAudio = {};
    var speakerNumber = current.length + 1;
    var videoTrackIndex;
    var i;
    if (!videoIndexes.length) {
      return null;
    }
    for (i = 0; i < current.length; i += 1) {
      usedAudio[String(current[i].audioTrackIndex)] = true;
    }
    for (i = 0; i < audioIndexes.length; i += 1) {
      if (!usedAudio[String(audioIndexes[i])]) {
        videoTrackIndex = videoIndexes.indexOf(audioIndexes[i]) !== -1
          ? audioIndexes[i]
          : videoIndexes[i % videoIndexes.length];
        return {
          speakerId: "speaker-" + speakerNumber,
          speakerLabel: speakerLabelForIndex(speakerNumber - 1),
          videoTrackIndex: videoTrackIndex,
          audioTrackIndex: audioIndexes[i],
          enabled: true
        };
      }
    }
    return null;
  }

  function normalizeRange(options, context) {
    var range = options && options.range ? options.range : {};
    var mode = trimText(options && options.rangeMode) || trimText(range.mode) || "full";
    var hasExplicitRange = range.start !== undefined || range.end !== undefined
      || (options && (options.start !== undefined || options.end !== undefined));
    var start = Math.max(0, numberValue(range.start !== undefined ? range.start : options && options.start, 0));
    var fallbackEnd = Math.max(start, numberValue(context && context.sequenceEnd, start));
    var end = Math.max(start, numberValue(range.end !== undefined ? range.end : options && options.end, fallbackEnd));
    if (mode !== "full" && !hasExplicitRange) {
      return { mode: mode };
    }
    return {
      mode: mode,
      start: start,
      end: end
    };
  }

  function buildAnalyzePayload(options) {
    var context = options && options.context ? options.context : {};
    var sourceMode = trimText(options && options.sourceMode) || DEFAULT_SOURCE_MODE;
    return {
      type: "analyzeMulticamSpeakers",
      sequenceKey: sequenceKeyFromContext(context),
      sequenceID: trimText(context.sequenceID),
      sequenceName: trimText(context.sequenceName || context.name),
      range: normalizeRange(options || {}, context),
      sourceMode: sourceMode,
      requireDiarization: sourceMode === "diarization",
      gpuOnly: GPU_ONLY,
      applyImmediately: false,
      reviewRequired: true,
      speakerMappings: normalizeSpeakerMappings(options && options.speakerMappings, context)
    };
  }

  function segmentEnabled(segment) {
    return segment && segment.checked !== false && segment.excluded !== true;
  }

  function normalizeReviewedSegments(segments) {
    var source = segments || [];
    var result = [];
    var item;
    var start;
    var end;
    var i;
    for (i = 0; i < source.length; i += 1) {
      item = source[i] || {};
      if (!segmentEnabled(item)) {
        continue;
      }
      start = Math.max(0, numberValue(item.start !== undefined ? item.start : item.timelineStart, NaN));
      end = Math.max(start, numberValue(item.end !== undefined ? item.end : item.timelineEnd, NaN));
      if (!isFinite(start) || !isFinite(end) || end <= start) {
        continue;
      }
      result.push({
        id: trimText(item.id) || "multicam-segment-" + (i + 1),
        start: start,
        end: end,
        speakerId: trimText(item.speakerId) || "speaker-1",
        speakerLabel: trimText(item.speakerLabel) || "화자",
        videoTrackIndex: integerValue(item.videoTrackIndex, 0, 0, 999),
        audioTrackIndex: integerValue(item.audioTrackIndex, 0, 0, 999),
        confidence: Math.max(0, Math.min(1, numberValue(item.confidence, 0)))
      });
    }
    return result;
  }

  function buildApplyPayload(options) {
    var context = options && options.context ? options.context : {};
    var analysis = options && options.analysis ? options.analysis : {};
    var currentKey = sequenceKeyFromContext(context);
    var analysisKey = trimText(analysis.sequenceKey);
    if (analysisKey && currentKey && analysisKey !== currentKey) {
      throw new Error("Active sequence changed. Refresh multicam tracks and analyze again.");
    }
    return {
      type: "applyMulticamCutPlan",
      sequenceKey: currentKey || analysisKey,
      sequenceID: trimText(context.sequenceID || analysis.sequenceID),
      sequenceName: trimText(context.sequenceName || context.name || analysis.sequenceName),
      editPolicy: trimText(options && options.editPolicy) || DEFAULT_EDIT_POLICY,
      sourceMode: trimText(analysis.sourceMode) || DEFAULT_SOURCE_MODE,
      range: normalizeRange({ range: analysis.range || {}, rangeMode: analysis.range && analysis.range.mode }, context),
      applyImmediately: false,
      reviewedSegments: normalizeReviewedSegments(options && options.segments),
      speakerMappings: normalizeSpeakerMappings(options && options.speakerMappings, context),
      analysisMeta: {
        analyzedAt: trimText(analysis.analyzedAt),
        segmentCount: (analysis.segments || []).length || 0,
        sourceMode: trimText(analysis.sourceMode) || DEFAULT_SOURCE_MODE,
        analysisMethod: trimText(analysis.analysisMethod),
        audioAnalysis: analysis.audioAnalysis || {}
      }
    };
  }

  function buildSeekPayload(segment) {
    return {
      time: Math.max(0, numberValue(segment && (segment.start !== undefined ? segment.start : segment.timelineStart), 0)),
      source: "multicam",
      segmentId: trimText(segment && segment.id)
    };
  }

  return {
    DEFAULT_EDIT_POLICY: DEFAULT_EDIT_POLICY,
    DEFAULT_SOURCE_MODE: DEFAULT_SOURCE_MODE,
    GPU_ONLY: GPU_ONLY,
    speakerMappingCapacity: speakerMappingCapacity,
    normalizeSpeakerMappings: normalizeSpeakerMappings,
    speakerMappingConflicts: speakerMappingConflicts,
    reconcileSpeakerMappingsForContext: reconcileSpeakerMappingsForContext,
    nextSpeakerMappingForContext: nextSpeakerMappingForContext,
    buildAnalyzePayload: buildAnalyzePayload,
    buildApplyPayload: buildApplyPayload,
    buildSeekPayload: buildSeekPayload
  };
}));
