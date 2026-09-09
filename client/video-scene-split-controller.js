(function (root, factory) {
  "use strict";
  var api = factory(root.TFAgentVideoSceneSplitModel, root.TFAgentVideoSceneSplitView);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TFAgentVideoSceneSplitController = api;
})(typeof window !== "undefined" ? window : globalThis, function (defaultSplitModel, defaultViewApi) {
  "use strict";

  function create(options) {
    var deps = options || {};
    var model = deps.model;
    var runtime = deps.runtime;
    var splitModel = deps.splitModel || defaultSplitModel;
    var viewApi = deps.viewApi || defaultViewApi;
    var view = deps.document && viewApi ? viewApi.create({ document: deps.document, model: model, fileUrl: deps.fileUrl }) : null;
    var busy = false;
    var token = null;
    var state = {
      sources: [], segments: [], activeSourceId: "", activeSegmentId: "", checked: {}, cardSize: 220,
      status: "영상을 추가하세요.", error: "",
      progress: { phase: "idle", current: 0, total: 0, percent: 0, label: "" }
    };

    function visibleSegments() { return splitModel.visibleSegments(state); }
    function render() { if (view) view.render(state, busy); }
    function sourceById(id) { return state.sources.find(function (source) { return source.id === id; }) || null; }
    function setProgress(phase, current, total, percent, label) {
      state.progress = {
        phase: phase,
        current: Math.max(0, Number(current || 0)),
        total: Math.max(0, Number(total || 0)),
        percent: Math.max(0, Math.min(100, Math.round(Number(percent || 0)))),
        label: String(label || "")
      };
    }

    async function addSources(candidates) {
      var existing = {};
      var fresh;
      var outcomes;
      if (busy) return [];
      state.sources.forEach(function (source) { existing[source.pathKey] = true; });
      fresh = model.normalizeSources(candidates || []).filter(function (source) { return !existing[source.pathKey]; });
      if (!fresh.length) return [];
      state.sources = state.sources.concat(fresh);
      if (!state.activeSourceId) state.activeSourceId = fresh[0].id;
      busy = true;
      token = runtime.createCancelToken();
      state.error = "";
      state.status = String(fresh.length) + "개 원본을 순서대로 준비합니다.";
      setProgress("preparing", 0, fresh.length, 0, "원본 준비 · 0 / " + String(fresh.length));
      render();
      outcomes = await runtime.runPool(fresh, 1, async function (source, index) {
        source.state = "preparing";
        state.status = String(index + 1) + " / " + String(fresh.length) + " · " + source.name + " 준비 중";
        setProgress("preparing", index + 1, fresh.length, ((index + 0.1) / fresh.length) * 100, "원본 준비 · " + String(index + 1) + " / " + String(fresh.length));
        render();
        source.metadata = await runtime.probeSource(source, token);
        setProgress("preparing", index + 1, fresh.length, ((index + 0.55) / fresh.length) * 100, source.name + " · 정보 확인 완료");
        render();
        source.posterPath = await runtime.ensureSourcePoster(source, source.metadata, token);
        source.state = "ready";
        setProgress("preparing", index + 1, fresh.length, ((index + 1) / fresh.length) * 100, "원본 준비 · " + String(index + 1) + " / " + String(fresh.length));
        return source;
      }, token, function (outcome, index) {
        if (outcome.status === "rejected") {
          outcome.item.state = "error";
          outcome.item.error = outcome.reason && outcome.reason.message || String(outcome.reason);
        }
        setProgress("preparing", index + 1, fresh.length, ((index + 1) / fresh.length) * 100, "원본 준비 · " + String(index + 1) + " / " + String(fresh.length));
        render();
      });
      busy = false;
      state.status = String(outcomes.filter(function (outcome) { return outcome.status === "fulfilled"; }).length) + "개 원본 준비 완료";
      setProgress("ready", fresh.length, fresh.length, 100, "원본 준비 완료 · " + String(fresh.length) + " / " + String(fresh.length));
      render();
      return fresh;
    }

    function addSource(candidate) {
      return addSources([candidate]).then(function (sources) { return sources[0] || null; });
    }

    async function detect() {
      var targets;
      var outcomes;
      if (busy) return [];
      targets = state.sources.filter(function (source) { return !!source.metadata; });
      if (!targets.length) return [];
      busy = true;
      try { await (deps.licenseGuard || deps.window.TFAgentLicenseFeatureGuard).authorize(); }
      catch (error) {
        busy = false;
        state.error = error.message || String(error);
        render();
        return [];
      }
      token = runtime.createCancelToken();
      state.error = "";
      state.status = String(targets.length) + "개 원본을 순차 분석합니다.";
      setProgress("detecting", 0, targets.length, 0, "장면 분석 · 0 / " + String(targets.length));
      render();
      outcomes = await runtime.runPool(targets, 1, async function (source, index) {
        var segments;
        var thumbnails;
        source.state = "detecting";
        state.status = String(index + 1) + " / " + String(targets.length) + " · " + source.name + " 장면 탐지 중";
        setProgress("detecting", index + 1, targets.length, ((index + 0.1) / targets.length) * 100, "장면 탐지 · " + String(index + 1) + " / " + String(targets.length));
        render();
        segments = await runtime.detectSceneSegments(source, source.metadata, token);
        source.state = "thumbnails";
        state.status = source.name + " · " + String(segments.length) + "개 카드 생성 중";
        setProgress("thumbnails", index + 1, targets.length, ((index + 0.7) / targets.length) * 100, source.name + " · " + String(segments.length) + "개 카드 생성");
        render();
        thumbnails = typeof runtime.ensureSceneThumbnails === "function" ? await runtime.ensureSceneThumbnails(source, segments, token) : [];
        state.segments = splitModel.replaceSourceSegments(state.segments, source.id, splitModel.decorateSegments(source, segments, thumbnails));
        source.sceneCount = segments.length;
        source.state = "complete";
        setProgress("detecting", index + 1, targets.length, ((index + 1) / targets.length) * 100, "장면 분석 · " + String(index + 1) + " / " + String(targets.length));
        return source;
      }, token, function (outcome, index) {
        if (outcome.status === "rejected") {
          outcome.item.state = "error";
          outcome.item.error = outcome.reason && outcome.reason.message || String(outcome.reason);
        }
        setProgress("detecting", index + 1, targets.length, ((index + 1) / targets.length) * 100, "장면 분석 · " + String(index + 1) + " / " + String(targets.length));
        render();
      });
      busy = false;
      state.status = String(outcomes.filter(function (outcome) { return outcome.status === "fulfilled"; }).length) + "개 원본 분석 완료";
      setProgress("complete", targets.length, targets.length, 100, "분석 완료 · " + String(targets.length) + " / " + String(targets.length));
      render();
      return state.segments;
    }

    function selectSource(id) {
      if (!sourceById(id)) return false;
      state.activeSourceId = id;
      state.activeSegmentId = "";
      render();
      return true;
    }

    function selectSegment(id, play) {
      var segment = visibleSegments().find(function (item) { return item.id === id; });
      if (!segment) return false;
      state.activeSegmentId = id;
      render();
      if (play !== false && view) view.startPlayback(segment);
      return true;
    }

    function setChecked(id, value) {
      state.checked[id] = !!value;
      if (view) view.updateControls(state, busy);
    }

    function setCardSize(value) {
      state.cardSize = splitModel.normalizeCardSize(value);
      if (view) view.setCardSize(state.cardSize);
      return state.cardSize;
    }

    function setMode(mode) { if (view) view.setMode(mode === "split"); }

    async function applySegments(segments) {
      var source;
      var response;
      if (!segments.length || busy || typeof deps.hostCall !== "function") return null;
      source = sourceById(segments[0].sourceId);
      if (!source) return null;
      busy = true;
      state.error = "";
      state.status = "Premiere 타임라인에 장면을 추가하는 중입니다.";
      render();
      try {
        response = await deps.hostCall("insertSceneSplitSegments", {
          path: source.path,
          segments: segments,
          preferEmptyVideoTrack: true,
          preferEmptyAudioTrack: true,
          requireEmptyTimelineTrack: true,
          allowCreateVideoTrack: true,
          allowMoveToNextTimelineGap: true
        });
        if (!response || !response.ok) throw new Error(response && response.error || "Premiere 장면 추가에 실패했습니다.");
        state.status = String(response.data.applied || 0) + "개 장면을 타임라인에 추가했습니다.";
        if (response.data.failed) state.error = response.data.errors[0].error;
      } catch (error) {
        state.error = error.message || String(error);
      }
      busy = false;
      render();
      return response;
    }

    function apply(scope) { return applySegments(splitModel.chosenSegments(state, scope)); }
    function applyScene(id) { return applySegments(visibleSegments().filter(function (segment) { return segment.id === id; })); }

    function init() {
      if (!view) return;
      view.bind({
        addSources: addSources, detect: detect, selectSource: selectSource, selectSegment: selectSegment,
        setChecked: setChecked, setCardSize: setCardSize, setMode: setMode, apply: apply, applyScene: applyScene
      });
      state.cardSize = view.loadCardSize();
      render();
    }

    function hydrateForQa(nextState) {
      Object.keys(nextState || {}).forEach(function (key) { state[key] = nextState[key]; });
      state.cardSize = splitModel.normalizeCardSize(state.cardSize);
      if (!state.activeSourceId && state.sources[0]) state.activeSourceId = state.sources[0].id;
      render();
      return state;
    }

    return {
      init: init, addSource: addSource, addSources: addSources, detect: detect, selectSource: selectSource,
      selectSegment: selectSegment, setChecked: setChecked, setCardSize: setCardSize, setMode: setMode,
      apply: apply, applyScene: applyScene, hydrateForQa: hydrateForQa, getVisibleSegments: visibleSegments,
      getState: function () { return state; }
    };
  }

  return { create: create };
});
