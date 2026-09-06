TFAgentPremierePresetApplicationSelection = (function () {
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
    if (collection[index] !== undefined) { return collection[index]; }
    if (typeof collection.getItemAt === "function") { return collection.getItemAt(index); }
    if (typeof collection.getTrackAt === "function") { return collection.getTrackAt(index); }
    if (typeof collection.item === "function") { return collection.item(index); }
    return null;
  }

  function qeItemAt(collection, index) {
    if (!collection) { return null; }
    if (typeof collection.getItemAt === "function") { return collection.getItemAt(index); }
    return itemAt(collection, index);
  }

  function timeId(value) {
    if (!value) { return ""; }
    if (value.ticks !== undefined) { return "ticks:" + String(value.ticks); }
    if (value.seconds !== undefined) { return "seconds:" + String(value.seconds); }
    return String(value);
  }

  function clipId(clip) {
    return {
      nodeId: clip && clip.nodeId !== undefined ? String(clip.nodeId) : "",
      name: clip && clip.name !== undefined ? String(clip.name) : "",
      start: timeId(clip && clip.start),
      end: timeId(clip && clip.end)
    };
  }

  function sameClip(left, right) {
    var leftId;
    var rightId;
    if (!left || !right) { return false; }
    if (left === right) { return true; }
    leftId = clipId(left);
    rightId = clipId(right);
    if (leftId.nodeId && rightId.nodeId && leftId.nodeId === rightId.nodeId) { return true; }
    return !!(leftId.start && leftId.end &&
      leftId.start === rightId.start && leftId.end === rightId.end &&
      (!leftId.name || !rightId.name || leftId.name === rightId.name));
  }

  function isAudioClip(clip) {
    return String(clip && clip.mediaType || "").toLowerCase().indexOf("audio") >= 0;
  }

  function selectedVideoClip(sequence) {
    var selection = sequence && sequence.getSelection ? sequence.getSelection() : null;
    var selected;
    var target = null;
    var track;
    var clips;
    var candidate;
    var selectedCount = count(selection);
    var selectedIndex;
    var trackIndex;
    var clipIndex;
    if (selectedCount < 1) { return null; }
    for (trackIndex = 0; trackIndex < count(sequence.videoTracks); trackIndex += 1) {
      track = itemAt(sequence.videoTracks, trackIndex);
      clips = track && track.clips;
      for (clipIndex = 0; clipIndex < count(clips); clipIndex += 1) {
        candidate = itemAt(clips, clipIndex);
        for (selectedIndex = 0; selectedIndex < selectedCount; selectedIndex += 1) {
          selected = itemAt(selection, selectedIndex);
          if (!isAudioClip(selected) && sameClip(candidate, selected)) {
            if (target && target.clip !== candidate) { return null; }
            target = { clip: candidate, trackIndex: trackIndex, identity: clipId(candidate) };
            break;
          }
        }
      }
    }
    return target;
  }

  function qeClipForTarget(target) {
    var sequence = qe.project.getActiveSequence();
    var track = sequence && sequence.getVideoTrackAt ? sequence.getVideoTrackAt(target.trackIndex) : null;
    var candidate;
    var index;
    if (!track) { return null; }
    for (index = 0; index < count(track); index += 1) {
      candidate = qeItemAt(track, index);
      if (String(candidate && candidate.type || "").toLowerCase() === "clip" &&
          clipId(candidate).start === target.identity.start &&
          clipId(candidate).end === target.identity.end) {
        return candidate;
      }
    }
    return null;
  }

  function componentArray(components) {
    var output = [];
    var index;
    for (index = 0; index < count(components); index += 1) {
      output.push(itemAt(components, index));
    }
    return output;
  }

  function accepted(component, matchNames) {
    var matchName = String(component && component.matchName || "");
    var index;
    for (index = 0; index < matchNames.length; index += 1) {
      if (matchName === String(matchNames[index])) { return true; }
    }
    return false;
  }

  function matchingCount(components, matchNames) {
    var matches = 0;
    var index;
    for (index = 0; index < components.length; index += 1) {
      if (accepted(components[index], matchNames)) { matches += 1; }
    }
    return matches;
  }

  function containsReference(components, candidate) {
    var index;
    for (index = 0; index < components.length; index += 1) {
      if (components[index] === candidate) { return true; }
    }
    return false;
  }

  function newComponent(before, after, matchNames) {
    var index;
    if (after.length !== before.length + 1 ||
        matchingCount(after, matchNames) !== matchingCount(before, matchNames) + 1) {
      return null;
    }
    for (index = 0; index < after.length; index += 1) {
      if (accepted(after[index], matchNames) && !containsReference(before, after[index])) {
        return after[index];
      }
    }
    for (index = 0; index < after.length; index += 1) {
      if (accepted(after[index], matchNames)) { return after[index]; }
    }
    return null;
  }

  function clipDuration(clip) {
    if (clip && clip.duration && clip.duration.seconds !== undefined) {
      return Number(clip.duration.seconds);
    }
    if (clip && clip.start && clip.end &&
        clip.start.seconds !== undefined && clip.end.seconds !== undefined) {
      return Number(clip.end.seconds) - Number(clip.start.seconds);
    }
    return 0;
  }

  return {
    count: count,
    itemAt: itemAt,
    selectedVideoClip: selectedVideoClip,
    qeClipForTarget: qeClipForTarget,
    componentArray: componentArray,
    newComponent: newComponent,
    clipDuration: clipDuration
  };
}());
