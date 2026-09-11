(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentSubtitleTimelineImport = api;
  if (typeof module === "object" && module.exports) module.exports = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function assertSequence(context, selection) {
    var sequence = context && context.activeSequence;
    if (!selection.sequenceKey || !selection.sequenceID || !sequence ||
        "id:" + String(sequence.sequenceID) !== selection.sequenceKey || String(sequence.sequenceID) !== String(selection.sequenceID)) {
      throw new Error("활성 시퀀스가 변경되었습니다. 작업 시퀀스를 다시 연결한 뒤 가져오세요.");
    }
  }

  async function load(deps, selection) {
    var context = await deps.getContext();
    assertSequence(context, selection);
    var projectPath = String(context.projectPath || "").trim();
    if (!projectPath || !deps.path.isAbsolute(projectPath)) {
      throw new Error("먼저 Premiere 프로젝트를 저장해 주세요. 저장 후 타임라인 캡션을 다시 가져오세요.");
    }
    var workRoot = deps.path.join(deps.path.dirname(projectPath), ".tf-agent", "subtitles");
    deps.fs.mkdirSync(workRoot, { recursive: true });
    var runDir = deps.fs.mkdtempSync(deps.path.join(workRoot, "run-"));
    var outputPath = deps.path.join(runDir, "timeline-caption-snapshot.prproj");
    if (deps.fs.existsSync(outputPath)) {
      throw new Error("임시 캡션 사본이 이미 있습니다. 다시 가져오세요.");
    }
    try {
      var snapshot = await deps.exportSnapshot({ sequenceKey: selection.sequenceKey, outputPath: outputPath });
      if (!snapshot || snapshot.sequenceKey !== selection.sequenceKey ||
          String(snapshot.sequenceID) !== String(selection.sequenceID) ||
          snapshot.projectPath !== context.projectPath ||
          deps.path.resolve(snapshot.snapshotPath || "") !== deps.path.resolve(outputPath)) {
        throw new Error("캡션 사본의 프로젝트 또는 시퀀스가 일치하지 않습니다.");
      }
      var xml = deps.zlib.gunzipSync(deps.fs.readFileSync(outputPath)).toString("utf8");
      var extracted = deps.extractCaptions(xml, snapshot);
      var current = await deps.getContext();
      assertSequence(current, selection);
      if (current.projectPath !== context.projectPath) {
        throw new Error("가져오는 중 프로젝트가 변경되었습니다. 새 시퀀스에서 다시 가져오세요.");
      }
      extracted.tracks.forEach(function (track) {
        track.fingerprint = JSON.stringify(track.captions.map(function (entry) {
          return [entry.start, entry.end, entry.text];
        }));
      });
      return {
        context: current,
        runDir: runDir,
        data: Object.assign({}, snapshot, extracted, { kind: "project-snapshot", loadedAt: new Date().toISOString() })
      };
    } finally {
      if (deps.fs.existsSync(outputPath)) deps.fs.unlinkSync(outputPath);
    }
  }

  return { load: load };
}));
