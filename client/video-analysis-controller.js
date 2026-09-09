(function (root, factory) {
  "use strict";

  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.TFAgentVideoAnalysisController = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var SOURCE_STATE_LABELS = {
    validating: "확인 중",
    ready: "분석 준비",
    extracting: "프레임 추출",
    analyzing: "의미 분석",
    reducing: "결과 정리",
    complete: "완료",
    cancelled: "취소됨",
    error: "오류"
  };
  var MAXIMUM_FOLDER_FILES = 250;
  var MAXIMUM_FOLDER_ENTRIES = 20000;
  var MAXIMUM_FOLDER_DIRECTORIES = 2000;
  var MAXIMUM_FOLDER_DEPTH = 32;
  var MAXIMUM_SOURCES_PER_RUN = 10;

  function errorMessage(error) {
    return error && error.message ? error.message : String(error || "알 수 없는 오류");
  }

  function codexBadgePresentation(runState, busy, hasResults) {
    if (busy) {
      return { state: "busy", text: "Codex 분석 중" };
    }
    if (runState === "error") {
      return { state: "error", text: "Codex 분석 오류" };
    }
    if (runState === "partial") {
      return { state: "ready", text: "Codex 부분 완료" };
    }
    if (runState === "complete" || hasResults) {
      return { state: "ready", text: "Codex 분석 완료" };
    }
    return { state: "idle", text: "Codex 확인 전" };
  }

  function collectBrowserFolderSources(fileList, modelApi, options) {
    var settings = options || {};
    var maximumFiles = Math.max(1, Math.floor(Number(settings.maximumFiles || MAXIMUM_FOLDER_FILES)));
    var maximumEntries = Math.max(1, Math.floor(Number(settings.maximumEntries || MAXIMUM_FOLDER_ENTRIES)));
    var maximumDirectories = Math.max(1, Math.floor(Number(settings.maximumDirectories || MAXIMUM_FOLDER_DIRECTORIES)));
    var maximumDepth = Math.max(0, Math.floor(Number(settings.maximumDepth === undefined ? MAXIMUM_FOLDER_DEPTH : settings.maximumDepth)));
    var length = Math.max(0, Number(fileList && fileList.length || 0));
    var directories = Object.create(null);
    var directoryCount = 0;
    var files = [];
    var examinedEntries = 0;
    var truncated = false;
    var index;
    var file;
    var relativePath;
    var segments;
    var directory;
    for (index = 0; index < length && examinedEntries < maximumEntries && files.length < maximumFiles; index += 1) {
      file = fileList[index];
      examinedEntries += 1;
      relativePath = String(file && (file.webkitRelativePath || file.name) || "").replace(/\\/g, "/");
      segments = relativePath.split("/").filter(Boolean);
      if (Math.max(0, segments.length - 2) > maximumDepth) {
        truncated = true;
        continue;
      }
      directory = segments.slice(0, -1).join("/");
      if (directory && !directories[directory]) {
        if (directoryCount >= maximumDirectories) {
          truncated = true;
          continue;
        }
        directories[directory] = true;
        directoryCount += 1;
      }
      if (file && modelApi.VIDEO_EXTENSIONS.indexOf(modelApi.extensionOf(file.name)) >= 0) {
        files.push({
          path: file.path || file.fullPath || file.name,
          name: file.name,
          size: file.size,
          modifiedAt: file.lastModified
        });
      }
    }
    truncated = truncated || index < length || examinedEntries >= maximumEntries || files.length >= maximumFiles;
    return {
      files: files,
      truncated: truncated,
      examinedEntries: examinedEntries,
      visitedDirectories: directoryCount
    };
  }

  function create(options) {
    var deps = options || {};
    var documentRef = deps.document || null;
    var windowRef = deps.window || null;
    var model = deps.model;
    var runtime = deps.runtime;
    var player = deps.player || null;
    var fileUrl = typeof deps.fileUrl === "function" ? deps.fileUrl : function (value) { return String(value || ""); };
    var elements = {};
    var initialized = false;
    var listeners = [];
    var state = {
      sources: [],
      selectedSourceId: "",
      selectedSceneId: "",
      busy: false,
      runState: "idle",
      runId: 0,
      cancelToken: null,
      validationBatchTokens: [],
      validationTokens: {},
      playbackCancelToken: null,
      playbackSourceId: "",
      playbackEndSeconds: null,
      pendingSeekSeconds: null,
      timelineZoom: 1,
      timelineDragging: false,
      timelinePointerId: null,
      scenePanelTab: "list",
      sourceSort: "added",
      nextSourceOrder: 0,
      lastRunSourceIds: [],
      status: "영상을 추가하면 분석을 시작할 수 있습니다.",
      folderTruncated: false
    };
    var timelineDragLane = null;
    var pendingSeekTimer = null;

    if (!model || !runtime) {
      throw new Error("영상 분석 모델과 런타임이 필요합니다.");
    }

    function element(id) {
      return documentRef ? documentRef.getElementById(id) : null;
    }

    function rememberElements() {
      [
        "videoAnalysisDetail", "videoAnalysisFileInput", "videoAnalysisFolderInput",
        "addVideoAnalysisFilesButton", "addVideoAnalysisFolderButton", "startVideoAnalysisButton",
        "videoAnalysisSourceList", "videoAnalysisSourceCount", "videoAnalysisSelectedSourceCount",
        "toggleAllVideoAnalysisSources", "videoAnalysisSourceSort", "clearVideoAnalysisSourcesButton",
        "videoAnalysisPlayer", "videoAnalysisPlayerShell", "videoAnalysisPlayerEmpty",
        "videoAnalysisPlayerSourceName", "videoAnalysisTimecode", "previousVideoAnalysisSceneButton",
        "nextVideoAnalysisSceneButton", "playVideoAnalysisSceneButton", "videoAnalysisSceneInspector",
        "videoAnalysisSceneConfidence", "videoAnalysisSceneCount", "videoAnalysisSceneContent",
        "videoAnalysisSceneDetailTab", "videoAnalysisSceneListTab", "videoAnalysisSceneDetailPanel",
        "videoAnalysisSceneListPanel", "videoAnalysisSceneList", "playSelectedVideoAnalysisSceneButton",
        "videoAnalysisSummary", "videoAnalysisTimeline", "videoAnalysisTracks",
        "videoAnalysisTimelineViewport", "videoAnalysisSelectedSceneRow", "fitVideoAnalysisTimelineButton",
        "zoomOutVideoAnalysisTimelineButton", "zoomInVideoAnalysisTimelineButton", "videoAnalysisStatusDock",
        "videoAnalysisProgressCount", "videoAnalysisStatus", "videoAnalysisProgress",
        "videoAnalysisParallelStatus", "cancelVideoAnalysisButton", "exportVideoAnalysisButton",
        "videoAnalysisCodexBadge", "videoAnalysisRunBanner", "videoAnalysisRunBannerText"
      ].forEach(function (id) {
        elements[id] = element(id);
      });
      player = player || elements.videoAnalysisPlayer;
    }

    function on(target, type, handler) {
      if (!target || !target.addEventListener) {
        return;
      }
      target.addEventListener(type, handler);
      listeners.push({ target: target, type: type, handler: handler });
    }

    function selectedSource() {
      return state.sources.find(function (source) { return source.id === state.selectedSourceId; }) || null;
    }

    function scenesFor(source) {
      return source && source.result && Array.isArray(source.result.scenes) ? source.result.scenes : [];
    }

    function selectedScene() {
      var source = selectedSource();
      return scenesFor(source).find(function (scene) { return scene.id === state.selectedSceneId; }) || null;
    }

    function sourceById(sourceId) {
      return state.sources.find(function (source) { return source.id === sourceId; }) || null;
    }

    function removeValidationBatchToken(token) {
      var index = state.validationBatchTokens.indexOf(token);
      if (index >= 0) {
        state.validationBatchTokens.splice(index, 1);
      }
    }

    function cancelSourceValidation(sourceId) {
      var token = state.validationTokens[sourceId];
      if (!token) {
        return false;
      }
      runtime.cancel(token);
      delete state.validationTokens[sourceId];
      return true;
    }

    function cancelAllValidations() {
      state.validationBatchTokens.slice().forEach(function (token) {
        runtime.cancel(token);
      });
      Object.keys(state.validationTokens).forEach(function (sourceId) {
        cancelSourceValidation(sourceId);
      });
      state.validationBatchTokens = [];
    }

    function clearElement(target) {
      if (!target) {
        return;
      }
      while (target.firstChild) {
        target.removeChild(target.firstChild);
      }
    }

    function appendTextNode(parent, tagName, className, textValue) {
      var node = documentRef.createElement(tagName);
      if (className) {
        node.className = className;
      }
      node.textContent = String(textValue || "");
      parent.appendChild(node);
      return node;
    }

    function createEmptyState(title, description, className, tagName) {
      var empty = documentRef.createElement(tagName || "div");
      empty.className = className;
      appendTextNode(empty, "strong", "", title);
      appendTextNode(empty, "span", "", description);
      return empty;
    }

    function sourceMeta(source) {
      var metadata = source.metadata || {};
      var values = [String(source.extension || "video").toUpperCase()];
      if (metadata.width && metadata.height) {
        values.push(String(metadata.width) + "×" + String(metadata.height));
      }
      if (metadata.durationSeconds) {
        values.push(model.formatTimecode(metadata.durationSeconds));
      }
      return values.join(" · ");
    }

    function isAnalysisCandidate(source) {
      return !!source && ["validating", "ready", "error", "cancelled"].indexOf(source.state) >= 0;
    }

    function selectedAnalysisCandidates() {
      return state.sources.filter(function (source) {
        return isAnalysisCandidate(source) && source.selectedForAnalysis !== false;
      });
    }

    function sortedSources() {
      return typeof model.sortSources === "function" ? model.sortSources(state.sources, state.sourceSort) : state.sources.slice();
    }

    function renderSources() {
      var list = elements.videoAnalysisSourceList;
      var candidates = state.sources.filter(isAnalysisCandidate);
      var selectedCount = selectedAnalysisCandidates().length;
      var displayedSources = sortedSources();
      if (elements.videoAnalysisSourceCount) {
        elements.videoAnalysisSourceCount.textContent = String(state.sources.length) + "개";
      }
      if (elements.videoAnalysisSelectedSourceCount) {
        elements.videoAnalysisSelectedSourceCount.textContent = "선택 " + String(selectedCount) + "개";
      }
      if (elements.toggleAllVideoAnalysisSources) {
        elements.toggleAllVideoAnalysisSources.disabled = state.busy || !candidates.length;
        elements.toggleAllVideoAnalysisSources.checked = !!candidates.length && selectedCount === candidates.length;
        elements.toggleAllVideoAnalysisSources.indeterminate = selectedCount > 0 && selectedCount < candidates.length;
      }
      if (elements.videoAnalysisSourceSort) {
        elements.videoAnalysisSourceSort.value = state.sourceSort;
        elements.videoAnalysisSourceSort.disabled = state.busy || state.sources.length < 2;
      }
      if (!list || !documentRef) {
        return;
      }
      clearElement(list);
      list.classList.toggle("empty", state.sources.length === 0);
      if (!state.sources.length) {
        list.appendChild(createEmptyState(
          "분석할 영상을 추가하세요",
          "파일 한 개, 여러 파일 또는 폴더를 선택할 수 있습니다.",
          "video-analysis-source-empty",
          "li"
        ));
        return;
      }
      displayedSources.forEach(function (source) {
        var card = documentRef.createElement("li");
        var selection = documentRef.createElement("label");
        var checkbox = documentRef.createElement("input");
        var selectionText = documentRef.createElement("span");
        var select = documentRef.createElement("button");
        var thumb = documentRef.createElement("span");
        var copy = documentRef.createElement("span");
        var controls = documentRef.createElement("span");
        var status = documentRef.createElement("span");
        var progress = documentRef.createElement("span");
        var progressValue = documentRef.createElement("i");
        var remove = documentRef.createElement("button");
        var posterPath = source.posterPath || (source.prepared && source.prepared.posterPath);
        var active = state.busy && state.lastRunSourceIds.indexOf(source.id) >= 0 && model.isBusyState(source.state);
        var selectable = isAnalysisCandidate(source);
        var image;
        card.className = "video-analysis-source-card";
        card.setAttribute("data-source-id", source.id);
        card.setAttribute("data-state", source.state);
        card.setAttribute("data-analysis-selected", selectable && source.selectedForAnalysis === false ? "false" : "true");
        card.classList.toggle("is-current", source.id === state.selectedSourceId);
        card.classList.toggle("is-processing", active);
        card.classList.toggle("has-analysis-checkbox", selectable);
        selection.className = "video-analysis-source-checkbox";
        selection.hidden = !selectable;
        checkbox.type = "checkbox";
        checkbox.checked = selectable && source.selectedForAnalysis !== false;
        checkbox.disabled = state.busy || !selectable;
        checkbox.setAttribute("data-analysis-source-id", source.id);
        checkbox.setAttribute("aria-label", source.name + " 분석 선택");
        selectionText.className = "sr-only";
        selectionText.textContent = source.name + " 분석 선택";
        selection.appendChild(checkbox);
        selection.appendChild(selectionText);
        select.className = "video-analysis-source-select";
        select.type = "button";
        select.setAttribute("data-select-source-id", source.id);
        select.setAttribute("aria-pressed", source.id === state.selectedSourceId ? "true" : "false");
        select.setAttribute("aria-label", source.name + " 미리보기");
        thumb.className = "video-analysis-source-thumb";
        if (posterPath) {
          image = documentRef.createElement("img");
          image.src = fileUrl(posterPath);
          image.alt = "";
          image.addEventListener("error", function () {
            clearElement(thumb);
            thumb.textContent = String(source.extension || "video").toUpperCase();
            thumb.classList.add("is-fallback");
          });
          thumb.appendChild(image);
        } else {
          thumb.textContent = String(source.extension || "video").toUpperCase();
        }
        copy.className = "video-analysis-source-copy";
        appendTextNode(copy, "strong", "", source.name);
        appendTextNode(copy, "span", "", source.error || sourceMeta(source));
        controls.className = "video-analysis-source-card-controls";
        status.className = "video-analysis-source-status";
        status.setAttribute("data-state", source.state);
        status.textContent = active
          ? "현재 분석 중 · " + (SOURCE_STATE_LABELS[source.state] || source.state) + " " + String(Math.round(Number(source.progress || 0))) + "%"
          : (SOURCE_STATE_LABELS[source.state] || source.state);
        progress.className = "video-analysis-source-progress";
        progress.hidden = !active;
        progressValue.style.width = String(Math.max(2, Math.min(100, Number(source.progress || 0)))) + "%";
        progress.appendChild(progressValue);
        remove.className = "video-analysis-source-remove";
        remove.type = "button";
        remove.disabled = state.busy;
        remove.setAttribute("data-remove-source-id", source.id);
        remove.setAttribute("aria-label", source.name + " 제거");
        remove.textContent = "×";
        controls.appendChild(status);
        controls.appendChild(remove);
        select.appendChild(thumb);
        select.appendChild(copy);
        card.appendChild(selection);
        card.appendChild(select);
        card.appendChild(controls);
        card.appendChild(progress);
        list.appendChild(card);
      });
    }

    function playerSourcePath(source) {
      if (!source) {
        return "";
      }
      if (source.prepared && source.prepared.proxyPath) {
        return source.prepared.proxyPath;
      }
      return source.playbackProxyPath || source.path;
    }

    function renderPlayer() {
      var source = selectedSource();
      var sourcePath = playerSourcePath(source);
      var duration = source && source.metadata ? Number(source.metadata.durationSeconds || 0) : 0;
      var current = source && player ? Number(player.currentTime || 0) : 0;
      if (elements.videoAnalysisPlayerSourceName) {
        elements.videoAnalysisPlayerSourceName.textContent = source ? source.name : "선택한 영상 없음";
      }
      if (elements.videoAnalysisPlayerShell) {
        elements.videoAnalysisPlayerShell.classList.toggle("is-empty", !sourcePath);
      }
      if (player && sourcePath && player.getAttribute && player.getAttribute("data-analysis-source") !== sourcePath) {
        player.setAttribute("data-analysis-source", sourcePath);
        player.src = fileUrl(sourcePath);
        if (source.prepared && source.prepared.posterPath) {
          player.poster = fileUrl(source.prepared.posterPath);
        } else {
          player.removeAttribute("poster");
        }
        if (player.load) {
          player.load();
        }
      } else if (player && !sourcePath && player.removeAttribute) {
        player.removeAttribute("src");
        player.removeAttribute("data-analysis-source");
        player.removeAttribute("poster");
        if (player.load) {
          player.load();
        }
      }
      if (elements.videoAnalysisTimecode) {
        elements.videoAnalysisTimecode.textContent = model.formatTimecode(current) + " / " + model.formatTimecode(duration);
      }
    }

    function renderInspector() {
      var scene = selectedScene();
      var source = selectedSource();
      var sourceScenes = scenesFor(source);
      var sceneIndex = sourceScenes.findIndex(function (item) { return scene && item.id === scene.id; });
      var content = elements.videoAnalysisSceneContent;
      var range;
      var tags;
      var detailActive = state.scenePanelTab !== "list";
      if (elements.videoAnalysisSceneCount) {
        elements.videoAnalysisSceneCount.textContent = String(sourceScenes.length) + "개 장면";
      }
      if (elements.videoAnalysisSceneDetailTab) {
        elements.videoAnalysisSceneDetailTab.setAttribute("aria-selected", detailActive ? "true" : "false");
        elements.videoAnalysisSceneDetailTab.setAttribute("tabindex", detailActive ? "0" : "-1");
      }
      if (elements.videoAnalysisSceneListTab) {
        elements.videoAnalysisSceneListTab.setAttribute("aria-selected", detailActive ? "false" : "true");
        elements.videoAnalysisSceneListTab.setAttribute("tabindex", detailActive ? "-1" : "0");
      }
      if (elements.videoAnalysisSceneDetailPanel) {
        elements.videoAnalysisSceneDetailPanel.hidden = !detailActive;
      }
      if (elements.videoAnalysisSceneListPanel) {
        elements.videoAnalysisSceneListPanel.hidden = detailActive;
      }
      if (elements.videoAnalysisSceneConfidence) {
        elements.videoAnalysisSceneConfidence.textContent = scene ? Math.round(Number(scene.confidence || 0) * 100) + "%" : "—";
      }
      if (elements.videoAnalysisSummary) {
        elements.videoAnalysisSummary.textContent = source && source.result && source.result.summary
          ? source.result.summary
          : "분석 결과가 여기에 표시됩니다.";
      }
      if (content && documentRef) {
        clearElement(content);
        if (!scene) {
          content.className = "video-analysis-scene-empty";
          content.appendChild(createEmptyState(
            source && model.isBusyState(source.state) ? "장면 정보를 분석하고 있습니다" : "아직 선택한 장면이 없습니다",
            source && model.isBusyState(source.state)
              ? "Codex 결과가 도착하면 장면 이름과 설명이 이 영역에 표시됩니다."
              : "분석이 끝나면 타임라인이나 장면 목록에서 원하는 장면을 선택하세요.",
            "video-analysis-scene-empty"
          ));
        } else {
          content.className = "video-analysis-scene-copy";
          appendTextNode(content, "h3", "", scene.title);
          range = appendTextNode(content, "div", "video-analysis-scene-range", "");
          appendTextNode(range, "span", "", model.formatTimecode(scene.startSeconds) + " → " + model.formatTimecode(scene.endSeconds));
          appendTextNode(content, "p", "", scene.description || "장면 설명이 없습니다.");
          tags = appendTextNode(content, "div", "video-analysis-scene-tags", "");
          (scene.tags || []).forEach(function (tag) { appendTextNode(tags, "span", "", tag); });
        }
      }
      if (elements.videoAnalysisSceneList && documentRef) {
        clearElement(elements.videoAnalysisSceneList);
        if (!sourceScenes.length) {
          elements.videoAnalysisSceneList.appendChild(createEmptyState(
            source && model.isBusyState(source.state) ? "장면 목록 생성 중" : "표시할 장면이 없습니다",
            source && model.isBusyState(source.state)
              ? "분석 진행 상태는 목록 카드와 하단 상태 영역에서 확인할 수 있습니다."
              : "분석이 끝난 영상을 선택하면 시간순 장면 목록이 표시됩니다.",
            "video-analysis-scene-list-empty",
            "li"
          ));
        } else {
          sourceScenes.forEach(function (item, index) {
            var wrapper = documentRef.createElement("li");
            var button = documentRef.createElement("button");
            var title = documentRef.createElement("strong");
            var time = documentRef.createElement("span");
            var description = documentRef.createElement("small");
            button.type = "button";
            button.className = "video-analysis-scene-list-item";
            button.setAttribute("data-scene-list-id", item.id);
            button.setAttribute("aria-current", item.id === state.selectedSceneId ? "true" : "false");
            title.textContent = String(index + 1) + ". " + item.title;
            time.textContent = model.formatTimecode(item.startSeconds) + " → " + model.formatTimecode(item.endSeconds);
            description.textContent = item.description || "장면 설명이 없습니다.";
            button.appendChild(title);
            button.appendChild(time);
            button.appendChild(description);
            wrapper.appendChild(button);
            elements.videoAnalysisSceneList.appendChild(wrapper);
          });
        }
      }
      if (elements.playSelectedVideoAnalysisSceneButton) {
        elements.playSelectedVideoAnalysisSceneButton.disabled = !scene;
      }
      if (elements.playVideoAnalysisSceneButton) {
        elements.playVideoAnalysisSceneButton.disabled = !scene;
      }
      if (elements.previousVideoAnalysisSceneButton) {
        elements.previousVideoAnalysisSceneButton.disabled = !scene || sceneIndex <= 0;
      }
      if (elements.nextVideoAnalysisSceneButton) {
        elements.nextVideoAnalysisSceneButton.disabled = !scene || sceneIndex < 0 || sceneIndex >= sourceScenes.length - 1;
      }
    }

    function setScenePanelTab(value) {
      state.scenePanelTab = value === "list" ? "list" : "detail";
      renderInspector();
      return state.scenePanelTab;
    }

    function createRuler(duration) {
      var ruler = documentRef.createElement("div");
      var label = documentRef.createElement("div");
      var marks = documentRef.createElement("div");
      ruler.className = "video-analysis-ruler";
      label.className = "video-analysis-ruler-label";
      label.textContent = "TIME";
      marks.className = "video-analysis-ruler-marks";
      marks.setAttribute("data-timeline-seek-lane", "true");
      model.createTimelineTicks(duration, 8).forEach(function (tick) {
        var mark = documentRef.createElement("span");
        mark.className = "video-analysis-ruler-mark";
        mark.style.left = String(tick.percent) + "%";
        appendTextNode(mark, "span", "", tick.label);
        marks.appendChild(mark);
      });
      ruler.appendChild(label);
      ruler.appendChild(marks);
      return ruler;
    }

    function createTrack(name, trackName) {
      var track = documentRef.createElement("div");
      var label = documentRef.createElement("div");
      var lane = documentRef.createElement("div");
      track.className = "video-analysis-track";
      track.setAttribute("data-track", trackName);
      label.className = "video-analysis-track-label";
      label.textContent = name;
      lane.className = "video-analysis-track-lane";
      lane.setAttribute("data-timeline-seek-lane", "true");
      track.appendChild(label);
      track.appendChild(lane);
      return { root: track, lane: lane };
    }

    function waveformPoints(values) {
      var bins = Array.isArray(values) ? values : [];
      var points = [];
      var index;
      var x;
      var value;
      if (!bins.length) {
        return "0,21 100,21";
      }
      for (index = 0; index < bins.length; index += 1) {
        x = bins.length === 1 ? 0 : index / (bins.length - 1) * 100;
        value = Math.max(0, Math.min(1, Number(bins[index] || 0)));
        points.push(x.toFixed(2) + "," + (21 - value * 18).toFixed(2));
      }
      for (index = bins.length - 1; index >= 0; index -= 1) {
        x = bins.length === 1 ? 0 : index / (bins.length - 1) * 100;
        value = Math.max(0, Math.min(1, Number(bins[index] || 0)));
        points.push(x.toFixed(2) + "," + (21 + value * 18).toFixed(2));
      }
      return points.join(" ");
    }

    function renderTimeline() {
      var tracks = elements.videoAnalysisTracks;
      var selected = selectedSource();
      var prepared = selected && selected.prepared;
      var scenes = scenesFor(selected);
      var duration = selected && selected.metadata ? Number(selected.metadata.durationSeconds || 0) : 0;
      var frames;
      var frameTrack;
      var sceneTrack;
      var audioTrack;
      var svg;
      var polyline;
      var layer;
      var playhead;
      var currentPercent;
      var processingTrack;
      var processingLabel;
      if (!tracks || !documentRef) {
        return;
      }
      clearElement(tracks);
      tracks.style.setProperty(
        "--video-analysis-track-content-width",
        scenes.length
          ? "max(" + String(state.timelineZoom * 100) + "%, calc(var(--video-analysis-readable-scene-width) * " + String(scenes.length) + " + var(--video-analysis-track-label-width)))"
          : String(state.timelineZoom * 100) + "%"
      );
      tracks.classList.toggle("empty", !selected || !duration);
      tracks.classList.toggle("is-processing", !!selected && !!duration && !prepared && model.isBusyState(selected.state));
      if (!selected || !duration) {
        tracks.appendChild(createEmptyState(
          "분석 타임라인이 비어 있습니다",
          "영상 분석이 완료되면 프레임, 장면, 음성 트랙이 표시됩니다.",
          "video-analysis-timeline-empty"
        ));
        if (elements.videoAnalysisSelectedSceneRow) {
          elements.videoAnalysisSelectedSceneRow.hidden = true;
        }
        return;
      }
      tracks.appendChild(createRuler(duration));
      if (!prepared) {
        [
          ["V1 프레임", "frames", selected.state === "validating" ? "영상 정보를 확인하는 중" : "대표 프레임 추출 중"],
          ["AI 장면", "scenes", "프레임 준비 후 Codex 장면 분석 시작"],
          ["A1 음성", "audio", "오디오 파형 준비 중"]
        ].forEach(function (definition) {
          processingTrack = createTrack(definition[0], definition[1]);
          processingLabel = documentRef.createElement("span");
          processingLabel.className = "video-analysis-track-processing";
          processingLabel.style.setProperty("--video-analysis-progress", String(Math.max(3, Number(selected.progress || 0))) + "%");
          processingLabel.textContent = definition[2] + " · " + String(Math.round(Number(selected.progress || 0))) + "%";
          processingTrack.lane.appendChild(processingLabel);
          tracks.appendChild(processingTrack.root);
        });
        if (elements.videoAnalysisSelectedSceneRow) {
          elements.videoAnalysisSelectedSceneRow.hidden = true;
        }
        return;
      }
      frameTrack = createTrack("V1 프레임", "frames");
      frames = prepared.frames || [];
      frames.forEach(function (frame, index) {
        var nextTime = index + 1 < frames.length ? frames[index + 1].timeSeconds : duration;
        var cell = documentRef.createElement("span");
        var image = documentRef.createElement("img");
        var left = model.timelinePercent(frame.timeSeconds, duration);
        var right = model.timelinePercent(nextTime, duration);
        cell.className = "video-analysis-frame-cell";
        cell.style.left = String(left) + "%";
        cell.style.width = String(Math.max(0.5, right - left)) + "%";
        image.src = fileUrl(frame.path);
        image.alt = "";
        cell.appendChild(image);
        frameTrack.lane.appendChild(cell);
      });
      tracks.appendChild(frameTrack.root);
      sceneTrack = createTrack("AI 장면", "scenes");
      scenes.forEach(function (scene, index) {
        var block = documentRef.createElement("button");
        var left = model.timelinePercent(scene.startSeconds, duration);
        var right = model.timelinePercent(scene.endSeconds, duration);
        block.className = "video-analysis-scene-block";
        block.type = "button";
        block.setAttribute("data-scene-id", scene.id);
        block.setAttribute("aria-pressed", scene.id === state.selectedSceneId ? "true" : "false");
        block.setAttribute("aria-label", scene.title + " " + model.formatTimecode(scene.startSeconds) + "부터 " + model.formatTimecode(scene.endSeconds));
        block.setAttribute("title", scene.title);
        block.style.left = String(left) + "%";
        block.style.width = String(Math.max(0.75, right - left)) + "%";
        appendTextNode(block, "span", "video-analysis-scene-index", String(index + 1));
        appendTextNode(block, "span", "video-analysis-scene-title", scene.title);
        sceneTrack.lane.appendChild(block);
      });
      if (!scenes.length && model.isBusyState(selected.state)) {
        processingLabel = documentRef.createElement("span");
        processingLabel.className = "video-analysis-scene-processing";
        processingLabel.textContent = "Codex가 장면 이름과 설명을 만드는 중 · " + String(Math.round(Number(selected.progress || 0))) + "%";
        sceneTrack.lane.appendChild(processingLabel);
      }
      tracks.appendChild(sceneTrack.root);
      audioTrack = createTrack("A1 음성", "audio");
      svg = documentRef.createElementNS("http://www.w3.org/2000/svg", "svg");
      polyline = documentRef.createElementNS("http://www.w3.org/2000/svg", "polyline");
      svg.setAttribute("class", "video-analysis-waveform");
      svg.setAttribute("viewBox", "0 0 100 42");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      polyline.setAttribute("points", waveformPoints(prepared.waveform));
      svg.appendChild(polyline);
      audioTrack.lane.appendChild(svg);
      tracks.appendChild(audioTrack.root);
      layer = documentRef.createElement("div");
      layer.className = "video-analysis-playhead-layer";
      playhead = documentRef.createElement("span");
      playhead.className = "video-analysis-playhead";
      currentPercent = model.timelinePercent(player ? player.currentTime : 0, duration);
      playhead.style.left = String(currentPercent) + "%";
      layer.appendChild(playhead);
      tracks.appendChild(layer);
      renderSelectedSceneRow();
    }

    function renderSelectedSceneRow() {
      var row = elements.videoAnalysisSelectedSceneRow;
      var scene = selectedScene();
      if (!row || !documentRef) {
        return;
      }
      clearElement(row);
      row.hidden = !scene;
      if (!scene) {
        return;
      }
      appendTextNode(row, "strong", "", scene.title);
      appendTextNode(row, "span", "", model.formatTimecode(scene.startSeconds) + " → " + model.formatTimecode(scene.endSeconds));
      appendTextNode(row, "span", "", scene.description || "");
    }

    function renderStatus() {
      var completed = state.sources.filter(function (source) { return source.state === "complete"; }).length;
      var runSources = state.busy
        ? state.lastRunSourceIds.map(sourceById).filter(Boolean)
        : state.sources;
      var progressValues = runSources.map(function (source) { return Number(source.progress || 0); });
      var progress = progressValues.length
        ? Math.round(progressValues.reduce(function (sum, value) { return sum + value; }, 0) / progressValues.length)
        : 0;
      var hasResults = completed > 0;
      var codexBadge = codexBadgePresentation(state.runState, state.busy, hasResults);
      var selectedCandidates = selectedAnalysisCandidates().filter(function (source) { return source.state !== "validating"; });
      var activeCount = runSources.filter(function (source) { return model.isBusyState(source.state); }).length;
      var runCompleted = runSources.filter(function (source) { return source.state === "complete"; }).length;
      if (elements.videoAnalysisDetail) {
        elements.videoAnalysisDetail.setAttribute("aria-busy", state.busy ? "true" : "false");
        elements.videoAnalysisDetail.setAttribute("data-run-state", state.runState);
      }
      if (elements.videoAnalysisProgressCount) {
        elements.videoAnalysisProgressCount.textContent = state.busy
          ? String(runCompleted) + " / " + String(runSources.length)
          : String(completed) + " / " + String(state.sources.length);
      }
      if (elements.videoAnalysisStatus) {
        elements.videoAnalysisStatus.textContent = state.status;
      }
      if (elements.videoAnalysisProgress) {
        elements.videoAnalysisProgress.value = progress;
      }
      if (elements.videoAnalysisParallelStatus) {
        elements.videoAnalysisParallelStatus.textContent = state.busy
          ? String(activeCount) + "개 처리 중 · 최대 3개 병렬"
          : "Codex 작업 대기";
      }
      if (elements.videoAnalysisCodexBadge) {
        elements.videoAnalysisCodexBadge.setAttribute("data-state", codexBadge.state);
        elements.videoAnalysisCodexBadge.textContent = codexBadge.text;
      }
      if (elements.startVideoAnalysisButton) {
        elements.startVideoAnalysisButton.disabled = state.busy || !selectedCandidates.length;
        elements.startVideoAnalysisButton.textContent = state.busy
          ? "분석 진행 중"
          : (selectedCandidates.length ? "선택 " + String(selectedCandidates.length) + "개 분석" : "분석 시작");
      }
      if (elements.clearVideoAnalysisSourcesButton) {
        elements.clearVideoAnalysisSourcesButton.disabled = state.busy || !state.sources.length;
      }
      if (elements.addVideoAnalysisFilesButton) {
        elements.addVideoAnalysisFilesButton.disabled = state.busy;
      }
      if (elements.addVideoAnalysisFolderButton) {
        elements.addVideoAnalysisFolderButton.disabled = state.busy;
      }
      if (elements.videoAnalysisFileInput) {
        elements.videoAnalysisFileInput.disabled = state.busy;
      }
      if (elements.videoAnalysisFolderInput) {
        elements.videoAnalysisFolderInput.disabled = state.busy;
      }
      if (elements.videoAnalysisRunBanner) {
        elements.videoAnalysisRunBanner.hidden = !state.busy;
      }
      if (elements.videoAnalysisRunBannerText) {
        elements.videoAnalysisRunBannerText.textContent = state.status + " 전체 진행률 " + String(progress) + "%";
      }
      if (elements.videoAnalysisStatusDock) {
        elements.videoAnalysisStatusDock.setAttribute("data-active", state.busy ? "true" : "false");
      }
      if (elements.cancelVideoAnalysisButton) {
        elements.cancelVideoAnalysisButton.hidden = !state.busy;
      }
      if (elements.exportVideoAnalysisButton) {
        elements.exportVideoAnalysisButton.disabled = !hasResults || state.busy;
      }
      if (elements.fitVideoAnalysisTimelineButton) {
        elements.fitVideoAnalysisTimelineButton.setAttribute("aria-pressed", state.timelineZoom === 1 ? "true" : "false");
      }
    }

    function render() {
      renderSources();
      renderPlayer();
      renderInspector();
      renderTimeline();
      renderStatus();
    }

    function selectSource(sourceId) {
      var source = sourceById(sourceId);
      var sourceScenes;
      if (!source) {
        return false;
      }
      if (state.selectedSourceId && state.selectedSourceId !== source.id) {
        cancelPlaybackProxy(state.selectedSourceId);
      }
      state.selectedSourceId = source.id;
      sourceScenes = scenesFor(source);
      state.selectedSceneId = sourceScenes.length ? sourceScenes[0].id : "";
      state.playbackEndSeconds = null;
      state.pendingSeekSeconds = null;
      cancelPendingSeekTimer();
      render();
      return true;
    }

    function cancelPendingSeekTimer() {
      if (pendingSeekTimer === null) {
        return;
      }
      if (windowRef && typeof windowRef.clearTimeout === "function") {
        windowRef.clearTimeout(pendingSeekTimer);
      }
      pendingSeekTimer = null;
    }

    function seekPlayerTo(seconds) {
      var target = Number(seconds);
      if (!player || !isFinite(target)) {
        return false;
      }
      cancelPendingSeekTimer();
      state.pendingSeekSeconds = target;
      player.currentTime = target;
      if (player.readyState === undefined || Number(player.readyState) >= 3) {
        state.pendingSeekSeconds = null;
      }
      return true;
    }

    function handlePlayerLoadedMetadata() {
      var target = state.pendingSeekSeconds;
      if (!player || target === null) {
        return;
      }
      player.currentTime = Number(target);
      handlePlayerTimeUpdate();
    }

    function handlePlayerCanPlay() {
      var target = state.pendingSeekSeconds;
      if (!player || target === null) {
        return;
      }
      if (windowRef && typeof windowRef.setTimeout === "function") {
        cancelPendingSeekTimer();
        pendingSeekTimer = windowRef.setTimeout(function () {
          pendingSeekTimer = null;
          if (state.pendingSeekSeconds === null) {
            return;
          }
          player.currentTime = Number(state.pendingSeekSeconds);
          state.pendingSeekSeconds = null;
          handlePlayerTimeUpdate();
        }, 0);
        return;
      }
      player.currentTime = Number(target);
      state.pendingSeekSeconds = null;
      handlePlayerTimeUpdate();
    }

    function selectScene(sceneId) {
      var source = selectedSource();
      var scene = scenesFor(source).find(function (item) { return item.id === sceneId; });
      if (!scene) {
        return null;
      }
      state.selectedSceneId = scene.id;
      state.playbackEndSeconds = null;
      seekPlayerTo(scene.startSeconds);
      renderInspector();
      renderTimeline();
      if (elements.videoAnalysisTracks) {
        var selectedBlock = elements.videoAnalysisTracks.querySelector('[data-scene-id="' + scene.id + '"]');
        if (selectedBlock && typeof selectedBlock.scrollIntoView === "function") {
          selectedBlock.scrollIntoView({ block: "nearest", inline: "center" });
        }
      }
      renderPlayer();
      return scene;
    }

    function setSourceAnalysisSelected(sourceId, selected) {
      var source = sourceById(sourceId);
      if (state.busy || !isAnalysisCandidate(source)) {
        return false;
      }
      source.selectedForAnalysis = selected !== false;
      renderSources();
      renderStatus();
      return true;
    }

    function setAllSourcesSelected(selected) {
      var changed = false;
      if (state.busy) {
        return false;
      }
      state.sources.forEach(function (source) {
        if (isAnalysisCandidate(source) && source.selectedForAnalysis !== (selected !== false)) {
          source.selectedForAnalysis = selected !== false;
          changed = true;
        }
      });
      renderSources();
      renderStatus();
      return changed;
    }

    function setSourceSort(value) {
      state.sourceSort = ["name", "duration", "state"].indexOf(String(value || "")) >= 0 ? String(value) : "added";
      renderSources();
      return state.sourceSort;
    }

    async function addSources(candidates) {
      var existingKeys = {};
      var normalized;
      var fresh;
      var batchToken = runtime.createCancelToken();
      var remaining;
      state.sources.forEach(function (source) { existingKeys[source.pathKey] = true; });
      normalized = model.normalizeSources(candidates || []);
      fresh = normalized.filter(function (source) {
        if (existingKeys[source.pathKey]) {
          return false;
        }
        existingKeys[source.pathKey] = true;
        return true;
      });
      if (!fresh.length) {
        state.status = "추가할 새 영상이 없습니다.";
        render();
        return [];
      }
      fresh.forEach(function (source) {
        source.queueOrder = state.nextSourceOrder;
        state.nextSourceOrder += 1;
      });
      state.sources = state.sources.concat(fresh);
      state.validationBatchTokens.push(batchToken);
      if (!state.selectedSourceId) {
        state.selectedSourceId = fresh[0].id;
      }
      state.status = String(fresh.length) + "개 영상의 메타데이터를 확인하고 있습니다.";
      render();
      await runtime.runPool(fresh, 3, async function (source) {
        var sourceToken;
        var metadata;
        var posterPath = "";
        try {
          if (batchToken.cancelled || !sourceById(source.id)) {
            throw new Error("영상 확인 작업이 취소되었습니다.");
          }
          sourceToken = runtime.createCancelToken();
          state.validationTokens[source.id] = sourceToken;
          metadata = await runtime.probeSource(source, sourceToken);
          if (typeof runtime.ensureSourcePoster === "function") {
            try {
              posterPath = await runtime.ensureSourcePoster(source, metadata, sourceToken);
            } catch (posterError) {
              if (sourceToken.cancelled) {
                throw posterError;
              }
            }
          }
          return { source: source, metadata: metadata, posterPath: posterPath };
        } finally {
          if (state.validationTokens[source.id] === sourceToken) {
            delete state.validationTokens[source.id];
          }
        }
      }, batchToken, function (outcome) {
        var source = outcome.item;
        if (batchToken.cancelled || !sourceById(source.id)) {
          return;
        }
        if (outcome.status === "fulfilled") {
          source.metadata = outcome.value.metadata;
          source.posterPath = outcome.value.posterPath || source.posterPath || "";
          source.state = "ready";
          source.progress = 0;
          source.error = "";
        } else {
          source.state = "error";
          source.progress = 0;
          source.error = errorMessage(outcome.reason);
        }
        render();
      });
      removeValidationBatchToken(batchToken);
      if (batchToken.cancelled) {
        return fresh;
      }
      remaining = fresh.filter(function (source) { return !!sourceById(source.id); });
      if (!remaining.length) {
        if (!state.sources.length) {
          state.status = "영상을 추가하면 분석을 시작할 수 있습니다.";
          render();
        }
        return fresh;
      }
      state.status = remaining.some(function (source) { return source.state === "ready"; })
        ? "영상 확인이 끝났습니다. 분석 시작을 눌러주세요."
        : "추가한 영상을 읽지 못했습니다.";
      render();
      return fresh;
    }

    function updatePreparationProgress(source, update) {
      source.state = update && update.stage === "ready" ? "extracting" : "extracting";
      source.progress = Math.max(1, Math.min(30, Math.round(Number(update && update.percent || 0) * 0.3)));
      renderStatus();
    }

    async function startAnalysis() {
      var runId;
      var token;
      var eligibleSources = state.sources.filter(function (source) {
        return source.selectedForAnalysis !== false &&
          (source.state === "ready" || source.state === "error" || source.state === "cancelled");
      });
      var batchTargets = eligibleSources.slice(0, MAXIMUM_SOURCES_PER_RUN);
      var targets = batchTargets.slice();
      var retryProbeTargets;
      var preparedSources;
      var chunkTasks;
      var chunkResults = {};
      var reduceTargets;
      var completed;
      var failed;
      var queued;
      if (state.busy || !batchTargets.length) {
        return state;
      }
      try { await (deps.licenseGuard || windowRef.TFAgentLicenseFeatureGuard).authorize(); }
      catch (error) { state.status = error.message; render(); return state; }
      if (state.busy || batchTargets.some(function (source) { return state.sources.indexOf(source) < 0; })) { return state; }
      state.runId += 1;
      runId = state.runId;
      token = runtime.createCancelToken();
      state.cancelToken = token;
      state.busy = true;
      state.runState = "running";
      state.lastRunSourceIds = batchTargets.map(function (source) { return source.id; });
      state.status = eligibleSources.length > MAXIMUM_SOURCES_PER_RUN
        ? "이번 실행에서 영상 10개를 처리합니다. 나머지는 다음 실행에 이어집니다."
        : "프레임과 음성 파형을 추출하고 있습니다.";
      batchTargets.forEach(function (source) {
        source.state = source.metadata ? "extracting" : "validating";
        source.progress = source.metadata ? 1 : 0;
        source.error = "";
        source.result = null;
      });
      render();
      try {
        retryProbeTargets = batchTargets.filter(function (source) { return !source.metadata; });
        await runtime.runPool(retryProbeTargets, 2, async function (source) {
          return runtime.probeSource(source, token);
        }, token, function (outcome) {
          var source = outcome.item;
          if (outcome.status === "fulfilled") {
            source.metadata = outcome.value;
            source.state = "extracting";
            source.progress = 1;
          } else {
            source.state = token.cancelled ? "cancelled" : "error";
            source.error = errorMessage(outcome.reason);
          }
          render();
        });
        if (runId !== state.runId || token.cancelled) {
          return state;
        }
        targets = batchTargets.filter(function (source) { return !!source.metadata && source.state !== "error"; });
        await runtime.runPool(targets, 1, async function (source) {
          var framePlan = model.createFramePlan(source.metadata.durationSeconds, 48);
          var preparationTasks = [runtime.prepareSource(source, source.metadata, framePlan, token, function (update) {
            updatePreparationProgress(source, update);
          })];
          var prepared;
          var preparationResults;
          if (typeof runtime.detectSceneSegments === "function") {
            preparationTasks.push(runtime.detectSceneSegments(source, source.metadata, token));
          }
          preparationResults = await Promise.all(preparationTasks);
          prepared = preparationResults[0];
          if (preparationResults.length > 1) {
            prepared.sceneSegments = preparationResults[1];
          }
          return prepared;
        }, token, function (outcome) {
          var source = outcome.item;
          if (outcome.status === "fulfilled") {
            source.prepared = outcome.value;
            source.posterPath = source.posterPath || outcome.value.posterPath || "";
            source.progress = 30;
            if (outcome.value.cachedResult) {
              source.result = outcome.value.cachedResult;
              source.state = "complete";
              source.progress = 100;
            } else {
              source.state = "analyzing";
            }
          } else {
            source.state = token.cancelled ? "cancelled" : "error";
            source.error = errorMessage(outcome.reason);
          }
          render();
        });
        if (runId !== state.runId || token.cancelled) {
          return state;
        }
        preparedSources = targets.filter(function (source) { return source.prepared && source.state === "analyzing"; });
        chunkTasks = model.roundRobinChunkTasks(preparedSources.map(function (source) {
          return { sourceId: source.id, chunks: source.prepared.chunks };
        })).map(function (entry) {
          var source = sourceById(entry.sourceId);
          if (!source) {
            return null;
          }
          return {
            sourceId: source.id,
            sourceName: source.name,
            durationSeconds: source.metadata.durationSeconds,
            cacheDirectory: source.prepared.cacheDirectory,
            chunk: entry.chunk
          };
        }).filter(Boolean);
        state.status = chunkTasks.length ? "Codex가 장면 의미를 최대 3개씩 병렬 분석하고 있습니다." : "분석 결과를 정리하고 있습니다.";
        renderStatus();
        await runtime.runPool(chunkTasks, 3, async function (task) {
          return runtime.analyzeChunk(task, { cancelToken: token });
        }, token, function (outcome) {
          var source = sourceById(outcome.item.sourceId);
          if (!source) {
            return;
          }
          chunkResults[source.id] = chunkResults[source.id] || [];
          if (outcome.status === "fulfilled") {
            chunkResults[source.id].push(outcome.value);
            source.progress = Math.min(82, 30 + Math.round(chunkResults[source.id].length / Math.max(1, source.prepared.chunks.length) * 52));
          } else if (source.state !== "error") {
            source.state = token.cancelled ? "cancelled" : "error";
            source.error = errorMessage(outcome.reason);
          }
          render();
        });
        if (runId !== state.runId || token.cancelled) {
          return state;
        }
        reduceTargets = preparedSources.filter(function (source) {
          return source.state !== "error" && source.state !== "cancelled" &&
            (chunkResults[source.id] || []).length === source.prepared.chunks.length;
        });
        reduceTargets.forEach(function (source) {
          source.state = "reducing";
          source.progress = 86;
        });
        state.status = reduceTargets.length ? "장면 경계를 합치고 영상 전체 요약을 만들고 있습니다." : state.status;
        render();
        await runtime.runPool(reduceTargets, 3, async function (source) {
          var orderedResults = (chunkResults[source.id] || []).slice().sort(function (left, right) {
            return Number(left.startSeconds || 0) - Number(right.startSeconds || 0) ||
              String(left.chunkId || "").localeCompare(String(right.chunkId || ""));
          });
          return runtime.reduceSource(source.prepared, orderedResults, { cancelToken: token });
        }, token, function (outcome) {
          var source = outcome.item;
          if (outcome.status === "fulfilled") {
            source.result = outcome.value;
            source.state = "complete";
            source.progress = 100;
            if (!state.selectedSceneId && outcome.value.scenes && outcome.value.scenes.length) {
              state.selectedSourceId = source.id;
              state.selectedSceneId = outcome.value.scenes[0].id;
            }
          } else {
            source.state = token.cancelled ? "cancelled" : "error";
            source.error = errorMessage(outcome.reason);
          }
          render();
        });
        if (runId !== state.runId || token.cancelled) {
          return state;
        }
        completed = batchTargets.filter(function (source) { return source.state === "complete"; }).length;
        failed = batchTargets.filter(function (source) { return source.state === "error"; }).length;
        queued = state.sources.filter(function (source) {
          return source.selectedForAnalysis !== false && (source.state === "ready" || source.state === "cancelled");
        }).length;
        state.runState = completed && failed ? "partial" : (completed ? "complete" : "error");
        state.status = queued && completed
          ? String(completed) + "개 완료. 대기 중인 " + String(queued) + "개 영상은 분석 시작을 다시 누르면 이어서 처리합니다."
          : (completed && failed
          ? String(completed) + "개 완료, " + String(failed) + "개 실패했습니다. 완료 결과는 계속 사용할 수 있습니다."
          : (completed ? String(completed) + "개 영상 분석이 완료되었습니다." : "영상 분석에 실패했습니다."));
      } catch (error) {
        if (runId === state.runId) {
          state.runState = token.cancelled ? "cancelling" : "error";
          state.status = token.cancelled ? "분석 작업을 취소했습니다." : "영상 분석 실패: " + errorMessage(error);
        }
      } finally {
        if (runId === state.runId) {
          state.busy = false;
          state.cancelToken = null;
          render();
        }
      }
      return state;
    }

    function cancelAnalysis() {
      if (!state.busy) {
        return false;
      }
      state.runState = "cancelling";
      state.status = "진행 중인 FFmpeg와 Codex 작업을 취소하고 있습니다.";
      if (!state.cancelToken) {
        state.cancelToken = runtime.createCancelToken();
      }
      runtime.cancel(state.cancelToken);
      cancelAllValidations();
      cancelPlaybackProxy();
      cancelPendingSeekTimer();
      state.sources.forEach(function (source) {
        if (model.isBusyState(source.state)) {
          source.state = "cancelled";
        }
      });
      render();
      return true;
    }

    async function playScene(scene) {
      var chosen = scene || selectedScene();
      if (!chosen || !player) {
        return false;
      }
      state.selectedSceneId = chosen.id;
      state.playbackEndSeconds = Number(chosen.endSeconds);
      seekPlayerTo(chosen.startSeconds);
      try {
        await player.play();
      } catch (_) {}
      renderInspector();
      renderTimeline();
      return true;
    }

    function handlePlayerTimeUpdate() {
      var end = Number(state.playbackEndSeconds);
      var source = selectedSource();
      var duration = source && source.metadata ? Number(source.metadata.durationSeconds || 0) : 0;
      var current = player ? Number(player.currentTime || 0) : 0;
      var playhead;
      if (player && isFinite(end) && state.playbackEndSeconds !== null && current >= end) {
        player.currentTime = end;
        player.pause();
        state.playbackEndSeconds = null;
        current = end;
      }
      if (elements.videoAnalysisTimecode) {
        elements.videoAnalysisTimecode.textContent = model.formatTimecode(current) + " / " + model.formatTimecode(duration);
      }
      playhead = elements.videoAnalysisTracks && elements.videoAnalysisTracks.querySelector(".video-analysis-playhead");
      if (playhead) {
        playhead.style.left = String(model.timelinePercent(current, duration)) + "%";
      }
    }

    async function handlePlayerError() {
      var source = selectedSource();
      var token;
      var proxyPath;
      if (!source || !source.prepared || source.proxyAttempted || typeof runtime.ensurePlaybackProxy !== "function") {
        return;
      }
      source.proxyAttempted = true;
      state.status = "브라우저 재생 호환 프록시를 만들고 있습니다.";
      renderStatus();
      cancelPlaybackProxy();
      token = runtime.createCancelToken();
      state.playbackCancelToken = token;
      state.playbackSourceId = source.id;
      try {
        proxyPath = await runtime.ensurePlaybackProxy(source.prepared, token);
        if (token.cancelled || !sourceById(source.id) || state.playbackSourceId !== source.id) {
          return;
        }
        source.prepared.proxyPath = proxyPath;
        source.playbackProxyPath = proxyPath;
        source.proxyAttempted = false;
        state.status = "재생 프록시가 준비되었습니다.";
        renderPlayer();
      } catch (error) {
        if (!token.cancelled) {
          state.status = "영상 재생 준비 실패: " + errorMessage(error);
          renderStatus();
        }
      } finally {
        if (state.playbackCancelToken === token) {
          state.playbackCancelToken = null;
          state.playbackSourceId = "";
        }
      }
    }

    function cancelPlaybackProxy(sourceId) {
      if (!state.playbackCancelToken || (sourceId && state.playbackSourceId !== sourceId)) {
        return false;
      }
      runtime.cancel(state.playbackCancelToken);
      state.playbackCancelToken = null;
      state.playbackSourceId = "";
      return true;
    }

    function setTimelineZoom(value) {
      state.timelineZoom = Math.max(1, Math.min(4, Number(value || 1)));
      renderTimeline();
      renderStatus();
    }

    function seekTimelineAt(clientX, laneLeft, laneWidth) {
      var source = selectedSource();
      var duration = source && source.metadata ? Number(source.metadata.durationSeconds || 0) : 0;
      var seconds = model.timelineSecondsFromPointer(clientX, laneLeft, laneWidth, duration);
      if (!player || !(duration > 0)) {
        return seconds;
      }
      state.playbackEndSeconds = null;
      seekPlayerTo(seconds);
      if (player.pause) {
        player.pause();
      }
      handlePlayerTimeUpdate();
      return seconds;
    }

    function seekTimelineFromPointer(event, lane) {
      var rect;
      if (!lane || !lane.getBoundingClientRect) {
        return 0;
      }
      rect = lane.getBoundingClientRect();
      return seekTimelineAt(event.clientX, rect.left, rect.width);
    }

    function handleTimelinePointerDown(event) {
      var lane;
      if (state.timelineDragging || (event.button !== undefined && event.button !== 0)) {
        return;
      }
      if (event.target.closest && event.target.closest("[data-scene-id]")) {
        return;
      }
      lane = event.target.closest ? event.target.closest("[data-timeline-seek-lane]") : null;
      if (!lane) {
        return;
      }
      state.timelineDragging = true;
      state.timelinePointerId = event.pointerId === undefined ? null : event.pointerId;
      timelineDragLane = lane;
      if (elements.videoAnalysisTracks && elements.videoAnalysisTracks.setPointerCapture && event.pointerId !== undefined) {
        elements.videoAnalysisTracks.setPointerCapture(event.pointerId);
      }
      seekTimelineFromPointer(event, lane);
      event.preventDefault();
    }

    function handleTimelinePointerMove(event) {
      if (!state.timelineDragging || !timelineDragLane ||
          (state.timelinePointerId !== null && event.pointerId !== state.timelinePointerId)) {
        return;
      }
      seekTimelineFromPointer(event, timelineDragLane);
      event.preventDefault();
    }

    function finishTimelinePointer(event) {
      if (!state.timelineDragging ||
          (state.timelinePointerId !== null && event.pointerId !== undefined && event.pointerId !== state.timelinePointerId)) {
        return;
      }
      var pointerId = state.timelinePointerId;
      state.timelineDragging = false;
      state.timelinePointerId = null;
      timelineDragLane = null;
      if (elements.videoAnalysisTracks && elements.videoAnalysisTracks.releasePointerCapture && pointerId !== null &&
          elements.videoAnalysisTracks.hasPointerCapture && elements.videoAnalysisTracks.hasPointerCapture(pointerId)) {
        elements.videoAnalysisTracks.releasePointerCapture(pointerId);
      }
    }

    function moveScene(direction) {
      var source = selectedSource();
      var scenes = scenesFor(source);
      var index = scenes.findIndex(function (scene) { return scene.id === state.selectedSceneId; });
      if (!scenes.length) {
        return;
      }
      index = index < 0 ? 0 : Math.max(0, Math.min(scenes.length - 1, index + direction));
      selectScene(scenes[index].id);
    }

    function selectBoundaryScene(useEnd) {
      var scenes = scenesFor(selectedSource());
      if (scenes.length) {
        selectScene(scenes[useEnd ? scenes.length - 1 : 0].id);
      }
    }

    async function chooseFolder() {
      var folderPath;
      var collected;
      if (typeof deps.chooseFolder !== "function") {
        state.status = "폴더 선택 기능을 사용할 수 없습니다.";
        renderStatus();
        return [];
      }
      state.status = "폴더 선택 창을 여는 중입니다.";
      renderStatus();
      try {
        folderPath = await deps.chooseFolder();
        if (!folderPath) {
          state.status = "폴더 선택을 취소했습니다.";
          renderStatus();
          return [];
        }
        state.status = "선택한 폴더에서 지원 영상을 찾고 있습니다.";
        renderStatus();
        collected = runtime.collectFolderSources(folderPath, {
          maximumFiles: MAXIMUM_FOLDER_FILES,
          maximumEntries: 20000,
          maximumDirectories: 2000,
          maximumDepth: 32
        });
        state.folderTruncated = !!collected.truncated;
        if (!collected.files.length) {
          state.status = "선택한 폴더에서 지원하는 영상을 찾지 못했습니다.";
          renderStatus();
          return [];
        }
        await addSources(collected.files);
        if (collected.truncated) {
          state.status = "안전을 위해 최대 250개 영상과 제한된 폴더 범위만 추가했습니다.";
          renderStatus();
        }
        return collected.files;
      } catch (error) {
        state.status = "폴더 선택 실패: " + errorMessage(error);
        renderStatus();
        return [];
      }
    }

    async function exportResults() {
      var destination;
      if (typeof deps.chooseExportPath !== "function") {
        return "";
      }
      destination = await deps.chooseExportPath();
      if (!destination) {
        return "";
      }
      destination = runtime.exportResults(state.sources, destination, false);
      state.status = "분석 결과를 내보냈습니다: " + destination;
      renderStatus();
      return destination;
    }

    function clearSources() {
      if (state.busy) {
        return;
      }
      if (player && player.pause) {
        player.pause();
        player.currentTime = 0;
      }
      cancelAllValidations();
      cancelPlaybackProxy();
      state.sources = [];
      state.selectedSourceId = "";
      state.selectedSceneId = "";
      state.playbackEndSeconds = null;
      state.lastRunSourceIds = [];
      state.nextSourceOrder = 0;
      state.sourceSort = "added";
      state.runState = "idle";
      state.status = "영상을 추가하면 분석을 시작할 수 있습니다.";
      render();
    }

    function removeSource(sourceId) {
      if (state.busy || !sourceById(sourceId)) {
        return false;
      }
      cancelSourceValidation(sourceId);
      cancelPlaybackProxy(sourceId);
      if (state.selectedSourceId === sourceId && player && player.pause) {
        player.pause();
      }
      state.sources = state.sources.filter(function (source) { return source.id !== sourceId; });
      if (!sourceById(state.selectedSourceId)) {
        state.selectedSourceId = state.sources.length ? state.sources[0].id : "";
        state.selectedSceneId = "";
        state.playbackEndSeconds = null;
        state.pendingSeekSeconds = null;
        cancelPendingSeekTimer();
      }
      render();
      return true;
    }

    function filesFromInput(fileList) {
      return Array.prototype.map.call(fileList || [], function (file) {
        return {
          path: file.path || file.fullPath || file.name,
          name: file.name,
          size: file.size,
          modifiedAt: file.lastModified
        };
      });
    }

    function wireEvents() {
      on(elements.addVideoAnalysisFilesButton, "click", function () {
        elements.videoAnalysisFileInput.value = "";
        if (window.tfAgentOpenFileInput && window.tfAgentOpenFileInput(elements.videoAnalysisFileInput)) return;
        elements.videoAnalysisFileInput.click();
      });
      on(elements.videoAnalysisFileInput, "change", function () {
        var files = filesFromInput(elements.videoAnalysisFileInput.files);
        addSources(files);
      });
      on(elements.addVideoAnalysisFolderButton, "click", function () {
        if (typeof deps.chooseFolder === "function") {
          chooseFolder();
          return;
        }
        if (elements.videoAnalysisFolderInput && elements.videoAnalysisFolderInput.click) {
          elements.videoAnalysisFolderInput.value = "";
          state.status = "폴더 선택 창을 열었습니다. 폴더를 선택하면 영상을 확인합니다.";
          renderStatus();
          elements.videoAnalysisFolderInput.click();
          return;
        }
        chooseFolder();
      });
      on(elements.videoAnalysisFolderInput, "change", async function () {
        var collected = collectBrowserFolderSources(elements.videoAnalysisFolderInput.files, model, {
          maximumFiles: MAXIMUM_FOLDER_FILES,
          maximumEntries: MAXIMUM_FOLDER_ENTRIES,
          maximumDirectories: MAXIMUM_FOLDER_DIRECTORIES,
          maximumDepth: MAXIMUM_FOLDER_DEPTH
        });
        state.folderTruncated = collected.truncated;
        if (!collected.files.length) {
          state.status = "선택한 폴더에서 지원하는 영상을 찾지 못했습니다.";
          renderStatus();
          return;
        }
        state.status = String(collected.files.length) + "개 영상 후보를 폴더에서 찾았습니다.";
        renderStatus();
        await addSources(collected.files);
        if (collected.truncated) {
          state.status = "안전을 위해 최대 250개 영상과 제한된 폴더 범위만 추가했습니다.";
          renderStatus();
        }
      });
      on(elements.startVideoAnalysisButton, "click", startAnalysis);
      on(elements.cancelVideoAnalysisButton, "click", cancelAnalysis);
      on(elements.clearVideoAnalysisSourcesButton, "click", clearSources);
      on(elements.exportVideoAnalysisButton, "click", exportResults);
      on(elements.toggleAllVideoAnalysisSources, "change", function () {
        setAllSourcesSelected(elements.toggleAllVideoAnalysisSources.checked);
      });
      on(elements.videoAnalysisSourceSort, "change", function () {
        setSourceSort(elements.videoAnalysisSourceSort.value);
      });
      on(elements.videoAnalysisSourceList, "click", function (event) {
        var remove = event.target.closest("[data-remove-source-id]");
        var select = event.target.closest("[data-select-source-id]");
        if (remove) {
          removeSource(remove.getAttribute("data-remove-source-id"));
          return;
        }
        if (select) {
          selectSource(select.getAttribute("data-select-source-id"));
        }
      });
      on(elements.videoAnalysisSourceList, "change", function (event) {
        var checkbox = event.target.closest("[data-analysis-source-id]");
        if (checkbox) {
          setSourceAnalysisSelected(checkbox.getAttribute("data-analysis-source-id"), checkbox.checked);
        }
      });
      on(elements.videoAnalysisTracks, "click", function (event) {
        var block = event.target.closest("[data-scene-id]");
        if (block) {
          selectScene(block.getAttribute("data-scene-id"));
        }
      });
      on(elements.videoAnalysisTracks, "keydown", function (event) {
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          moveScene(-1);
        } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          moveScene(1);
        } else if (event.key === "Home") {
          event.preventDefault();
          selectBoundaryScene(false);
        } else if (event.key === "End") {
          event.preventDefault();
          selectBoundaryScene(true);
        }
      });
      on(elements.videoAnalysisTracks, "pointerdown", handleTimelinePointerDown);
      on(elements.videoAnalysisTracks, "pointermove", handleTimelinePointerMove);
      on(elements.videoAnalysisTracks, "pointerup", finishTimelinePointer);
      on(elements.videoAnalysisTracks, "pointercancel", finishTimelinePointer);
      on(elements.videoAnalysisTracks, "lostpointercapture", finishTimelinePointer);
      on(elements.videoAnalysisSceneList, "click", function (event) {
        var item = event.target.closest("[data-scene-list-id]");
        if (item) {
          selectScene(item.getAttribute("data-scene-list-id"));
        }
      });
      on(elements.videoAnalysisSceneDetailTab, "click", function () { setScenePanelTab("detail"); });
      on(elements.videoAnalysisSceneListTab, "click", function () { setScenePanelTab("list"); });
      on(elements.videoAnalysisSceneInspector, "keydown", function (event) {
        if (!event.target.closest || !event.target.closest('[role="tab"]')) {
          return;
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          setScenePanelTab(state.scenePanelTab === "detail" ? "list" : "detail");
          if (state.scenePanelTab === "detail" && elements.videoAnalysisSceneDetailTab) {
            elements.videoAnalysisSceneDetailTab.focus();
          } else if (elements.videoAnalysisSceneListTab) {
            elements.videoAnalysisSceneListTab.focus();
          }
        }
      });
      on(elements.previousVideoAnalysisSceneButton, "click", function () { moveScene(-1); });
      on(elements.nextVideoAnalysisSceneButton, "click", function () { moveScene(1); });
      on(elements.playVideoAnalysisSceneButton, "click", function () { playScene(); });
      on(elements.playSelectedVideoAnalysisSceneButton, "click", function () { playScene(); });
      on(elements.fitVideoAnalysisTimelineButton, "click", function () { setTimelineZoom(1); });
      on(elements.zoomOutVideoAnalysisTimelineButton, "click", function () { setTimelineZoom(state.timelineZoom - 0.5); });
      on(elements.zoomInVideoAnalysisTimelineButton, "click", function () { setTimelineZoom(state.timelineZoom + 0.5); });
      on(player, "timeupdate", handlePlayerTimeUpdate);
      on(player, "loadedmetadata", handlePlayerLoadedMetadata);
      on(player, "canplay", handlePlayerCanPlay);
      on(player, "error", handlePlayerError);
    }

    function init() {
      if (initialized) {
        return api;
      }
      initialized = true;
      rememberElements();
      wireEvents();
      render();
      return api;
    }

    function open() {
      render();
      return api;
    }

    function hydrateForQa(nextState) {
      Object.keys(nextState || {}).forEach(function (key) {
        state[key] = nextState[key];
      });
      if (state.busy && !state.cancelToken) {
        state.cancelToken = runtime.createCancelToken();
      }
      if (!state.selectedSourceId && state.sources.length) {
        state.selectedSourceId = state.sources[0].id;
      }
      state.sources.forEach(function (source, index) {
        if (source.selectedForAnalysis === undefined) {
          source.selectedForAnalysis = true;
        }
        if (source.queueOrder === undefined) {
          source.queueOrder = index;
        }
      });
      state.nextSourceOrder = Math.max(state.nextSourceOrder, state.sources.length);
      render();
      return state;
    }

    function destroy() {
      listeners.forEach(function (record) {
        record.target.removeEventListener(record.type, record.handler);
      });
      listeners = [];
      cancelAllValidations();
      cancelPlaybackProxy();
      state.timelineDragging = false;
      state.timelinePointerId = null;
      timelineDragLane = null;
      if (state.busy) {
        cancelAnalysis();
      }
      initialized = false;
    }

    var api = {
      init: init,
      open: open,
      destroy: destroy,
      getState: function () { return state; },
      addSources: addSources,
      startAnalysis: startAnalysis,
      cancelAnalysis: cancelAnalysis,
      playScene: playScene,
      handlePlayerTimeUpdate: handlePlayerTimeUpdate,
      hydrateForQa: hydrateForQa,
      selectSource: selectSource,
      selectScene: selectScene,
      setSourceAnalysisSelected: setSourceAnalysisSelected,
      setAllSourcesSelected: setAllSourcesSelected,
      setSourceSort: setSourceSort,
      setScenePanelTab: setScenePanelTab,
      seekTimelineAt: seekTimelineAt,
      chooseFolder: chooseFolder,
      removeSource: removeSource,
      handlePlayerError: handlePlayerError,
      setTimelineZoom: setTimelineZoom,
      render: render
    };

    return api;
  }

  return {
    create: create,
    codexBadgePresentation: codexBadgePresentation,
    collectBrowserFolderSources: collectBrowserFolderSources
  };
});
