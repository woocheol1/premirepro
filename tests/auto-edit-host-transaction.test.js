const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const model = require("../client/auto-edit-model.js");
const repoRoot = path.resolve(__dirname, "..");
const hostPath = path.join(repoRoot, "host", "index.jsx");
const hostSource = fs.readFileSync(hostPath, "utf8");
const FRAME_RATE = 25;
const FRAME_DURATION = 1 / FRAME_RATE;
const TICKS_PER_SECOND = 254016000000;

function time(seconds) {
  return {
    seconds: Number(seconds),
    ticks: String(Math.round(Number(seconds) * TICKS_PER_SECOND))
  };
}

function secondsOf(value) {
  if (value && typeof value.seconds === "number") return value.seconds;
  if (value && value.ticks !== undefined) return Number(value.ticks) / TICKS_PER_SECOND;
  return Number(value);
}

function collection(items, countName) {
  const value = items;
  Object.defineProperty(value, countName || "numItems", {
    configurable: true,
    enumerable: false,
    get() { return value.length; }
  });
  return value;
}

function geometry(sequence) {
  function rows(tracks, mediaType) {
    return tracks.flatMap((track, trackIndex) => track.clips.map((clip) => ({
      mediaType,
      trackIndex,
      nodeId: clip.nodeId,
      projectItemNodeId: clip.projectItem.nodeId,
      linkGroupId: clip.linkGroupId,
      timelineStart: clip.start.seconds,
      timelineEnd: clip.end.seconds,
      sourceIn: clip.inPoint.seconds,
      sourceOut: clip.outPoint.seconds
    })));
  }
  return {
    sequenceID: sequence.sequenceID,
    name: sequence.name,
    video: rows(sequence.videoTracks, "video"),
    audio: rows(sequence.audioTracks, "audio"),
    captions: sequence.captionTracks.map((track) => track.items.map((item) => ({
      nodeId: item.nodeId,
      start: item.start.seconds,
      end: item.end.seconds
    })))
  };
}

function createHost(options = {}) {
  const events = [];
  const counters = { captionTextReads: 0, mutationCalls: 0, resolutionNodeReads: 0 };
  let clipSerial = 0;
  let sequenceSerial = 0;
  let cleanupFailuresRemaining = options.cleanupFailures || 0;
  let project;
  let original;

  function projectItem(nodeId, duration, offline = false, nested = false) {
    let sourceIn = 0;
    let sourceOut = duration;
    return {
      nodeId,
      name: nodeId,
      type: 1,
      defaultLinkGroupId: "link-" + nodeId,
      getMediaPath() { return nested ? "" : "C:/fixtures/" + nodeId + ".mov"; },
      isOffline() { return offline; },
      isSequence() { return nested; },
      isMulticamClip() { return false; },
      isMergedClip() { return false; },
      getInPoint() { return time(sourceIn); },
      getOutPoint() { return time(sourceOut); },
      setInPoint(value) { sourceIn = secondsOf(value); return true; },
      setOutPoint(value) { sourceOut = secondsOf(value); return true; },
      sourceMarks() { return { sourceIn, sourceOut }; }
    };
  }

  const items = {
    a: projectItem("source-a", 4),
    b: projectItem("source-b", 4, !!options.offlineB, !!options.nestedB),
    c: projectItem("source-c", 2),
    d: projectItem("source-d", 2),
    blocker: projectItem("source-blocker", 2)
  };

  function assertStagingMutation(kind) {
    counters.mutationCalls += 1;
    events.push({ kind: "mutation", mutation: kind, active: project.activeSequence.sequenceID });
    if (project.activeSequence === original) {
      throw new Error("injected guard: original sequence mutation attempted");
    }
  }

  function makeClip(definition, sequence) {
    const nodeId = definition.nodeId || "clip-" + (++clipSerial);
    const clip = {
      name: definition.name || definition.projectItem.name,
      projectItem: definition.projectItem,
      linkGroupId: definition.linkGroupId || definition.projectItem.defaultLinkGroupId,
      start: time(definition.timelineStart),
      end: time(definition.timelineEnd),
      inPoint: time(definition.sourceIn),
      outPoint: time(definition.sourceOut),
      components: collection([]),
      reverse: !!definition.reverse,
      timeRemapped: false,
      get nodeId() {
        counters.resolutionNodeReads += 1;
        return nodeId;
      },
      getSpeed() { return 1; },
      isSpeedReversed() { return this.reverse; },
      isTimeRemapped() { return false; },
      getLinkGroupId() { return this.linkGroupId; },
      setSelected() { return 0; },
      move(delta) {
        assertStagingMutation("move:" + this.projectItem.nodeId);
        if (options.failMoveProjectItem === this.projectItem.nodeId) {
          throw new Error("injected move failure for " + this.projectItem.nodeId);
        }
        const seconds = secondsOf(delta);
        this.start = time(this.start.seconds + seconds);
        this.end = time(this.end.seconds + seconds);
        if (options.mutateCaptionOnMove) {
          const caption = sequence.captionTracks[0].items[0];
          caption.start = time(caption.start.seconds + FRAME_DURATION);
        }
        return 0;
      },
      remove(ripple) {
        assertStagingMutation("remove:" + this.projectItem.nodeId);
        if (options.failRemoveProjectItem === this.projectItem.nodeId) {
          throw new Error("injected remove failure for " + this.projectItem.nodeId);
        }
        const track = sequence[this._mediaType + "Tracks"][this._trackIndex];
        const index = track.clips.indexOf(this);
        if (index < 0) throw new Error("clip was already removed");
        const removedEnd = this.end.seconds;
        const duration = this.end.seconds - this.start.seconds;
        track.clips.splice(index, 1);
        if (ripple) {
          track.clips.forEach((later) => {
            if (later.start.seconds >= removedEnd - 0.000001) {
              later.start = time(later.start.seconds - duration);
              later.end = time(later.end.seconds - duration);
            }
          });
        }
        return 0;
      }
    };
    return clip;
  }

  function attachTrackCoordinates(sequence) {
    for (const mediaType of ["video", "audio"]) {
      sequence[mediaType + "Tracks"].forEach((track, trackIndex) => {
        track.clips.forEach((clip) => {
          clip._mediaType = mediaType;
          clip._trackIndex = trackIndex;
        });
      });
    }
  }

  function makeTrack(sequence, mediaType, index, definitions, locked) {
    const track = {
      name: (mediaType === "video" ? "V" : "A") + (index + 1),
      locked: !!locked,
      muted: false,
      isLocked() { return this.locked; },
      isMuted() { return false; },
      clips: collection([]),
      overwriteClip(source, at) {
        assertStagingMutation("place:" + source.nodeId + ":" + mediaType + ":" + index);
        if (options.failPlaceProjectItem === source.nodeId) {
          throw new Error("injected placement failure for " + source.nodeId);
        }
        const marks = source.sourceMarks();
        const start = secondsOf(at);
        const end = start + (marks.sourceOut - marks.sourceIn);
        if (this.clips.some((other) => start < other.end.seconds && end > other.start.seconds)) {
          throw new Error("fixture overwrite collision");
        }
        const placed = makeClip({
          nodeId: "placed-" + (++clipSerial),
          projectItem: source,
          linkGroupId: source.defaultLinkGroupId,
          timelineStart: start,
          timelineEnd: end,
          sourceIn: marks.sourceIn,
          sourceOut: marks.sourceOut
        }, sequence);
        placed._mediaType = mediaType;
        placed._trackIndex = index;
        this.clips.push(placed);
        this.clips.sort((left, right) => left.start.seconds - right.start.seconds);
        return placed;
      }
    };
    definitions.forEach((definition) => track.clips.push(makeClip(definition, sequence)));
    return track;
  }

  function captionTrack() {
    const caption = { nodeId: "caption-1", start: time(1), end: time(2) };
    for (const property of ["text", "caption", "label", "name", "displayName", "comments"]) {
      Object.defineProperty(caption, property, {
        configurable: true,
        get() { counters.captionTextReads += 1; return "PROTECTED TEXT"; }
      });
    }
    const track = { nodeId: "caption-track-1", items: collection([caption]) };
    track.getTrackItems = function getTrackItems() { return this.items; };
    return track;
  }

  function definitionsFor(mediaType) {
    const prefix = mediaType === "video" ? "v" : "a";
    const track0 = [
      { nodeId: prefix + "-a", projectItem: items.a, linkGroupId: "link-a", timelineStart: 0, timelineEnd: 4, sourceIn: 0, sourceOut: 4 },
      { nodeId: prefix + "-b", projectItem: items.b, linkGroupId: "link-b", timelineStart: 5, timelineEnd: 9, sourceIn: 0, sourceOut: 4, reverse: !!options.reverseB },
      { nodeId: prefix + "-d", projectItem: items.d, linkGroupId: "link-d", timelineStart: 10, timelineEnd: 12, sourceIn: 0, sourceOut: 2 }
    ];
    if (options.duplicateSourceOccurrences) {
      track0.push({
        nodeId: prefix + "-a-duplicate",
        projectItem: items.a,
        linkGroupId: "link-a-duplicate",
        timelineStart: 15,
        timelineEnd: 19,
        sourceIn: 0,
        sourceOut: 4
      });
    }
    const track1 = [
      { nodeId: prefix + "-c", projectItem: items.c, linkGroupId: "link-c", timelineStart: 12, timelineEnd: 14, sourceIn: 0, sourceOut: 2 }
    ];
    const track2 = options.destinationCollision ? [
      { nodeId: prefix + "-blocker", projectItem: items.blocker, linkGroupId: "link-blocker", timelineStart: 12, timelineEnd: 14, sourceIn: 0, sourceOut: 2 }
    ] : [];
    return [track0, track1, track2];
  }

  function makeSequence(name, sequenceID, staged, sourceSequence) {
    const sequence = {
      name,
      sequenceID,
      timebase: 10160640000,
      zeroPoint: time(0),
      projectItem: { nodeId: "sequence-item-" + sequenceID },
      captionTracks: collection([captionTrack()], "numTracks"),
      getSettings() { return { videoFrameRate: { seconds: FRAME_DURATION }, videoDisplayFormat: 101 }; },
      getCaptionTrackCount() { return this.captionTracks.length; },
      getCaptionTrack(index) { return this.captionTracks[index] || null; },
      close() { events.push({ kind: "close", sequenceID: this.sequenceID }); return true; }
    };
    Object.defineProperty(sequence, "end", {
      configurable: true,
      get() {
        let maximum = 0;
        for (const mediaType of ["video", "audio"]) {
          this[mediaType + "Tracks"].forEach((track) => track.clips.forEach((clip) => {
            maximum = Math.max(maximum, clip.end.seconds);
          }));
        }
        return time(maximum);
      }
    });
    const sourceDefinitions = sourceSequence
      ? ["video", "audio"].reduce((result, mediaType) => {
        result[mediaType] = sourceSequence[mediaType + "Tracks"].map((track) => track.clips.map((clip) => ({
          nodeId: "stage-" + clip.nodeId + "-" + (++clipSerial),
          projectItem: clip.projectItem,
          linkGroupId: clip.linkGroupId,
          timelineStart: clip.start.seconds,
          timelineEnd: clip.end.seconds,
          sourceIn: clip.inPoint.seconds,
          sourceOut: clip.outPoint.seconds,
          reverse: clip.reverse
        })));
        return result;
      }, {})
      : { video: definitionsFor("video"), audio: definitionsFor("audio") };
    sequence.videoTracks = collection(sourceDefinitions.video.map((defs, index) => makeTrack(
      sequence,
      "video",
      index,
      defs,
      index === (options.lockedTrackIndex === undefined ? -1 : options.lockedTrackIndex)
    )), "numTracks");
    sequence.audioTracks = collection(sourceDefinitions.audio.map((defs, index) => makeTrack(
      sequence,
      "audio",
      index,
      defs,
      index === (options.lockedTrackIndex === undefined ? -1 : options.lockedTrackIndex)
    )), "numTracks");
    attachTrackCoordinates(sequence);
    sequence.linkSelection = function linkSelection() { events.push({ kind: "link", sequenceID: this.sequenceID }); return true; };
    sequence.clone = function clone() {
      if (staged) throw new Error("staging clone is not supported");
      events.push({ kind: "clone", sequenceID: this.sequenceID });
      const copy = makeSequence(this.name + " Copy", "stage-" + (++sequenceSerial), true, this);
      project.sequences.push(copy);
      project.activeSequence = copy;
      events.push({ kind: "activate", sequenceID: copy.sequenceID });
      return true;
    };
    return sequence;
  }

  original = makeSequence("Editorial Original", "original-1", false, null);
  const unrelated = makeSequence("Unrelated Sequence", "unrelated-1", true, original);
  project = {
    documentID: "project-document-1",
    path: "C:/fixtures/project.prproj",
    rootItem: { nodeId: "project-root-1" },
    activeSequence: original,
    sequences: collection([original, unrelated], "numSequences"),
    openSequence(sequenceID) {
      const found = this.sequences.find((sequence) => sequence.sequenceID === sequenceID);
      if (!found) throw new Error("sequence not found: " + sequenceID);
      this.activeSequence = found;
      events.push({ kind: "activate", sequenceID });
      return true;
    },
    deleteSequence(sequence) {
      events.push({ kind: "delete", sequenceID: sequence && sequence.sequenceID });
      if (cleanupFailuresRemaining > 0) {
        cleanupFailuresRemaining -= 1;
        return false;
      }
      const index = this.sequences.indexOf(sequence);
      if (index < 0) return false;
      this.sequences.splice(index, 1);
      return true;
    }
  };

  function splitTrack(track, at) {
    const index = track.clips.findIndex((clip) => at > clip.start.seconds + 0.000001 && at < clip.end.seconds - 0.000001);
    if (index < 0) return false;
    assertStagingMutation("razor:" + track.clips[index].projectItem.nodeId);
    const sourceClip = track.clips[index];
    const sourceAt = sourceClip.inPoint.seconds + (at - sourceClip.start.seconds);
    const common = {
      projectItem: sourceClip.projectItem,
      linkGroupId: sourceClip.linkGroupId,
      reverse: sourceClip.reverse
    };
    const left = makeClip({ ...common, nodeId: "split-left-" + (++clipSerial), timelineStart: sourceClip.start.seconds, timelineEnd: at, sourceIn: sourceClip.inPoint.seconds, sourceOut: sourceAt }, project.activeSequence);
    const right = makeClip({ ...common, nodeId: "split-right-" + (++clipSerial), timelineStart: at, timelineEnd: sourceClip.end.seconds, sourceIn: sourceAt, sourceOut: sourceClip.outPoint.seconds }, project.activeSequence);
    left._mediaType = sourceClip._mediaType;
    right._mediaType = sourceClip._mediaType;
    left._trackIndex = sourceClip._trackIndex;
    right._trackIndex = sourceClip._trackIndex;
    track.clips.splice(index, 1, left, right);
    return true;
  }

  function qeTrack(mediaType, index, sequence) {
    const track = sequence[mediaType + "Tracks"][index];
    if (!track) return null;
    return {
      get numItems() { return track.clips.length; },
      razor(timecode) {
        const parts = String(timecode).split(/[:;]/).map(Number);
        const seconds = parts[0] * 3600 + parts[1] * 60 + parts[2] + parts[3] / FRAME_RATE;
        if (!splitTrack(track, seconds)) throw new Error("fixture razor found no exact target");
      }
    };
  }

  function Time() {
    let seconds = 0;
    let ticks = "0";
    Object.defineProperty(this, "seconds", {
      get() { return seconds; },
      set(value) { seconds = Number(value); ticks = String(Math.round(seconds * TICKS_PER_SECOND)); }
    });
    Object.defineProperty(this, "ticks", {
      get() { return ticks; },
      set(value) { ticks = String(value); seconds = Number(ticks) / TICKS_PER_SECOND; }
    });
  }

  function File(filePath) {
    this.fsName = String(filePath || "");
    this.exists = true;
  }

  const sandbox = {
    app: { project, enableQE() {} },
    qe: {
      project: {
        getActiveSequence() {
          if (options.qeUnavailable) return null;
          const sequence = options.qeStaleSequence || options.qeStaleIdMatchingName ? original : project.activeSequence;
          return {
            sequenceID: sequence.sequenceID,
            name: options.qeStaleIdMatchingName ? project.activeSequence.name : sequence.name,
            get numVideoTracks() { return sequence.videoTracks.length; },
            get numAudioTracks() { return sequence.audioTracks.length; },
            getVideoTrackAt(index) { return qeTrack("video", index, sequence); },
            getAudioTrackAt(index) { return qeTrack("audio", index, sequence); }
          };
        }
      }
    },
    Time,
    File,
    Folder: function Folder() {},
    Date,
    Math,
    JSON
  };
  vm.runInNewContext(hostSource, sandbox, { filename: hostPath });

  function call(name, payload) {
    return JSON.parse(sandbox.PremiereAgent[name](JSON.stringify(payload || {})));
  }

  function snapshot() {
    const response = call("getAutoEditSnapshot", {});
    assert.equal(response.ok, true, response.error);
    return response.data;
  }

  function shiftOriginal(projectItemNodeId, frames) {
    for (const mediaType of ["video", "audio"]) {
      original[mediaType + "Tracks"].forEach((track) => track.clips.forEach((clip) => {
        if (clip.projectItem.nodeId === projectItemNodeId) {
          clip.start = time(clip.start.seconds + frames * FRAME_DURATION);
          clip.end = time(clip.end.seconds + frames * FRAME_DURATION);
        }
      }));
    }
  }

  return {
    sandbox,
    call,
    snapshot,
    original,
    unrelated,
    project,
    events,
    counters,
    geometry: () => geometry(original),
    shiftOriginal,
    setOriginalReverse(projectItemNodeId, reversed) {
      for (const mediaType of ["video", "audio"]) {
        original[mediaType + "Tracks"].forEach((track) => track.clips.forEach((clip) => {
          if (clip.projectItem.nodeId === projectItemNodeId) clip.reverse = !!reversed;
        }));
      }
    },
    mutateStaging() {
      const staged = project.activeSequence;
      const clip = staged.videoTracks[0].clips[0];
      clip.start = time(clip.start.seconds + FRAME_DURATION);
    }
  };
}

function occurrenceFor(normalized, projectItemNodeId, mediaType) {
  const matches = normalized.occurrences.filter((item) =>
    item.projectItemNodeId === projectItemNodeId && item.mediaType === mediaType
  );
  assert.equal(matches.length, 1, "fixture occurrence must be unique");
  return matches[0];
}

function sourceRanges(targets) {
  return targets.map((target) => ({
    occurrenceKey: target.key,
    startFrame: target.source.startFrame,
    endFrame: target.source.endFrame
  }));
}

function operation(id, action, targets, details) {
  return {
    id,
    candidateId: "candidate-" + id,
    action,
    targetOccurrenceKeys: targets.map((target) => target.key),
    sourceRanges: sourceRanges(targets),
    range: details.range || null,
    destination: details.destination || null,
    reason: details.reason || id,
    confidence: 0.9,
    sortFrame: details.sortFrame
  };
}

function requestFor(host, transform) {
  const boundary = host.snapshot();
  const normalized = model.normalizeSnapshot(boundary);
  const a = [occurrenceFor(normalized, "source-a", "video"), occurrenceFor(normalized, "source-a", "audio")];
  const b = [occurrenceFor(normalized, "source-b", "video"), occurrenceFor(normalized, "source-b", "audio")];
  const c = [occurrenceFor(normalized, "source-c", "video"), occurrenceFor(normalized, "source-c", "audio")];
  const d = [occurrenceFor(normalized, "source-d", "video"), occurrenceFor(normalized, "source-d", "audio")];
  let operations = [
    operation("op-split-a", "split", a, { range: { atFrame: 50, at: 2 }, sortFrame: 50 }),
    operation("op-remove-b", "remove", b, { range: { startFrame: 150, endFrame: 175, start: 6, end: 7 }, sortFrame: 150 }),
    operation("op-move-d", "move", d, { destination: { timelineStartFrame: 225, timelineStart: 9, deltaFrames: -25 }, sortFrame: 250 }),
    operation("op-place-c", "place", c, { destination: { tracks: [
      { mediaType: "video", fromTrackIndex: 1, toTrackIndex: 2 },
      { mediaType: "audio", fromTrackIndex: 1, toTrackIndex: 2 }
    ] }, sortFrame: 300 })
  ];
  let request = {
    version: 1,
    type: "autoEditTransactionRequest",
    sequenceKey: boundary.sequence.key,
    snapshotFingerprint: boundary.snapshotFingerprint,
    sequenceHash: normalized.hash,
    proposalHash: model.stableHash({ fixtureProposal: "transaction-proposal-1" }),
    runHash: "",
    occurrences: normalized.occurrences,
    plan: {
      version: 1,
      type: "autoEditPlan",
      sequenceHash: normalized.hash,
      candidateHash: model.stableHash(operations.map((item) => item.candidateId)),
      analysisHash: model.stableHash({ version: 1, sequenceHash: normalized.hash, candidateHash: model.stableHash(operations.map((item) => item.candidateId)) }),
      intent: { version: 1, kind: "preset", presetId: "fast", text: "fast" },
      operations
    }
  };
  if (transform) request = transform(request, { boundary, normalized, a, b, c, d }) || request;
  request.plan.planHash = model.stableHash(request.plan);
  request.planHash = request.plan.planHash;
  request.runHash = model.stableHash({
    type: "autoEditTransactionRun",
    sequenceHash: request.sequenceHash,
    snapshotFingerprint: request.snapshotFingerprint,
    proposalHash: request.proposalHash,
    planHash: request.planHash
  });
  return request;
}

function refreshRunHash(request) {
  request.runHash = model.stableHash({
    type: "autoEditTransactionRun",
    sequenceHash: request.sequenceHash,
    snapshotFingerprint: request.snapshotFingerprint,
    proposalHash: request.proposalHash,
    planHash: request.planHash
  });
  return request;
}

function beginTransaction(host, request) {
  const authorized = host.call("authorizeAutoEditTransaction", request);
  if (!authorized.ok) return authorized;
  return host.call("beginAutoEditTransaction", {
    ...request,
    authorizationId: authorized.data.authorizationId,
    authorizationHash: authorized.data.authorizationHash
  });
}

function orderedMutationNames(events) {
  return events.filter((event) => event.kind === "mutation").map((event) => event.mutation);
}

test("Todo5 protocol exports are dedicated and generic Auto Edit actions remain non-structural", () => {
  const host = createHost();
  for (const name of [
    "authorizeAutoEditTransaction",
    "beginAutoEditTransaction",
    "applyAutoEditBatch",
    "inspectAutoEditTransaction",
    "finalizeAutoEditTransaction",
    "rollbackAutoEditTransaction",
    "retryAutoEditCleanup"
  ]) {
    assert.equal(typeof host.sandbox.PremiereAgent[name], "function", name + " export is missing");
  }
  for (const type of ["split", "remove", "move", "place", "splitTimelineAt", "removeClip", "moveClip"]) {
    const response = host.call("applyAutoEditActions", {
      sequenceKey: "id:original-1",
      actions: [{ type }]
    });
    assert.equal(response.ok, false, type + " must stay outside the generic allowlist");
  }
});

test("staged transaction applies split remove move and place in deterministic batches and preserves the original", () => {
  const host = createHost();
  const originalBefore = host.geometry();
  const request = requestFor(host);
  const begun = beginTransaction(host, request);

  assert.equal(begun.ok, true, begun.error);
  assert.equal(begun.data.state, "ready");
  assert.equal(begun.data.runHash, request.runHash);
  assert.equal(begun.data.planHash, request.planHash);
  assert.match(begun.data.transactionHash, /^ae2-[0-9a-f]{64}$/);
  assert.equal(begun.data.originalIdentity.sequenceKey, "id:original-1");
  assert.notEqual(begun.data.stagingIdentity.sequenceKey, begun.data.originalIdentity.sequenceKey);
  assert.match(begun.data.stagingIdentity.sequenceName, /^TF Auto Edit Work /);
  assert.equal(host.project.activeSequence.sequenceID, begun.data.stagingIdentity.sequenceID);
  assert.deepEqual(host.geometry(), originalBefore);
  assert.ok(host.events.some((event) => event.kind === "clone"));
  assert.equal(host.events.some((event) => event.kind === "mutation"), false);

  const first = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 2
  });
  assert.equal(first.ok, true, first.error);
  assert.deepEqual(Array.from(first.data.appliedOperationIds), ["op-remove-b", "op-split-a"]);
  assert.equal(first.data.appliedCount, 2);
  assert.equal(first.data.nextAction, "apply-batch");

  const second = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: first.data.stagingFingerprint,
    batchSize: 2
  });
  assert.equal(second.ok, true, second.error);
  assert.deepEqual(Array.from(second.data.appliedOperationIds), ["op-move-d", "op-place-c"]);
  assert.equal(second.data.appliedCount, 4);
  assert.equal(second.data.nextAction, "finalize");

  const inspected = host.call("inspectAutoEditTransaction", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash
  });
  assert.equal(inspected.ok, true, inspected.error);
  assert.equal(inspected.data.originalUnchanged, true);
  assert.equal(inspected.data.originalNameUnchanged, true);
  assert.equal(inspected.data.protectedCaptionFingerprintUnchanged, true);
  assert.equal(inspected.data.stagingFingerprint, second.data.stagingFingerprint);
  assert.ok(inspected.data.resolutionCount >= 10, "every mutation must be preceded by strong re-resolution");

  const finalized = host.call("finalizeAutoEditTransaction", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: second.data.stagingFingerprint
  });
  assert.equal(finalized.ok, true, finalized.error);
  assert.equal(finalized.data.state, "finalized");
  assert.equal(finalized.data.originalUnchanged, true);
  assert.equal(finalized.data.originalNameUnchanged, true);
  assert.equal(finalized.data.stagingRetained, true);
  assert.equal(host.project.activeSequence.sequenceID, finalized.data.stagingIdentity.sequenceID);
  assert.equal(host.original.name, "Editorial Original");
  assert.deepEqual(host.geometry(), originalBefore);
  assert.equal(host.counters.captionTextReads, 0);

  const staged = host.project.activeSequence;
  const stagedRows = geometry(staged);
  for (const mediaType of ["video", "audio"]) {
    const rows = stagedRows[mediaType];
    const aRows = rows.filter((row) => row.projectItemNodeId === "source-a");
    const bRows = rows.filter((row) => row.projectItemNodeId === "source-b");
    const cRows = rows.filter((row) => row.projectItemNodeId === "source-c");
    const dRows = rows.filter((row) => row.projectItemNodeId === "source-d");
    assert.deepEqual(aRows.map((row) => [row.timelineStart, row.timelineEnd, row.sourceIn, row.sourceOut]), [[0, 2, 0, 2], [2, 4, 2, 4]]);
    assert.deepEqual(bRows.map((row) => [row.timelineStart, row.timelineEnd, row.sourceIn, row.sourceOut]), [[5, 6, 0, 1], [6, 8, 2, 4]]);
    assert.deepEqual(dRows.map((row) => [row.trackIndex, row.timelineStart, row.timelineEnd, row.sourceIn, row.sourceOut]), [[0, 9, 11, 0, 2]]);
    assert.deepEqual(cRows.map((row) => [row.trackIndex, row.timelineStart, row.timelineEnd, row.sourceIn, row.sourceOut]), [[2, 11, 13, 0, 2]]);
  }
  assert.equal(staged.end.seconds, 13);
  assert.deepEqual(
    orderedMutationNames(host.events),
    [
      "razor:source-b", "razor:source-b", "remove:source-b",
      "razor:source-b", "razor:source-b", "remove:source-b",
      "move:source-c", "move:source-c",
      "razor:source-a", "razor:source-a",
      "place:source-c:video:2", "remove:source-c",
      "place:source-c:audio:2", "remove:source-c"
    ]
  );
});

test("wrong transaction hash is rejected without deleting the active staging sequence", () => {
  const host = createHost();
  const request = requestFor(host);
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const sequenceCount = host.project.sequences.length;

  const rejected = host.call("inspectAutoEditTransaction", {
    transactionId: begun.data.transactionId,
    transactionHash: model.stableHash({ wrong: "transaction-hash" })
  });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "AUTO_EDIT_TRANSACTION_HASH_MISMATCH");
  assert.equal(rejected.rollback.attempted, false);
  assert.equal(host.project.sequences.length, sequenceCount);
  assert.equal(host.project.activeSequence.sequenceID, begun.data.stagingIdentity.sequenceID);

  const inspected = host.call("inspectAutoEditTransaction", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash
  });
  assert.equal(inspected.ok, true, inspected.error);
});

test("a lost begin response is recovered without cloning a duplicate work sequence", () => {
  const host = createHost();
  const request = requestFor(host);
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const sequenceCount = host.project.sequences.length;

  const recovered = beginTransaction(host, request);
  assert.equal(recovered.ok, true, recovered.error);
  assert.equal(recovered.data.recovered, true);
  assert.equal(recovered.data.transactionId, begun.data.transactionId);
  assert.equal(recovered.data.transactionHash, begun.data.transactionHash);
  assert.equal(recovered.data.stagingIdentity.sequenceID, begun.data.stagingIdentity.sequenceID);
  assert.equal(host.project.sequences.length, sequenceCount);
});

test("finalized run hash cannot create another work sequence for the same plan", () => {
  const host = createHost();
  const request = requestFor(host);
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  let current = begun.data;
  while (current.appliedCount < current.totalOperations) {
    const applied = host.call("applyAutoEditBatch", {
      transactionId: begun.data.transactionId,
      transactionHash: begun.data.transactionHash,
      runHash: request.runHash,
      planHash: request.planHash,
      expectedStagingFingerprint: current.stagingFingerprint,
      batchSize: Math.min(current.maximumBatchSize || 4, current.totalOperations - current.appliedCount)
    });
    assert.equal(applied.ok, true, applied.error);
    current = applied.data;
  }
  const finalized = host.call("finalizeAutoEditTransaction", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: current.stagingFingerprint
  });
  assert.equal(finalized.ok, true, finalized.error);
  const sequenceCount = host.project.sequences.length;
  host.project.activeSequence = host.original;

  const replayed = beginTransaction(host, request);
  assert.equal(replayed.ok, false);
  assert.equal(replayed.code, "AUTO_EDIT_PLAN_ALREADY_APPLIED");
  assert.equal(replayed.rollback.attempted, false);
  assert.equal(host.project.sequences.length, sequenceCount);
});

test("run and analysis provenance must match the exact plan and snapshot", () => {
  const wrongRunHost = createHost();
  const wrongRun = requestFor(wrongRunHost);
  wrongRun.runHash = model.stableHash({ forged: "run" });
  const rejectedRun = beginTransaction(wrongRunHost, wrongRun);
  assert.equal(rejectedRun.ok, false);
  assert.equal(rejectedRun.code, "AUTO_EDIT_RUN_HASH_MISMATCH");
  assert.equal(wrongRunHost.project.sequences.length, 2);

  const wrongAnalysisHost = createHost();
  const wrongAnalysis = requestFor(wrongAnalysisHost);
  wrongAnalysis.plan.analysisHash = model.stableHash({ forged: "analysis" });
  delete wrongAnalysis.plan.planHash;
  wrongAnalysis.plan.planHash = model.stableHash(wrongAnalysis.plan);
  wrongAnalysis.planHash = wrongAnalysis.plan.planHash;
  refreshRunHash(wrongAnalysis);
  const rejectedAnalysis = beginTransaction(wrongAnalysisHost, wrongAnalysis);
  assert.equal(rejectedAnalysis.ok, false);
  assert.equal(rejectedAnalysis.code, "AUTO_EDIT_ANALYSIS_HASH_MISMATCH");
  assert.equal(wrongAnalysisHost.project.sequences.length, 2);
});

test("a fully recomputed client hash chain cannot begin without a host authorization receipt", () => {
  const host = createHost();
  const forged = requestFor(host);
  forged.sequenceHash = model.stableHash({ forged: "sequence" });
  forged.plan.sequenceHash = forged.sequenceHash;
  forged.plan.candidateHash = model.stableHash({ forged: "candidates" });
  forged.plan.analysisHash = model.stableHash({
    version: 1,
    sequenceHash: forged.plan.sequenceHash,
    candidateHash: forged.plan.candidateHash
  });
  forged.proposalHash = model.stableHash({ forged: "proposal" });
  delete forged.plan.planHash;
  forged.plan.planHash = model.stableHash(forged.plan);
  forged.planHash = forged.plan.planHash;
  refreshRunHash(forged);

  const rejected = host.call("beginAutoEditTransaction", forged);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "AUTO_EDIT_AUTHORIZATION_REQUIRED");
  assert.equal(rejected.rollback.attempted, false);
  assert.equal(host.project.sequences.length, 2);
});

test("completed run replay protection does not evict older finalized plans", () => {
  const host = createHost();
  let firstRequest = null;
  for (let index = 0; index < 65; index += 1) {
    host.project.activeSequence = host.original;
    const request = requestFor(host, (value) => {
      value.plan.operations = [value.plan.operations[1]];
      return value;
    });
    request.proposalHash = model.stableHash({ fixtureProposal: "retained-" + index });
    refreshRunHash(request);
    if (!firstRequest) firstRequest = request;
    const begun = beginTransaction(host, request);
    assert.equal(begun.ok, true, begun.error);
    const applied = host.call("applyAutoEditBatch", {
      transactionId: begun.data.transactionId,
      transactionHash: begun.data.transactionHash,
      runHash: request.runHash,
      planHash: request.planHash,
      expectedStagingFingerprint: begun.data.stagingFingerprint,
      batchSize: 1
    });
    assert.equal(applied.ok, true, applied.error);
    const finalized = host.call("finalizeAutoEditTransaction", {
      transactionId: begun.data.transactionId,
      transactionHash: begun.data.transactionHash,
      runHash: request.runHash,
      planHash: request.planHash,
      expectedStagingFingerprint: applied.data.stagingFingerprint
    });
    assert.equal(finalized.ok, true, finalized.error);
  }
  host.project.activeSequence = host.original;
  const sequenceCount = host.project.sequences.length;
  const replayed = beginTransaction(host, firstRequest);
  assert.equal(replayed.ok, false);
  assert.equal(replayed.code, "AUTO_EDIT_PLAN_ALREADY_APPLIED");
  assert.equal(host.project.sequences.length, sequenceCount);
});

test("sequence without a stable Premiere sequence ID is rejected before cloning", () => {
  const host = createHost();
  const request = requestFor(host);
  const sequenceCount = host.project.sequences.length;
  host.original.sequenceID = "";
  const rejected = beginTransaction(host, request);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "AUTO_EDIT_SEQUENCE_ID_UNAVAILABLE");
  assert.equal(rejected.rollback.attempted, false);
  assert.equal(host.project.sequences.length, sequenceCount);
  assert.equal(host.counters.mutationCalls, 0);
});

test("stale QE active sequence is rejected before any razor mutation", () => {
  const host = createHost({ qeStaleSequence: true });
  const originalBefore = host.geometry();
  const request = requestFor(host, (value) => {
    value.plan.operations = [value.plan.operations[1]];
    return value;
  });
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const failed = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.code, "AUTO_EDIT_QE_SEQUENCE_MISMATCH");
  assert.equal(failed.rollback.ok, true);
  assert.equal(host.counters.mutationCalls, 0);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("mismatched QE sequence ID cannot be bypassed by a matching staging name", () => {
  const host = createHost({ qeStaleIdMatchingName: true });
  const originalBefore = host.geometry();
  const request = requestFor(host, (value) => {
    value.plan.operations = [value.plan.operations[1]];
    return value;
  });
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const failed = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.code, "AUTO_EDIT_QE_SEQUENCE_MISMATCH");
  assert.equal(failed.rollback.ok, true);
  assert.equal(host.counters.mutationCalls, 0);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("remove ripples every later unlocked timeline clip and reduces final sequence duration", () => {
  const host = createHost();
  const request = requestFor(host, (value) => {
    value.plan.operations = [value.plan.operations[1]];
    return value;
  });
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const applied = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1
  });
  assert.equal(applied.ok, true, applied.error);
  const staging = host.project.activeSequence;
  assert.equal(staging.end.seconds, 13);
  const rows = geometry(staging);
  for (const mediaType of ["video", "audio"]) {
    const c = rows[mediaType].find((row) => row.projectItemNodeId === "source-c");
    assert.deepEqual([c.timelineStart, c.timelineEnd], [11, 13]);
  }
});

test("multiple disjoint silence removals can target the same linked occurrence back to front", () => {
  const host = createHost();
  const originalBefore = host.geometry();
  const request = requestFor(host, (value, { b }) => {
    value.plan.operations = [
      operation("op-remove-b-late", "remove", b, {
        range: { startFrame: 175, endFrame: 200, start: 7, end: 8 },
        sortFrame: 175
      }),
      operation("op-remove-b-early", "remove", b, {
        range: { startFrame: 135, endFrame: 150, start: 5.4, end: 6 },
        sortFrame: 135
      })
    ];
    return value;
  });

  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);

  const applied = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 2
  });

  assert.equal(applied.ok, true, applied.error);
  assert.deepEqual(Array.from(applied.data.appliedOperationIds), ["op-remove-b-late", "op-remove-b-early"]);
  assert.equal(applied.data.appliedCount, 2);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("overlapping removals on the same linked occurrence fail closed before staging mutation", () => {
  const host = createHost();
  const originalBefore = host.geometry();
  const request = requestFor(host, (value, { b }) => {
    value.plan.operations = [
      operation("op-remove-b-first", "remove", b, {
        range: { startFrame: 150, endFrame: 175, start: 6, end: 7 },
        sortFrame: 150
      }),
      operation("op-remove-b-overlap", "remove", b, {
        range: { startFrame: 165, endFrame: 190, start: 6.6, end: 7.6 },
        sortFrame: 165
      })
    ];
    return value;
  });

  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, false);
  assert.equal(begun.code, "AUTO_EDIT_TARGET_REUSED");
  assert.equal(begun.appliedCount, 0);
  assert.equal(host.project.sequences.length, 2);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("nested sequence TrackItems can be removed inside the disposable staging sequence", () => {
  const host = createHost({ nestedB: true });
  const originalBefore = host.geometry();
  const request = requestFor(host, (value) => {
    value.plan.operations = [value.plan.operations[1]];
    return value;
  });
  const begun = beginTransaction(host, request);

  assert.equal(begun.ok, true, begun.error);
  const applied = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1
  });
  assert.equal(applied.ok, true, applied.error);
  assert.deepEqual(Array.from(applied.data.appliedOperationIds), ["op-remove-b"]);
  assert.deepEqual(host.geometry(), originalBefore);
  assert.equal(host.events.some((event) => event.kind === "mutation" && event.active === "original-1"), false);
});

test("duplicate source occurrences resolve by strong occurrence identity rather than clip index", () => {
  const host = createHost({ duplicateSourceOccurrences: true });
  const boundary = host.snapshot();
  const normalized = model.normalizeSnapshot(boundary);
  const duplicate = normalized.occurrences.filter((item) =>
    item.projectItemNodeId === "source-a" && item.timeline.startFrame === 375
  );
  assert.equal(duplicate.length, 2, "the same source must occur once on linked video and audio tracks");
  const operations = [operation("op-remove-duplicate-a", "remove", duplicate, {
    range: { startFrame: 400, endFrame: 425, start: 16, end: 17 },
    sortFrame: 400
  })];
  const plan = {
    version: 1,
    type: "autoEditPlan",
    sequenceHash: normalized.hash,
    candidateHash: model.stableHash(["candidate-op-remove-duplicate-a"]),
    analysisHash: model.stableHash({ version: 1, sequenceHash: normalized.hash, candidateHash: model.stableHash(["candidate-op-remove-duplicate-a"]) }),
    intent: { version: 1, kind: "preset", presetId: "fast", text: "fast" },
    operations
  };
  plan.planHash = model.stableHash(plan);
  const proposalHash = model.stableHash({ fixtureProposal: "duplicate-source-proposal" });
  const request = {
    version: 1,
    type: "autoEditTransactionRequest",
    sequenceKey: boundary.sequence.key,
    snapshotFingerprint: boundary.snapshotFingerprint,
    sequenceHash: normalized.hash,
    proposalHash,
    runHash: model.stableHash({
      type: "autoEditTransactionRun",
      sequenceHash: normalized.hash,
      snapshotFingerprint: boundary.snapshotFingerprint,
      proposalHash,
      planHash: plan.planHash
    }),
    occurrences: normalized.occurrences,
    plan,
    planHash: plan.planHash
  };
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const applied = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1
  });
  assert.equal(applied.ok, true, applied.error);
  const staging = host.project.activeSequence;
  for (const mediaType of ["video", "audio"]) {
    const sourceOccurrences = staging[mediaType + "Tracks"][0].clips.filter((clip) => clip.projectItem.nodeId === "source-a");
    assert.equal(sourceOccurrences.some((clip) => clip.start.seconds === 0 && clip.end.seconds === 4 && clip.inPoint.seconds === 0 && clip.outPoint.seconds === 4), true);
    assert.equal(sourceOccurrences.some((clip) => clip.start.seconds >= 14.999 && clip.inPoint.seconds < 1.5 && clip.outPoint.seconds > 1.5), false);
  }
});

test("begin preflight fails closed for locked offline stale range destination collision unknown operation and plan hash", async (t) => {
  const cases = [
    {
      name: "locked target track",
      host: () => createHost({ lockedTrackIndex: 0 }),
      change: null,
      code: "AUTO_EDIT_TRACK_LOCKED"
    },
    {
      name: "offline target media",
      host: () => createHost({ offlineB: true }),
      change: null,
      code: "AUTO_EDIT_MEDIA_OFFLINE"
    },
    {
      name: "unsupported reverse target",
      host: () => createHost(),
      change(host, request) {
        host.setOriginalReverse("source-b", true);
        request.snapshotFingerprint = host.snapshot().snapshotFingerprint;
      },
      code: "AUTO_EDIT_TARGET_UNSUPPORTED"
    },
    {
      name: "unavailable targeted razor capability",
      host: () => createHost({ qeUnavailable: true }),
      change: null,
      code: "AUTO_EDIT_RAZOR_UNSUPPORTED"
    },
    {
      name: "stale active sequence fingerprint",
      host: () => createHost(),
      change(host) { host.shiftOriginal("source-b", 1); },
      code: "AUTO_EDIT_STALE_SNAPSHOT"
    },
    {
      name: "sub-frame supplied range",
      host: () => createHost(),
      transform(value) { value.plan.operations[1].range.start = 6.001; },
      code: "AUTO_EDIT_RANGE_NOT_SNAPPED"
    },
    {
      name: "invalid destination track",
      host: () => createHost(),
      transform(value) { value.plan.operations[3].destination.tracks[0].toTrackIndex = 99; },
      code: "AUTO_EDIT_DESTINATION_UNAVAILABLE"
    },
    {
      name: "destination collision",
      host: () => createHost({ destinationCollision: true }),
      change: null,
      code: "AUTO_EDIT_DESTINATION_COLLISION"
    },
    {
      name: "unknown operation",
      host: () => createHost(),
      transform(value) { value.plan.operations[0].action = "transition"; },
      code: "AUTO_EDIT_UNKNOWN_OPERATION"
    },
    {
      name: "stale plan hash",
      host: () => createHost(),
      afterRequest(value) {
        value.plan.operations[0].reason = "tampered after hashing";
      },
      code: "AUTO_EDIT_PLAN_HASH_MISMATCH"
    }
  ];

  for (const definition of cases) {
    await t.test(definition.name, () => {
      const host = definition.host();
      const originalBefore = host.geometry();
      const request = requestFor(host, definition.transform ? (value) => definition.transform(value) || value : null);
      if (definition.change) {
        definition.change(host, request);
        refreshRunHash(request);
      }
      if (definition.afterRequest) definition.afterRequest(request);
      const response = beginTransaction(host, request);
      assert.equal(response.ok, false);
      assert.equal(response.code, definition.code, response.error);
      assert.equal(response.rollback.attempted, false);
      assert.equal(response.appliedCount, 0);
      assert.equal(response.originalIdentity.sequenceKey, "id:original-1");
      assert.equal(response.originalIdentity.sequenceID, "original-1");
      assert.equal(response.originalIdentity.sequenceName, "Editorial Original");
      assert.equal(response.originalFingerprint, host.snapshot().snapshotFingerprint);
      assert.equal(response.expectedOriginalFingerprint, request.snapshotFingerprint);
      assert.equal(response.stagingIdentity, null);
      assert.equal(response.nextAction, definition.code === "AUTO_EDIT_STALE_SNAPSHOT" ? "refresh-analysis" : "fix-plan");
      assert.equal(host.project.sequences.length, 2);
      assert.deepEqual(host.geometry(), definition.change ? host.geometry() : originalBefore);
      assert.equal(host.counters.mutationCalls, 0);
    });
  }
});

test("operation count and batch maximum fail closed with exact rollback envelopes", () => {
  const tooManyHost = createHost();
  const tooMany = requestFor(tooManyHost, (value, fixture) => {
    value.plan.operations = Array.from({ length: 13 }, (_, index) => operation(
      "op-max-" + index,
      "split",
      fixture.a,
      { range: { atFrame: 50, at: 2 }, sortFrame: 50 }
    ));
    return value;
  });
  const rejected = beginTransaction(tooManyHost, tooMany);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "AUTO_EDIT_TOO_MANY_OPERATIONS");
  assert.equal(rejected.rollback.attempted, false);

  const host = createHost();
  const request = requestFor(host);
  const originalBefore = host.geometry();
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const failed = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 5
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.code, "AUTO_EDIT_BATCH_TOO_LARGE");
  assert.equal(failed.rollback.attempted, true);
  assert.equal(failed.rollback.ok, true);
  assert.equal(failed.appliedCount, 0);
  assert.equal(host.project.sequences.length, 2);
  assert.equal(host.project.activeSequence, host.original);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("stale staging fingerprints roll back the exact staging sequence and reopen the original", () => {
  const host = createHost();
  const request = requestFor(host);
  const originalBefore = host.geometry();
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  host.mutateStaging();
  const failed = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.code, "AUTO_EDIT_STAGING_FINGERPRINT_MISMATCH");
  assert.equal(failed.rollback.ok, true);
  assert.equal(failed.rollback.stagingDeleted, true);
  assert.equal(host.project.sequences.includes(host.unrelated), true);
  assert.equal(host.project.activeSequence, host.original);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("injected operation two failure never reports partial success and rolls back without touching original", () => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const host = createHost({ failMoveProjectItem: "source-d" });
    const originalBefore = host.geometry();
    const request = requestFor(host, (value, fixture) => {
      value.plan.operations = [
        operation("op-remove-b", "remove", fixture.b, { range: { startFrame: 150, endFrame: 175, start: 6, end: 7 }, sortFrame: 150 }),
        operation("op-move-d", "move", fixture.d, { destination: { timelineStartFrame: 275, timelineStart: 11, deltaFrames: 25 }, sortFrame: 250 })
      ];
      return value;
    });
    const begun = beginTransaction(host, request);
    assert.equal(begun.ok, true, begun.error);
    const failed = host.call("applyAutoEditBatch", {
      transactionId: begun.data.transactionId,
      transactionHash: begun.data.transactionHash,
      runHash: request.runHash,
      planHash: request.planHash,
      expectedStagingFingerprint: begun.data.stagingFingerprint,
      batchSize: 2
    });
    assert.equal(failed.ok, false);
    assert.equal(failed.stage, "transaction.apply.operation");
    assert.equal(failed.operationId, "op-move-d");
    assert.equal(failed.operationIndex, 1);
    assert.equal(failed.appliedCount, 1);
    assert.equal(failed.rollback.attempted, true);
    assert.equal(failed.rollback.ok, true);
    assert.equal(failed.rollback.stagingDeleted, true);
    assert.equal(failed.originalUnchanged, true);
    assert.equal(failed.nextAction, "refresh-analysis");
    assert.equal(host.project.activeSequence, host.original);
    assert.equal(host.project.sequences.length, 2);
    assert.deepEqual(host.geometry(), originalBefore);
    assert.equal(host.original.name, "Editorial Original");
  }
});

test("cancel requested for an atomic batch enters stopping then finishes the batch and rolls back", () => {
  const host = createHost();
  const originalBefore = host.geometry();
  const request = requestFor(host);
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const cancelled = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1,
    cancelRequested: true
  });
  assert.equal(cancelled.ok, true, cancelled.error);
  assert.equal(cancelled.data.cancelled, true);
  assert.equal(cancelled.data.completed, false);
  assert.equal(cancelled.data.state, "rolledBack");
  assert.equal(cancelled.data.appliedCount, 1);
  assert.equal(cancelled.data.rollback.ok, true);
  assert.ok(cancelled.data.stateTransitions.some((entry) => entry.state === "stopping"));
  assert.equal(host.project.activeSequence, host.original);
  assert.equal(host.project.sequences.length, 2);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("protected caption structural changes are detected without reading text and trigger rollback", () => {
  const host = createHost({ mutateCaptionOnMove: true });
  const originalBefore = host.geometry();
  const request = requestFor(host, (value, fixture) => {
    value.plan.operations = [operation("op-move-d", "move", fixture.d, {
      destination: { timelineStartFrame: 225, timelineStart: 9, deltaFrames: -25 },
      sortFrame: 250
    })];
    return value;
  });
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const failed = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 1
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.code, "AUTO_EDIT_PROTECTED_CAPTION_CHANGED");
  assert.equal(failed.rollback.ok, true);
  assert.equal(host.counters.captionTextReads, 0);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("cleanup failure exposes exact identities and retry cleanup deletes only that staging sequence", () => {
  const host = createHost({ failMoveProjectItem: "source-d", cleanupFailures: 1 });
  const originalBefore = host.geometry();
  const request = requestFor(host, (value, fixture) => {
    value.plan.operations = [
      operation("op-remove-b", "remove", fixture.b, { range: { startFrame: 150, endFrame: 175, start: 6, end: 7 }, sortFrame: 150 }),
      operation("op-move-d", "move", fixture.d, { destination: { timelineStartFrame: 275, timelineStart: 11, deltaFrames: 25 }, sortFrame: 250 })
    ];
    return value;
  });
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const failed = host.call("applyAutoEditBatch", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash,
    runHash: request.runHash,
    planHash: request.planHash,
    expectedStagingFingerprint: begun.data.stagingFingerprint,
    batchSize: 2
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.rollback.attempted, true);
  assert.equal(failed.rollback.ok, false);
  assert.equal(failed.nextAction, "retry-cleanup");
  assert.equal(failed.originalIdentity.sequenceID, "original-1");
  assert.equal(failed.stagingIdentity.sequenceID, begun.data.stagingIdentity.sequenceID);
  assert.equal(host.project.sequences.some((sequence) => sequence.sequenceID === begun.data.stagingIdentity.sequenceID), true);
  assert.equal(host.project.sequences.includes(host.unrelated), true);
  assert.equal(host.project.activeSequence, host.original);

  const retried = host.call("retryAutoEditCleanup", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash
  });
  assert.equal(retried.ok, true, retried.error);
  assert.equal(retried.data.state, "rolledBack");
  assert.equal(retried.data.cleanupRetried, true);
  assert.equal(retried.data.rollback.stagingDeleted, true);
  assert.equal(host.project.sequences.some((sequence) => sequence.sequenceID === begun.data.stagingIdentity.sequenceID), false);
  assert.equal(host.project.sequences.includes(host.unrelated), true);
  assert.equal(host.project.activeSequence, host.original);
  assert.deepEqual(host.geometry(), originalBefore);
});

test("explicit rollback removes exact staging and records a deterministic manual transaction fixture", () => {
  const host = createHost();
  const request = requestFor(host);
  const begun = beginTransaction(host, request);
  assert.equal(begun.ok, true, begun.error);
  const inspected = host.call("inspectAutoEditTransaction", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash
  });
  assert.equal(inspected.ok, true, inspected.error);
  const rolledBack = host.call("rollbackAutoEditTransaction", {
    transactionId: begun.data.transactionId,
    transactionHash: begun.data.transactionHash
  });
  assert.equal(rolledBack.ok, true, rolledBack.error);
  assert.equal(rolledBack.data.rollback.stagingDeleted, true);

  const fixture = {
    schemaVersion: 1,
    scenario: "Todo5 deterministic staged host transaction",
    protocol: [
      "authorizeAutoEditTransaction",
      "beginAutoEditTransaction",
      "applyAutoEditBatch",
      "inspectAutoEditTransaction",
      "finalizeAutoEditTransaction",
      "rollbackAutoEditTransaction",
      "retryAutoEditCleanup"
    ],
    stateTransitions: rolledBack.data.stateTransitions.map((entry) => entry.state),
    originalIdentity: {
      sequenceKey: rolledBack.data.originalIdentity.sequenceKey,
      sequenceName: rolledBack.data.originalIdentity.sequenceName
    },
    stagingIdentity: {
      distinctFromOriginal: rolledBack.data.stagingIdentity.sequenceKey !== rolledBack.data.originalIdentity.sequenceKey,
      workNamePrefix: /^TF Auto Edit Work /.test(rolledBack.data.stagingIdentity.sequenceName)
    },
    cleanupReceipt: {
      attempted: rolledBack.data.rollback.attempted,
      ok: rolledBack.data.rollback.ok,
      stagingDeleted: rolledBack.data.rollback.stagingDeleted,
      originalReopened: rolledBack.data.rollback.originalReopened,
      originalUnchanged: rolledBack.data.originalUnchanged,
      nextAction: rolledBack.data.nextAction
    },
    realPremiere: {
      exercised: false,
      boundary: "Premiere Pro is not available in this deterministic Node VM fixture."
    }
  };
  assert.deepEqual(fixture.stateTransitions, ["preflight", "staging", "ready", "rollingBack", "rolledBack"]);
  const output = process.env.AUTO_EDIT_TRANSACTION_FIXTURE_OUT;
  if (output) fs.writeFileSync(output, JSON.stringify(fixture, null, 2) + "\n", "utf8");
});
