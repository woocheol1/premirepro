(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TFAgentSilenceCaptionSource = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function create(deps) {
    var version = 0;
    var fresh = null;
    var pending = null;
    var failure = null;

    function key(source) {
      return String(source && (source.sequenceKey || (source.sequenceID ? "id:" + source.sequenceID : "")) || "");
    }
    function sameSelection(a, b) {
      return !!key(a) && key(a) === key(b) && String(a.sequenceID || "") === String(b.sequenceID || "");
    }
    function matches(source, selection) {
      return !!key(selection) && key(source) === key(selection) &&
        !(source.sequenceID && selection.sequenceID && String(source.sequenceID) !== String(selection.sequenceID));
    }
    function current(request) {
      return request.version === version && request.preview === deps.getPreview() &&
        sameSelection(request.selection, deps.getSelection()) && deps.isActive() && !deps.isBusy();
    }
    function belongs(request, selection, preview) {
      return request && request.preview === preview && sameSelection(request.selection, selection);
    }
    function empty(message) {
      return { hasSubtitles: false, previous: null, next: null, message: message };
    }
    function timelineResult(data, selection) {
      if (!data || !matches(data, selection)) return null;
      var captions = Array.isArray(data.captions) ? data.captions : [].concat.apply([], (data.tracks || []).map(function (track) { return track.captions || []; }));
      return captions.length ? { processedEntries: captions, target: { timelineStart: 0 } } : null;
    }
    function forRange(range) {
      var selection = deps.getSelection();
      var preview = deps.getPreview();
      if (belongs(pending, selection, preview)) return empty("타임라인 캡션을 가져오는 중입니다.");
      if (belongs(failure, selection, preview)) return empty(failure.message);
      var data = belongs(fresh, selection, preview) ? fresh.data : deps.getTimelineData();
      var result = timelineResult(data, selection);
      var generated = deps.getGeneratedResult();
      if (!result && generated && matches(generated.target || generated, selection)) result = generated;
      var context = deps.contextForRange(result, range);
      if (!context.hasSubtitles) context.message = "현재 시퀀스에서 가져온 자막이 없습니다.";
      else if (!context.previous && !context.next) context.message = "이 구간 근처에 자막이 없습니다.";
      return context;
    }
    function refresh() {
      var selection = deps.getSelection();
      var preview = deps.getPreview();
      if (!preview || !key(selection) || !deps.isActive() || deps.isBusy()) return Promise.resolve(null);
      if (belongs(pending, selection, preview) && pending.version === version) return pending.promise;
      var request = { selection: { sequenceKey: key(selection), sequenceID: selection.sequenceID }, preview: preview, version: ++version };
      fresh = null;
      failure = null;
      pending = request;
      // Store the request before calling the host so synchronous UI callbacks also see loading state.
      request.promise = (async function () {
        try {
          var snapshot = await deps.readSnapshot(request.selection);
          if (!current(request)) return null;
          if (!snapshot || !snapshot.data || !matches(snapshot.data, request.selection)) throw new Error("시퀀스가 변경되었습니다.");
          fresh = { selection: request.selection, preview: request.preview, data: snapshot.data };
          return snapshot.data;
        } catch (error) {
          if (current(request)) failure = { selection: request.selection, preview: request.preview, message: "타임라인 캡션 가져오기 실패: " + String(error && error.message || error) };
          return null;
        } finally {
          if (pending === request) pending = null;
          if (current(request)) deps.render();
        }
      }());
      deps.render();
      return request.promise;
    }
    function invalidate() {
      version += 1;
      fresh = null;
      pending = null;
      failure = null;
    }
    return { refresh: refresh, forRange: forRange, invalidate: invalidate };
  }
  return { create: create };
}));
