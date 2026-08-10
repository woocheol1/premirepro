(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAutoEditModel = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VERSION = 1;
  var SIGNAL_TYPES = ["silence", "audioEnergy", "mediaScene", "visual"];
  var FORBIDDEN_KEY = /(transcript|subtitle|caption|speaker|diari[sz]ation|prompt|instruction|messages?|(^|_)(text|cues?|words?|content|role)(_|$)|__proto__|prototype|constructor)/i;

  function ModelError(code, message) {
    this.name = "TFAutoEditModelError";
    this.code = code;
    this.message = message;
    if (Error.captureStackTrace) Error.captureStackTrace(this, ModelError);
  }
  ModelError.prototype = Object.create(Error.prototype);
  ModelError.prototype.constructor = ModelError;
  function fail(code, message) { throw new ModelError(code, message); }
  function own(value, key) { return Object.prototype.hasOwnProperty.call(value, key); }
  function record(value) { return value !== null && Object.prototype.toString.call(value) === "[object Object]"; }
  function allowedMetadataKey(key) { return key === "captionTracks" || key === "captionFingerprint"; }
  function structurallyEligible(value) { return value !== false && (!record(value) || (value.eligible !== false && value.allowed !== false && value.ok !== false)); }
  function pick(value, names, fallback) {
    var i;
    for (i = 0; i < names.length; i += 1) if (value && own(value, names[i]) && value[names[i]] !== null && value[names[i]] !== "") return value[names[i]];
    return fallback;
  }
  function text(value) { return typeof value === "string" ? value.trim() : typeof value === "number" && isFinite(value) ? String(value) : ""; }
  function finite(value, code, label) {
    var parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
    if (!isFinite(parsed)) fail(code, label + " must be finite.");
    return parsed;
  }
  function integer(value, code, label) {
    var parsed = finite(value, code, label);
    if (Math.floor(parsed) !== parsed || parsed < 0 || parsed > 9999) fail(code, label + " must be a non-negative integer.");
    return parsed;
  }
  function deepFreeze(value) {
    var keys, i;
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    keys = Object.keys(value);
    for (i = 0; i < keys.length; i += 1) deepFreeze(value[keys[i]]);
    return Object.freeze(value);
  }
  function rejectForbidden(value, seen) {
    var keys, i;
    if (!value || typeof value !== "object") return;
    if (seen.indexOf(value) >= 0) fail("AUTO_EDIT_INVALID_INPUT", "Circular boundary data is not supported.");
    seen.push(value); keys = Object.keys(value);
    for (i = 0; i < keys.length; i += 1) {
      if (!allowedMetadataKey(keys[i]) && FORBIDDEN_KEY.test(keys[i])) fail("AUTO_EDIT_FORBIDDEN_INPUT", "Forbidden boundary field: " + keys[i]);
      rejectForbidden(value[keys[i]], seen);
    }
    seen.pop();
  }
  function canonical(value) {
    var keys;
    if (value === null) return "null";
    if (typeof value === "number") {
      if (!isFinite(value)) fail("AUTO_EDIT_INVALID_INPUT", "Hash input contains a non-finite number.");
      return JSON.stringify(value === 0 ? 0 : value);
    }
    if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    if (!record(value)) fail("AUTO_EDIT_INVALID_INPUT", "Hash input must contain JSON values only.");
    keys = Object.keys(value).sort();
    return "{" + keys.map(function (key) { return JSON.stringify(key) + ":" + canonical(value[key]); }).join(",") + "}";
  }
  var SHA256_K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]; function rotateRight(value, count) { return (value >>> count) | (value << (32 - count)); }
  function stableHash(value) {
    var source = unescape(encodeURIComponent(canonical(value))), bytes = [], words = [], hash = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], bitLength = source.length * 8, high, low, i, j, a, b, c, d, e, f, g, h, s0, s1, choice, majority, temp1, temp2, result = "";
    for (i = 0; i < source.length; i += 1) bytes.push(source.charCodeAt(i));
    bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0); high = Math.floor(bitLength / 0x100000000); low = bitLength >>> 0; bytes.push((high >>> 24) & 255, (high >>> 16) & 255, (high >>> 8) & 255, high & 255, (low >>> 24) & 255, (low >>> 16) & 255, (low >>> 8) & 255, low & 255);
    for (i = 0; i < bytes.length; i += 64) {
      for (j = 0; j < 16; j += 1) words[j] = ((bytes[i + j * 4] << 24) | (bytes[i + j * 4 + 1] << 16) | (bytes[i + j * 4 + 2] << 8) | bytes[i + j * 4 + 3]) >>> 0;
      for (j = 16; j < 64; j += 1) { s0 = rotateRight(words[j - 15], 7) ^ rotateRight(words[j - 15], 18) ^ (words[j - 15] >>> 3); s1 = rotateRight(words[j - 2], 17) ^ rotateRight(words[j - 2], 19) ^ (words[j - 2] >>> 10); words[j] = (words[j - 16] + s0 + words[j - 7] + s1) >>> 0; }
      a = hash[0]; b = hash[1]; c = hash[2]; d = hash[3]; e = hash[4]; f = hash[5]; g = hash[6]; h = hash[7];
      for (j = 0; j < 64; j += 1) { s1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25); choice = (e & f) ^ (~e & g); temp1 = (h + s1 + choice + SHA256_K[j] + words[j]) >>> 0; s0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22); majority = (a & b) ^ (a & c) ^ (b & c); temp2 = (s0 + majority) >>> 0; h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0; }
      hash[0] = (hash[0] + a) >>> 0; hash[1] = (hash[1] + b) >>> 0; hash[2] = (hash[2] + c) >>> 0; hash[3] = (hash[3] + d) >>> 0; hash[4] = (hash[4] + e) >>> 0; hash[5] = (hash[5] + f) >>> 0; hash[6] = (hash[6] + g) >>> 0; hash[7] = (hash[7] + h) >>> 0;
    }
    for (i = 0; i < hash.length; i += 1) result += ("00000000" + hash[i].toString(16)).slice(-8); return "ae2-" + result;
  }
  function frameRate(value) {
    var rate, parts, numerator, denominator;
    if (record(value)) { numerator = finite(value.numerator, "AUTO_EDIT_INVALID_FRAME_RATE", "frame-rate numerator"); denominator = finite(value.denominator, "AUTO_EDIT_INVALID_FRAME_RATE", "frame-rate denominator"); if (numerator <= 0 || denominator <= 0) fail("AUTO_EDIT_INVALID_FRAME_RATE", "Frame-rate ratio must be positive."); rate = numerator / denominator; }
    else if (typeof value === "string" && value.indexOf("/") > 0) { parts = value.split("/"); numerator = finite(parts[0], "AUTO_EDIT_INVALID_FRAME_RATE", "frame rate"); denominator = finite(parts[1], "AUTO_EDIT_INVALID_FRAME_RATE", "frame rate"); if (parts.length !== 2 || numerator <= 0 || denominator <= 0) fail("AUTO_EDIT_INVALID_FRAME_RATE", "Frame-rate ratio must be positive."); rate = numerator / denominator; }
    else rate = finite(value, "AUTO_EDIT_INVALID_FRAME_RATE", "frame rate");
    if (Math.abs(rate - 23.976) < 0.002) rate = 24000 / 1001;
    if (Math.abs(rate - 29.97) < 0.002) rate = 30000 / 1001;
    if (!isFinite(rate) || rate < 1 || rate > 240) fail("AUTO_EDIT_INVALID_FRAME_RATE", "Frame rate is outside the supported range.");
    return rate;
  }
  function snapToFrame(seconds, rate) { return Math.round(finite(seconds, "AUTO_EDIT_INVALID_INPUT", "time") * frameRate(rate)); }
  function normalizedRange(start, end, rate, maxFrames, code, label) {
    var rawStart = finite(start, code, label + " start"), rawEnd = finite(end, code, label + " end"), startFrame, endFrame;
    if (rawStart < 0 || rawEnd <= rawStart) fail(code, label + " is inverted, negative, or outside the sequence.");
    startFrame = Math.round(rawStart * rate); endFrame = Math.round(rawEnd * rate);
    if (endFrame <= startFrame || (maxFrames !== null && (startFrame < 0 || endFrame > maxFrames))) fail(code, label + " is sub-frame or outside the sequence.");
    return { startFrame: startFrame, endFrame: endFrame, start: startFrame / rate, end: endFrame / rate };
  }
  function occurrenceKey(parts) {
    var required = [parts && parts.sequenceKey, parts && parts.mediaType, parts && parts.projectItemNodeId, parts && parts.occurrenceDiscriminator], numbers, invalidNumber;
    if (required.some(function (value) { return !text(value); }) || !isFinite(Number(parts && parts.trackIndex))) fail("AUTO_EDIT_INVALID_CLIP", "Occurrence identity is incomplete.");
    numbers = [parts.trackIndex, parts.timelineStartFrame, parts.timelineEndFrame, parts.sourceStartFrame, parts.sourceEndFrame].map(Number); invalidNumber = numbers.some(function (value) { return !isFinite(value) || Math.floor(value) !== value || value < 0; });
    if (invalidNumber || numbers[2] <= numbers[1] || numbers[4] <= numbers[3]) fail("AUTO_EDIT_INVALID_CLIP", "Occurrence frame identity is invalid.");
    return "occ-" + stableHash([text(parts.sequenceKey), text(parts.mediaType), Number(parts.trackIndex), text(parts.projectItemNodeId), Number(parts.timelineStartFrame), Number(parts.timelineEndFrame), Number(parts.sourceStartFrame), Number(parts.sourceEndFrame), text(parts.occurrenceDiscriminator)]).slice(4);
  }
  function sequenceData(raw) {
    var source = record(raw.sequence) ? raw.sequence : record(raw.activeSequence) ? raw.activeSequence : raw;
    var rate = frameRate(pick(source, ["frameRate", "fps"], NaN));
    var durationRaw = pick(source, ["duration", "end", "sequenceEnd"], null), durationFrames;
    if (durationRaw === null && own(source, "endFrame")) durationRaw = finite(source.endFrame, "AUTO_EDIT_INVALID_SEQUENCE", "sequence end frame") / rate;
    durationRaw = finite(durationRaw, "AUTO_EDIT_INVALID_SEQUENCE", "sequence duration");
    if (durationRaw < 0 || durationRaw > 864000) fail("AUTO_EDIT_INVALID_SEQUENCE", "Sequence duration is outside the supported range.");
    durationFrames = Math.round(durationRaw * rate);
    return { key: text(pick(source, ["key", "sequenceKey"], "")), id: text(pick(source, ["id", "sequenceID"], "")), name: text(source.name), frameRate: rate, frameDuration: 1 / rate, durationFrames: durationFrames, duration: durationFrames / rate };
  }
  function clipRange(source, prefix, rate, maxFrames, code) {
    var startFrameName = prefix === "timeline" ? "timelineInFrame" : "sourceInFrame";
    var endFrameName = prefix === "timeline" ? "timelineOutFrame" : "sourceOutFrame";
    var start = pick(source, prefix === "timeline" ? ["timelineStart", "timelineIn", "start"] : ["sourceIn", "sourceStart", "inPoint"], own(source, startFrameName) ? Number(source[startFrameName]) / rate : NaN);
    var end = pick(source, prefix === "timeline" ? ["timelineEnd", "timelineOut", "end"] : ["sourceOut", "sourceEnd", "outPoint"], own(source, endFrameName) ? Number(source[endFrameName]) / rate : NaN);
    return normalizedRange(start, end, rate, maxFrames, code, prefix + " range");
  }
  function normalizeClip(raw, sequence, mediaType, track) {
    var timeline, source, speed, item, key;
    if (!record(raw)) fail("AUTO_EDIT_INVALID_CLIP", "Clip must be an object.");
    timeline = clipRange(raw, "timeline", sequence.frameRate, sequence.durationFrames, "AUTO_EDIT_INVALID_CLIP");
    source = clipRange(raw, "source", sequence.frameRate, null, "AUTO_EDIT_INVALID_CLIP");
    speed = finite(pick(raw, ["speed", "speedRatio"], (source.endFrame - source.startFrame) / (timeline.endFrame - timeline.startFrame)), "AUTO_EDIT_INVALID_CLIP", "clip speed");
    if (speed <= 0 || speed > 100 || raw.reverse === true || raw.timeRemapped === true) fail("AUTO_EDIT_INVALID_CLIP", "Unsupported clip speed or time mapping.");
    item = { sequenceKey: sequence.key, mediaType: mediaType, trackIndex: track.index, trackName: track.name, clipNodeId: text(pick(raw, ["clipNodeId", "nodeId"], "")), projectItemNodeId: text(pick(raw, ["projectItemNodeId", "sourceProjectItemNodeId"], "")), occurrenceDiscriminator: text(pick(raw, ["occurrenceDiscriminator", "occurrenceFingerprint"], "")), timeline: timeline, source: source, speed: speed, name: text(raw.name), linkGroupId: text(pick(raw, ["linkGroupId", "linkGroupFingerprint"], "")), offline: raw.offline === true, locked: track.locked || raw.locked === true, structuralEligible: track.structuralEligible && structurallyEligible(raw.structuralEligibility) && raw.offline !== true && raw.multicam !== true };
    if (!sequence.key || !item.projectItemNodeId || !item.occurrenceDiscriminator) fail("AUTO_EDIT_INVALID_CLIP", "Clip strong identity is incomplete.");
    key = occurrenceKey({ sequenceKey: sequence.key, mediaType: mediaType, trackIndex: track.index, projectItemNodeId: item.projectItemNodeId, timelineStartFrame: timeline.startFrame, timelineEndFrame: timeline.endFrame, sourceStartFrame: source.startFrame, sourceEndFrame: source.endFrame, occurrenceDiscriminator: item.occurrenceDiscriminator });
    item.key = key; return item;
  }
  function trackArrays(raw, sequenceSource) {
    var groups; if (own(raw, "tracks") && !record(raw.tracks)) fail("AUTO_EDIT_INVALID_TRACK", "Track container must be an object."); groups = own(raw, "tracks") ? raw.tracks : sequenceSource;
    function list(type) { var name = own(groups, type) ? type : own(groups, type + "Tracks") ? type + "Tracks" : "", value; if (!name) return []; value = groups[name]; if (Array.isArray(value)) return value; if (record(value) && Array.isArray(value.tracks)) return value.tracks; fail("AUTO_EDIT_INVALID_TRACK", type + " tracks must be a complete array."); }
    return { video: list("video"), audio: list("audio") };
  }
  function normalizeSignal(raw, sequence) {
    var type, confidence, range, item, time, frame, labels;
    if (!record(raw)) fail("AUTO_EDIT_INVALID_SIGNAL", "Signal must be an object.");
    type = text(raw.type); if (SIGNAL_TYPES.indexOf(type) < 0) fail("AUTO_EDIT_UNKNOWN_SIGNAL", "Unknown analysis signal: " + type);
    confidence = pick(raw, ["confidence"], 0.75); confidence = finite(confidence, "AUTO_EDIT_INVALID_SIGNAL", "signal confidence");
    if (confidence < 0 || confidence > 1) fail("AUTO_EDIT_INVALID_SIGNAL", "Signal confidence is outside 0..1.");
    item = { type: type, confidence: confidence };
    if (type === "mediaScene") {
      time = finite(pick(raw, ["time", "boundary"], NaN), "AUTO_EDIT_INVALID_SIGNAL", "scene time"); frame = Math.round(time * sequence.frameRate);
      if (time < 0 || time > sequence.duration || frame < 0 || frame > sequence.durationFrames) fail("AUTO_EDIT_INVALID_SIGNAL", "Scene time is outside the sequence.");
      item.timeFrame = frame; item.time = frame / sequence.frameRate;
    } else {
      range = normalizedRange(pick(raw, ["start", "timelineStart"], NaN), pick(raw, ["end", "timelineEnd"], NaN), sequence.frameRate, sequence.durationFrames, "AUTO_EDIT_INVALID_SIGNAL", type + " signal");
      item.startFrame = range.startFrame; item.endFrame = range.endFrame; item.start = range.start; item.end = range.end;
    }
    if (type === "audioEnergy") item.energyDb = finite(raw.energyDb, "AUTO_EDIT_INVALID_SIGNAL", "audio energy");
    if (type === "visual") { labels = Array.isArray(raw.labels) ? raw.labels.map(text).filter(Boolean).sort() : []; item.labels = labels; }
    item.id = text(raw.id) || "signal-" + stableHash(item).slice(4); return item;
  }
  function normalizeSnapshot(raw) {
    var version, sequence, source, arrays, tracks = { video: [], audio: [] }, occurrences = [], identities = {}, signalIds = {}, signals = [];
    if (!record(raw)) fail("AUTO_EDIT_INVALID_INPUT", "Auto-edit boundary must be an object.");
    rejectForbidden(raw, []); version = finite(pick(raw, ["schemaVersion", "version"], VERSION), "AUTO_EDIT_UNSUPPORTED_VERSION", "schema version");
    if (version !== VERSION) fail("AUTO_EDIT_UNSUPPORTED_VERSION", "Unsupported auto-edit schema version: " + version);
    if (raw.truncated === true) fail("AUTO_EDIT_INVALID_INPUT", "Truncated snapshots are not accepted.");
    sequence = sequenceData(raw); if (!sequence.key) fail("AUTO_EDIT_INVALID_SEQUENCE", "Sequence key is required.");
    source = record(raw.sequence) ? raw.sequence : record(raw.activeSequence) ? raw.activeSequence : raw; arrays = trackArrays(raw, source);
    ["video", "audio"].forEach(function (mediaType) {
      var indexes = {};
      arrays[mediaType].forEach(function (rawTrack) {
        var index, clips, normalizedTrack;
        if (!record(rawTrack) || rawTrack.truncated === true || rawTrack.clipsTruncated === true) fail("AUTO_EDIT_INVALID_TRACK", "Track is malformed or truncated.");
        index = integer(pick(rawTrack, ["index", "trackIndex"], NaN), "AUTO_EDIT_INVALID_TRACK", mediaType + " track index");
        if (indexes[index]) fail("AUTO_EDIT_INVALID_TRACK", "Duplicate " + mediaType + " track index: " + index); indexes[index] = true;
        clips = own(rawTrack, "clips") ? rawTrack.clips : []; if (!Array.isArray(clips)) fail("AUTO_EDIT_INVALID_TRACK", "Track clips must be a complete array.");
        if (own(rawTrack, "clipCount") && integer(rawTrack.clipCount, "AUTO_EDIT_INVALID_TRACK", "clip count") !== clips.length) fail("AUTO_EDIT_INVALID_TRACK", "Track clip count does not match its complete clip list.");
        normalizedTrack = { mediaType: mediaType, index: index, name: text(rawTrack.name) || (mediaType === "video" ? "V" : "A") + (index + 1), locked: rawTrack.locked === true, muted: rawTrack.muted === true, structuralEligible: rawTrack.lockStateKnown !== false && rawTrack.locked !== true && structurallyEligible(rawTrack.structuralEligibility), clips: [] };
        clips.forEach(function (rawClip) { var item = normalizeClip(rawClip, sequence, mediaType, normalizedTrack); if (identities[item.key]) fail("AUTO_EDIT_AMBIGUOUS_IDENTITY", "Duplicate occurrence identity: " + item.key); identities[item.key] = true; normalizedTrack.clips.push(item); occurrences.push(item); });
        normalizedTrack.clips.sort(function (a, b) { return a.timeline.startFrame - b.timeline.startFrame || (a.key < b.key ? -1 : 1); }); tracks[mediaType].push(normalizedTrack);
      });
      tracks[mediaType].sort(function (a, b) { return a.index - b.index; });
    });
    occurrences.sort(function (a, b) { return a.mediaType < b.mediaType ? -1 : a.mediaType > b.mediaType ? 1 : a.trackIndex - b.trackIndex || a.timeline.startFrame - b.timeline.startFrame || (a.key < b.key ? -1 : 1); });
    if (own(raw, "signals") && !Array.isArray(raw.signals)) fail("AUTO_EDIT_INVALID_SIGNAL", "Signal container must be an array."); (raw.signals || []).forEach(function (signal) { var item = normalizeSignal(signal, sequence); if (signalIds[item.id]) fail("AUTO_EDIT_INVALID_SIGNAL", "Duplicate signal id: " + item.id); signalIds[item.id] = true; signals.push(item); });
    signals.sort(function (a, b) { return a.type < b.type ? -1 : a.type > b.type ? 1 : a.id < b.id ? -1 : 1; });
    source = { version: VERSION, sequence: sequence, tracks: tracks, occurrences: occurrences, signals: signals };
    source.hash = stableHash({ sequence: sequence, tracks: tracks, occurrences: occurrences }); return deepFreeze(source);
  }
  function gapFeatures(snapshot) {
    var result = [];
    ["video", "audio"].forEach(function (mediaType) { snapshot.tracks[mediaType].forEach(function (track) {
      var cursor = 0;
      track.clips.forEach(function (clip) { if (clip.timeline.startFrame > cursor) result.push({ mediaType: mediaType, trackIndex: track.index, startFrame: cursor, endFrame: clip.timeline.startFrame, start: cursor / snapshot.sequence.frameRate, end: clip.timeline.start, nextOccurrenceKey: clip.key }); cursor = Math.max(cursor, clip.timeline.endFrame); });
      if (cursor < snapshot.sequence.durationFrames) result.push({ mediaType: mediaType, trackIndex: track.index, startFrame: cursor, endFrame: snapshot.sequence.durationFrames, start: cursor / snapshot.sequence.frameRate, end: snapshot.sequence.duration, nextOccurrenceKey: "" });
    }); });
    return result.map(function (gap) { gap.id = "gap-" + stableHash(gap).slice(4); return gap; });
  }
  function deriveFeatures(snapshot) {
    var scenes, silences, visual, shots = [], gaps, source;
    if (!snapshot || snapshot.version !== VERSION || !Array.isArray(snapshot.occurrences) || !Array.isArray(snapshot.signals) || snapshot.hash !== stableHash({ sequence: snapshot.sequence, tracks: snapshot.tracks, occurrences: snapshot.occurrences })) fail("AUTO_EDIT_INVALID_INPUT", "A normalized snapshot is required.");
    scenes = snapshot.signals.filter(function (signal) { return signal.type === "mediaScene"; });
    visual = snapshot.signals.filter(function (signal) { return signal.type === "visual"; });
    silences = snapshot.signals.filter(function (signal) { return signal.type === "silence" || (signal.type === "audioEnergy" && signal.energyDb <= -35); });
    snapshot.occurrences.filter(function (item) { return item.mediaType === "video"; }).forEach(function (item) {
      var points = [item.timeline.startFrame].concat(scenes.filter(function (scene) { return scene.timeFrame > item.timeline.startFrame && scene.timeFrame < item.timeline.endFrame; }).map(function (scene) { return scene.timeFrame; })).concat([item.timeline.endFrame]);
      points.sort(function (a, b) { return a - b; }); points.forEach(function (point, index) { if (index < points.length - 1) shots.push({ id: "shot-" + stableHash([item.key, point, points[index + 1]]).slice(4), occurrenceKey: item.key, startFrame: point, endFrame: points[index + 1], start: point / snapshot.sequence.frameRate, end: points[index + 1] / snapshot.sequence.frameRate, sourceSignals: index > 0 ? ["analysis:media-scene"] : ["timeline:clip-boundary"] }); });
    });
    gaps = gapFeatures(snapshot); source = { version: VERSION, snapshotHash: snapshot.hash, gaps: gaps, shots: shots, silences: silences, scenes: scenes, visual: visual };
    source.hash = stableHash(source); return deepFreeze(source);
  }
  function groups(snapshot) {
    var byKey = {}, result = [];
    snapshot.occurrences.forEach(function (item) { var key = item.linkGroupId ? "link:" + item.linkGroupId : "occ:" + item.key; if (!byKey[key]) { byKey[key] = { key: key, items: [], blocked: false }; result.push(byKey[key]); } byKey[key].items.push(item); byKey[key].blocked = byKey[key].blocked || !item.structuralEligible; });
    result.forEach(function (group) { group.items.sort(function (a, b) { return a.key < b.key ? -1 : 1; }); group.keys = group.items.map(function (item) { return item.key; }); group.startFrame = Math.min.apply(Math, group.items.map(function (item) { return item.timeline.startFrame; })); group.endFrame = Math.max.apply(Math, group.items.map(function (item) { return item.timeline.endFrame; })); group.commonStartFrame = Math.max.apply(Math, group.items.map(function (item) { return item.timeline.startFrame; })); group.commonEndFrame = Math.min.apply(Math, group.items.map(function (item) { return item.timeline.endFrame; })); });
    return result;
  }
  function candidate(kind, group, range, destination, confidence, signals, reason) {
    var item = { version: VERSION, kind: kind, targetOccurrenceKeys: group.keys.slice(), confidence: Math.round(confidence * 1000) / 1000, sourceSignals: signals.slice().sort(), reason: reason };
    if (range) item.range = range; if (destination) item.destination = destination;
    item.id = "cand-" + kind + "-" + stableHash([kind, item.targetOccurrenceKeys, range || null, destination || null]).slice(4); return item;
  }
  function generateCandidates(snapshot, features) {
    var result = [], seen = {}, groupList, gapByOccurrence = {};
    if (!snapshot || snapshot.version !== VERSION || !Array.isArray(snapshot.occurrences) || snapshot.hash !== stableHash({ sequence: snapshot.sequence, tracks: snapshot.tracks, occurrences: snapshot.occurrences })) fail("AUTO_EDIT_INVALID_INPUT", "A normalized snapshot is required.");
    if (!features || features.snapshotHash !== snapshot.hash) fail("AUTO_EDIT_STALE_FEATURES", "Feature provenance does not match the current snapshot.");
    if (!["gaps", "shots", "silences", "scenes", "visual"].every(function (key) { return Array.isArray(features[key]); }) || features.hash !== stableHash({ version: features.version, snapshotHash: features.snapshotHash, gaps: features.gaps, shots: features.shots, silences: features.silences, scenes: features.scenes, visual: features.visual })) fail("AUTO_EDIT_INVALID_FEATURES", "Feature set is malformed or changed."); groupList = groups(snapshot);
    function add(item) {
      var prior = seen[item.id], signals = {}, priorStructure, itemStructure;
      if (prior) {
        priorStructure = [prior.kind, prior.targetOccurrenceKeys, prior.range || null, prior.destination || null, prior.reason];
        itemStructure = [item.kind, item.targetOccurrenceKeys, item.range || null, item.destination || null, item.reason];
        if (canonical(priorStructure) !== canonical(itemStructure)) fail("AUTO_EDIT_HASH_COLLISION", "Distinct candidates produced the same ID.");
        prior.sourceSignals.concat(item.sourceSignals).forEach(function (signal) { signals[signal] = true; });
        prior.sourceSignals = Object.keys(signals).sort();
        prior.confidence = Math.max(prior.confidence, item.confidence);
        return;
      }
      seen[item.id] = item; result.push(item);
    }
    groupList.forEach(function (group) { var visualSignals = features.visual.filter(function (signal) { return signal.startFrame < group.endFrame && signal.endFrame > group.startFrame; }), sources = ["timeline:occurrence"].concat(visualSignals.map(function (signal) { return "analysis:visual:" + signal.id; })); add(candidate("keep", group, null, null, group.blocked ? 1 : visualSignals.length ? 0.86 : 0.82, sources, group.blocked ? "보호가 필요한 클립 묶음을 그대로 유지합니다." : visualSignals.length ? "시각 분석 신호가 있는 클립 묶음을 유지할 수 있습니다." : "원본 흐름을 유지할 수 있는 클립 묶음입니다.")); });
    features.silences.forEach(function (signal) { groupList.forEach(function (group) { var start = Math.max(signal.startFrame, group.commonStartFrame), end = Math.min(signal.endFrame, group.commonEndFrame); if (!group.blocked && end > start) add(candidate("remove", group, { startFrame: start, endFrame: end, start: start / snapshot.sequence.frameRate, end: end / snapshot.sequence.frameRate }, null, signal.confidence, ["analysis:" + signal.type + ":" + signal.id], "무음 또는 낮은 오디오 에너지 구간을 제거할 수 있습니다.")); }); });
    features.scenes.forEach(function (scene) { groupList.forEach(function (group) { var hasVideo = group.items.some(function (item) { return item.mediaType === "video"; }), insideAll = group.items.every(function (item) { return scene.timeFrame > item.timeline.startFrame && scene.timeFrame < item.timeline.endFrame; }); if (!group.blocked && hasVideo && insideAll) add(candidate("split", group, { atFrame: scene.timeFrame, at: scene.time }, null, scene.confidence, ["analysis:media-scene:" + scene.id], "장면 변화 지점에서 연결 클립을 함께 분할할 수 있습니다.")); }); });
    features.gaps.forEach(function (gap) { if (gap.nextOccurrenceKey) gapByOccurrence[gap.nextOccurrenceKey] = gap; });
    groupList.forEach(function (group) { var matching, frames, destinationFrame; if (group.blocked) return; matching = group.items.map(function (item) { return gapByOccurrence[item.key]; }).filter(Boolean); if (matching.length !== group.items.length) return; frames = Math.min.apply(Math, matching.map(function (gap) { return gap.endFrame - gap.startFrame; })); destinationFrame = group.startFrame - frames; if (frames > 0 && destinationFrame >= 0) add(candidate("move", group, null, { timelineStartFrame: destinationFrame, timelineStart: destinationFrame / snapshot.sequence.frameRate, deltaFrames: -frames }, 0.72, matching.map(function (gap) { return "timeline:gap:" + gap.id; }), "앞의 빈 구간을 닫도록 연결 클립을 함께 이동할 수 있습니다.")); });
    groupList.forEach(function (group) {
      var moves = [], occupied;
      if (group.blocked || !group.items.some(function (item) { return item.trackIndex > 0; })) return;
      occupied = snapshot.occurrences.filter(function (item) { return group.keys.indexOf(item.key) < 0 && item.trackIndex === 0; });
      group.items.filter(function (item) { return item.trackIndex > 0; }).forEach(function (item) { var targetTrack = snapshot.tracks[item.mediaType].filter(function (track) { return track.index === 0; })[0], free = !!targetTrack && targetTrack.structuralEligible && !occupied.some(function (other) { return other.mediaType === item.mediaType && other.timeline.startFrame < item.timeline.endFrame && other.timeline.endFrame > item.timeline.startFrame; }); if (free) moves.push({ mediaType: item.mediaType, fromTrackIndex: item.trackIndex, toTrackIndex: 0 }); });
      if (moves.length) add(candidate("place", group, null, { tracks: moves }, 0.68, ["timeline:track-layout"], "겹침이 없는 기본 트랙에 기존 클립을 배치할 수 있습니다."));
    });
    result.sort(function (a, b) { var order = { keep: 0, remove: 1, split: 2, move: 3, place: 4 }, delta = order[a.kind] - order[b.kind]; return delta || (a.id < b.id ? -1 : 1); }); return deepFreeze(result);
  }
  function analyze(raw) {
    var snapshot = normalizeSnapshot(raw), features = deriveFeatures(snapshot), candidates = generateCandidates(snapshot, features);
    return deepFreeze({ version: VERSION, snapshot: snapshot, features: features, candidates: candidates, sequenceHash: snapshot.hash, featureHash: features.hash, candidateHash: stableHash(candidates) });
  }

  return Object.freeze({ VERSION: VERSION, ModelError: ModelError, stableHash: stableHash, snapToFrame: snapToFrame, occurrenceKey: occurrenceKey, normalizeSnapshot: normalizeSnapshot, deriveFeatures: deriveFeatures, generateCandidates: generateCandidates, analyze: analyze });
}));
