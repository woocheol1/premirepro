const test = require("node:test");
const assert = require("node:assert/strict");

function loadModel() {
  return require("../client/video-analysis-model.js");
}

test("normalizeSources deduplicates Windows paths and preserves media identity", () => {
  // Given
  const model = loadModel();
  const candidates = [
    { path: "C:\\Media\\A.MOV", name: "A.MOV", size: 128, modifiedAt: 42 },
    { path: "c:/media/a.mov", name: "copy.mov", size: 128, modifiedAt: 42 },
    { path: "C:\\Media\\notes.txt", size: 8, modifiedAt: 43 }
  ];

  // When
  const sources = model.normalizeSources(candidates);

  // Then
  assert.equal(sources.length, 1);
  assert.equal(sources[0].name, "A.MOV");
  assert.equal(sources[0].extension, "mov");
  assert.equal(sources[0].state, "validating");
  assert.equal(sources[0].selectedForAnalysis, true);
  assert.match(sources[0].id, /^video-/);
  assert.equal(sources[0].fingerprintInput, "c:/media/a.mov|128|42");
});

test("sortSources keeps a stable queue order and supports name, duration, and state sorting", () => {
  // Given
  const model = loadModel();
  const sources = [
    { id: "c", name: "Charlie.mov", queueOrder: 2, state: "ready", metadata: { durationSeconds: 12 } },
    { id: "a", name: "Alpha.mov", queueOrder: 0, state: "complete", metadata: { durationSeconds: 30 } },
    { id: "b", name: "Bravo.mov", queueOrder: 1, state: "analyzing", metadata: { durationSeconds: 6 } }
  ];

  // When / Then
  assert.deepEqual(model.sortSources(sources, "added").map((source) => source.id), ["a", "b", "c"]);
  assert.deepEqual(model.sortSources(sources, "name").map((source) => source.id), ["a", "b", "c"]);
  assert.deepEqual(model.sortSources(sources, "duration").map((source) => source.id), ["b", "c", "a"]);
  assert.deepEqual(model.sortSources(sources, "state").map((source) => source.id), ["b", "c", "a"]);
  assert.deepEqual(sources.map((source) => source.id), ["c", "a", "b"]);
});

test("createFramePlan is bounded and includes both ends of the video", () => {
  // Given
  const model = loadModel();

  // When
  const frames = model.createFramePlan(240, 48);

  // Then
  assert.ok(frames.length >= 6);
  assert.ok(frames.length <= 48);
  assert.equal(frames[0].timeSeconds, 0);
  assert.equal(frames.at(-1).timeSeconds, 240);
  assert.ok(frames.every((frame, index) => frame.index === index));
});

test("partitionFrames keeps Codex image attachments at twelve or fewer", () => {
  // Given
  const model = loadModel();
  const frames = model.createFramePlan(600, 48);

  // When
  const chunks = model.partitionFrames(frames, 12);

  // Then
  assert.ok(chunks.length >= 1);
  assert.ok(chunks.every((chunk) => chunk.frames.length <= 12));
  assert.deepEqual(chunks.flatMap((chunk) => chunk.frames), frames);
  assert.equal(chunks[0].startSeconds, frames[0].timeSeconds);
  assert.equal(chunks.at(-1).endSeconds, frames.at(-1).timeSeconds);
});

test("partitionFrames covers the full sampled timeline without gaps or zero-length chunks", () => {
  // Given
  const model = loadModel();
  const durations = [140, 600];

  // When / Then
  durations.forEach((duration) => {
    const chunks = model.partitionFrames(model.createFramePlan(duration, 48), 12);
    assert.equal(chunks[0].startSeconds, 0);
    assert.equal(chunks.at(-1).endSeconds, duration);
    assert.ok(chunks.every((chunk) => chunk.endSeconds > chunk.startSeconds));
    chunks.slice(1).forEach((chunk, index) => {
      assert.equal(chunk.startSeconds, chunks[index].endSeconds);
    });
  });
});

test("normalizeScenes clamps source output and rejects reversed intervals", () => {
  // Given
  const model = loadModel();
  const rawScenes = [
    {
      id: "outside",
      startSeconds: -3,
      endSeconds: 7,
      title: "시장 입구",
      description: "입구를 걷는 장면",
      tags: ["시장", "시장", " 야간 "],
      confidence: 2,
      sourceChunkIds: ["chunk-0"]
    },
    { id: "reverse", startSeconds: 60, endSeconds: 50, title: "역전" },
    { id: "late", startSeconds: 50, endSeconds: 70, title: "마무리", confidence: -1 }
  ];

  // When
  const scenes = model.normalizeScenes(rawScenes, 55);

  // Then
  assert.deepEqual(scenes.map((scene) => [scene.startSeconds, scene.endSeconds, scene.confidence]), [
    [0, 7, 1],
    [50, 55, 0]
  ]);
  assert.deepEqual(scenes[0].tags, ["시장", "야간"]);
  assert.equal(scenes[0].description, "입구를 걷는 장면");
  assert.deepEqual(scenes[0].sourceChunkIds, ["chunk-0"]);
});

test("mergeChunkResults joins overlapping scenes with the same semantic title", () => {
  // Given
  const model = loadModel();
  const chunkResults = [
    {
      summary: "입구와 음식",
      tags: ["시장", "음식"],
      scenes: [
        { startSeconds: 0, endSeconds: 12, title: "시장 입구", description: "입장", confidence: 0.8 },
        { startSeconds: 12, endSeconds: 24, title: "길거리 음식", description: "주문", confidence: 0.9 }
      ]
    },
    {
      summary: "음식과 인터뷰",
      tags: ["음식", "인터뷰"],
      scenes: [
        { startSeconds: 23.4, endSeconds: 32, title: "길거리 음식", description: "시식", confidence: 0.95 },
        { startSeconds: 33, endSeconds: 45, title: "상인 인터뷰", description: "대화", confidence: 0.7 }
      ]
    }
  ];

  // When
  const merged = model.mergeChunkResults(chunkResults, 45);

  // Then
  assert.equal(merged.scenes.length, 3);
  assert.deepEqual(
    [merged.scenes[1].startSeconds, merged.scenes[1].endSeconds, merged.scenes[1].confidence],
    [12, 32, 0.95]
  );
  assert.deepEqual(merged.tags, ["시장", "음식", "인터뷰"]);
  assert.match(merged.summary, /입구와 음식/);
});

test("roundRobinChunkTasks interleaves sources without changing chunk order", () => {
  // Given
  const model = loadModel();
  const sources = [
    { sourceId: "a", chunks: [{ id: "a1" }, { id: "a2" }, { id: "a3" }] },
    { sourceId: "b", chunks: [{ id: "b1" }, { id: "b2" }] },
    { sourceId: "c", chunks: [{ id: "c1" }] }
  ];

  // When
  const tasks = model.roundRobinChunkTasks(sources);

  // Then
  assert.deepEqual(tasks.map((task) => task.chunk.id), ["a1", "b1", "c1", "a2", "b2", "a3"]);
});

test("timelinePercent and formatTimecode stay bounded and deterministic", () => {
  // Given
  const model = loadModel();

  // When / Then
  assert.equal(model.timelinePercent(-10, 100), 0);
  assert.equal(model.timelinePercent(25, 100), 25);
  assert.equal(model.timelinePercent(120, 100), 100);
  assert.equal(model.timelinePercent(20, 0), 0);
  assert.equal(model.formatTimecode(84.5), "01:24.50");
  assert.equal(model.formatTimecode(0), "00:00.00");
});

test("createSceneSegments snaps sorted cut points to unique source frames", () => {
  // Given
  const model = loadModel();
  const cuts = [2.02, 1.01, 1.011, -4, 8];

  // When
  const segments = model.createSceneSegments(cuts, 3, 30);

  // Then
  assert.deepEqual(segments.map((segment) => [segment.startFrame, segment.endFrame]), [
    [0, 30],
    [30, 61],
    [61, 90]
  ]);
  assert.deepEqual(segments.map((segment) => [segment.startSeconds, segment.endSeconds]), [
    [0, 1],
    [1, 2.033],
    [2.033, 3]
  ]);
});

test("createSceneSegments returns one whole-video segment when no cuts are detected", () => {
  // Given
  const model = loadModel();

  // When
  const segments = model.createSceneSegments([], 4.2, 25);

  // Then
  assert.equal(segments.length, 1);
  assert.equal(segments[0].startSeconds, 0);
  assert.equal(segments[0].endSeconds, 4.2);
});

test("alignScenesToSegments snaps nearby semantic boundaries without splitting titles", () => {
  // Given
  const model = loadModel();
  const segments = model.createSceneSegments([2, 4], 6, 30);
  const semanticScenes = [
    { startSeconds: 0, endSeconds: 2.4, title: "입구", description: "문을 연다", tags: ["문"], confidence: 0.9 },
    { startSeconds: 2.4, endSeconds: 6, title: "시장", description: "거리를 걷는다", tags: ["거리"], confidence: 0.8 }
  ];

  // When
  const aligned = model.alignScenesToSegments(semanticScenes, segments, 6);

  // Then
  assert.deepEqual(aligned.map((scene) => [scene.startSeconds, scene.endSeconds, scene.title]), [
    [0, 2, "입구"],
    [2, 6, "시장"]
  ]);
});

test("alignScenesToSegments does not duplicate one semantic scene across unrelated visual cuts", () => {
  // Given
  const model = loadModel();
  const segments = model.createSceneSegments([2, 4, 8], 10, 30);
  const semanticScenes = [
    { startSeconds: 0, endSeconds: 6, title: "설명 화면", description: "설명을 진행한다", tags: ["설명"], confidence: 0.9 },
    { startSeconds: 6, endSeconds: 10, title: "결과 화면", description: "결과를 확인한다", tags: ["결과"], confidence: 0.9 }
  ];

  // When
  const aligned = model.alignScenesToSegments(semanticScenes, segments, 10);

  // Then
  assert.deepEqual(aligned.map((scene) => [scene.startSeconds, scene.endSeconds, scene.title]), [
    [0, 6, "설명 화면"],
    [6, 10, "결과 화면"]
  ]);
});

test("timelineSecondsFromPointer maps click and drag positions into bounded source time", () => {
  // Given
  const model = loadModel();

  // When / Then
  assert.equal(model.timelineSecondsFromPointer(250, 100, 600, 120), 30);
  assert.equal(model.timelineSecondsFromPointer(-50, 100, 600, 120), 0);
  assert.equal(model.timelineSecondsFromPointer(900, 100, 600, 120), 120);
  assert.equal(model.timelineSecondsFromPointer(250, 100, 0, 120), 0);
});
