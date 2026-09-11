(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentLibraryDesignPreviewModel = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var CACHE_VERSION = 1;
  var TEMP_MAX_AGE_MS = 60 * 60 * 1000;

  function createCache(options) {
    var fs = options && options.fs;
    var path = options && options.path;
    var crypto = options && options.crypto;
    var cacheDir = options && options.cacheDir ? path.resolve(options.cacheDir) : "";
    if (!fs || !path || !crypto || !cacheDir) {
      throw new Error("Library design preview cache dependencies are incomplete.");
    }

    function inside(parent, target) {
      var relative = path.relative(parent, path.resolve(target));
      return relative === "" || (relative.indexOf(".." + path.sep) !== 0 && relative !== ".." && !path.isAbsolute(relative));
    }

    function normalizedSourcePath(sourcePath) {
      var resolved = path.resolve(String(sourcePath || ""));
      return typeof process !== "undefined" && process.platform === "win32" ? resolved.toLowerCase() : resolved;
    }

    function describe(asset) {
      var sourcePath = path.resolve(String(asset && asset.path || ""));
      var stat = fs.statSync(sourcePath);
      var ext = String(asset && asset.ext || path.extname(sourcePath).slice(1)).toLowerCase();
      var sourceMtimeMs;
      var signature;
      if (!stat.isFile()) {
        throw new Error("Design preview source is not a file: " + sourcePath);
      }
      sourceMtimeMs = Math.round(Number(stat.mtimeMs || 0));
      signature = crypto.createHash("sha1").update([
        normalizedSourcePath(sourcePath),
        String(stat.size),
        String(sourceMtimeMs)
      ].join("|")).digest("hex");
      return {
        version: CACHE_VERSION,
        ext: ext,
        sourcePath: sourcePath,
        sourceSize: Number(stat.size || 0),
        sourceMtimeMs: sourceMtimeMs,
        signature: signature,
        proxyPath: path.join(cacheDir, signature + ".png"),
        metadataPath: path.join(cacheDir, signature + ".json")
      };
    }

    function sourceMatches(record) {
      var stat;
      try {
        stat = fs.statSync(record.sourcePath);
        return stat.isFile() && Number(stat.size || 0) === Number(record.sourceSize || 0) &&
          Math.round(Number(stat.mtimeMs || 0)) === Math.round(Number(record.sourceMtimeMs || 0));
      } catch (_) {
        return false;
      }
    }

    function readRecord(metadataPath) {
      try {
        return JSON.parse(fs.readFileSync(metadataPath, "utf8"));
      } catch (_) {
        return null;
      }
    }

    function isReady(descriptor) {
      var record;
      try {
        if (!fs.existsSync(descriptor.proxyPath) || !fs.existsSync(descriptor.metadataPath) ||
            fs.statSync(descriptor.proxyPath).size <= 0) {
          return false;
        }
        record = readRecord(descriptor.metadataPath);
        return !!record && record.version === CACHE_VERSION && record.signature === descriptor.signature &&
          path.resolve(record.proxyPath) === path.resolve(descriptor.proxyPath) && sourceMatches(record);
      } catch (_) {
        return false;
      }
    }

    function commit(descriptor, renderer) {
      var record;
      var temporaryPath;
      if (!fs.existsSync(descriptor.proxyPath) || fs.statSync(descriptor.proxyPath).size <= 0) {
        throw new Error("Design preview proxy is missing or empty.");
      }
      fs.mkdirSync(cacheDir, { recursive: true });
      record = {
        version: CACHE_VERSION,
        signature: descriptor.signature,
        ext: descriptor.ext,
        sourcePath: descriptor.sourcePath,
        sourceSize: descriptor.sourceSize,
        sourceMtimeMs: descriptor.sourceMtimeMs,
        proxyPath: descriptor.proxyPath,
        renderer: String(renderer || ""),
        generatedAt: new Date().toISOString()
      };
      temporaryPath = descriptor.metadataPath + ".tmp-" + String(Date.now());
      fs.writeFileSync(temporaryPath, JSON.stringify(record, null, 2), "utf8");
      if (fs.existsSync(descriptor.metadataPath)) {
        fs.unlinkSync(descriptor.metadataPath);
      }
      fs.renameSync(temporaryPath, descriptor.metadataPath);
      return record;
    }

    function removeFile(filePath, errors) {
      try {
        if (filePath && inside(cacheDir, filePath) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          fs.unlinkSync(filePath);
          return 1;
        }
      } catch (error) {
        if (errors) {
          errors.push(String(error && error.message || error));
        }
      }
      return 0;
    }

    function sourceIsManaged(sourcePath, managedRoots) {
      var roots = managedRoots || [];
      var i;
      for (i = 0; i < roots.length; i += 1) {
        if (roots[i] && inside(path.resolve(roots[i]), sourcePath)) {
          return true;
        }
      }
      return false;
    }

    function prune(managedRoots) {
      var result = { removed: 0, errors: [] };
      var names;
      var keep = {};
      var i;
      var name;
      var metadataPath;
      var record;
      var valid;
      var filePath;
      var stat;
      if (!fs.existsSync(cacheDir)) {
        return result;
      }
      try {
        names = fs.readdirSync(cacheDir);
      } catch (error) {
        result.errors.push(String(error && error.message || error));
        return result;
      }
      for (i = 0; i < names.length; i += 1) {
        name = names[i];
        if (!/\.json$/i.test(name)) {
          continue;
        }
        metadataPath = path.join(cacheDir, name);
        record = readRecord(metadataPath);
        valid = !!record && record.version === CACHE_VERSION && record.sourcePath && record.proxyPath &&
          inside(cacheDir, record.proxyPath) && sourceIsManaged(record.sourcePath, managedRoots) &&
          sourceMatches(record) && fs.existsSync(record.proxyPath) && fs.statSync(record.proxyPath).size > 0;
        if (valid) {
          keep[path.basename(record.proxyPath)] = true;
        } else {
          result.removed += removeFile(record && record.proxyPath, result.errors);
          result.removed += removeFile(metadataPath, result.errors);
        }
      }
      for (i = 0; i < names.length; i += 1) {
        name = names[i];
        filePath = path.join(cacheDir, name);
        if (/\.png$/i.test(name) && !keep[name]) {
          result.removed += removeFile(filePath, result.errors);
        } else if (/\.tmp-/i.test(name)) {
          try {
            stat = fs.statSync(filePath);
            if (Date.now() - Number(stat.mtimeMs || 0) > TEMP_MAX_AGE_MS) {
              result.removed += removeFile(filePath, result.errors);
            }
          } catch (_) {}
        }
      }
      return result;
    }

    return {
      describe: describe,
      isReady: isReady,
      commit: commit,
      prune: prune
    };
  }

  return {
    CACHE_VERSION: CACHE_VERSION,
    createCache: createCache
  };
});

// Library audio assets may play automatically when the pointer hovers a card.
// This small UI controller adds a persistent, bottom-right opt-out without
// changing click/keyboard initiated previews.
(function (root) {
  "use strict";

  var STORAGE_KEY = "premiereAgent.libraryHoverAudioMuted";
  var CONTROL_ID = "libraryHoverAudioMuteCheck";
  var STYLE_ID = "libraryHoverAudioMuteStyle";
  var interactionMode = "outside";
  var hoverAudioMuted = true;
  var lastLibraryAudio = null;
  var originalMediaPlay = null;
  var manualPreviewUntil = 0;

  if (!root || !root.document) {
    return;
  }

  function readPreference() {
    var stored;
    try {
      stored = root.localStorage.getItem(STORAGE_KEY);
      return stored === null ? true : stored === "true";
    } catch (_) {
      return true;
    }
  }

  function writePreference(value) {
    try {
      root.localStorage.setItem(STORAGE_KEY, value ? "true" : "false");
    } catch (_) {}
  }

  function isAudioElement(media) {
    return !!media && String(media.tagName || "").toLowerCase() === "audio";
  }

  function stopAudio(media) {
    if (!isAudioElement(media)) {
      return;
    }
    try {
      media.pause();
    } catch (_) {}
    try {
      media.currentTime = 0;
    } catch (_) {}
  }

  function stopLibraryAudio() {
    var audioElements;
    var i;
    stopAudio(lastLibraryAudio);
    try {
      audioElements = root.document.querySelectorAll("#libraryDetail audio");
      for (i = 0; i < audioElements.length; i += 1) {
        stopAudio(audioElements[i]);
      }
    } catch (_) {}
  }

  function resolvedPlayResult() {
    if (root.Promise && typeof root.Promise.resolve === "function") {
      return root.Promise.resolve();
    }
    return undefined;
  }

  function shouldBlockHoverAudio(media) {
    return hoverAudioMuted && interactionMode === "hover" && Date.now() >= manualPreviewUntil && isAudioElement(media);
  }

  function installPlayGuard() {
    var prototype;
    if (root.__tfLibraryHoverAudioGuardInstalled || !root.HTMLMediaElement) {
      return;
    }
    prototype = root.HTMLMediaElement.prototype;
    if (!prototype || typeof prototype.play !== "function") {
      return;
    }
    originalMediaPlay = prototype.play;
    prototype.play = function () {
      if (interactionMode === "hover" && isAudioElement(this)) {
        lastLibraryAudio = this;
      }
      if (shouldBlockHoverAudio(this)) {
        stopAudio(this);
        return resolvedPlayResult();
      }
      return originalMediaPlay.apply(this, arguments);
    };
    root.__tfLibraryHoverAudioGuardInstalled = true;
  }

  function ensureStyle() {
    var style;
    if (root.document.getElementById(STYLE_ID)) {
      return;
    }
    style = root.document.createElement("style");
    style.id = STYLE_ID;
    style.type = "text/css";
    style.textContent = [
      "#libraryDetail .library-hover-audio-mute-field {",
      "  order: 999;",
      "  display: inline-flex;",
      "  align-items: center;",
      "  justify-self: end;",
      "  gap: 5px;",
      "  min-height: 28px;",
      "  margin-left: auto;",
      "  padding: 4px 7px;",
      "  border: 1px solid var(--line);",
      "  border-radius: 6px;",
      "  background: var(--surface-2);",
      "  color: var(--muted);",
      "  font-size: 10.5px;",
      "  font-weight: 800;",
      "  line-height: 1.2;",
      "  white-space: nowrap;",
      "  cursor: pointer;",
      "}",
      "#libraryDetail .library-hover-audio-mute-field:hover {",
      "  border-color: var(--line-strong);",
      "  color: var(--text);",
      "}",
      "#libraryDetail .library-hover-audio-mute-field input {",
      "  width: 14px;",
      "  height: 14px;",
      "  margin: 0;",
      "  accent-color: var(--accent);",
      "}",
      "#libraryDetail .library-hover-audio-mute-field input:checked + span {",
      "  color: var(--accent);",
      "}"
    ].join("\n");
    (root.document.head || root.document.documentElement).appendChild(style);
  }

  function bindLibraryInteraction(grid) {
    function markHover() {
      interactionMode = "hover";
    }

    function markManual(event) {
      var key;
      if (event && event.type === "keydown") {
        key = String(event.key || event.keyCode || "");
        if (key !== "Enter" && key !== " " && key !== "Spacebar" && key !== "13" && key !== "32") {
          return;
        }
      }
      interactionMode = "manual";
      manualPreviewUntil = Date.now() + 1500;
    }

    grid.addEventListener("mouseover", markHover, true);
    grid.addEventListener("mouseenter", markHover, true);
    grid.addEventListener("mousemove", markHover, true);
    grid.addEventListener("mousedown", markManual, true);
    grid.addEventListener("pointerdown", markManual, true);
    grid.addEventListener("keydown", markManual, true);
    grid.addEventListener("mouseleave", function () {
      interactionMode = "outside";
      manualPreviewUntil = 0;
    }, true);

    root.document.addEventListener("mousedown", function (event) {
      if (!grid.contains(event.target)) {
        interactionMode = "outside";
        manualPreviewUntil = 0;
      }
    }, true);

    root.document.addEventListener("play", function (event) {
      var media = event && event.target;
      if (interactionMode === "hover" && isAudioElement(media)) {
        lastLibraryAudio = media;
      }
      if (shouldBlockHoverAudio(media)) {
        stopAudio(media);
      }
    }, true);

    if (typeof root.addEventListener === "function") {
      root.addEventListener("blur", function () {
        interactionMode = "outside";
        manualPreviewUntil = 0;
      });
    }
  }

  function createControl(pager) {
    var label = root.document.createElement("label");
    var input = root.document.createElement("input");
    var text = root.document.createElement("span");

    label.className = "checkbox-field inline-check library-hover-audio-mute-field";
    label.title = "체크하면 라이브러리 음성 파일의 마우스 호버 자동재생 소리를 끕니다. 클릭 미리듣기는 사용할 수 있습니다.";

    input.id = CONTROL_ID;
    input.type = "checkbox";
    input.checked = hoverAudioMuted;
    input.setAttribute("aria-label", "라이브러리 호버 음성 자동재생 끄기");

    text.textContent = "호버 음성 끄기";

    label.appendChild(input);
    label.appendChild(text);
    pager.appendChild(label);

    input.addEventListener("change", function () {
      hoverAudioMuted = !!input.checked;
      writePreference(hoverAudioMuted);
      if (hoverAudioMuted) {
        stopLibraryAudio();
      }
    });
  }

  function init() {
    var libraryGrid = root.document.getElementById("libraryAssetGrid");
    var libraryPager = root.document.querySelector("#libraryDetail .library-pager");

    if (!libraryGrid || !libraryPager || root.document.getElementById(CONTROL_ID)) {
      return;
    }

    hoverAudioMuted = readPreference();
    ensureStyle();
    installPlayGuard();
    bindLibraryInteraction(libraryGrid);
    createControl(libraryPager);
  }

  if (root.document.readyState === "loading") {
    root.document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
