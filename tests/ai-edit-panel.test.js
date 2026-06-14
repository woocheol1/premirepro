const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");

const repoRoot = path.resolve(__dirname, "..");

function read(filePath) {
  return fs.readFileSync(path.join(repoRoot, filePath), "utf8");
}

function createFrameCaptureHostSandbox(options = {}) {
  const host = read("host/index.jsx");
  const files = new Map();
  const exportCalls = [];
  const outputPath = options.outputPath || "C:\\Temp\\tf-frame-source.png";
  const sequence = {
    name: "Harness Sequence",
    sequenceID: "seq-frame",
    timebase: 30,
    end: { seconds: 60 },
    zeroPoint: { seconds: 0 },
    getPlayerPosition() {
      return { seconds: 7.5, ticks: String(Math.round(7.5 * 254016000000)) };
    },
    getSettings() {
      return {
        videoFrameRate: { seconds: 1 / 30 },
        videoDisplayFormat: 104
      };
    }
  };

  function FileMock(filePath) {
    this.fsName = String(filePath || "");
    this.name = path.win32.basename(this.fsName);
    this.parent = {
      fsName: path.win32.dirname(this.fsName),
      exists: true,
      create() {
        return true;
      }
    };
  }

  Object.defineProperty(FileMock.prototype, "exists", {
    get() {
      return files.has(this.fsName);
    }
  });

  Object.defineProperty(FileMock.prototype, "length", {
    get() {
      return files.get(this.fsName) || 0;
    }
  });

  const qeSequence = {
    CTI: { timecode: "00:00:07:15" },
    exportFramePNG() {
      const args = Array.prototype.slice.call(arguments);
      exportCalls.push(args);
      if (options.throwOnOneArg && args.length < 2) {
        throw new Error("Not Enough Parameters");
      }
      if (options.doubleExtensionOutput && args.length === 2) {
        files.set(args[1] + ".png", 128);
        return true;
      }
      if (options.createExpectedOutput && args.length === 2) {
        files.set(args[1], 128);
        return true;
      }
      return false;
    }
  };

  const sandbox = {
    console,
    JSON,
    Math,
    Date,
    String,
    Number,
    Boolean,
    Object,
    Array,
    isNaN,
    parseInt,
    parseFloat,
    isFinite,
    app: {
      enableQE() {},
      project: {
        activeSequence: sequence
      }
    },
    qe: {
      project: {
        getActiveSequence() {
          return qeSequence;
        }
      }
    },
    Time: function Time() {
      this.seconds = 0;
      this.ticks = "0";
      this.getFormatted = function () {
        return "00:00:07:15";
      };
    },
    File: FileMock,
    Folder: function Folder() {}
  };

  vm.runInNewContext(host, sandbox);
  return { sandbox, files, exportCalls, outputPath };
}

function createPremiereEffectHostSandbox(options = {}) {
  const host = read("host/index.jsx");
  const effectCalls = [];
  const myDocumentsPath = options.myDocumentsPath || "C:\\Fixture\\Documents";
  const userDataPath = options.userDataPath || "C:\\Fixture\\UserData";
  const appDataPath = options.appDataPath || "C:\\Fixture\\AppData";
  const folderTree = options.folderTree || {};
  const fileContents = new Map(Object.entries(options.fileContents || {}));
  const selected = [];
  const videoComponentState = {
    numItems: Number.isFinite(options.videoComponentCount) ? options.videoComponentCount : 0
  };
  const audioComponentState = {
    numItems: Number.isFinite(options.audioComponentCount) ? options.audioComponentCount : 0
  };
  const clip = {
    name: "Selected Clip",
    mediaType: "Video",
    nodeId: "clip-1",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: videoComponentState,
    isSelected() {
      return selected.length > 0;
    }
  };
  if (options.selected !== false) {
    selected.push(clip);
  }
  const audioClip = {
    name: "Selected Audio Clip",
    mediaType: "Audio",
    nodeId: "audio-clip-1",
    start: { seconds: 1 },
    end: { seconds: 5 },
    inPoint: { seconds: 0 },
    outPoint: { seconds: 4 },
    components: audioComponentState,
    isSelected() {
      return !!options.audioSelected;
    }
  };
  const videoTrack = {
    clips: {
      numItems: options.unresolvedVideoSelection ? 0 : 1,
      0: options.unresolvedVideoSelection ? null : clip
    }
  };
  const audioTrack = {
    name: "A1",
    clips: {
      numItems: options.audioSelected ? 1 : 0,
      0: audioClip
    }
  };
  const sequence = {
    name: "Harness Sequence",
    sequenceID: "seq-effects",
    getSelection() {
      return selected;
    },
    videoTracks: {
      numTracks: 1,
      0: videoTrack
    },
    audioTracks: {
      numTracks: options.audioSelected ? 1 : 0,
      0: audioTrack
    }
  };
  const qeClip = {
    name: "Selected Clip",
    type: "Clip",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: videoComponentState,
    addVideoEffect(effect) {
      effectCalls.push({ method: "addVideoEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        videoComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    },
    addEffect(effect) {
      effectCalls.push({ method: "addEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        videoComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    }
  };
  Object.assign(qeClip, options.qeClip || {});
  if (options.qeClipNoApplyMethods) {
    delete qeClip.addVideoEffect;
    delete qeClip.addEffect;
  }
  const qeVideoTrack = {
    numItems: 1,
    getItemAt(index) {
      return index === 0 ? qeClip : null;
    }
  };
  const qeAudioClip = {
    name: "Selected Audio Clip",
    type: "Clip",
    start: { seconds: 1 },
    end: { seconds: 5 },
    components: audioComponentState,
    addAudioEffect(effect) {
      effectCalls.push({ method: "addAudioEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        audioComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    },
    addEffect(effect) {
      effectCalls.push({ method: "addEffect", effect });
      if (options.effectApplyMutatesComponents !== false) {
        audioComponentState.numItems += 1;
      }
      return Object.prototype.hasOwnProperty.call(options, "effectApplyReturnValue") ? options.effectApplyReturnValue : true;
    }
  };
  Object.assign(qeAudioClip, options.qeAudioClip || {});
  const qeAudioTrack = {
    numItems: options.audioSelected ? 1 : 0,
    getItemAt(index) {
      return index === 0 && options.audioSelected ? qeAudioClip : null;
    }
  };
  const qeSequence = {
    getVideoTrackAt(index) {
      return index === 0 ? qeVideoTrack : null;
    },
    getAudioTrackAt(index) {
      return index === 0 && options.audioSelected ? qeAudioTrack : null;
    }
  };
  const videoEffects = Object.prototype.hasOwnProperty.call(options, "videoEffects") ? options.videoEffects : {
    numItems: 2,
    0: { name: "Gaussian Blur", category: "Blur & Sharpen" },
    1: { name: "Directional Blur", category: "Blur & Sharpen" }
  };
  const audioEffects = Object.prototype.hasOwnProperty.call(options, "audioEffects") ? options.audioEffects : null;
  const presetEffects = Object.prototype.hasOwnProperty.call(options, "presetEffects") ? options.presetEffects : null;
  function FileMock(filePath) {
    this.fsName = String(filePath || "");
    this.fullName = this.fsName;
    this.name = path.win32.basename(this.fsName);
    this.encoding = "";
  }
  Object.defineProperty(FileMock.prototype, "exists", {
    get() {
      return fileContents.has(this.fsName);
    }
  });
  Object.defineProperty(FileMock.prototype, "length", {
    get() {
      return (fileContents.get(this.fsName) || "").length;
    }
  });
  FileMock.prototype.open = function () {
    return this.exists;
  };
  FileMock.prototype.read = function () {
    return fileContents.get(this.fsName) || "";
  };
  FileMock.prototype.close = function () {};
  function FolderMock(folderPath) {
    this.fsName = String(folderPath || "");
    this.fullName = this.fsName;
    this.name = path.win32.basename(this.fsName);
  }
  Object.defineProperty(FolderMock.prototype, "exists", {
    get() {
      return Object.prototype.hasOwnProperty.call(folderTree, this.fsName);
    }
  });
  FolderMock.prototype.getFiles = function () {
    return (folderTree[this.fsName] || []).map((entry) => {
      const entryPath = typeof entry === "string" ? entry : entry.path;
      const entryType = typeof entry === "string" ? "" : entry.type;
      if (entryType === "folder" || Object.prototype.hasOwnProperty.call(folderTree, entryPath)) {
        return new FolderMock(entryPath);
      }
      return new FileMock(entryPath);
    });
  };
  FolderMock.myDocuments = new FolderMock(myDocumentsPath);
  FolderMock.userData = new FolderMock(userDataPath);
  FolderMock.appData = new FolderMock(appDataPath);
  const qeProject = {
    getActiveSequence() {
      return qeSequence;
    },
    getVideoEffectList() {
      if (options.videoEffectsError) {
        throw new Error(options.videoEffectsError);
      }
      return videoEffects;
    },
    getAudioEffectList() {
      if (options.audioEffectsError) {
        throw new Error(options.audioEffectsError);
      }
      return audioEffects;
    },
    getEffectPresetList() {
      if (options.presetEffectsError) {
        throw new Error(options.presetEffectsError);
      }
      return presetEffects;
    },
    getPresetList() {
      if (options.genericPresetError) {
        throw new Error(options.genericPresetError);
      }
      return options.genericPresetEffects || null;
    },
    getVideoEffectByName(name) {
      return { name: String(name || "") };
    },
    getAudioEffectByName(name) {
      return { name: String(name || "") };
    }
  };
  if (options.omitPresetListMethods) {
    delete qeProject.getEffectPresetList;
    delete qeProject.getPresetList;
  }
  Object.assign(qeProject, options.qeProject || {});
  const sandbox = {
    console,
    JSON,
    Math,
    Date,
    String,
    Number,
    Boolean,
    Object,
    Array,
    isNaN,
    parseInt,
    parseFloat,
    isFinite,
    app: {
      enableQE() {},
      getPProPrefPath: options.getPProPrefPath,
      getPProSystemPrefPath: options.getPProSystemPrefPath,
      project: {
        activeSequence: sequence
      }
    },
    qe: {
      project: qeProject
    },
    File: FileMock,
    Folder: FolderMock,
    Time: function TimeMock() {}
  };

  vm.runInNewContext(host, sandbox);
  return { sandbox, effectCalls };
}

test("AI edit tab and detail panel are removed from the tool UI", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");
  const host = read("host/index.jsx");

  assert.doesNotMatch(html, /id="aiEditToolButton"/);
  assert.doesNotMatch(html, /id="aiEditDetail"/);
  assert.doesNotMatch(html, /ai-edit-model\.js/);
  assert.doesNotMatch(js, /TFAgentAiEditModel|aiEditModel|openAiEditWorkflow|generateAiEditPlan|applyAiEditPlan/);
  assert.doesNotMatch(js, /hostJsonCall\("analyzeAiEditSequence"/);
  assert.doesNotMatch(js, /hostJsonCall\("applyAiEditPlan"/);
  assert.doesNotMatch(js, /hostJsonCall\("prepareAiEditNestedSequence"/);
  assert.doesNotMatch(css, /\.ai-edit-/);
  assert.doesNotMatch(host, /analyzeAiEditSequence|prepareAiEditNestedSequence|applyAiEditPlan|AI_EDIT_ALLOWED_ACTIONS|AI_EDIT_MAX_ACTIONS/);
  assert.equal(fs.existsSync(path.join(repoRoot, "client", "ai-edit-model.js")), false);
  assert.equal(fs.existsSync(path.join(repoRoot, "client", "ai-edit-plan.schema.json")), false);
});
test("current frame AI image remains a first-class tool tab after AI edit removal", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const frameAiIndex = html.indexOf('id="frameAiToolButton"');
  const silenceIndex = html.indexOf('id="silenceToolButton"');
  const frameAiDetailIndex = html.indexOf('id="frameAiDetail"');
  const framePanelIndex = html.indexOf('id="frameAiImagePanel"');

  assert.ok(frameAiIndex < silenceIndex, "Frame AI tab should be a first-class sidebar tool before silence removal");
  assert.ok(frameAiDetailIndex >= 0, "Frame AI detail screen is missing");
  assert.ok(framePanelIndex > frameAiDetailIndex, "Frame AI panel should live inside frameAiDetail");
  assert.match(html, /id="frameAiToolButton"[\s\S]*<strong>Frame AI<\/strong>/);
  assert.match(js, /"frameAiToolButton"/);
  assert.match(js, /"frameAiDetail"/);
  assert.match(js, /on\(els\.frameAiToolButton,\s*"click",\s*openFrameAiWorkflow\)/);
  assert.match(js, /toggleToolButton\(els\.frameAiToolButton,\s*active === "frameAi"\)/);
  assert.match(js, /toggleToolDetail\(els\.frameAiDetail,\s*active === "frameAi"\)/);
});

test("current frame AI image screen exposes simplified controls, previews, and state", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");

  for (const id of [
    "frameAiImagePanel",
    "captureFrameAiSourceButton",
    "generateFrameAiImageButton",
    "addFrameAiImageButton",
    "frameAiAutoAddCheck",
    "frameAiPromptInput",
    "frameAiSourcePreview",
    "frameAiGeneratedPreview",
    "frameAiSourcePreviewButton",
    "frameAiGeneratedPreviewButton",
    "frameAiStatus",
    "frameAiProgress",
    "frameAiProgressStage",
    "frameAiProgressText"
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} is missing`);
  }

  assert.doesNotMatch(html, /id="frameAiProgressSteps"/);
  assert.doesNotMatch(html, /data-frame-ai-stage=/);
  assert.doesNotMatch(html, /id="checkFrameAiOutputButton"/);
  assert.doesNotMatch(html, /id="frameAi(Source|Generated)Path"/);
  assert.doesNotMatch(html, /id="frameAiSequenceStatus"/);
  assert.doesNotMatch(html, /寃곌낵 ?뺤씤/);
  assert.doesNotMatch(html, />\s*[123]\s*imagegen2/);
  assert.match(html, /id="frameAiProgress" class="frame-ai-generation-progress"[^>]*hidden/);
  assert.match(html, /class="frame-ai-progress-track"/);
  assert.match(html, /class="frame-ai-prompt-command"[\s\S]*id="frameAiPromptInput"[\s\S]*id="generateFrameAiImageButton"/);
  assert.match(html, /class="frame-ai-preview-zoom"[^>]*disabled[^>]*hidden/);
  assert.match(html, /class="frame-ai-preview-shell is-empty"/);
  assert.match(html, /class="frame-ai-preview-empty"/);
  const actionRow = html.match(/<div class="action-row frame-ai-actions">([\s\S]*?)<\/div>/);
  assert.ok(actionRow, "Frame AI action row is missing");
  assert.match(actionRow[1], /id="captureFrameAiSourceButton"/);
  assert.match(actionRow[1], /id="addFrameAiImageButton"/);
  assert.doesNotMatch(actionRow[1], /id="generateFrameAiImageButton"/);
  assert.doesNotMatch(html, /id="frameAiAutoAddCheck"[^>]*checked/);
  assert.match(js, /function updateFrameAiPrimaryAction/);
  assert.match(js, /function openFrameAiImagePreview/);
  assert.match(js, /on\(els\.frameAiSourcePreviewButton,\s*"click"/);
  assert.match(js, /on\(els\.frameAiGeneratedPreviewButton,\s*"click"/);
  assert.match(js, /button\.setAttribute\("data-frame-ai-preview-path"/);
  assert.match(js, /pendingUnverified/);
  assert.doesNotMatch(js, /on\(els\.checkFrameAiOutputButton,\s*"click"/);
  assert.doesNotMatch(js, /setAttribute\("data-next-action"/);
  assert.match(js, /image\.hidden = true/);
  assert.match(js, /removeAttribute\("src"\)/);
  assert.match(html, /new image asset/i);
  assert.match(html, /not overwrite/i);
});

test("Premiere effect quick palette is a modeless external CEP window with searchable favorites UI", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");
  const css = read("client/styles.css");
  const manifest = read("CSXS/manifest.xml");
  const csInterface = read("client/lib/CSInterface.js");
  const paletteHtml = read("client/effect-palette.html");
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");

  assert.doesNotMatch(html, /id="effectQuickPalette"/);
  assert.doesNotMatch(css, /\.effect-quick-palette-overlay/);
  assert.doesNotMatch(css, /\.effect-quick-palette/);
  assert.match(manifest, /Extension Id="com\.dnal\.premiereagent\.effectPalette"/);
  assert.match(manifest, /<MainPath>\.\/client\/effect-palette\.html<\/MainPath>/);
  assert.match(manifest, /<Type>Modeless<\/Type>/);
  assert.match(manifest, /<AutoVisible>false<\/AutoVisible>/);
  assert.match(csInterface, /requestOpenExtension/);
  assert.match(js, /EFFECT_QUICK_PALETTE_EXTENSION_ID/);
  assert.match(js, /function openEffectQuickPaletteWindow/);
  assert.match(js, /function writeEffectQuickOpenRequest/);
  assert.match(js, /requestOpenExtension/);
  assert.match(js, /EFFECT_QUICK_OPEN_RETRY_DELAYS_MS/);
  assert.match(js, /function requestEffectQuickPaletteExtension/);
  assert.match(js, /function scheduleEffectQuickOpenRetry/);
  assert.match(js, /EFFECT_QUICK_OPEN_ACK_TIMEOUT_MS/);
  assert.match(js, /function readEffectQuickOpenRequest/);
  assert.match(js, /function effectQuickOpenRequestConsumed/);
  assert.match(js, /openSequence/);
  assert.match(js, /consumedAt/);
  assert.match(js, /effect-palette-open-request\.json/);
  assert.match(js, /SetWindowsHookEx/);
  assert.match(js, /GetForegroundWindow/);
  assert.match(js, /Adobe Premiere Pro/);
  assert.doesNotMatch(js, /function positionEffectQuickPalette/);
  assert.doesNotMatch(js, /function effectQuickPanelPointFromScreen/);

  for (const id of [
    "effectPaletteSearch",
    "effectPaletteList",
    "effectPaletteStatus",
    "effectPaletteEmpty",
    "effectPaletteFavoriteFilter",
    "effectPaletteCloseButton"
  ]) {
    assert.match(paletteHtml, new RegExp(`id="${id}"`), `${id} is missing`);
  }

  assert.match(paletteHtml, /ALT \+ ENTER/);
  assert.match(paletteHtml, /Navigate/);
  assert.match(paletteHtml, /Apply/);
  assert.match(paletteHtml, /Favorites/);
  assert.match(paletteJs, /function renderEffectPalette/);
  assert.match(paletteJs, /function applySelectedEffect/);
  assert.match(paletteJs, /function toggleEffectFavorite/);
  assert.match(paletteJs, /function loadFavoriteEffectIds/);
  assert.match(paletteJs, /localStorage\.setItem/);
  assert.match(paletteJs, /EFFECT_PALETTE_REQUEST_POLL_INTERVAL_MS/);
  assert.match(paletteJs, /EFFECT_PALETTE_STARTUP_POLL_COUNT/);
  assert.match(paletteJs, /function startOpenRequestPolling/);
  assert.match(paletteJs, /function markOpenRequestConsumed/);
  assert.match(paletteJs, /shellReadyAt/);
  assert.match(paletteJs, /windowReadyAt/);
  assert.match(paletteJs, /window\.focus\(\)/);
  assert.match(paletteJs, /function formatEffectListStatus/);
  assert.match(paletteJs, /presetApiLimited/);
  assert.match(paletteJs, /presetFileCount/);
  assert.match(paletteJs, /itemType/);
  assert.match(paletteJs, /function effectKindLabel/);
  assert.match(paletteJs, /data-item-type/);
  assert.match(paletteJs, /hostJsonCall\("listPremiereEffects"/);
  assert.match(paletteJs, /hostJsonCall\("applyPremiereEffectToSelection"/);
  assert.match(paletteJs, /event\.key === "Escape"/);
  assert.match(paletteJs, /event\.key === "ArrowDown"/);
  assert.match(paletteJs, /event\.key === "ArrowUp"/);
  assert.match(paletteJs, /event\.key === "Tab"/);
  assert.match(paletteJs, /window\.moveTo/);
  assert.ok(paletteJs.includes("타임라인에서 클립을 선택한 뒤 효과를 적용하세요."));
  assert.match(paletteCss, /\.effect-palette-window/);
  assert.match(paletteCss, /\.effect-row\.is-selected/);
  assert.match(paletteCss, /\.favorite-toggle/);
  assert.match(paletteCss, /\.effect-kind/);
  assert.match(paletteCss, /\[data-item-type="preset"\]/);
});

test("Premiere effect palette has a dark first-paint shell before JavaScript or host data", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteCss = read("client/effect-palette.css");
  const criticalStyle = paletteHtml.match(/<style id="effectPaletteCriticalStyle">([\s\S]*?)<\/style>/);
  const htmlBodyCss = paletteCss.match(/html,\s*body\s*\{([\s\S]*?)\n\}/);

  assert.ok(criticalStyle, "palette HTML should include critical inline CSS for CEP cold first paint");
  assert.ok(htmlBodyCss, "external CSS should define the modeless document body");
  assert.ok(
    paletteHtml.indexOf('id="effectPaletteCriticalStyle"') < paletteHtml.indexOf('href="./effect-palette.css"'),
    "critical paint CSS must load before the external stylesheet"
  );
  assert.match(criticalStyle[1], /html,\s*body\s*\{[\s\S]*background:\s*#111315/i);
  assert.match(criticalStyle[1], /\.effect-palette-window\s*\{[\s\S]*background:\s*#111315/i);
  assert.match(criticalStyle[1], /\.palette-searchbar/);
  assert.doesNotMatch(htmlBodyCss[1], /background:\s*transparent/i, "external CSS should not make the modeless window transparent during cold load");
});

test("Premiere effect palette does not block first body paint on the CEP host bridge script", () => {
  const paletteHtml = read("client/effect-palette.html");
  const head = paletteHtml.match(/<head>([\s\S]*?)<\/head>/);

  assert.ok(head, "palette head is missing");
  assert.match(paletteHtml, /<script defer src="\.\/lib\/CSInterface\.js"><\/script>/);
  assert.match(paletteHtml, /<script defer src="\.\/effect-palette\.js"><\/script>/);
  assert.doesNotMatch(
    head[1],
    /<script(?![^>]*\bdefer\b)[^>]*\bsrc=/,
    "external scripts in the head must use defer so CEP can paint the body shell before host bridge loading completes"
  );
  assert.match(paletteHtml, /<body[^>]*bgcolor="#111315"/);
  assert.match(paletteHtml, /<body[^>]*style="[^"]*background:\s*#111315/);
  assert.match(paletteHtml, /<main[^>]*style="[^"]*background:\s*#111315/);
});

test("Premiere effect palette opens as a larger modeless window near the pointer", () => {
  const manifest = read("CSXS/manifest.xml");
  const panelJs = read("client/index.js");
  const csInterface = read("client/lib/CSInterface.js");
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");
  const effectExtension = manifest.match(/<Extension Id="com\.dnal\.premiereagent\.effectPalette">([\s\S]*?)<\/Extension>/);

  assert.ok(effectExtension, "effect palette extension manifest block is missing");
  assert.match(effectExtension[1], /<Size>\s*<Width>520<\/Width>\s*<Height>640<\/Height>\s*<\/Size>/);
  assert.match(effectExtension[1], /<MinSize>\s*<Width>420<\/Width>\s*<Height>500<\/Height>\s*<\/MinSize>/);
  assert.match(panelJs, /EFFECT_QUICK_PALETTE_WINDOW_WIDTH = 520/);
  assert.match(panelJs, /EFFECT_QUICK_PALETTE_WINDOW_HEIGHT = 640/);
  assert.match(panelJs, /"width=" \+ EFFECT_QUICK_PALETTE_WINDOW_WIDTH \+ ",height=" \+ EFFECT_QUICK_PALETTE_WINDOW_HEIGHT/);
  assert.match(csInterface, /width=520,height=640/);
  assert.match(paletteJs, /EFFECT_PALETTE_WINDOW_WIDTH = 520/);
  assert.match(paletteJs, /EFFECT_PALETTE_WINDOW_HEIGHT = 640/);
  assert.match(paletteCss, /min-width:\s*420px/);
  assert.match(paletteCss, /min-height:\s*500px/);
  assert.doesNotMatch(panelJs, /width=380,height=460/);
  assert.doesNotMatch(csInterface, /width=380,height=460/);
});

test("Premiere effect quick palette prefers a panel-owned popup before cold CEP modeless fallback", () => {
  const panelJs = read("client/index.js");
  const paletteJs = read("client/effect-palette.js");
  const requestStart = panelJs.indexOf("function requestEffectQuickPaletteExtension");
  const requestEnd = panelJs.indexOf("function scheduleEffectQuickOpenRetry", requestStart);
  const requestFunction = requestStart >= 0 && requestEnd > requestStart ? panelJs.slice(requestStart, requestEnd) : "";

  assert.ok(requestFunction, "quick palette open function is missing");
  assert.match(panelJs, /window\.TFAgentEffectPaletteBridge/);
  assert.match(panelJs, /function openEffectQuickPalettePopup/);
  assert.match(panelJs, /effect-palette\.html\?popup=1/);
  assert.ok(
    requestFunction.indexOf("openEffectQuickPalettePopup") >= 0,
    "popup open attempt should be inside requestEffectQuickPaletteExtension"
  );
  assert.ok(
    requestFunction.indexOf("openEffectQuickPalettePopup") < requestFunction.indexOf("requestOpenExtension"),
    "panel-owned popup must be attempted before cold CEP modeless requestOpenExtension"
  );
  assert.match(requestFunction, /requestOpenExtension/);
  assert.match(paletteJs, /function openerHostJsonCall/);
  assert.match(paletteJs, /window\.opener\.TFAgentEffectPaletteBridge/);
  assert.match(paletteJs, /openerHostJsonCall\(name, payload, timeoutMs\)/);
});

test("Premiere effect quick palette repeats the global hotkey open once after 500ms", () => {
  const panelJs = read("client/index.js");
  const openStart = panelJs.indexOf("function openEffectQuickPaletteWindow");
  const openEnd = panelJs.indexOf("function prewarmEffectQuickPaletteWindow", openStart);
  const openFunction = openStart >= 0 && openEnd > openStart ? panelJs.slice(openStart, openEnd) : "";

  assert.ok(openFunction, "quick palette open function is missing");
  assert.match(panelJs, /EFFECT_QUICK_AUTO_REPEAT_DELAY_MS = 500/);
  assert.match(panelJs, /function scheduleEffectQuickAutoRepeat/);
  assert.match(panelJs, /source:\s*"premiereGlobalHotkeyAutoRepeat"/);
  assert.match(panelJs, /autoRepeat:\s*true/);
  assert.match(panelJs, /setTimeout\(function \(\) \{[\s\S]*openEffectQuickPaletteWindow\(\{[\s\S]*autoRepeat:\s*true/);
  assert.match(panelJs, /if \(requestOptions\.source === "premiereGlobalHotkey" && !requestOptions\.autoRepeat\)/);
  assert.ok(
    openFunction.indexOf("scheduleEffectQuickAutoRepeat(requestOptions)") >= 0,
    "HTML palette path should still schedule the requested 500ms repeat"
  );
  assert.ok(
    openFunction.indexOf("scheduleEffectQuickAutoRepeat(requestOptions)") < openFunction.indexOf("writeEffectQuickOpenRequest(requestOptions)"),
    "auto repeat must be scheduled before writing the CEP HTML open request"
  );
});

test("Premiere effect quick global hotkey accepts Premiere and CEP foreground windows", () => {
  const panelJs = read("client/index.js");
  const scriptStart = panelJs.indexOf("function effectQuickGlobalHotkeyScript");
  const scriptEnd = panelJs.indexOf("function handleEffectQuickGlobalHotkeyLine", scriptStart);
  const hotkeyScript = scriptStart >= 0 && scriptEnd > scriptStart ? panelJs.slice(scriptStart, scriptEnd) : "";

  assert.ok(hotkeyScript, "global hotkey script is missing");
  assert.match(hotkeyScript, /PremiereOrCepIsForeground/);
  assert.match(hotkeyScript, /Adobe Premiere Pro/);
  assert.match(hotkeyScript, /CEPHtmlEngine/);
  assert.match(hotkeyScript, /String\.Equals\(name, \\"CEPHtmlEngine\\", StringComparison\.OrdinalIgnoreCase\)/);
  assert.match(hotkeyScript, /return \(IntPtr\)1;/);
});

test("Premiere effect quick global hotkey writes diagnostics for stale hook debugging", () => {
  const panelJs = read("client/index.js");

  assert.match(panelJs, /EFFECT_QUICK_HOTKEY_DIAGNOSTICS_FILE_NAME = "effect-palette-hotkey-diagnostics\.json"/);
  assert.match(panelJs, /EFFECT_QUICK_HOTKEY_SCRIPT_FILE_NAME = "effect-palette-hotkey\.ps1"/);
  assert.match(panelJs, /function writeEffectQuickHotkeyDiagnostics/);
  assert.match(panelJs, /function effectQuickHotkeyScriptPath/);
  assert.match(panelJs, /"-File",\s*scriptPath/);
  assert.doesNotMatch(panelJs, /"-EncodedCommand",\s*encoded/);
  assert.match(panelJs, /status:\s*"started"/);
  assert.match(panelJs, /status:\s*"stdout"/);
  assert.match(panelJs, /status:\s*"stderr"/);
  assert.match(panelJs, /status:\s*"exited"/);
  assert.match(panelJs, /status:\s*"spawn-error"/);
});

test("Premiere effect palette rows expose separate apply and favorite text buttons", () => {
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");

  assert.match(paletteJs, /function applyEffectAtIndex/);
  assert.match(paletteJs, /data-apply-index/);
  assert.match(paletteJs, /applyButton\.textContent = effectCanApply\(item\) \? "적용" : "수동"/);
  assert.match(paletteJs, /favorite\.textContent = item\.favorite \? "해제" : "즐겨찾기"/);
  assert.match(paletteJs, /event\.target\.closest\("\[data-apply-index\]"\)/);
  assert.match(paletteJs, /var row = document\.createElement\("div"\)/);
  assert.doesNotMatch(paletteJs, /var row = document\.createElement\("button"\)/);
  assert.doesNotMatch(
    paletteJs,
    /row = event\.target[\s\S]*?if \(!isNaN\(index\)\) \{\s*state\.selectedIndex = index;\s*renderEffectPalette\(\);\s*applySelectedEffect\(\);/,
    "row click should only select; apply button and Enter perform the action"
  );
  assert.match(paletteCss, /\.apply-effect-button/);
  assert.match(paletteCss, /\.effect-row\s*\{[\s\S]*grid-template-columns:\s*36px minmax\(0, 1fr\) auto auto/);
  assert.match(paletteCss, /\.favorite-toggle\s*\{[\s\S]*min-width:/);
});

test("Premiere effect palette uses restrained readable neutral styling", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteCss = read("client/effect-palette.css");
  const overlayPs = read("client/effect-palette-overlay.ps1");

  assert.match(paletteHtml, /background:\s*#111315/i);
  assert.match(paletteCss, /--bg:\s*#111315/i);
  assert.match(paletteCss, /--surface:\s*#181b1f/i);
  assert.match(paletteCss, /--text:\s*#f2f4f6/i);
  assert.doesNotMatch(paletteCss, /nth-child\(4n/i);
  assert.doesNotMatch(paletteCss, /linear-gradient/i);
  assert.match(paletteCss, /\.effect-row\.is-selected[\s\S]*#232a30/i);
  assert.match(paletteCss, /\.effect-row\[data-apply-supported="false"\][\s\S]*opacity:\s*0\.72/i);
  assert.match(overlayPs, /\$form\.BackColor = \[System\.Drawing\.Color\]::FromArgb\(17, 19, 21\)/);
  assert.match(overlayPs, /\$listView\.BackColor = \[System\.Drawing\.Color\]::FromArgb\(24, 27, 31\)/);
});

test("Premiere native effect overlay remains styled only as a packaged fallback", () => {
  const overlayPs = read("client/effect-palette-overlay.ps1");

  assert.match(overlayPs, /\$listView\.OwnerDraw = \$true/);
  assert.match(overlayPs, /\$listView\.Add_DrawColumnHeader/);
  assert.match(overlayPs, /\$listView\.Add_DrawSubItem/);
  assert.match(overlayPs, /\$listView\.HeaderStyle = "Nonclickable"/);
  assert.match(overlayPs, /Draw-Effect-Cell/);
  assert.match(overlayPs, /FromArgb\(24, 27, 31\)/);
  assert.match(overlayPs, /FromArgb\(35, 42, 48\)/);
  assert.match(overlayPs, /FromArgb\(124, 199, 255\)/);
});

test("Premiere effect palette disables direct apply for file-scanned presets", () => {
  const paletteJs = read("client/effect-palette.js");
  const panelJs = read("client/index.js");
  const overlayPs = read("client/effect-palette-overlay.ps1");

  assert.match(paletteJs, /function effectCanApply/);
  assert.match(paletteJs, /function effectApplyUnsupportedMessage/);
  assert.match(paletteJs, /data-apply-supported/);
  assert.match(paletteJs, /applyButton\.disabled = !effectCanApply\(item\)/);
  assert.match(paletteJs, /applyButton\.textContent = effectCanApply\(item\) \? "적용" : "수동"/);
  assert.match(paletteJs, /if \(!effectCanApply\(item\)\) \{[\s\S]*setStatus\(effectApplyUnsupportedMessage\(item\), true\);[\s\S]*return;/);
  assert.match(overlayPs, /function Effect-Apply-Supported/);
  assert.match(overlayPs, /\$applyButton\.Enabled = \(\$listView\.SelectedItems\.Count -gt 0 -and \(Effect-Apply-Supported \(Selected-Effect\)\)\)/);
  assert.match(overlayPs, /if \(!\(Effect-Apply-Supported \$effect\)\) \{[\s\S]*\$statusLabel\.Text = Preset-Unsupported-Message \$effect[\s\S]*return/);
  assert.match(panelJs, /action\.effect\.applySupported === false/);
  assert.match(panelJs, /applySupported:\s*false/);
  assert.doesNotMatch(panelJs, /applyPremiereEffectToSelection[\s\S]{0,220}applySupported === false/);
});

test("Premiere HTML effect palette clears stale native actions without starting native polling", () => {
  const panelJs = read("client/index.js");
  const pollStart = panelJs.indexOf("function pollEffectQuickNativeAction");
  const pollEnd = panelJs.indexOf("function handleEffectQuickNativeAction", pollStart);
  const pollFunction = pollStart >= 0 && pollEnd > pollStart ? panelJs.slice(pollStart, pollEnd) : "";
  const openStart = panelJs.indexOf("function openEffectQuickPaletteWindow");
  const openEnd = panelJs.indexOf("function prewarmEffectQuickPaletteWindow", openStart);
  const openFunction = openStart >= 0 && openEnd > openStart ? panelJs.slice(openStart, openEnd) : "";

  assert.ok(pollFunction, "native action polling function is missing");
  assert.ok(openFunction, "quick palette open function is missing");
  assert.match(panelJs, /function clearEffectQuickNativeActionFile/);
  assert.match(panelJs, /function stopEffectQuickNativeOverlay/);
  assert.match(openFunction, /stopEffectQuickNativeOverlay\(\)/);
  assert.match(openFunction, /clearEffectQuickNativeActionFile\(request && request\.requestId \|\| ""\)/);
  assert.doesNotMatch(openFunction, /startEffectQuickNativeActionPolling\(\)/);
  assert.doesNotMatch(openFunction, /spawnEffectQuickNativeOverlay\(/);
  assert.match(pollFunction, /action\.requestId !== state\.effectQuickNativeRequestId/);
  assert.match(pollFunction, /writeEffectQuickNativePaletteState\(\{[\s\S]*lastActionId:\s*action\.actionId/);
});

test("Premiere effect palette close-after-apply checkbox controls whether apply closes the modal", () => {
  const paletteHtml = read("client/effect-palette.html");
  const paletteJs = read("client/effect-palette.js");
  const paletteCss = read("client/effect-palette.css");

  assert.match(paletteHtml, /id="effectPaletteCloseAfterApply"/);
  assert.match(paletteHtml, /type="checkbox"[^>]*checked/);
  assert.match(paletteJs, /CLOSE_AFTER_APPLY_STORAGE_KEY/);
  assert.match(paletteJs, /closeAfterApply:\s*true/);
  assert.match(paletteJs, /state\.closeAfterApply = loadCloseAfterApplySetting\(\)/);
  assert.match(paletteJs, /saveCloseAfterApplySetting\(state\.closeAfterApply\)/);
  assert.match(paletteJs, /var shouldCloseAfterApply = state\.closeAfterApply/);
  assert.match(paletteJs, /if \(shouldCloseAfterApply\) \{\s*setTimeout\(closeWindow, 120\);/);
  assert.match(paletteJs, /if \(appliedStatus && !shouldCloseAfterApply\)/);
  assert.match(paletteCss, /\.close-after-apply/);
});

test("Premiere effect quick palette starts global hotkey before slow panel initialization", () => {
  const js = read("client/index.js");
  const initMatch = js.match(/document\.addEventListener\("DOMContentLoaded", function \(\) \{([\s\S]*?)\n  \}\);/);

  assert.ok(initMatch, "DOMContentLoaded initialization block is missing");
  assert.ok(
    initMatch[1].indexOf("startEffectQuickGlobalHotkey();") >= 0,
    "global hotkey startup should be present in DOMContentLoaded"
  );
  assert.ok(
    initMatch[1].indexOf("startEffectQuickGlobalHotkey();") < initMatch[1].indexOf("loadToolsSidebarState();"),
    "global hotkey must start before slower tool/data initialization so the first Alt+Enter is not lost"
  );
});

test("Premiere effect quick palette opens the styled HTML CEP palette instead of the native overlay by default", () => {
  const panelJs = read("client/index.js");
  const overlayPs = read("client/effect-palette-overlay.ps1");
  const openStart = panelJs.indexOf("function openEffectQuickPaletteWindow");
  const openEnd = panelJs.indexOf("function prewarmEffectQuickPaletteWindow", openStart);
  const openFunction = openStart >= 0 && openEnd > openStart ? panelJs.slice(openStart, openEnd) : "";
  const spawnStart = panelJs.indexOf("function spawnEffectQuickNativeOverlay");
  const spawnEnd = panelJs.indexOf("function openEffectQuickNativePalette", spawnStart);
  const spawnFunction = spawnStart >= 0 && spawnEnd > spawnStart ? panelJs.slice(spawnStart, spawnEnd) : "";

  assert.ok(openFunction, "quick palette open function is missing");
  assert.ok(spawnFunction, "native overlay spawn function is missing");
  assert.match(panelJs, /EFFECT_QUICK_NATIVE_STATE_FILE_NAME = "effect-palette-native-state\.json"/);
  assert.match(panelJs, /EFFECT_QUICK_NATIVE_ACTION_FILE_NAME = "effect-palette-native-action\.json"/);
  assert.match(panelJs, /EFFECT_QUICK_NATIVE_DIAGNOSTICS_FILE_NAME = "effect-palette-native-diagnostics\.json"/);
  assert.match(panelJs, /EFFECT_QUICK_NATIVE_OVERLAY_SCRIPT = "client\/effect-palette-overlay\.ps1"/);
  assert.match(panelJs, /function openEffectQuickNativePalette/);
  assert.match(panelJs, /function writeEffectQuickNativePaletteState/);
  assert.match(panelJs, /function effectQuickNativeDiagnosticsPath/);
  assert.match(panelJs, /function readEffectQuickNativeDiagnostics/);
  assert.match(panelJs, /function scheduleEffectQuickNativeVisibilityFallback/);
  assert.match(panelJs, /function startEffectQuickNativeActionPolling/);
  assert.match(panelJs, /function handleEffectQuickNativeAction/);
  assert.match(openFunction, /request = writeEffectQuickOpenRequest\(requestOptions\)/);
  assert.match(openFunction, /requestEffectQuickPaletteExtension\(request\)/);
  assert.match(openFunction, /scheduleEffectQuickOpenRetry\(request\)/);
  assert.doesNotMatch(openFunction, /openEffectQuickNativePalette\(requestOptions\)/);
  assert.doesNotMatch(openFunction, /spawnEffectQuickNativeOverlay\(/);
  assert.doesNotMatch(openFunction, /startEffectQuickNativeActionPolling\(\)/);
  assert.ok(
    openFunction.indexOf("writeEffectQuickOpenRequest(requestOptions)") < openFunction.indexOf("requestEffectQuickPaletteExtension(request)"),
    "CEP HTML open request must be written before requesting the modeless extension"
  );
  assert.match(spawnFunction, /"-DiagnosticsPath"/);
  assert.match(spawnFunction, /diagnosticsPath/);
  assert.match(spawnFunction, /windowsHide:\s*false/);
  assert.doesNotMatch(spawnFunction, /windowsHide:\s*true/);
  assert.match(spawnFunction, /child\.stderr\.on\("data"/);
  assert.match(overlayPs, /Add-Type -AssemblyName System\.Windows\.Forms/);
  assert.match(overlayPs, /\[string\] \$DiagnosticsPath/);
  assert.match(overlayPs, /function Write-Diagnostic/);
  assert.match(overlayPs, /Write-Diagnostic "starting"/);
  assert.match(overlayPs, /Write-Diagnostic "shown"/);
  assert.match(overlayPs, /\$form\.TopMost = \$true/);
  assert.match(overlayPs, /\$searchBox = New-Object System\.Windows\.Forms\.TextBox/);
  assert.match(overlayPs, /\$listView = New-Object System\.Windows\.Forms\.ListView/);
  assert.match(overlayPs, /Write-Action "apply"/);
  assert.match(overlayPs, /Write-Action "toggleFavorite"/);
  assert.doesNotMatch(overlayPs, /requestOpenExtension|CEPHtmlEngine/);
});

test("Premiere effect quick palette does not prewarm cold CEP modeless on panel startup", () => {
  const panelJs = read("client/index.js");
  const initMatch = panelJs.match(/document\.addEventListener\("DOMContentLoaded", function \(\) \{([\s\S]*?)\n  \}\);/);

  assert.ok(initMatch, "DOMContentLoaded initialization block is missing");
  assert.ok(
    initMatch[1].indexOf("startEffectQuickGlobalHotkey();") >= 0,
    "hotkey hook should still start on panel startup"
  );
  assert.equal(
    initMatch[1].indexOf("prewarmEffectQuickPaletteWindow();"),
    -1,
    "panel startup must not cold-open the CEP modeless palette"
  );
});

test("Premiere effect palette close hides the modeless window offscreen instead of destroying the warm renderer", () => {
  const paletteJs = read("client/effect-palette.js");
  const closeStart = paletteJs.indexOf("function closeWindow");
  const closeEnd = paletteJs.indexOf("function parseHostResult", closeStart);
  const closeFunction = closeStart >= 0 && closeEnd > closeStart ? paletteJs.slice(closeStart, closeEnd) : "";

  assert.ok(closeFunction, "effect palette close function is missing");
  assert.match(paletteJs, /function isPopupPaletteWindow/);
  assert.match(closeFunction, /if \(!isPopupPaletteWindow\(\)\) \{/);
  assert.match(closeFunction, /positionOffscreenForPrewarm\(\)/);
  assert.match(closeFunction, /return;/);
  assert.ok(
    closeFunction.indexOf("positionOffscreenForPrewarm();") < closeFunction.indexOf("window.close();"),
    "modeless close should hide offscreen before the popup-only close path"
  );
});

test("Premiere effect host lists QE effects and applies one to selected timeline clips", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox();
  const listRaw = sandbox.PremiereAgent.listPremiereEffects("{}");
  const listResult = JSON.parse(listRaw);

  assert.equal(listResult.ok, true, listResult.error);
  assert.ok(Array.isArray(listResult.data.effects));
  assert.equal(listResult.data.effects[0].name, "Gaussian Blur");
  assert.equal(listResult.data.effects[0].category, "Blur & Sharpen");
  assert.equal(listResult.data.effects[0].itemType, "effect");
  assert.match(listResult.data.effects[0].matchText, /gaussian blur/i);

  const applyRaw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: listResult.data.effects[0]
  }));
  const applyResult = JSON.parse(applyRaw);

  assert.equal(applyResult.ok, true, applyResult.error);
  assert.equal(applyResult.data.applied, 1);
  assert.equal(applyResult.data.effectName, "Gaussian Blur");
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0].method, "addVideoEffect");
});

test("Premiere effect host reports component diagnostics for successful video effect apply", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({ videoComponentCount: 2 });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);
  const applied = result.data && result.data.results && result.data.results[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(effectCalls.length, 1);
  assert.equal(applied.method, "qe.addVideoEffect");
  assert.equal(applied.qeItemIndex, 0);
  assert.equal(applied.matchedBy, "direct");
  assert.equal(applied.diagnostics.componentCountBefore, 2);
  assert.equal(applied.diagnostics.componentCountAfter, 3);
  assert.equal(applied.diagnostics.returnValue, true);
});

test("Premiere effect host resolves QE list effects by hostRef when localized name lookup fails", () => {
  const qeEffect = { name: "로컬라이즈 블러", category: "Blur & Sharpen", token: "qe-list-object" };
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    videoComponentCount: 1,
    videoEffects: {
      numItems: 1,
      0: qeEffect
    },
    qeProject: {
      getVideoEffectByName() {
        return null;
      }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const listedEffect = listResult.data.effects[0];
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: listedEffect
  }));
  const result = JSON.parse(raw);

  assert.equal(listResult.ok, true, listResult.error);
  assert.equal(listedEffect.hostRef, "qe.getVideoEffectList#0");
  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(result.data.results[0].diagnostics.resolvedMethod, "qe.getVideoEffectList#0");
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0].effect.token, "qe-list-object");
});

test("Premiere effect host scans QE video tracks when selected clip has no resolved track index", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    unresolvedVideoSelection: true,
    videoComponentCount: 1
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);
  const applied = result.data && result.data.results && result.data.results[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.applied, 1);
  assert.equal(effectCalls.length, 1);
  assert.equal(applied.method, "qe.addVideoEffect");
  assert.equal(applied.matchedBy, "sequence-scan");
  assert.equal(applied.qeItemIndex, 0);
});

test("Premiere effect host rejects QE no-op effect apply instead of reporting fake success", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    effectApplyReturnValue: false,
    effectApplyMutatesComponents: false,
    videoComponentCount: 2
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.equal(effectCalls.length, 1);
  assert.match(result.error, /did not add|no effect was added|returned false/i);
});

test("Premiere effect host applies audio effects through selected audio QE clips", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    selected: false,
    audioSelected: true,
    audioComponentCount: 1,
    audioEffects: {
      numItems: 1,
      0: { name: "Pitch Shifter", category: "Audio Effects", effectType: "audio" }
    }
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Pitch Shifter", category: "Audio Effects", effectType: "audio", itemType: "effect" }
  }));
  const result = JSON.parse(raw);
  const applied = result.data && result.data.results && result.data.results[0];

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.effectType, "audio");
  assert.equal(result.data.applied, 1);
  assert.equal(effectCalls.length, 1);
  assert.equal(effectCalls[0].method, "addAudioEffect");
  assert.equal(applied.method, "qe.addAudioEffect");
  assert.equal(applied.diagnostics.componentCountBefore, 1);
  assert.equal(applied.diagnostics.componentCountAfter, 2);
});

test("Premiere effect host distinguishes selected clip QE mapping failure from no selection", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({
    qeClip: { type: "Transition", name: "Not a clip" },
    qeClipNoApplyMethods: true
  });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video", itemType: "effect" }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.equal(effectCalls.length, 0);
  assert.doesNotMatch(result.error, /타임라인에서 클립을 선택|no selection/i);
  assert.match(result.error, /QE|mapped|Matching|clip/i);
});

test("Premiere effect host includes QE preset items with searchable preset metadata", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    presetEffects: {
      numItems: 2,
      0: { name: "Soft Glow", category: "Presets", effectType: "video" },
      1: { name: "Voice Clean", category: "Audio Presets", effectType: "audio" }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const softGlow = listResult.data.effects.find((effect) => effect.name === "Soft Glow");
  const voiceClean = listResult.data.effects.find((effect) => effect.name === "Voice Clean");

  assert.equal(listResult.ok, true, listResult.error);
  assert.ok(softGlow, "video preset should be included in the palette list");
  assert.ok(voiceClean, "audio preset should be included in the palette list");
  assert.equal(softGlow.itemType, "preset");
  assert.equal(voiceClean.itemType, "preset");
  assert.equal(softGlow.category, "Presets");
  assert.equal(voiceClean.effectType, "audio");
  assert.match(softGlow.id, /^preset:/);
  assert.match(softGlow.matchText, /preset/);
  assert.match(voiceClean.matchText, /audio presets/);
});

test("Premiere effect host reports diagnostics for fallback-only effect listing", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: null,
    audioEffects: null,
    presetEffects: null,
    genericPresetError: "Preset API unavailable"
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const data = listResult.data;
  const videoSource = data.diagnostics.effectSources.find((source) => source.method === "qe.project.getVideoEffectList");
  const presetSource = data.diagnostics.presetSources.find((source) => source.method === "qe.project.getPresetList");

  assert.equal(listResult.ok, true, listResult.error);
  assert.equal(data.apiLimited, true);
  assert.equal(data.fallbackOnly, true);
  assert.equal(data.diagnostics.qeAvailable, true);
  assert.equal(data.diagnostics.fallbackUsed, true);
  assert.equal(videoSource.status, "empty");
  assert.equal(videoSource.added, 0);
  assert.equal(presetSource.status, "error");
  assert.match(presetSource.error, /Preset API unavailable/);
  assert.equal(data.presetCount, 0);
});

test("Premiere effect host scans Documents Premiere profile and parses prfpset preset names", () => {
  const presetPath = "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-\\Effect Presets and Custom Items.prfpset";
  const { sandbox } = createPremiereEffectHostSandbox({
    presetEffects: null,
    genericPresetEffects: null,
    myDocumentsPath: "C:\\Fixture\\Documents",
    folderTree: {
      "C:\\Fixture\\Documents": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe" }],
      "C:\\Fixture\\Documents\\Adobe": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0": [{ type: "folder", path: "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-" }],
      "C:\\Fixture\\Documents\\Adobe\\Premiere Pro\\25.0\\Profile-CreativeCloud-": [{ type: "file", path: presetPath }]
    },
    fileContents: {
      [presetPath]: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<PremiereData Version="3">',
        '<TreeItem ObjectID="5"><TreeItemBase Version="4"><Data ObjectRef="6"/><Name>Soft Glow Punch</Name></TreeItemBase></TreeItem>',
        '<FilterPresetItem ObjectID="6"><FilterPresets Version="1"><FilterPreset Index="0" ObjectRef="7"/></FilterPresets></FilterPresetItem>',
        '</PremiereData>'
      ].join("")
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const preset = listResult.data.effects.find((effect) => effect.name === "Soft Glow Punch");
  const documentsRoot = listResult.data.diagnostics.presetRoots.find((root) => root.source === "Folder.myDocuments");

  assert.equal(listResult.ok, true, listResult.error);
  assert.ok(preset, "preset name inside .prfpset should be listed as an individual preset row");
  assert.equal(preset.itemType, "preset");
  assert.equal(preset.applySupported, false);
  assert.match(preset.hostRef, /Effect Presets and Custom Items\.prfpset#Soft Glow Punch/);
  assert.match(preset.matchText, /preset-file/);
  assert.equal(listResult.data.presetFileCount, 1);
  assert.equal(listResult.data.presetParsedCount, 1);
  assert.ok(documentsRoot, "Documents must be one of the preset scan roots");
});

test("Premiere effect host reports clear preset apply limitation without fake effect success", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox();
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: {
      name: "Soft Glow",
      category: "Presets",
      effectType: "video",
      itemType: "preset",
      hostRef: "preset:soft-glow"
    }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.match(result.error, /preset/i);
  assert.match(result.error, /not exposed|unsupported|manual|unavailable/i);
  assert.equal(effectCalls.length, 0);
});

test("Premiere effect host normalizes nested QE effect categories without fallback rows", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: {
      numItems: 2,
      0: {
        name: "Blur & Sharpen",
        children: {
          numItems: 2,
          0: { name: "Gaussian Blur", matchName: "ADBE Gaussian Blur" },
          1: { displayName: "Directional Blur", hostRef: "directional-blur" }
        }
      },
      1: {
        category: "Color Correction",
        effects: [
          { name: "Lumetri Color", matchName: "lumetri-color" }
        ]
      }
    },
    audioEffects: {
      numItems: 1,
      0: {
        name: "Audio Effects",
        items: [
          { name: "Pitch Shifter", matchName: "pitch-shifter" }
        ]
      }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const names = listResult.data.effects.map((effect) => effect.name);
  const gaussian = listResult.data.effects.find((effect) => effect.name === "Gaussian Blur");
  const directional = listResult.data.effects.find((effect) => effect.name === "Directional Blur");
  const lumetri = listResult.data.effects.find((effect) => effect.name === "Lumetri Color");
  const pitch = listResult.data.effects.find((effect) => effect.name === "Pitch Shifter");

  assert.equal(listResult.ok, true, listResult.error);
  assert.deepEqual(names, ["Gaussian Blur", "Directional Blur", "Lumetri Color", "Pitch Shifter"]);
  assert.equal(listResult.data.apiLimited, false);
  assert.equal(gaussian.category, "Blur & Sharpen");
  assert.equal(directional.category, "Blur & Sharpen");
  assert.equal(lumetri.category, "Color Correction");
  assert.equal(pitch.effectType, "audio");
  assert.doesNotMatch(names.join("\n"), /known-effects|Effect 1/);
});

test("Premiere effect host parses newline QE effect lists as effect paths", () => {
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: [
      "Blur & Sharpen/Gaussian Blur\nBlur & Sharpen/Fast Blur (Gaussian)",
      "Color Correction > Lumetri Color"
    ],
    audioEffects: "Audio Effects/Pitch Shifter"
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));
  const names = listResult.data.effects.map((effect) => effect.name);
  const categories = Object.fromEntries(listResult.data.effects.map((effect) => [effect.name, effect.category]));

  assert.equal(listResult.ok, true, listResult.error);
  assert.deepEqual(names, ["Gaussian Blur", "Fast Blur (Gaussian)", "Lumetri Color", "Pitch Shifter"]);
  assert.equal(categories["Gaussian Blur"], "Blur & Sharpen");
  assert.equal(categories["Lumetri Color"], "Color Correction");
  assert.equal(categories["Pitch Shifter"], "Audio Effects");
  assert.equal(listResult.data.apiLimited, false);
});

test("Premiere effect host reads QE effect collections through accessor methods", () => {
  const items = [
    { name: "Gaussian Blur", category: "Blur & Sharpen" },
    { name: "Lumetri Color", category: "Color Correction" }
  ];
  const { sandbox } = createPremiereEffectHostSandbox({
    videoEffects: {
      numItems: items.length,
      getItemAt(index) {
        return items[index] || null;
      }
    }
  });
  const listResult = JSON.parse(sandbox.PremiereAgent.listPremiereEffects("{}"));

  assert.equal(listResult.ok, true, listResult.error);
  assert.deepEqual(listResult.data.effects.map((effect) => effect.name), ["Gaussian Blur", "Lumetri Color"]);
  assert.equal(listResult.data.apiLimited, false);
});

test("Premiere effect host reports a clear no-selection message without fake apply success", () => {
  const { sandbox, effectCalls } = createPremiereEffectHostSandbox({ selected: false });
  const raw = sandbox.PremiereAgent.applyPremiereEffectToSelection(JSON.stringify({
    effect: { name: "Gaussian Blur", category: "Blur & Sharpen", effectType: "video" }
  }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.ok(result.error.includes("타임라인에서 클립을 선택한 뒤 효과를 적용하세요."));
  assert.equal(effectCalls.length, 0);
});

test("current frame AI image flow captures playhead frame through host and calls imagegen2 with safe payload", () => {
  const js = read("client/index.js");
  const adapter = read("client/codex-adapter.js");
  const captureMatch = js.match(/async function captureFrameAiSourceImage\(\) \{([\s\S]*?)\n  async function generateFrameAiImage\(\)/);
  const generateMatch = js.match(/async function generateFrameAiImage\(\) \{([\s\S]*?)\n  async function addFrameAiImageToTimeline\([^)]*\)/);

  assert.ok(captureMatch, "captureFrameAiSourceImage handler is missing");
  assert.match(captureMatch[1], /uniqueFrameAiSourcePath\(\)/);
  assert.match(captureMatch[1], /hostJsonCall\("captureCurrentFrameImage"/);
  assert.match(captureMatch[1], /verifyExistingFrameAiFile\(sourceFramePath\)/);

  assert.ok(generateMatch, "generateFrameAiImage handler is missing");
  assert.match(adapter, /function buildImagegen2Prompt/);
  assert.match(adapter, /imagegen2/);
  for (const field of ["sourceFramePath", "userRequest", "sequenceName", "playheadTime", "outputPath"]) {
    assert.match(adapter, new RegExp(field), `${field} must be included in the imagegen2 prompt`);
    assert.match(generateMatch[1], new RegExp(field), `${field} must be included in the imagegen2 client flow`);
  }
  assert.match(generateMatch[1], /codexAdapter\.buildImagegen2Prompt/);
  assert.match(generateMatch[1], /codexAdapter\.runCodexCli/);
  assert.match(generateMatch[1], /uniqueFrameAiOutputPath\(\)/);
});

test("current frame capture accepts Premiere QE double-png export output", () => {
  const { sandbox, exportCalls, outputPath } = createFrameCaptureHostSandbox({
    doubleExtensionOutput: true,
    throwOnOneArg: true
  });
  const raw = sandbox.PremiereAgent.captureCurrentFrameImage(JSON.stringify({ outputPath }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.sourceFramePath, outputPath + ".png");
  assert.deepEqual(exportCalls.map((args) => args.length), [2]);
  assert.equal(exportCalls[0][0], "00:00:07:15");
  assert.equal(exportCalls[0][1], outputPath);
});

test("current frame capture reports two-parameter QE export failure without invalid path-only retry", () => {
  const { sandbox, exportCalls, outputPath } = createFrameCaptureHostSandbox({
    throwOnOneArg: true
  });
  const raw = sandbox.PremiereAgent.captureCurrentFrameImage(JSON.stringify({ outputPath }));
  const result = JSON.parse(raw);

  assert.equal(result.ok, false);
  assert.match(result.error, /timecode\/path returned false/);
  assert.doesNotMatch(result.error, /Not Enough Parameters/);
  assert.deepEqual(exportCalls.map((args) => args.length), [2]);
});

test("current frame AI image auto-checks long imagegen2 output and can auto-add when complete", () => {
  const js = read("client/index.js");

  assert.match(js, /FRAME_AI_OUTPUT_POLL_INTERVAL_MS/);
  assert.match(js, /FRAME_AI_OUTPUT_STABLE_DELAY_MS/);
  assert.match(js, /function frameAiAutoAddEnabled/);
  assert.match(js, /function startFrameAiOutputPolling/);
  assert.match(js, /async function checkFrameAiOutputCompletion/);
  assert.match(js, /async function verifyFrameAiOutputFileReady/);
  assert.doesNotMatch(js, /on\(els\.checkFrameAiOutputButton,\s*"click",\s*checkFrameAiOutputCompletion\)/);
  assert.match(js, /state\.frameAiPendingOutput\s*=/);
  assert.match(js, /startFrameAiOutputPolling\(\)/);
  assert.match(js, /checkFrameAiOutputCompletion\(\{\s*silent:\s*true/);
  assert.match(js, /await addFrameAiImageToTimeline\(\{\s*automatic:\s*true\s*\}\)/);
  assert.match(js, /state\.frameAiAutoAddedOutputPath/);
  assert.match(js, /function frameAiOutputAlreadyAutoAdded/);
});

test("current frame AI image output is verified before success", () => {
  const js = read("client/index.js");

  assert.match(js, /function verifyFrameAiImagegen2Output/);
  assert.match(js, /function verifyExistingFrameAiFile/);
  assert.match(js, /node\.fs\.existsSync\(outputPath\)/);
  assert.match(js, /node\.fs\.statSync\(outputPath\)/);
  assert.match(js, /stat\.size <= 0/);
  assert.match(js, /outputPath === sourceFramePath/);
  assert.match(js, /isPathInsideDirectory\(outputPath,\s*frameAiGeneratedDir\(\)\)/);
  assert.match(js, /setFrameAiStage\("failed"/);
  assert.doesNotMatch(js, /copyFileSync\([^)]*frameAiGenerated|placeholder|fake success/i);
});

test("current frame AI image timeline add uses generated output path at playhead without replace or overwrite", () => {
  const js = read("client/index.js");
  const host = read("host/index.jsx");
  const addMatch = js.match(/async function addFrameAiImageToTimeline\([^)]*\) \{([\s\S]*?)\n  function setFrameAiBusy/);
  const hostAddMatch = host.match(/function addFrameAiImageToTimeline\(jsonString\) \{([\s\S]*?)\n  function ttsAssetPayload/);

  assert.ok(addMatch, "addFrameAiImageToTimeline client handler is missing");
  assert.match(addMatch[1], /hostJsonCall\("addFrameAiImageToTimeline"/);
  assert.match(addMatch[1], /path:\s*state\.frameAiGenerated\.outputPath/);
  assert.match(addMatch[1], /time:\s*state\.frameAiSource\.playheadTime/);
  assert.match(addMatch[1], /mode:\s*"insert"/);
  assert.match(addMatch[1], /preferEmptyVideoTrack:\s*true/);
  assert.match(addMatch[1], /opts\.automatic && frameAiOutputAlreadyAutoAdded/);
  assert.doesNotMatch(addMatch[1], /frameAiOutputAlreadyAdded/);
  assert.doesNotMatch(addMatch[1], /mode:\s*"overwrite"|replaceClip|overwriteClip/);

  assert.match(host, /function captureCurrentFrameImage\(payload\)/);
  assert.match(host, /exportFramePNG/);
  assert.match(host, /file\.exists/);
  assert.match(host, /file\.length/);
  assert.match(host, /captureCurrentFrameImage:\s*function/);
  assert.ok(hostAddMatch, "addFrameAiImageToTimeline host helper is missing");
  assert.match(hostAddMatch[1], /payload\.mode\s*=\s*"insert"/);
  assert.match(hostAddMatch[1], /addLibraryAssetToTimeline\(JSON\.stringify\(payload\)\)/);
  assert.doesNotMatch(hostAddMatch[1], /overwriteClip|replaceClip|replace/);
  assert.match(host, /addFrameAiImageToTimeline:\s*function/);
});

test("generic Codex chat or bridge UI is not restored for AI edit", () => {
  const html = read("client/index.html");
  const js = read("client/index.js");

  assert.doesNotMatch(html, /chatView|messages|promptInput|sendButton|bridgeStatus|conversationSelect/);
  assert.doesNotMatch(js, /function connectBridge|EventSource|\/api\/runs|\/api\/conversations/);
});

test("Codex adapter keeps actionable failure details", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const message = adapter.failureMessage(
    new Error("exit 1"),
    "error: invalid_json_schema: additionalProperties must be false",
    ""
  );

  assert.match(message, /Codex CLI/);
  assert.match(message, /invalid_json_schema/);
  assert.match(message, /additionalProperties/);
});

test("Codex adapter discovers CLI by env, PATH, common locations, then config file", () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const envPath = "C:\\Tools With Space\\codex-env.cmd";
  const pathPath = "C:\\Program Files\\Codex\\codex.cmd";
  const appDataPath = "C:\\Users\\Fixture\\AppData\\Roaming\\npm\\codex.cmd";
  const configPath = "D:\\Portable Tools\\codex.cmd";
  const settingsPath = "C:\\Users\\Fixture\\AppData\\Roaming\\TFAgent\\settings.json";

  function runner(options = {}) {
    const existing = new Set(options.existing || []);
    return adapter.findCodexRunner({
      process: {
        env: {
          CODEX_BIN: options.envValue || "",
          APPDATA: "C:\\Users\\Fixture\\AppData\\Roaming",
          LOCALAPPDATA: "C:\\Users\\Fixture\\AppData\\Local"
        }
      },
      path: path.win32,
      fs: {
        existsSync(filePath) {
          return existing.has(filePath);
        },
        readFileSync(filePath, encoding) {
          assert.equal(encoding, "utf8");
          assert.equal(filePath, settingsPath);
          return JSON.stringify({ codexPath: configPath });
        }
      },
      firstCommandPath() {
        return options.pathValue || "";
      }
    });
  }

  assert.equal(runner({
    envValue: envPath,
    pathValue: pathPath,
    existing: [envPath, pathPath, appDataPath, settingsPath, configPath]
  }).command, envPath);

  assert.equal(runner({
    envValue: envPath,
    pathValue: pathPath,
    existing: [pathPath, appDataPath, settingsPath, configPath]
  }).command, pathPath);

  assert.equal(runner({
    pathValue: pathPath,
    existing: [appDataPath, settingsPath, configPath]
  }).command, appDataPath);

  assert.equal(runner({
    existing: [settingsPath, configPath]
  }).command, configPath);
});

test("Frame AI imagegen keeps slow machines alive past the soft timeout while polling output", () => {
  const js = read("client/index.js");
  const generateMatch = js.match(/async function generateFrameAiImage\(\) \{([\s\S]*?)\n  async function addFrameAiImageToTimeline\([^)]*\)/);

  assert.ok(generateMatch, "generateFrameAiImage handler is missing");
  assert.match(js, /FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS/);
  assert.match(js, /FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS/);
  assert.match(generateMatch[1], /softTimeoutMs:\s*FRAME_AI_IMAGEGEN_SOFT_TIMEOUT_MS/);
  assert.match(generateMatch[1], /timeoutMs:\s*FRAME_AI_IMAGEGEN_HARD_TIMEOUT_MS/);
  assert.match(generateMatch[1], /onSoftTimeout:\s*function/);
  assert.ok(generateMatch[1].includes("output 파일 완성 여부를 계속 확인"));
  assert.match(generateMatch[1], /startFrameAiOutputPolling\(\)/);
});

test("Codex adapter soft timeout reports progress without killing a slow process", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => {
    child.killed = true;
  };
  let softTimeouts = 0;
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn() {
        return child;
      }
    },
    fs: {
      existsSync() {
        return false;
      },
      readFileSync() {
        return "";
      }
    }
  };

  const run = adapter.runCodexCli(
    { command: "codex.cmd" },
    "prompt",
    {
      outputFile: "pending.json",
      softTimeoutMs: 5,
      timeoutMs: 50,
      onSoftTimeout() {
        softTimeouts += 1;
      }
    },
    deps
  );

  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(softTimeouts, 1);
  assert.equal(child.killed, undefined);
  child.stdout.emit("data", "{\"ok\":true}");
  child.emit("close", 0);

  const result = await run;
  assert.equal(result.stdout, "{\"ok\":true}");
  assert.equal(result.softTimedOut, true);
  assert.equal(child.killed, undefined);
});

test("Codex adapter recovers a completed output file when the CLI process times out", async () => {
  const adapter = require(path.join(repoRoot, "client", "codex-adapter.js"));
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = { end() {} };
  child.kill = () => {
    child.killed = true;
  };
  const deps = {
    process: { platform: "win32" },
    childProcess: {
      spawn() {
        return child;
      }
    },
    fs: {
      existsSync(filePath) {
        return filePath === "done.json";
      },
      statSync(filePath) {
        assert.equal(filePath, "done.json");
        return { size: 17 };
      },
      readFileSync(filePath, encoding) {
        assert.equal(filePath, "done.json");
        assert.equal(encoding, "utf8");
        return "{\"ok\":true}";
      }
    }
  };

  const result = await adapter.runCodexCli(
    { command: "codex.cmd" },
    "prompt",
    { outputFile: "done.json", timeoutMs: 5 },
    deps
  );

  assert.equal(result.stdout, "{\"ok\":true}");
  assert.equal(result.outputRecoveredAfterTimeout, true);
  assert.equal(child.killed, true);
});
