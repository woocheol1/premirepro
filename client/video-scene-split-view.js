(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TFAgentVideoSceneSplitView = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var STORAGE_KEY = "premiereAgent.videoSceneCardSize";
  var CARD_BATCH_SIZE = 72;

  function create(options) {
    var doc = options.document;
    var model = options.model;
    var fileUrl = options.fileUrl;
    var handlers = {};
    var currentState = null, currentSegments = [], mountedCount = 0, gridSignature = "", observer = null;

    function element(id) { return doc.getElementById(id); }
    function append(parent, tag, className, text) {
      var node = doc.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      parent.appendChild(node);
      return node;
    }
    function sourceStatus(source) {
      if (source.state === "preparing") return "준비 중";
      if (source.state === "detecting") return "장면 탐지 중";
      if (source.state === "thumbnails") return "카드 생성 중";
      if (source.state === "complete") return String(source.sceneCount || 0) + "개 장면";
      if (source.state === "error") return "오류";
      return "분석 대기";
    }
    function visibleSegments(state) {
      return (state.segments || []).filter(function (segment) { return segment.sourceId === state.activeSourceId; });
    }

    function renderSources(state) {
      var list = element("videoSceneSplitSourceList");
      if (!list) return;
      list.textContent = "";
      (state.sources || []).forEach(function (source) {
        var button = append(list, "button", "video-scene-source-card");
        var media = append(button, "span", "video-scene-source-thumb");
        var copy = append(button, "span", "video-scene-source-copy");
        var image;
        button.type = "button";
        button.setAttribute("data-source-id", source.id);
        button.setAttribute("aria-pressed", source.id === state.activeSourceId ? "true" : "false");
        button.setAttribute("data-source-state", source.state || "validating");
        if (source.posterPath) {
          image = append(media, "img");
          image.src = fileUrl(source.posterPath);
          image.alt = "";
          image.loading = "lazy";
          image.decoding = "async";
          image.width = 80;
          image.height = 45;
        } else append(media, "span", "video-scene-source-placeholder", "VIDEO");
        append(copy, "strong", "", source.name);
        append(copy, "small", "", sourceStatus(source));
      });
      list.classList.toggle("empty", !state.sources.length);
    }

    function findActiveVideo(segmentId) {
      var cards = element("videoSceneSplitList").querySelectorAll("[data-scene-card-id]");
      var index;
      for (index = 0; index < cards.length; index += 1) {
        if (cards[index].getAttribute("data-scene-card-id") === segmentId) return cards[index].querySelector("video");
      }
      return null;
    }

    function createSceneCard(segment) {
      var card = doc.createElement("article");
      var visual = append(card, "div", "video-scene-card-visual");
      var info = append(card, "div", "video-scene-card-info");
      var checkbox = append(card, "input", "video-scene-card-check");
      var indexLabel, range, actions, action, image, play, video, replay;
      var active = currentState.activeSegmentId === segment.id;
      card.className = "video-scene-card" + (active ? " active" : "");
      card.setAttribute("data-scene-card-id", segment.id);
      checkbox.type = "checkbox";
      checkbox.checked = !!currentState.checked[segment.id];
      checkbox.setAttribute("data-scene-check", segment.id);
      checkbox.setAttribute("aria-label", segment.sourceName + " 장면 " + String(segment.sourceSceneIndex + 1) + " 선택");
      image = append(visual, "img", "video-scene-card-image");
      image.addEventListener("error", function () {
        var fallback = segment.sourcePosterPath ? fileUrl(segment.sourcePosterPath) : "";
        if (fallback && image.getAttribute("data-fallback-source") !== fallback) {
          image.setAttribute("data-fallback-source", fallback);
          image.loading = "eager";
          image.src = fallback;
        } else visual.classList.add("is-thumbnail-missing");
      });
      image.src = fileUrl(segment.thumbnailPath || segment.sourcePosterPath);
      image.alt = segment.sourceName + " 장면 " + String(segment.sourceSceneIndex + 1) + " 미리보기";
      image.loading = segment.sourceSceneIndex < 12 ? "eager" : "lazy";
      image.decoding = "async";
      image.width = 640;
      image.height = 360;
      if (active) {
        video = append(visual, "video", "video-scene-card-video");
        video.controls = true;
        video.preload = "metadata";
        video.playsInline = true;
        video.poster = fileUrl(segment.thumbnailPath);
        video.src = fileUrl(segment.sourcePath);
        video.setAttribute("aria-label", segment.sourceName + " 장면 " + String(segment.sourceSceneIndex + 1) + " 재생");
        replay = append(visual, "button", "video-scene-card-replay", "다시 재생");
        replay.type = "button";
        replay.setAttribute("data-scene-replay", segment.id);
        replay.setAttribute("aria-label", "장면 " + String(segment.sourceSceneIndex + 1) + " 처음부터 다시 재생");
      } else {
        play = append(visual, "button", "video-scene-card-play");
        play.type = "button";
        play.setAttribute("data-scene-play", segment.id);
        play.setAttribute("aria-label", "장면 " + String(segment.sourceSceneIndex + 1) + " 카드에서 재생");
      }
      indexLabel = append(info, "strong", "video-scene-card-index", "장면 " + String(segment.sourceSceneIndex + 1) + "/" + String(currentSegments.length));
      indexLabel.title = segment.sourceName + " · 장면 " + String(segment.sourceSceneIndex + 1) + "/" + String(currentSegments.length);
      range = append(info, "span", "video-scene-card-range", model.formatTimecode(segment.startSeconds) + " → " + model.formatTimecode(segment.endSeconds));
      range.title = model.formatTimecode(segment.startSeconds) + " → " + model.formatTimecode(segment.endSeconds);
      actions = append(info, "div", "video-scene-card-actions");
      action = append(actions, "button", "primary-action", "타임라인 추가");
      action.type = "button";
      action.setAttribute("data-scene-add", segment.id);
      action.setAttribute("aria-label", segment.sourceName + " 장면 " + String(segment.sourceSceneIndex + 1) + " 타임라인에 추가");
      return card;
    }

    function mountNextBatch(batchSize) {
      var grid = element("videoSceneSplitList"), fragment = doc.createDocumentFragment();
      var end = Math.min(currentSegments.length, mountedCount + Number(batchSize || CARD_BATCH_SIZE)), sentinel = element("videoSceneSplitLoadMore"), index;
      if (sentinel) sentinel.remove();
      for (index = mountedCount; index < end; index += 1) fragment.appendChild(createSceneCard(currentSegments[index]));
      grid.appendChild(fragment);
      mountedCount = end;
      if (mountedCount < currentSegments.length) {
        sentinel = append(grid, "button", "video-scene-split-load-more", "다음 장면 보기");
        sentinel.id = "videoSceneSplitLoadMore";
        sentinel.type = "button";
        if (observer) observer.observe(sentinel);
      }
    }

    function renderCards(state) {
      var grid = element("videoSceneSplitList"), signature, activeIndex, empty, activeSource = state.sources.find(function (source) { return source.id === state.activeSourceId; });
      currentSegments = visibleSegments(state); activeIndex = currentSegments.findIndex(function (segment) { return segment.id === state.activeSegmentId; });
      signature = state.activeSourceId + "|" + state.activeSegmentId + "|" + currentSegments.map(function (segment) {
        return segment.id + ":" + segment.thumbnailPath;
      }).join(",");
      if (signature === gridSignature) return;
      gridSignature = signature;
      mountedCount = 0;
      grid.textContent = "";
      grid.classList.toggle("empty", !currentSegments.length);
      if (!currentSegments.length) {
        empty = append(grid, "div", "video-scene-split-empty");
        append(empty, "strong", "", activeSource ? "탐지된 장면이 없습니다" : "원본 영상을 추가하세요");
        append(empty, "span", "", activeSource ? "장면 탐지를 실행하면 카드가 여기에 표시됩니다." : "여러 영상을 한 번에 선택할 수 있습니다.");
        return;
      }
      mountNextBatch(Math.max(CARD_BATCH_SIZE, Math.ceil((activeIndex + 1) / CARD_BATCH_SIZE) * CARD_BATCH_SIZE));
    }

    function updateControls(state, busy) {
      var selected = visibleSegments(state).some(function (segment) { return segment.id === state.activeSegmentId; });
      var checked = visibleSegments(state).some(function (segment) { return !!state.checked[segment.id]; });
      element("detectVideoScenesButton").disabled = busy || !state.sources.some(function (source) { return !!source.metadata; });
      element("addSelectedVideoSceneButton").disabled = busy || !selected;
      element("addCheckedVideoScenesButton").disabled = busy || !checked;
      element("addAllVideoScenesButton").disabled = busy || !visibleSegments(state).length;
    }

    function renderProgress(state) {
      var data = state.progress || { phase: "idle", percent: 0, label: "" };
      var group = element("videoSceneSplitProgressGroup");
      var progress = element("videoSceneSplitProgress");
      group.hidden = data.phase === "idle";
      group.setAttribute("data-progress-phase", data.phase);
      progress.value = Number(data.percent || 0);
      progress.setAttribute("aria-valuetext", String(data.label || data.percent + "%"));
      element("videoSceneSplitProgressLabel").textContent = String(data.label || "");
      element("videoSceneSplitProgressPercent").textContent = String(Math.round(Number(data.percent || 0))) + "%";
    }

    function render(state, busy) {
      currentState = state;
      element("videoSceneSplitStatus").textContent = state.error || state.status;
      element("videoSceneSplitSourceName").textContent = state.sources.length ? String(state.sources.length) + "개 원본 · 선택한 영상의 장면만 표시" : "선택한 영상 없음";
      renderProgress(state);
      renderSources(state);
      renderCards(state);
      setCardSize(state.cardSize);
      updateControls(state, busy);
    }

    function startPlayback(segment) {
      var video = findActiveVideo(segment.id);
      var visual;
      if (!video) return;
      visual = video.parentNode;
      function markReady() { video.classList.add("is-ready"); }
      function playRange() {
        visual.classList.remove("is-ended");
        var playback = video.play();
        if (playback && typeof playback.catch === "function") playback.catch(function () {});
      }
      function seekAndPlay() {
        visual.classList.remove("is-ended");
        if (Math.abs(video.currentTime - segment.startSeconds) > 0.01) {
          video.addEventListener("seeked", playRange, { once: true });
          video.currentTime = segment.startSeconds;
        } else playRange();
      }
      function markEnded() {
        if (video.currentTime >= segment.endSeconds - 0.01 && !visual.classList.contains("is-ended")) {
          video.pause();
          video.currentTime = segment.endSeconds;
          visual.classList.add("is-ended");
        }
      }
      if (!video.getAttribute("data-scene-range-bound")) {
        video.setAttribute("data-scene-range-bound", "true");
        video.addEventListener("loadeddata", markReady);
        video.addEventListener("canplay", markReady);
        video.addEventListener("timeupdate", markEnded);
        video.addEventListener("ended", markEnded);
      }
      if (video.readyState >= 2) markReady();
      video.addEventListener("loadedmetadata", seekAndPlay, { once: true });
      if (video.readyState >= 1) seekAndPlay();
    }

    function setCardSize(value) {
      var grid = element("videoSceneSplitList");
      var range = element("videoSceneCardSizeRange");
      grid.style.setProperty("--video-scene-card-width", String(value) + "px");
      range.value = String(value);
      range.setAttribute("aria-valuetext", String(value) + "픽셀");
      try { localStorage.setItem(STORAGE_KEY, String(value)); } catch (_) {}
    }

    function loadCardSize() {
      var value = 220;
      try { value = Number(localStorage.getItem(STORAGE_KEY) || 220); } catch (_) {}
      if (value >= 336) return 340;
      return Math.max(124, Math.min(340, 124 + Math.round((value - 124) / 8) * 8));
    }

    function setMode(split) {
      var root = element("videoAnalysisDetail");
      element("videoAnalysisSemanticTab").setAttribute("aria-selected", split ? "false" : "true");
      element("videoSceneSplitTab").setAttribute("aria-selected", split ? "true" : "false");
      element("videoSceneSplitPanel").hidden = !split;
      root.setAttribute("data-analysis-mode", split ? "split" : "semantic");
    }

    function bind(nextHandlers) {
      var input = element("videoSceneSplitFileInput");
      handlers = nextHandlers;
      element("addVideoSceneSplitFileButton").addEventListener("click", function () {
        if (window.tfAgentOpenFileInput && window.tfAgentOpenFileInput(input)) return;
        input.click();
      });
      input.addEventListener("change", function () {
        var files = Array.prototype.slice.call(input.files || []).map(function (file) {
          return { path: file.path || file.name, name: file.name, size: file.size, modifiedAt: file.lastModified };
        });
        if (files.length) handlers.addSources(files);
        input.value = "";
      });
      element("detectVideoScenesButton").addEventListener("click", handlers.detect);
      element("videoSceneSplitSourceList").addEventListener("click", function (event) {
        var button = event.target.closest && event.target.closest("[data-source-id]");
        if (button) handlers.selectSource(button.getAttribute("data-source-id"));
      });
      element("videoSceneSplitList").addEventListener("click", function (event) {
        var add = event.target.closest && event.target.closest("[data-scene-add]");
        var replay = event.target.closest && event.target.closest("[data-scene-replay]");
        var play = event.target.closest && event.target.closest("[data-scene-play]");
        if (add) handlers.applyScene(add.getAttribute("data-scene-add"));
        else if (replay) handlers.selectSegment(replay.getAttribute("data-scene-replay"), true);
        else if (play) handlers.selectSegment(play.getAttribute("data-scene-play"), true);
        else if (event.target.id === "videoSceneSplitLoadMore") mountNextBatch();
      });
      element("videoSceneSplitList").addEventListener("change", function (event) {
        var id = event.target.getAttribute("data-scene-check");
        if (id) handlers.setChecked(id, event.target.checked);
      });
      element("videoSceneCardSizeRange").addEventListener("input", function (event) { handlers.setCardSize(event.target.value); });
      element("videoSceneCardSizeRange").addEventListener("dblclick", function () { handlers.setCardSize(220); });
      element("addSelectedVideoSceneButton").addEventListener("click", function () { handlers.apply("selected"); });
      element("addCheckedVideoScenesButton").addEventListener("click", function () { handlers.apply("checked"); });
      element("addAllVideoScenesButton").addEventListener("click", function () { handlers.apply("all"); });
      element("videoAnalysisSemanticTab").addEventListener("click", function () { handlers.setMode("semantic"); });
      element("videoSceneSplitTab").addEventListener("click", function () { handlers.setMode("split"); });
      element("videoAnalysisDetail").querySelector(".video-analysis-mode-tabs").addEventListener("keydown", function (event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        handlers.setMode(event.key === "ArrowRight" ? "split" : "semantic");
        element(event.key === "ArrowRight" ? "videoSceneSplitTab" : "videoAnalysisSemanticTab").focus();
      });
      if (typeof IntersectionObserver === "function") {
        observer = new IntersectionObserver(function (entries) {
          if (element("videoSceneSplitList").scrollTop > 0 && entries.some(function (entry) { return entry.isIntersecting; })) mountNextBatch();
        }, { root: element("videoSceneSplitList"), rootMargin: "240px" });
      }
    }

    return { bind: bind, render: render, startPlayback: startPlayback, updateControls: updateControls, setCardSize: setCardSize, loadCardSize: loadCardSize, setMode: setMode };
  }

  return { create: create, CARD_BATCH_SIZE: CARD_BATCH_SIZE };
});
