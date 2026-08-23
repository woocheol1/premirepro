(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PremiereSilenceUiModel = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var DEFAULTS = {
    silenceDb: -30,
    minSilence: 0.3,
    silencePadding: 0.08
  };

  function numberValue(value, fallback) {
    var parsed = Number(value);
    return isNaN(parsed) ? fallback : parsed;
  }

  function rangeDuration(range) {
    return Math.max(0, numberValue(range && range.timelineEnd, 0) - numberValue(range && range.timelineStart, 0));
  }

  function summarizeRanges(ranges) {
    var list = ranges || [];
    var keepCount = 0;
    var removeCount = 0;
    var removeDuration = 0;
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].checked === true) {
        keepCount += 1;
      } else {
        removeCount += 1;
        removeDuration += rangeDuration(list[i]);
      }
    }
    return {
      detectedCount: list.length,
      keepCount: keepCount,
      removeCount: removeCount,
      removeDuration: Math.round(removeDuration * 1000) / 1000
    };
  }

  function includesString(values, value) {
    var list = values || [];
    var text = String(value || "");
    var i;
    if (!text) {
      return false;
    }
    for (i = 0; i < list.length; i += 1) {
      if (String(list[i] || "") === text) {
        return true;
      }
    }
    return false;
  }

  function uniquePush(values, value) {
    var text = String(value || "");
    if (text && !includesString(values, text)) {
      values.push(text);
    }
  }

  function silenceTargetSourceKey(target) {
    var projectItemNodeId = target && target.sourceProjectItemNodeId ? String(target.sourceProjectItemNodeId || "") : "";
    var path = target && target.mediaPath ? String(target.mediaPath || "") : "";
    var name = target && (target.fileName || target.clipName) ? String(target.fileName || target.clipName || "") : "";
    if (projectItemNodeId) {
      return "project-item:" + projectItemNodeId;
    }
    path = path.replace(/\\/g, "/").toLowerCase();
    name = name.replace(/\\/g, "/").toLowerCase();
    if (path) {
      return "path:" + path;
    }
    if (name) {
      return "name:" + name;
    }
    return "";
  }

  function silenceTargetGroupKey(target) {
    var sourceKey = silenceTargetSourceKey(target);
    var sequenceKey = target && target.sequenceKey ? String(target.sequenceKey || "") : "";
    var track = numberValue(target && target.audioTrackIndex, 0);
    if (sequenceKey) {
      sourceKey = "sequence:" + sequenceKey + "|" + sourceKey;
    }
    if (!sourceKey) {
      return "sequence:" + sequenceKey + "|id:" + String(target && target.id ? target.id : "") + "|time:" + numberValue(target && target.timelineStart, 0) + "-" + numberValue(target && target.timelineEnd, 0);
    }
    return "track:" + track + "|" + sourceKey;
  }

  function copyTarget(target) {
    var copy = {};
    var key;
    target = target || {};
    for (key in target) {
      if (Object.prototype.hasOwnProperty.call(target, key)) {
        copy[key] = target[key];
      }
    }
    return copy;
  }

  function finalizeTargetGroup(group) {
    var parts = group.parts || [];
    var targetIds = [];
    var sourceClips = [];
    var duration = 0;
    var minTimelineStart = NaN;
    var maxTimelineEnd = NaN;
    var minSourceIn = NaN;
    var maxSourceOut = NaN;
    var hasSelected = false;
    var hasSplit = false;
    var i;
    var part;
    for (i = 0; i < parts.length; i += 1) {
      part = parts[i] || {};
      uniquePush(targetIds, part.id);
      uniquePush(sourceClips, part.clipName);
      uniquePush(sourceClips, part.fileName);
      minTimelineStart = isNaN(minTimelineStart) ? numberValue(part.timelineStart, 0) : Math.min(minTimelineStart, numberValue(part.timelineStart, minTimelineStart));
      maxTimelineEnd = isNaN(maxTimelineEnd) ? numberValue(part.timelineEnd, 0) : Math.max(maxTimelineEnd, numberValue(part.timelineEnd, maxTimelineEnd));
      minSourceIn = isNaN(minSourceIn) ? numberValue(part.sourceIn, 0) : Math.min(minSourceIn, numberValue(part.sourceIn, minSourceIn));
      maxSourceOut = isNaN(maxSourceOut) ? numberValue(part.sourceOut, 0) : Math.max(maxSourceOut, numberValue(part.sourceOut, maxSourceOut));
      duration += Math.max(0, numberValue(part.duration, numberValue(part.timelineEnd, 0) - numberValue(part.timelineStart, 0)));
      hasSelected = hasSelected || !!part.selected;
      hasSplit = hasSplit || !!part.splitClip || numberValue(part.sourceIn, 0) > 0.04;
    }
    group.targetIds = targetIds;
    group.sourceClips = sourceClips;
    group.timelineStart = isNaN(minTimelineStart) ? numberValue(group.timelineStart, 0) : minTimelineStart;
    group.timelineEnd = isNaN(maxTimelineEnd) ? numberValue(group.timelineEnd, group.timelineStart) : maxTimelineEnd;
    group.sourceIn = isNaN(minSourceIn) ? numberValue(group.sourceIn, 0) : minSourceIn;
    group.sourceOut = isNaN(maxSourceOut) ? numberValue(group.sourceOut, group.sourceIn) : maxSourceOut;
    group.duration = Math.round(duration * 1000) / 1000;
    group.selected = hasSelected;
    group.splitCount = parts.length || 1;
    group.splitClip = group.splitCount > 1 || hasSplit;
    group.scanDisabledReason = group.scanDisabledReason || "";
    group.scanDisabledMessage = group.scanDisabledMessage || "";
    return group;
  }

  function groupSilenceTargetsBySource(targets) {
    var source = targets || [];
    var groups = {};
    var result = [];
    var parts;
    var key;
    var group;
    var part;
    var i;
    var j;
    for (i = 0; i < source.length; i += 1) {
      parts = source[i] && source[i].parts && source[i].parts.length ? source[i].parts : [source[i]];
      for (j = 0; j < parts.length; j += 1) {
        part = copyTarget(parts[j]);
        delete part.parts;
        key = silenceTargetGroupKey(part);
        group = groups[key];
        if (!group) {
          group = copyTarget(part);
          group.parts = [];
          group.sourceGroupKey = key;
          groups[key] = group;
          result.push(group);
        }
        group.parts.push(part);
        if (part.scanSkipReason && !group.scanSkipReason) {
          group.scanSkipReason = part.scanSkipReason;
          group.scanSkipMessage = part.scanSkipMessage || "";
        }
      }
    }
    for (i = 0; i < result.length; i += 1) {
      finalizeTargetGroup(result[i]);
    }
    return result;
  }

  function cropSilenceTargetToRange(target, range) {
    var targetStart = numberValue(target && target.timelineStart, NaN);
    var targetEnd = numberValue(target && target.timelineEnd, NaN);
    var rangeStart = numberValue(range && range.timelineStart, NaN);
    var rangeEnd = numberValue(range && range.timelineEnd, NaN);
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
    sourceIn = numberValue(target && target.sourceIn, 0);
    sourceOut = numberValue(target && target.sourceOut, sourceIn + (targetEnd - targetStart));
    if (sourceOut <= sourceIn) {
      sourceOut = sourceIn + (targetEnd - targetStart);
    }
    sourceScale = (sourceOut - sourceIn) / Math.max(0.001, targetEnd - targetStart);
    cropped = copyTarget(target);
    cropped.timelineStart = overlapStart;
    cropped.timelineEnd = overlapEnd;
    cropped.sourceIn = sourceIn + ((overlapStart - targetStart) * sourceScale);
    cropped.sourceOut = sourceIn + ((overlapEnd - targetStart) * sourceScale);
    cropped.duration = Math.round((overlapEnd - overlapStart) * 1000) / 1000;
    cropped.analysisRangeId = String(range && range.id ? range.id : "");
    cropped.analysisRangeMode = String(range && range.mode ? range.mode : "");
    delete cropped.parts;
    return cropped;
  }

  function silenceTargetsForRange(targets, range) {
    var source = targets || [];
    var cropped = [];
    var parts;
    var item;
    var i;
    var j;
    for (i = 0; i < source.length; i += 1) {
      parts = source[i] && source[i].parts && source[i].parts.length ? source[i].parts : [source[i]];
      for (j = 0; j < parts.length; j += 1) {
        item = cropSilenceTargetToRange(parts[j], range);
        if (item) {
          cropped.push(item);
        }
      }
    }
    return groupSilenceTargetsBySource(cropped);
  }

  function orderSilenceAnalysisRanges(ranges) {
    var priorities = { selected: 0, inout: 1, sequence: 2 };
    return (ranges || []).slice().sort(function (left, right) {
      var leftPriority = priorities.hasOwnProperty(String(left && left.mode || ""))
        ? priorities[String(left && left.mode || "")] : 99;
      var rightPriority = priorities.hasOwnProperty(String(right && right.mode || ""))
        ? priorities[String(right && right.mode || "")] : 99;
      return leftPriority - rightPriority;
    });
  }

  function silenceTargetRevision(targets, sequenceKey) {
    var rows = [];
    var source = targets || [];
    var parts;
    var target;
    var i;
    var j;
    function pushTarget(item) {
      rows.push([
        textValue(item && item.id),
        silenceTargetSourceKey(item),
        textValue(item && item.audioTrackIndex),
        textValue(item && item.timelineStart),
        textValue(item && item.timelineEnd),
        textValue(item && item.sourceIn),
        textValue(item && item.sourceOut),
        textValue(item && item.clipName),
        textValue(item && item.fileName)
      ].join("|"));
    }
    for (i = 0; i < source.length; i += 1) {
      target = source[i] || {};
      parts = target.parts || [];
      if (parts.length) {
        for (j = 0; j < parts.length; j += 1) {
          pushTarget(parts[j]);
        }
      } else {
        pushTarget(target);
      }
    }
    rows.sort();
    return textValue(sequenceKey) + "::" + rows.join("||");
  }

  function textValue(value) {
    return String(value === null || value === undefined ? "" : value).replace(/^\s+|\s+$/g, "");
  }

  function sequenceKeyFromParts(source) {
    var sequence = source || {};
    var key = textValue(sequence.sequenceKey);
    var sequenceID;
    var sequenceName;
    var timebase;
    var zeroPoint;
    var end;
    if (key) {
      return key;
    }
    sequenceID = textValue(sequence.sequenceID);
    if (sequenceID) {
      return "id:" + sequenceID;
    }
    sequenceName = textValue(sequence.sequenceName || sequence.name);
    if (!sequenceName) {
      return "";
    }
    timebase = textValue(sequence.sequenceTimebase || sequence.timebase);
    zeroPoint = textValue(sequence.sequenceZeroPoint || sequence.zeroPoint);
    end = textValue(sequence.sequenceEnd || sequence.end);
    return "seq:" + sequenceName + "|timebase:" + timebase + "|zero:" + zeroPoint + "|end:" + end;
  }

  function silenceSequenceKeyFromTarget(target) {
    var key = sequenceKeyFromParts(target || {});
    var parts = target && target.parts ? target.parts : [];
    var i;
    if (key) {
      return key;
    }
    for (i = 0; i < parts.length; i += 1) {
      key = silenceSequenceKeyFromTarget(parts[i]);
      if (key) {
        return key;
      }
    }
    return "";
  }

  function silenceSequenceKeyFromTargets(targets) {
    var list = targets || [];
    var key;
    var i;
    for (i = 0; i < list.length; i += 1) {
      key = silenceSequenceKeyFromTarget(list[i]);
      if (key) {
        return key;
      }
    }
    return "";
  }

  function silenceSequenceKeyFromResult(data) {
    var source = data || {};
    return sequenceKeyFromParts(source) || silenceSequenceKeyFromTargets(source.targets || []);
  }

  function silenceTargetsMatchSequence(targets, sequenceKey) {
    var expectedKey = textValue(sequenceKey);
    var targetKey = silenceSequenceKeyFromTargets(targets || []);
    return !targetKey || !expectedKey || targetKey === expectedKey;
  }

  function targetPartIds(target) {
    var result = [];
    var parts = target && target.parts ? target.parts : [];
    var i;
    uniquePush(result, target && target.id);
    for (i = 0; i < parts.length; i += 1) {
      uniquePush(result, parts[i] && parts[i].id);
    }
    return result;
  }

  function targetPartSourceNames(target) {
    var result = [];
    var parts = target && target.parts ? target.parts : [];
    var i;
    uniquePush(result, target && target.clipName);
    uniquePush(result, target && target.fileName);
    for (i = 0; i < parts.length; i += 1) {
      uniquePush(result, parts[i] && parts[i].clipName);
      uniquePush(result, parts[i] && parts[i].fileName);
    }
    return result;
  }

  function rangeOverlapsTarget(range, target) {
    if (!range || !target) {
      return false;
    }
    return numberValue(range.timelineEnd, 0) > numberValue(target.timelineStart, 0) &&
      numberValue(range.timelineStart, 0) < numberValue(target.timelineEnd, 0);
  }

  function rangeMatchesTarget(range, target) {
    var targetIds = range && range.targetIds ? range.targetIds : [];
    var sourceClips = range && range.sourceClips ? range.sourceClips : [];
    var partIds = targetPartIds(target);
    var partNames = targetPartSourceNames(target);
    var i;
    if (!target) {
      return false;
    }
    if (targetIds.length) {
      for (i = 0; i < partIds.length; i += 1) {
        if (includesString(targetIds, partIds[i])) {
          return true;
        }
      }
      return false;
    }
    if (sourceClips.length) {
      for (i = 0; i < partNames.length; i += 1) {
        if (includesString(sourceClips, partNames[i])) {
          return true;
        }
      }
      return false;
    }
    return rangeOverlapsTarget(range, target);
  }

  function groupRangesByTarget(ranges, targets) {
    var result = [];
    var targetList = targets || [];
    var rangeList = ranges || [];
    var i;
    var j;
    var groupRanges;
    for (i = 0; i < targetList.length; i += 1) {
      groupRanges = [];
      for (j = 0; j < rangeList.length; j += 1) {
        if (rangeMatchesTarget(rangeList[j], targetList[i])) {
          groupRanges.push(rangeList[j]);
        }
      }
      if (groupRanges.length) {
        result.push({
          target: targetList[i],
          ranges: groupRanges,
          summary: summarizeRanges(groupRanges)
        });
      }
    }
    return result;
  }

  return {
    DEFAULTS: DEFAULTS,
    summarizeRanges: summarizeRanges,
    groupRangesByTarget: groupRangesByTarget,
    groupSilenceTargetsBySource: groupSilenceTargetsBySource,
    silenceTargetsForRange: silenceTargetsForRange,
    orderSilenceAnalysisRanges: orderSilenceAnalysisRanges,
    silenceSequenceKeyFromResult: silenceSequenceKeyFromResult,
    silenceSequenceKeyFromTargets: silenceSequenceKeyFromTargets,
    silenceTargetsMatchSequence: silenceTargetsMatchSequence,
    silenceTargetSourceKey: silenceTargetSourceKey,
    silenceTargetRevision: silenceTargetRevision
  };
});
