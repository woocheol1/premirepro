(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) root.TFAgentSequenceVaultController = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
}(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var ROOT_STORAGE_KEY = "premiereAgent.sequenceVaultRoot";
  var VIEW_STORAGE_KEY = "premiereAgent.sequenceVaultView";
  var DEFAULT_COLLECTION = "기본 보관함";
  var MANIFEST_NAME = "manifest.json";
  var SAVE_PROGRESS_STEPS = 7;

  function create(options) {
    var deps = options || {};
    var model = deps.model || (typeof window !== "undefined" ? window.TFAgentSequenceVaultModel : null) || {};
    var fs = deps.fs;
    var path = deps.path;
    var state = {
      initialized: false,
      busy: false,
      root: "",
      context: null,
      packages: [],
      collections: [],
      collection: "all",
      selectedId: "",
      posterMode: "current",
      saveMode: "project",
      view: "card",
      query: "",
      currentPosterPath: "",
      saveProgressStep: 0
    };
    var ids = [
      "sequenceVaultDetail", "sequenceVaultRootInput", "chooseSequenceVaultRootButton",
      "sequenceVaultCurrentName", "sequenceVaultCurrentTimecode", "sequenceVaultCurrentMeta",
      "sequenceVaultCurrentPoster", "sequenceVaultPosterPlaceholder", "sequenceVaultPosterCurrentButton",
      "sequenceVaultPosterCustomButton", "sequenceVaultPosterTimecodeInput", "sequenceVaultProjectModeButton",
      "sequenceVaultMediaModeButton", "sequenceVaultModeNote", "refreshSequenceVaultContextButton",
      "saveSequenceVaultButton", "sequenceVaultSaveProgress", "sequenceVaultSaveProgressLabel",
      "sequenceVaultSaveProgressDetail", "sequenceVaultSaveProgressStep", "sequenceVaultSaveProgressMeter",
      "addSequenceVaultFolderButton", "sequenceVaultFolderList",
      "sequenceVaultSearchInput", "sequenceVaultCardViewButton", "sequenceVaultListViewButton",
      "refreshSequenceVaultButton", "sequenceVaultGrid", "sequenceVaultInspector",
      "sequenceVaultInspectorPoster", "sequenceVaultInspectorPlaceholder", "sequenceVaultInspectorTitle",
      "sequenceVaultInspectorHealth", "sequenceVaultInspectorMeta", "sequenceVaultDependencyStatus",
      "sequenceVaultInspectorPath", "revealSequenceVaultButton", "removeSequenceVaultButton", "importSequenceVaultButton",
      "sequenceVaultStatus"
    ];
    var els = {};

    function element(tag, className, text) {
      var item = document.createElement(tag);
      if (className) item.className = className;
      if (text !== undefined && text !== null) item.textContent = String(text);
      return item;
    }

    function on(item, eventName, handler) {
      if (item && item.addEventListener) item.addEventListener(eventName, handler);
    }

    function text(value) {
      return String(value === undefined || value === null ? "" : value).trim();
    }

    function pathKey(value) {
      var resolved = path.resolve(String(value || ""));
      return process.platform === "win32" ? resolved.toLowerCase() : resolved;
    }

    function defaultRoot() {
      var base;
      if (!fs || !path) return "";
      if (typeof process !== "undefined" && process.platform === "win32" && process.env && process.env.LOCALAPPDATA) {
        base = path.join(process.env.LOCALAPPDATA, "TFAgent");
      } else if (typeof process !== "undefined" && process.platform === "darwin") {
        base = path.join(require("os").homedir(), "Library", "Application Support", "TFAgent");
      } else {
        base = path.join(require("os").homedir(), ".local", "share", "TFAgent");
      }
      return path.join(base, "sequence-vault");
    }

    function setStatus(message, isError) {
      if (!els.sequenceVaultStatus) return;
      els.sequenceVaultStatus.textContent = String(message || "");
      els.sequenceVaultStatus.title = String(message || "");
      els.sequenceVaultStatus.classList.toggle("error", !!isError);
    }

    function setSaveProgress(step, label, detail, isError) {
      var current = Math.max(0, Math.min(SAVE_PROGRESS_STEPS, Number(step) || 0));
      state.saveProgressStep = current;
      if (!els.sequenceVaultSaveProgress) return;
      els.sequenceVaultSaveProgress.hidden = current === 0;
      els.sequenceVaultSaveProgress.classList.toggle("error", !!isError);
      if (els.sequenceVaultSaveProgressLabel) els.sequenceVaultSaveProgressLabel.textContent = String(label || "");
      if (els.sequenceVaultSaveProgressDetail) els.sequenceVaultSaveProgressDetail.textContent = String(detail || "");
      if (els.sequenceVaultSaveProgressStep) els.sequenceVaultSaveProgressStep.textContent = current + " / " + SAVE_PROGRESS_STEPS;
      if (els.sequenceVaultSaveProgressMeter) {
        els.sequenceVaultSaveProgressMeter.value = current;
        els.sequenceVaultSaveProgressMeter.setAttribute("aria-valuetext", current + " / " + SAVE_PROGRESS_STEPS + " · " + String(label || "") + (detail ? " · " + String(detail) : ""));
      }
    }

    function waitForProgressPaint() {
      return new Promise(function (resolve) {
        if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
          window.requestAnimationFrame(function () { resolve(); });
          return;
        }
        resolve();
      });
    }

    function setBusy(value) {
      state.busy = !!value;
      if (els.sequenceVaultDetail) els.sequenceVaultDetail.setAttribute("aria-busy", state.busy ? "true" : "false");
      [
        els.chooseSequenceVaultRootButton, els.refreshSequenceVaultContextButton, els.refreshSequenceVaultButton,
        els.addSequenceVaultFolderButton, els.sequenceVaultProjectModeButton, els.sequenceVaultMediaModeButton,
        els.sequenceVaultPosterCurrentButton, els.sequenceVaultPosterCustomButton
      ].forEach(function (button) {
        if (button) button.disabled = state.busy;
      });
      if (els.saveSequenceVaultButton) els.saveSequenceVaultButton.disabled = state.busy || !state.context;
      if (els.importSequenceVaultButton) els.importSequenceVaultButton.disabled = state.busy || !selectedPackage();
      if (els.revealSequenceVaultButton) els.revealSequenceVaultButton.disabled = state.busy || !selectedPackage();
      if (els.removeSequenceVaultButton) els.removeSequenceVaultButton.disabled = state.busy || !selectedPackage();
    }

    function parseHost(raw) {
      var result;
      try {
        result = typeof raw === "string" ? JSON.parse(raw) : raw;
      } catch (_) {
        throw new Error("Premiere 응답을 해석하지 못했습니다.");
      }
      if (!result || !result.ok) throw new Error(result && result.error ? result.error : "Premiere 작업이 실패했습니다.");
      return result.data || {};
    }

    async function hostData(name, payload) {
      if (typeof deps.hostCall !== "function") throw new Error("Premiere 호스트 연결이 준비되지 않았습니다.");
      return parseHost(await deps.hostCall(name, payload || {}));
    }

    function ensureRoot(value) {
      var next = text(value || state.root || defaultRoot());
      if (!fs || !path) throw new Error("CEP Node 파일 시스템 연동을 사용할 수 없습니다.");
      if (!next || !path.isAbsolute(next)) throw new Error("보관 위치는 절대 경로여야 합니다.");
      fs.mkdirSync(next, { recursive: true });
      state.root = path.resolve(next);
      if (els.sequenceVaultRootInput) els.sequenceVaultRootInput.value = state.root;
      try { localStorage.setItem(ROOT_STORAGE_KEY, state.root); } catch (_) {}
      return state.root;
    }

    function loadSettings() {
      var storedRoot = "";
      var storedView = "";
      try {
        storedRoot = localStorage.getItem(ROOT_STORAGE_KEY) || "";
        storedView = localStorage.getItem(VIEW_STORAGE_KEY) || "";
      } catch (_) {}
      state.view = storedView === "list" ? "list" : "card";
      ensureRoot(storedRoot || defaultRoot());
    }

    function resolvePackageFile(packagePath, relativePath) {
      var value = text(relativePath);
      var rootPath = path.resolve(packagePath);
      var resolved;
      var rootPrefix;
      if (!value || path.isAbsolute(value)) return "";
      resolved = path.resolve(rootPath, value);
      rootPrefix = pathKey(rootPath + path.sep);
      if (pathKey(resolved).indexOf(rootPrefix) !== 0) return "";
      return resolved;
    }

    function scanDirectory(directory, depth, manifests) {
      var names;
      var fullPath;
      var stat;
      var i;
      if (depth > 4 || !fs.existsSync(directory)) return;
      names = fs.readdirSync(directory);
      for (i = 0; i < names.length; i += 1) {
        if (!names[i] || /^\./.test(names[i]) || /\.partial$/i.test(names[i])) continue;
        fullPath = path.join(directory, names[i]);
        try { stat = fs.statSync(fullPath); } catch (_) { stat = null; }
        if (!stat || !stat.isDirectory()) continue;
        if (fs.existsSync(path.join(fullPath, MANIFEST_NAME))) {
          manifests.push(path.join(fullPath, MANIFEST_NAME));
        } else {
          scanDirectory(fullPath, depth + 1, manifests);
        }
      }
    }

    function folderSizeBytes(directory) {
      var pending = [directory];
      var total = 0;
      var current;
      var names;
      var fullPath;
      var stat;
      var i;
      while (pending.length) {
        current = pending.pop();
        try { names = fs.readdirSync(current); } catch (_) { names = []; }
        for (i = 0; i < names.length; i += 1) {
          fullPath = path.join(current, names[i]);
          try { stat = fs.lstatSync ? fs.lstatSync(fullPath) : fs.statSync(fullPath); } catch (_) { stat = null; }
          if (!stat || (stat.isSymbolicLink && stat.isSymbolicLink())) continue;
          if (stat.isDirectory()) pending.push(fullPath);
          else if (stat.isFile()) total += Math.max(0, Number(stat.size) || 0);
        }
      }
      return total;
    }

    function folderNames() {
      var names = [];
      var entries;
      var fullPath;
      var stat;
      var i;
      if (!state.root || !fs.existsSync(state.root)) return names;
      entries = fs.readdirSync(state.root);
      for (i = 0; i < entries.length; i += 1) {
        if (!entries[i] || /^\./.test(entries[i]) || /\.partial$/i.test(entries[i])) continue;
        fullPath = path.join(state.root, entries[i]);
        try { stat = fs.statSync(fullPath); } catch (_) { stat = null; }
        if (stat && stat.isDirectory()) names.push(entries[i]);
      }
      return names.sort(function (left, right) { return left.localeCompare(right); });
    }

    function scanPackages() {
      var manifests = [];
      var packages = [];
      var parsed;
      var normalized;
      var packagePath;
      var projectPath;
      var posterPath;
      var projectStat;
      var i;
      ensureRoot(state.root);
      scanDirectory(state.root, 0, manifests);
      for (i = 0; i < manifests.length; i += 1) {
        try {
          parsed = JSON.parse(fs.readFileSync(manifests[i], "utf8"));
          packagePath = path.dirname(manifests[i]);
          normalized = model.normalizeManifest(parsed, packagePath);
          if (!normalized) continue;
          projectPath = resolvePackageFile(packagePath, normalized.artifact.projectRelativePath || normalized.artifact.projectPath);
          posterPath = resolvePackageFile(packagePath, normalized.poster.path);
          projectStat = projectPath && fs.existsSync(projectPath) ? fs.statSync(projectPath) : null;
          normalized.resolvedProjectPath = projectPath;
          normalized.resolvedPosterPath = posterPath && fs.existsSync(posterPath) ? posterPath : "";
          normalized.folderSizeBytes = folderSizeBytes(packagePath);
          normalized.available = !!(projectStat && projectStat.isFile() && projectStat.size > 0 && normalized.sequence.exportedSequenceID);
          normalized.verified = normalized.verified && normalized.available;
          packages.push(normalized);
        } catch (_) {}
      }
      state.packages = packages;
      state.collections = folderNames();
      if (state.collection !== "all" && state.collections.indexOf(state.collection) < 0) state.collection = "all";
      if (state.selectedId && !selectedPackage()) state.selectedId = "";
      render();
      return packages;
    }

    function filteredPackages() {
      return model.filterPackages(state.packages, { query: state.query, collection: state.collection });
    }

    function selectedPackage() {
      var i;
      for (i = 0; i < state.packages.length; i += 1) {
        if (state.packages[i].packageId === state.selectedId) return state.packages[i];
      }
      return null;
    }

    function packageById(packageId) {
      var i;
      for (i = 0; i < state.packages.length; i += 1) {
        if (state.packages[i].packageId === packageId) return state.packages[i];
      }
      return null;
    }

    function openPackageFolder(item) {
      var stat;
      if (!item || !item.packagePath) return;
      try { stat = fs.statSync(item.packagePath); } catch (_) { stat = null; }
      if (!stat || !stat.isDirectory()) {
        setStatus("저장된 시퀀스 폴더를 찾지 못했습니다: " + item.packagePath, true);
        return;
      }
      if (typeof deps.openFolder !== "function") {
        setStatus("보관 폴더 열기를 사용할 수 없습니다.", true);
        return;
      }
      deps.openFolder(item.packagePath, setStatus);
    }

    function setPressed(button, active) {
      if (!button) return;
      button.classList.toggle("active", !!active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    }

    function renderContext() {
      var context = state.context;
      var sequence = context && context.sequence ? context.sequence : null;
      if (els.sequenceVaultCurrentName) els.sequenceVaultCurrentName.textContent = sequence ? sequence.name : "Premiere에서 시퀀스를 선택하세요";
      if (els.sequenceVaultCurrentTimecode) els.sequenceVaultCurrentTimecode.textContent = context ? context.playheadTimecode : "--:--:--:--";
      if (els.sequenceVaultCurrentMeta) {
        els.sequenceVaultCurrentMeta.textContent = sequence
          ? [sequence.width + "×" + sequence.height, Number(sequence.frameRate || 0).toFixed(3) + " fps", "V" + context.videoTrackCount + " · A" + context.audioTrackCount].join(" · ")
          : "Premiere의 저장된 프로젝트와 활성 시퀀스가 필요합니다.";
      }
      if (els.sequenceVaultPosterTimecodeInput && context && state.posterMode === "current") {
        els.sequenceVaultPosterTimecodeInput.value = context.playheadTimecode || model.formatTimecode(context.playheadTime, sequence.frameRate);
      }
      if (els.sequenceVaultCurrentPoster) {
        els.sequenceVaultCurrentPoster.hidden = !state.currentPosterPath;
        if (state.currentPosterPath) els.sequenceVaultCurrentPoster.src = deps.fileUrl(state.currentPosterPath);
      }
      if (els.sequenceVaultPosterPlaceholder) els.sequenceVaultPosterPlaceholder.hidden = !!state.currentPosterPath;
      if (els.saveSequenceVaultButton) els.saveSequenceVaultButton.disabled = state.busy || !context;
    }

    function renderModes() {
      setPressed(els.sequenceVaultPosterCurrentButton, state.posterMode === "current");
      setPressed(els.sequenceVaultPosterCustomButton, state.posterMode === "custom");
      setPressed(els.sequenceVaultProjectModeButton, state.saveMode === "project");
      setPressed(els.sequenceVaultMediaModeButton, state.saveMode === "media");
      if (els.sequenceVaultPosterTimecodeInput) els.sequenceVaultPosterTimecodeInput.disabled = state.busy || state.posterMode !== "custom";
      if (els.sequenceVaultModeNote) {
        els.sequenceVaultModeNote.textContent = state.saveMode === "media"
          ? "다른 PC로 옮기기 쉽게 저장합니다. 사용한 영상·음성을 함께 복사하므로 시간과 용량이 늘어납니다. 폰트·플러그인은 포함되지 않습니다."
          : "빠르게 저장합니다. 영상·음성은 복사하지 않으므로 다른 PC에서는 같은 원본 파일 경로가 필요합니다.";
      }
    }

    function renderFolders() {
      var counts = {};
      var allButton;
      var button;
      var label;
      var count;
      var i;
      if (!els.sequenceVaultFolderList) return;
      els.sequenceVaultFolderList.textContent = "";
      state.packages.forEach(function (item) { counts[item.collection] = (counts[item.collection] || 0) + 1; });
      allButton = element("button", "sequence-vault-folder-button" + (state.collection === "all" ? " active" : ""));
      allButton.type = "button";
      allButton.dataset.collection = "all";
      allButton.appendChild(element("span", "", "모든 시퀀스"));
      allButton.appendChild(element("b", "", state.packages.length));
      els.sequenceVaultFolderList.appendChild(allButton);
      for (i = 0; i < state.collections.length; i += 1) {
        label = state.collections[i];
        count = counts[label] || 0;
        button = element("button", "sequence-vault-folder-button" + (state.collection === label ? " active" : ""));
        button.type = "button";
        button.dataset.collection = label;
        button.appendChild(element("span", "", label));
        button.appendChild(element("b", "", count));
        els.sequenceVaultFolderList.appendChild(button);
      }
    }

    function cardFor(item) {
      var card = element("article", "sequence-vault-card" + (state.selectedId === item.packageId ? " active" : ""));
      var selectButton = element("button", "sequence-vault-card-select");
      var poster = element("div", "sequence-vault-card-poster");
      var copy = element("div", "sequence-vault-card-copy");
      var meta = element("div", "sequence-vault-card-meta");
      var health = element("div", "sequence-vault-card-health");
      var footer = element("div", "sequence-vault-card-footer");
      var folderButton = element("button", "sequence-vault-card-folder-button", "폴더 열기");
      var image;
      var resolution = item.sequence.width && item.sequence.height ? item.sequence.width + "×" + item.sequence.height : "해상도 미상";
      var status = item.verified ? "검증됨" : "복구 필요";
      var statusState = item.verified && !item.dependencies.offlineCount ? "good" : "warning";
      card.dataset.packageFolder = item.packagePath;
      card.title = item.packagePath;
      selectButton.type = "button";
      selectButton.dataset.packageId = item.packageId;
      selectButton.setAttribute("aria-pressed", state.selectedId === item.packageId ? "true" : "false");
      selectButton.setAttribute("aria-label", item.sequence.name + " 시퀀스 선택");
      folderButton.type = "button";
      folderButton.dataset.openPackageFolder = item.packageId;
      folderButton.setAttribute("aria-label", item.sequence.name + " 저장 폴더 열기");
      if (item.resolvedPosterPath) {
        image = element("img");
        image.alt = "";
        image.src = deps.fileUrl(item.resolvedPosterPath);
        poster.appendChild(image);
      }
      poster.appendChild(element("span", "", item.poster.timecode || model.formatTimecode(item.poster.timeSeconds, item.sequence.frameRate)));
      copy.appendChild(element("strong", "", item.sequence.name));
      meta.appendChild(element("span", "", resolution));
      meta.appendChild(element("span", "", Number(item.sequence.frameRate || 0).toFixed(3) + " fps"));
      health.appendChild(element("span", "", item.mode === "media" ? "원본 복사" : "링크 유지"));
      health.appendChild(element("span", "", item.dependencies.offlineCount ? "오프라인 " + item.dependencies.offlineCount : status));
      health.lastChild.dataset.state = statusState;
      copy.appendChild(meta);
      copy.appendChild(health);
      selectButton.appendChild(poster);
      selectButton.appendChild(copy);
      footer.appendChild(element("span", "sequence-vault-card-size", model.formatBytes(item.folderSizeBytes)));
      footer.firstChild.title = "개별 저장 폴더 용량";
      footer.appendChild(folderButton);
      card.appendChild(selectButton);
      card.appendChild(footer);
      return card;
    }

    function renderPackages() {
      var items = filteredPackages();
      var empty;
      var i;
      if (!els.sequenceVaultGrid) return;
      els.sequenceVaultGrid.textContent = "";
      els.sequenceVaultGrid.classList.toggle("list-view", state.view === "list");
      setPressed(els.sequenceVaultCardViewButton, state.view === "card");
      setPressed(els.sequenceVaultListViewButton, state.view === "list");
      if (!items.length) {
        els.sequenceVaultGrid.classList.add("empty");
        empty = element("div", "sequence-vault-empty");
        empty.appendChild(element("strong", "", state.query ? "검색 결과가 없습니다" : "저장된 시퀀스가 없습니다"));
        empty.appendChild(element("span", "", state.query ? "검색어를 바꿔 보세요." : "위에서 현재 시퀀스를 저장하면 포스터 카드로 표시됩니다."));
        els.sequenceVaultGrid.appendChild(empty);
        return;
      }
      els.sequenceVaultGrid.classList.remove("empty");
      for (i = 0; i < items.length; i += 1) els.sequenceVaultGrid.appendChild(cardFor(items[i]));
    }

    function appendMeta(list, label, value) {
      list.appendChild(element("dt", "", label));
      list.appendChild(element("dd", "", value));
    }

    function renderInspector() {
      var item = selectedPackage();
      var image;
      var resolution;
      var dependencyText;
      if (!els.sequenceVaultInspector) return;
      els.sequenceVaultInspector.classList.toggle("empty-selection", !item);
      if (els.sequenceVaultInspectorPoster) els.sequenceVaultInspectorPoster.hidden = true;
      if (els.sequenceVaultInspectorPlaceholder) els.sequenceVaultInspectorPlaceholder.hidden = false;
      if (els.sequenceVaultInspectorTitle) els.sequenceVaultInspectorTitle.textContent = item ? item.sequence.name : "선택 없음";
      if (els.sequenceVaultInspectorMeta) els.sequenceVaultInspectorMeta.textContent = "";
      if (!item) {
        if (els.sequenceVaultInspectorHealth) {
          els.sequenceVaultInspectorHealth.textContent = "대기";
          els.sequenceVaultInspectorHealth.dataset.state = "neutral";
        }
        if (els.sequenceVaultDependencyStatus) els.sequenceVaultDependencyStatus.textContent = "패키지 상태를 확인하면 여기에 표시됩니다.";
        if (els.sequenceVaultInspectorPath) els.sequenceVaultInspectorPath.textContent = "-";
        if (els.revealSequenceVaultButton) els.revealSequenceVaultButton.disabled = true;
        if (els.removeSequenceVaultButton) els.removeSequenceVaultButton.disabled = true;
        if (els.importSequenceVaultButton) els.importSequenceVaultButton.disabled = true;
        return;
      }
      if (item.resolvedPosterPath && els.sequenceVaultInspectorPoster) {
        image = els.sequenceVaultInspectorPoster;
        image.src = deps.fileUrl(item.resolvedPosterPath);
        image.hidden = false;
        if (els.sequenceVaultInspectorPlaceholder) els.sequenceVaultInspectorPlaceholder.hidden = true;
      }
      if (els.sequenceVaultInspectorHealth) {
        els.sequenceVaultInspectorHealth.textContent = item.verified ? "검증됨" : "복구 필요";
        els.sequenceVaultInspectorHealth.dataset.state = item.verified && !item.dependencies.offlineCount ? "good" : "warning";
      }
      resolution = item.sequence.width && item.sequence.height ? item.sequence.width + "×" + item.sequence.height : "-";
      appendMeta(els.sequenceVaultInspectorMeta, "길이", model.formatTimecode(item.sequence.durationSeconds, item.sequence.frameRate));
      appendMeta(els.sequenceVaultInspectorMeta, "포맷", resolution + " · " + Number(item.sequence.frameRate || 0).toFixed(3) + " fps");
      appendMeta(els.sequenceVaultInspectorMeta, "원본 처리", item.mode === "media" ? "보관 폴더에 복사" : "기존 위치 참조");
      appendMeta(els.sequenceVaultInspectorMeta, "Premiere", item.host.premiereVersion ? item.host.premiereVersion + (item.host.premiereBuild ? " · " + item.host.premiereBuild : "") : "-");
      appendMeta(els.sequenceVaultInspectorMeta, "생성", item.createdAt ? new Date(item.createdAt).toLocaleString() : "-");
      appendMeta(els.sequenceVaultInspectorMeta, "폴더 용량", model.formatBytes(item.folderSizeBytes));
      dependencyText = "미디어 " + item.dependencies.mediaCount + "개 · " + (item.dependencies.offlineCount ? "오프라인 " + item.dependencies.offlineCount + "개" : "오프라인 없음");
      if (item.dependencies.warnings.length) dependencyText += "\n" + item.dependencies.warnings.join("\n");
      if (els.sequenceVaultDependencyStatus) els.sequenceVaultDependencyStatus.textContent = dependencyText;
      if (els.sequenceVaultInspectorPath) els.sequenceVaultInspectorPath.textContent = item.packagePath;
      if (els.revealSequenceVaultButton) els.revealSequenceVaultButton.disabled = state.busy;
      if (els.removeSequenceVaultButton) els.removeSequenceVaultButton.disabled = state.busy;
      if (els.importSequenceVaultButton) els.importSequenceVaultButton.disabled = state.busy || !item.available;
    }

    function render() {
      renderContext();
      renderModes();
      renderFolders();
      renderPackages();
      renderInspector();
    }

    async function refreshContext(silent) {
      try {
        if (!silent) setStatus("현재 Premiere 시퀀스를 확인하는 중입니다.");
        state.context = await hostData("getSequenceVaultContext", {});
        renderContext();
        if (!silent) setStatus("현재 시퀀스를 저장할 준비가 되었습니다.");
        return state.context;
      } catch (error) {
        state.context = null;
        renderContext();
        setStatus(error.message || String(error), true);
        return null;
      }
    }

    function timestamp() {
      var date = new Date();
      function pad(value) { return String(value).length < 2 ? "0" + value : String(value); }
      return date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + "-" + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
    }

    function packageRelative(base, target) {
      var relative = path.relative(base, target).replace(/\\/g, "/");
      if (!relative || relative.indexOf("../") === 0 || path.isAbsolute(relative)) throw new Error("패키지 밖의 파일은 manifest에 기록할 수 없습니다.");
      return relative;
    }

    function selectedPosterSeconds(context) {
      var value;
      if (state.posterMode === "current") return Number(context.playheadTime || 0);
      value = model.parseTimecode(els.sequenceVaultPosterTimecodeInput ? els.sequenceVaultPosterTimecodeInput.value : "", context.sequence.frameRate);
      if (value !== null) value -= Number(context.sequence.zeroPointSeconds || 0);
      if (value === null || value < 0 || value > context.sequence.durationSeconds) throw new Error("포스터 프레임 시간은 시퀀스 길이 안의 시:분:초:프레임 값이어야 합니다.");
      return value;
    }

    async function saveCurrentSequence() {
      var context;
      var collection;
      var collectionPath;
      var packageId;
      var baseName;
      var finalPath;
      var stagingPath;
      var posterResult;
      var exportResult;
      var inspectResult;
      var posterSeconds;
      var projectOutput;
      var manifest;
      var manifestTemp;
      try {
        setBusy(true);
        setSaveProgress(1, "시퀀스 정보 확인", "활성 시퀀스와 원본 파일 목록을 Premiere에서 읽고 있습니다.");
        setStatus("시퀀스 저장을 시작했습니다. 아래 진행 단계에서 현재 작업을 확인할 수 있습니다.");
        await waitForProgressPaint();
        if (els.sequenceVaultSaveProgress && typeof els.sequenceVaultSaveProgress.scrollIntoView === "function") {
          var progressRect = els.sequenceVaultSaveProgress.getBoundingClientRect();
          var progressOwner = els.sequenceVaultSaveProgress.closest ? els.sequenceVaultSaveProgress.closest(".detail-panel") : null;
          var ownerRect = progressOwner ? progressOwner.getBoundingClientRect() : null;
          if (!ownerRect || progressRect.top < ownerRect.top || progressRect.bottom > ownerRect.bottom) {
            els.sequenceVaultSaveProgress.scrollIntoView({ block: "center", inline: "nearest" });
          }
        }
        context = await hostData("getSequenceVaultContext", {});
        state.context = context;
        setSaveProgress(2, "보관 폴더 준비", "‘" + context.sequence.name + "’ 저장용 임시 폴더를 만들고 있습니다.");
        await waitForProgressPaint();
        collection = state.collection === "all" ? DEFAULT_COLLECTION : state.collection;
        collectionPath = path.join(ensureRoot(state.root), model.safeSegment(collection, DEFAULT_COLLECTION));
        fs.mkdirSync(collectionPath, { recursive: true });
        packageId = "seq-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1000000).toString(36);
        baseName = model.safeSegment(context.sequence.name, "Sequence") + "-" + timestamp();
        finalPath = path.join(collectionPath, baseName);
        stagingPath = finalPath + ".partial";
        if (fs.existsSync(finalPath) || fs.existsSync(stagingPath)) throw new Error("같은 이름의 패키지가 이미 있습니다. 1초 뒤 다시 시도해 주세요.");
        fs.mkdirSync(stagingPath, { recursive: false });
        posterSeconds = selectedPosterSeconds(context);
        setSaveProgress(3, "포스터 프레임 저장", "선택한 타임코드의 포스터 이미지를 생성하고 있습니다.");
        posterResult = await hostData("captureSequenceVaultPoster", {
          outputPath: path.join(stagingPath, "poster.png"),
          timeSeconds: posterSeconds
        });
        setSaveProgress(4, state.saveMode === "media" ? "원본 미디어 복사" : "시퀀스 프로젝트 저장", state.saveMode === "media"
          ? String(Number(context.dependencies && context.dependencies.mediaCount || 0)) + "개 원본 영상·음성을 보관 폴더로 복사하고 있습니다. 파일 크기와 PC 속도에 따라 오래 걸릴 수 있습니다."
          : "시퀀스 구조를 별도 Premiere 프로젝트로 저장하고 있습니다. 원본 영상·음성은 복사하지 않습니다.");
        if (state.saveMode === "media") {
          exportResult = await hostData("exportSequenceVaultProject", {
            mode: "media",
            destinationPath: path.join(stagingPath, "collected")
          });
        } else {
          projectOutput = path.join(stagingPath, "sequence.prproj");
          exportResult = await hostData("exportSequenceVaultProject", {
            mode: "project",
            outputPath: projectOutput
          });
        }
        setSaveProgress(5, "저장 결과 확인", "내보낸 프로젝트를 다시 열어 시퀀스 이름과 길이를 확인하고 있습니다.");
        inspectResult = await hostData("inspectSequenceVaultProject", {
          projectPath: exportResult.projectPath,
          originalProjectPath: context.projectPath,
          originalProjectDocumentID: context.projectDocumentID,
          expected: {
            name: context.sequence.name,
            durationSeconds: context.sequence.durationSeconds,
            frameRate: context.sequence.frameRate,
            width: context.sequence.width,
            height: context.sequence.height
          }
        });
        setSaveProgress(6, "패키지 마무리", "검증 정보와 포스터 경로를 기록한 뒤 임시 폴더를 정식 보관함 항목으로 바꾸고 있습니다.");
        await waitForProgressPaint();
        manifest = {
          format: model.FORMAT,
          formatVersion: model.VERSION,
          packageId: packageId,
          collection: collection,
          createdAt: new Date().toISOString(),
          mode: state.saveMode,
          verified: true,
          host: {
            premiereVersion: context.premiereVersion,
            premiereBuild: context.premiereBuild,
            sourceProjectName: context.projectName
          },
          sequence: {
            name: context.sequence.name,
            sourceSequenceID: context.sequence.sequenceID,
            exportedSequenceID: inspectResult.exportedSequenceID,
            durationSeconds: context.sequence.durationSeconds,
            frameRate: context.sequence.frameRate,
            width: context.sequence.width,
            height: context.sequence.height
          },
          poster: {
            path: packageRelative(stagingPath, posterResult.path),
            timeSeconds: posterResult.timeSeconds,
            timecode: posterResult.timecode
          },
          artifact: {
            projectPath: packageRelative(stagingPath, exportResult.projectPath),
            projectRelativePath: packageRelative(stagingPath, exportResult.projectPath)
          },
          dependencies: context.dependencies || { mediaCount: 0, offlineCount: 0, warnings: [] }
        };
        manifestTemp = path.join(stagingPath, MANIFEST_NAME + ".tmp");
        fs.writeFileSync(manifestTemp, JSON.stringify(manifest, null, 2), "utf8");
        fs.renameSync(manifestTemp, path.join(stagingPath, MANIFEST_NAME));
        fs.renameSync(stagingPath, finalPath);
        state.currentPosterPath = path.join(finalPath, manifest.poster.path);
        state.selectedId = packageId;
        scanPackages();
        setSaveProgress(7, "저장 완료", "‘" + context.sequence.name + "’ 시퀀스 패키지를 안전하게 마무리했습니다.");
        setStatus("‘" + context.sequence.name + "’ 시퀀스를 " + collection + "에 저장했습니다.");
      } catch (error) {
        setSaveProgress(state.saveProgressStep || 1, "저장 중단", error.message || String(error), true);
        setStatus("시퀀스 저장 실패: " + (error.message || String(error)) + " 완료되지 않은 임시 폴더는 보관함 목록에 표시되지 않습니다.", true);
      } finally {
        setBusy(false);
        render();
      }
    }

    async function importSelected() {
      var item = selectedPackage();
      var result;
      var isolatedProjectPath = "";
      var dependencyCount;
      if (!item || !item.available) return;
      try {
        setBusy(true);
        setStatus("‘" + item.sequence.name + "’ 시퀀스를 현재 프로젝트로 가져오는 중입니다.");
        if (!text(deps.tempRoot)) throw new Error("선택 시퀀스 임시 폴더를 사용할 수 없습니다.");
        fs.mkdirSync(deps.tempRoot, { recursive: true });
        isolatedProjectPath = path.join(
          deps.tempRoot,
          "tf-sequence-vault-selected-import-" + model.safeSegment(item.packageId, "sequence") + "-" + Date.now() + ".prproj"
        );
        result = await hostData("importSequenceVaultProject", {
          projectPath: item.resolvedProjectPath,
          sequenceIDs: [item.sequence.exportedSequenceID],
          expectedName: item.sequence.name,
          destinationBinName: item.sequence.name,
          isolatedProjectPath: isolatedProjectPath
        });
        dependencyCount = Math.max(0, Number(result.dependencyImportedCount) || 0);
        setStatus("가져오기 완료: 선택 시퀀스 1개" + (dependencyCount ? "와 필수 중첩 시퀀스 " + dependencyCount + "개" : "") + "를 ‘" + (result.destinationBinPath || "TF 시퀀스 보관함") + "’ 빈에 정리했습니다.");
      } catch (error) {
        setStatus("시퀀스 가져오기 실패: " + (error.message || String(error)), true);
      } finally {
        if (isolatedProjectPath && fs.existsSync(isolatedProjectPath)) {
          try { fs.unlinkSync(isolatedProjectPath); } catch (_) {}
        }
        setBusy(false);
        renderInspector();
      }
    }

    function removeSelected() {
      var item = selectedPackage();
      var rootPath;
      var packagePath;
      var rootPrefix;
      var trashRoot;
      var trashPath;
      var confirmed;
      if (!item || state.busy) return;
      confirmed = typeof window === "undefined" || !window.confirm || window.confirm(
        "‘" + item.sequence.name + "’을 보관함 목록에서 제거할까요?\n파일은 보관 위치의 .trash 폴더로 옮겨져 직접 복구할 수 있습니다."
      );
      if (!confirmed) return;
      try {
        rootPath = path.resolve(ensureRoot(state.root));
        packagePath = path.resolve(item.packagePath);
        rootPrefix = pathKey(rootPath + path.sep);
        if (packagePath === rootPath || pathKey(packagePath).indexOf(rootPrefix) !== 0) {
          throw new Error("보관 위치 밖의 폴더는 제거할 수 없습니다.");
        }
        if (!fs.existsSync(path.join(packagePath, MANIFEST_NAME))) {
          throw new Error("선택한 패키지의 manifest.json을 찾지 못했습니다.");
        }
        trashRoot = path.join(rootPath, ".trash");
        fs.mkdirSync(trashRoot, { recursive: true });
        trashPath = path.join(
          trashRoot,
          model.safeSegment(item.sequence.name, "sequence") + "-" + model.safeSegment(item.packageId, "package") + "-" + timestamp()
        );
        if (fs.existsSync(trashPath)) trashPath += "-" + Date.now();
        fs.renameSync(packagePath, trashPath);
        state.selectedId = "";
        scanPackages();
        setStatus("‘" + item.sequence.name + "’을 보관함에서 제거했습니다. .trash 폴더에서 직접 복구할 수 있습니다.");
      } catch (error) {
        setStatus("보관함 제거 실패: " + (error.message || String(error)), true);
      }
    }

    async function chooseRoot() {
      var selected;
      try {
        setBusy(true);
        if (typeof deps.chooseFolder !== "function") throw new Error("폴더 선택기를 사용할 수 없습니다.");
        setStatus("보관 위치 선택 창을 열었습니다. 폴더를 선택하면 자동으로 연결됩니다.");
        selected = await deps.chooseFolder();
        if (!selected) {
          setStatus("보관 위치 선택을 취소했습니다.");
          return;
        }
        ensureRoot(selected);
        state.collection = "all";
        state.selectedId = "";
        scanPackages();
        setStatus("보관 위치를 변경했습니다.");
      } catch (error) {
        setStatus(error.message || String(error), true);
      } finally {
        setBusy(false);
        render();
      }
    }

    function applyTypedRoot() {
      try {
        ensureRoot(els.sequenceVaultRootInput ? els.sequenceVaultRootInput.value : "");
        state.collection = "all";
        state.selectedId = "";
        scanPackages();
        setStatus("보관 위치를 연결했습니다.");
      } catch (error) {
        setStatus(error.message || String(error), true);
      }
    }

    function addFolder() {
      var requested = typeof window !== "undefined" && window.prompt ? window.prompt("새 보관 폴더 이름", "새 보관함") : "";
      var name;
      if (!requested) return;
      try {
        name = model.safeSegment(requested, "새 보관함");
        fs.mkdirSync(path.join(ensureRoot(state.root), name), { recursive: true });
        state.collection = name;
        scanPackages();
        setStatus("‘" + name + "’ 보관 폴더를 만들었습니다.");
      } catch (error) {
        setStatus(error.message || String(error), true);
      }
    }

    function wire() {
      var searchComposing = false;
      on(els.chooseSequenceVaultRootButton, "click", chooseRoot);
      on(els.sequenceVaultRootInput, "change", applyTypedRoot);
      on(els.sequenceVaultRootInput, "keydown", function (event) { if (event.key === "Enter") applyTypedRoot(); });
      on(els.refreshSequenceVaultContextButton, "click", function () { refreshContext(false); });
      on(els.refreshSequenceVaultButton, "click", function () { scanPackages(); setStatus("보관함 목록을 새로고침했습니다."); });
      on(els.saveSequenceVaultButton, "click", saveCurrentSequence);
      on(els.importSequenceVaultButton, "click", importSelected);
      on(els.removeSequenceVaultButton, "click", removeSelected);
      on(els.revealSequenceVaultButton, "click", function () {
        openPackageFolder(selectedPackage());
      });
      on(els.addSequenceVaultFolderButton, "click", addFolder);
      on(els.sequenceVaultPosterCurrentButton, "click", function () { state.posterMode = "current"; renderModes(); renderContext(); });
      on(els.sequenceVaultPosterCustomButton, "click", function () { state.posterMode = "custom"; renderModes(); if (els.sequenceVaultPosterTimecodeInput) els.sequenceVaultPosterTimecodeInput.focus(); });
      on(els.sequenceVaultProjectModeButton, "click", function () { state.saveMode = "project"; renderModes(); });
      on(els.sequenceVaultMediaModeButton, "click", function () { state.saveMode = "media"; renderModes(); });
      on(els.sequenceVaultSearchInput, "compositionstart", function () { searchComposing = true; });
      on(els.sequenceVaultSearchInput, "compositionend", function () {
        searchComposing = false;
        state.query = els.sequenceVaultSearchInput.value || "";
        renderPackages();
      });
      on(els.sequenceVaultSearchInput, "input", function () {
        if (searchComposing) return;
        state.query = els.sequenceVaultSearchInput.value || "";
        renderPackages();
      });
      on(els.sequenceVaultCardViewButton, "click", function () { state.view = "card"; try { localStorage.setItem(VIEW_STORAGE_KEY, state.view); } catch (_) {} renderPackages(); });
      on(els.sequenceVaultListViewButton, "click", function () { state.view = "list"; try { localStorage.setItem(VIEW_STORAGE_KEY, state.view); } catch (_) {} renderPackages(); });
      on(els.sequenceVaultFolderList, "click", function (event) {
        var button = event.target && event.target.closest ? event.target.closest("[data-collection]") : null;
        if (!button) return;
        state.collection = button.dataset.collection || "all";
        renderFolders();
        renderPackages();
      });
      on(els.sequenceVaultGrid, "click", function (event) {
        var folderButton = event.target && event.target.closest ? event.target.closest("[data-open-package-folder]") : null;
        var button = event.target && event.target.closest ? event.target.closest("[data-package-id]") : null;
        if (folderButton) {
          openPackageFolder(packageById(folderButton.dataset.openPackageFolder || ""));
          return;
        }
        if (!button) return;
        state.selectedId = button.dataset.packageId || "";
        renderPackages();
        renderInspector();
      });
    }

    function init() {
      var i;
      if (state.initialized) return true;
      if (!fs || !path || !model.normalizeManifest) {
        setStatus("시퀀스 보관함 파일 모듈을 불러오지 못했습니다.", true);
        return false;
      }
      for (i = 0; i < ids.length; i += 1) els[ids[i]] = document.getElementById(ids[i]);
      if (!els.sequenceVaultDetail) return false;
      loadSettings();
      wire();
      state.initialized = true;
      scanPackages();
      render();
      return true;
    }

    async function open() {
      if (!init()) return;
      scanPackages();
      await refreshContext(true);
      render();
    }

    return {
      init: init,
      open: open,
      refresh: scanPackages,
      state: state
    };
  }

  return { create: create };
}));
