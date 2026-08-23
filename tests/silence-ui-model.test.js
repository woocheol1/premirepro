const test = require("node:test");
const assert = require("node:assert/strict");

const silenceUi = require("../client/silence-ui-model.js");

test("uses requested silence removal defaults", () => {
  assert.equal(silenceUi.DEFAULTS.silenceDb, -30);
  assert.equal(silenceUi.DEFAULTS.minSilence, 0.3, "default silence removal must require a 300 ms pause");
  assert.equal(silenceUi.DEFAULTS.silencePadding, 0.08, "default edge padding must keep 80 ms of audible context");
});

test("summarizes keep and remove counts from silence range check state", () => {
  const summary = silenceUi.summarizeRanges([
    { id: "r1", checked: false, timelineStart: 10, timelineEnd: 11.25 },
    { id: "r2", checked: true, timelineStart: 20, timelineEnd: 22 },
    { id: "r3", checked: false, timelineStart: 30, timelineEnd: 33.5 }
  ]);

  assert.deepEqual(summary, {
    detectedCount: 3,
    keepCount: 1,
    removeCount: 2,
    removeDuration: 4.75
  });
});

test("groups silence ranges by target clip for review list rendering", () => {
  const groups = silenceUi.groupRangesByTarget([
    { id: "r1", targetIds: ["t1"], sourceClips: ["Main"], checked: false, timelineStart: 10, timelineEnd: 11 },
    { id: "r2", targetIds: ["t2"], sourceClips: ["Mic"], checked: true, timelineStart: 20, timelineEnd: 21 },
    { id: "r3", targetIds: ["t1", "t2"], sourceClips: ["Main", "Mic"], checked: false, timelineStart: 30, timelineEnd: 31.5 }
  ], [
    { id: "t1", clipName: "Main", fileName: "main.wav" },
    { id: "t2", clipName: "Mic", fileName: "mic.wav" }
  ]);

  assert.equal(groups.length, 2);
  assert.equal(groups[0].target.id, "t1");
  assert.deepEqual(groups[0].ranges.map((range) => range.id), ["r1", "r3"]);
  assert.equal(groups[0].summary.detectedCount, 2);
  assert.equal(groups[0].summary.keepCount, 0);
  assert.equal(groups[0].summary.removeCount, 2);
  assert.equal(groups[1].target.id, "t2");
  assert.deepEqual(groups[1].ranges.map((range) => range.id), ["r2", "r3"]);
  assert.equal(groups[1].summary.detectedCount, 2);
  assert.equal(groups[1].summary.keepCount, 1);
  assert.equal(groups[1].summary.removeCount, 1);
});

test("groups split audio target fragments into one scannable source row", () => {
  const grouped = silenceUi.groupSilenceTargetsBySource([
    {
      id: "a0-c1-s10000-e15000",
      clipName: "Narration",
      fileName: "narration.wav",
      audioTrackIndex: 0,
      timelineStart: 10,
      timelineEnd: 15,
      sourceIn: 0,
      sourceOut: 5,
      duration: 5,
      selected: true
    },
    {
      id: "a0-c2-s15000-e22000",
      clipName: "Narration",
      fileName: "narration.wav",
      audioTrackIndex: 0,
      timelineStart: 15,
      timelineEnd: 22,
      sourceIn: 8,
      sourceOut: 15,
      duration: 7
    },
    {
      id: "a0-c3-s30000-e36000",
      clipName: "Room Tone",
      fileName: "room-tone.wav",
      audioTrackIndex: 0,
      timelineStart: 30,
      timelineEnd: 36,
      sourceIn: 0,
      sourceOut: 6,
      duration: 6
    }
  ]);

  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].id, "a0-c1-s10000-e15000");
  assert.equal(grouped[0].splitCount, 2);
  assert.equal(grouped[0].splitClip, true);
  assert.equal(grouped[0].scanDisabledReason, "");
  assert.equal(grouped[0].scanDisabledMessage, "");
  assert.equal(grouped[0].timelineStart, 10);
  assert.equal(grouped[0].timelineEnd, 22);
  assert.equal(grouped[0].duration, 12);
  assert.equal(grouped[0].selected, true);
  assert.deepEqual(grouped[0].parts.map((part) => part.id), ["a0-c1-s10000-e15000", "a0-c2-s15000-e22000"]);
  assert.equal(grouped[1].splitCount, 1);
  assert.equal(grouped[1].scanDisabledReason, "");
});

test("regrouping reviewed silence targets preserves every concrete clip identity without nesting groups", () => {
  const targets = [{
    id: "a0-c1-s11250-e15267",
    sequenceKey: "id:sequence-1",
    sourceProjectItemNodeId: "project-item-1",
    clipName: "Interview",
    audioTrackIndex: 0,
    timelineStart: 11.25,
    timelineEnd: 15.2667,
    sourceIn: 11.25,
    sourceOut: 15.2667
  }, {
    id: "a0-c2-s15267-e29500",
    sequenceKey: "id:sequence-1",
    sourceProjectItemNodeId: "project-item-1",
    clipName: "Interview",
    audioTrackIndex: 0,
    timelineStart: 15.2667,
    timelineEnd: 29.5,
    sourceIn: 15.2667,
    sourceOut: 29.5
  }];

  const regrouped = silenceUi.groupSilenceTargetsBySource(
    silenceUi.groupSilenceTargetsBySource(targets)
  );

  assert.equal(regrouped.length, 1);
  assert.deepEqual(regrouped[0].targetIds, targets.map((target) => target.id));
  assert.deepEqual(regrouped[0].parts.map((part) => part.id), targets.map((target) => target.id));
  assert.equal(regrouped[0].parts.some((part) => Array.isArray(part.parts)), false);
});

test("groups renamed split fragments by their original project item identity", () => {
  const grouped = silenceUi.groupSilenceTargetsBySource([
    {
      id: "a0-c1",
      sourceProjectItemNodeId: "project-item-77",
      clipName: "Narration opening",
      fileName: "Narration opening",
      audioTrackIndex: 0,
      timelineStart: 1,
      timelineEnd: 4,
      sourceIn: 0,
      sourceOut: 3
    },
    {
      id: "a0-c2",
      sourceProjectItemNodeId: "project-item-77",
      clipName: "Narration ending",
      fileName: "Narration ending",
      audioTrackIndex: 0,
      timelineStart: 8,
      timelineEnd: 11,
      sourceIn: 5,
      sourceOut: 8
    }
  ]);

  assert.equal(grouped.length, 1, "split fragments from one project item must appear as one original clip");
  assert.deepEqual(grouped[0].targetIds, ["a0-c1", "a0-c2"]);
  assert.equal(grouped[0].splitCount, 2);
});

test("silence target revision changes only when the timeline target snapshot changes", () => {
  const first = [
    { id: "a0-c1", sourceProjectItemNodeId: "source-1", timelineStart: 0, timelineEnd: 3, sourceIn: 0, sourceOut: 3 },
    { id: "a0-c2", sourceProjectItemNodeId: "source-1", timelineStart: 5, timelineEnd: 8, sourceIn: 4, sourceOut: 7 }
  ];
  const reordered = [first[1], first[0]];
  const added = first.concat([
    { id: "a0-c3", sourceProjectItemNodeId: "source-2", timelineStart: 9, timelineEnd: 12, sourceIn: 0, sourceOut: 3 }
  ]);

  assert.equal(silenceUi.silenceTargetRevision(first, "sequence-1"), silenceUi.silenceTargetRevision(reordered, "sequence-1"));
  assert.notEqual(silenceUi.silenceTargetRevision(first, "sequence-1"), silenceUi.silenceTargetRevision(added, "sequence-1"));
  assert.notEqual(silenceUi.silenceTargetRevision(first, "sequence-1"), silenceUi.silenceTargetRevision(first, "sequence-2"));
});

test("range grouping matches target ids inside a grouped split source row", () => {
  const targets = silenceUi.groupSilenceTargetsBySource([
    { id: "p1", clipName: "Voice", fileName: "voice.wav", audioTrackIndex: 0, timelineStart: 1, timelineEnd: 3, sourceIn: 0, sourceOut: 2 },
    { id: "p2", clipName: "Voice", fileName: "voice.wav", audioTrackIndex: 0, timelineStart: 5, timelineEnd: 7, sourceIn: 3, sourceOut: 5 }
  ]);
  const groups = silenceUi.groupRangesByTarget([
    { id: "r1", targetIds: ["p2"], checked: false, timelineStart: 5.2, timelineEnd: 5.8 }
  ], targets);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].target.id, "p1");
  assert.deepEqual(groups[0].ranges.map((range) => range.id), ["r1"]);
});

test("extracts silence sequence identity from grouped target payloads", () => {
  const grouped = silenceUi.groupSilenceTargetsBySource([
    {
      id: "a0-c1",
      clipName: "Voice",
      fileName: "voice.wav",
      audioTrackIndex: 0,
      timelineStart: 1,
      timelineEnd: 3,
      sequenceKey: "id:sequence-a",
      sequenceName: "Sequence A"
    },
    {
      id: "a0-c2",
      clipName: "Voice",
      fileName: "voice.wav",
      audioTrackIndex: 0,
      timelineStart: 5,
      timelineEnd: 7,
      sequenceKey: "id:sequence-a",
      sequenceName: "Sequence A"
    }
  ]);

  assert.equal(silenceUi.silenceSequenceKeyFromTargets(grouped), "id:sequence-a");
  assert.equal(silenceUi.silenceSequenceKeyFromResult({ targets: grouped }), "id:sequence-a");
  assert.equal(silenceUi.silenceTargetsMatchSequence(grouped, "id:sequence-a"), true);
  assert.equal(silenceUi.silenceTargetsMatchSequence(grouped, "id:sequence-b"), false);
});

test("keeps silence target source groups separated by sequence identity", () => {
  const grouped = silenceUi.groupSilenceTargetsBySource([
    {
      id: "old-a0",
      sequenceKey: "id:seq-old",
      clipName: "Narration",
      fileName: "voice.wav",
      mediaPath: "C:\\media\\voice.wav",
      audioTrackIndex: 0,
      timelineStart: 0,
      timelineEnd: 5,
      sourceIn: 0,
      sourceOut: 5,
      duration: 5
    },
    {
      id: "new-a0",
      sequenceKey: "id:seq-new",
      clipName: "Narration",
      fileName: "voice.wav",
      mediaPath: "C:\\media\\voice.wav",
      audioTrackIndex: 0,
      timelineStart: 10,
      timelineEnd: 15,
      sourceIn: 0,
      sourceOut: 5,
      duration: 5
    }
  ]);

  assert.equal(grouped.length, 2);
  assert.deepEqual(grouped.map((target) => target.sequenceKey), ["id:seq-old", "id:seq-new"]);
  assert.deepEqual(grouped.map((target) => target.targetIds), [["old-a0"], ["new-a0"]]);
  assert.deepEqual(grouped.map((target) => target.splitClip), [false, false]);
});

test("orders silence analysis ranges like the subtitle tab: selected, In/Out, then full sequence", () => {
  const ordered = silenceUi.orderSilenceAnalysisRanges([
    { mode: "selected" },
    { mode: "sequence" },
    { mode: "inout" }
  ]);

  assert.deepEqual(ordered.map((range) => range.mode), ["selected", "inout", "sequence"]);
});

test("crops silence analysis targets to the exact selected timeline range", () => {
  const cropped = silenceUi.silenceTargetsForRange([
    {
      id: "a0-c0",
      sequenceKey: "id:sequence-a",
      sourceProjectItemNodeId: "source-a",
      clipName: "Narration",
      fileName: "narration.wav",
      audioTrackIndex: 0,
      timelineStart: 10,
      timelineEnd: 30,
      sourceIn: 5,
      sourceOut: 25,
      duration: 20
    },
    {
      id: "a0-c1",
      sequenceKey: "id:sequence-a",
      sourceProjectItemNodeId: "source-b",
      clipName: "Outside",
      fileName: "outside.wav",
      audioTrackIndex: 0,
      timelineStart: 40,
      timelineEnd: 50,
      sourceIn: 0,
      sourceOut: 10,
      duration: 10
    }
  ], {
    id: "silence-inout",
    mode: "inout",
    timelineStart: 14,
    timelineEnd: 20
  });

  assert.equal(cropped.length, 1);
  assert.equal(cropped[0].timelineStart, 14);
  assert.equal(cropped[0].timelineEnd, 20);
  assert.equal(cropped[0].sourceIn, 9);
  assert.equal(cropped[0].sourceOut, 15);
  assert.equal(cropped[0].duration, 6);
  assert.equal(cropped[0].analysisRangeMode, "inout");
});
