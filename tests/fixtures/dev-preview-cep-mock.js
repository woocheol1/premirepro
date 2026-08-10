(function () {
  "use strict";

  var ttsQaMode = /(?:^|[?&])ttsQa=1(?:&|$)/.test(window.location.search || "");
  var effectQaMode = /(?:^|[?&])effectQa=1(?:&|$)/.test(window.location.search || "");
  var zoomQaMode = /(?:^|[?&])zoomQa=1(?:&|$)/.test(window.location.search || "");
  var ttsQaProjectPath = "C:\\TF Agent Preview\\Project Alpha\\project-alpha.prproj";

  function zoomQaPreviewUrl() {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">' +
      '<rect width="1280" height="720" fill="#15191b"/>' +
      '<rect x="0" y="0" width="470" height="720" fill="#20282b"/>' +
      '<rect x="72" y="92" width="312" height="438" fill="#2c383c"/>' +
      '<rect x="780" y="95" width="360" height="530" fill="#35312c"/>' +
      '<rect x="865" y="170" width="205" height="270" fill="#655847"/>' +
      '<circle cx="510" cy="250" r="115" fill="#b78e74"/>' +
      '<path d="M390 720V470c0-112 72-173 145-173s145 61 145 173v250z" fill="#28394a"/>' +
      '<path d="M405 212c22-108 182-132 229-28 17 37 9 91-8 119-18-34-46-62-83-75-38-13-87-16-138-16z" fill="#1a1717"/>' +
      '<circle cx="474" cy="250" r="7" fill="#201b19"/><circle cx="552" cy="250" r="7" fill="#201b19"/>' +
      '<path d="M478 307c26 17 55 17 79 0" fill="none" stroke="#6d4438" stroke-width="7" stroke-linecap="round"/>' +
      '<rect x="750" y="540" width="430" height="85" fill="#202527"/>' +
      '<rect x="805" y="560" width="132" height="14" fill="#48565b"/>' +
      '<rect x="805" y="586" width="252" height="11" fill="#3d494d"/>' +
      '</svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function result(ok, data, error) {
    return JSON.stringify({
      ok: !!ok,
      data: data || {},
      error: error || ""
    });
  }

  function methodName(script) {
    var match = String(script || "").match(/PremiereAgent\.([A-Za-z0-9_]+)\s*\(/);
    return match ? match[1] : "";
  }

  function effectQaRows() {
    var rows = [
      {
        id: "runtime:video:crop",
        hostRef: "runtime:video:crop",
        name: "Crop",
        category: "Transform",
        effectType: "video",
        itemType: "effect",
        applySupported: true,
        source: "dev-preview-runtime",
        matchText: "crop transform video effect runtime"
      },
      {
        id: "runtime:video:lumetri-color",
        hostRef: "runtime:video:lumetri-color",
        name: "Lumetri Color",
        category: "Color Correction",
        effectType: "video",
        itemType: "effect",
        applySupported: true,
        source: "dev-preview-runtime",
        matchText: "lumetri color color correction video effect runtime"
      },
      {
        id: "runtime:audio:pitch-shifter",
        hostRef: "runtime:audio:pitch-shifter",
        name: "Pitch Shifter",
        category: "Audio Effects",
        effectType: "audio",
        itemType: "effect",
        applySupported: true,
        source: "dev-preview-runtime",
        matchText: "pitch shifter audio effects audio effect runtime"
      },
      {
        id: "runtime:video:long-english-label",
        hostRef: "runtime:video:long-english-label",
        name: "Third-Party Cinematic Chromatic Aberration and Volumetric Light Rays Controller",
        category: "Stylize",
        effectType: "video",
        itemType: "effect",
        applySupported: true,
        source: "dev-preview-runtime",
        matchText: "third party cinematic chromatic aberration volumetric light rays controller stylize video effect runtime"
      },
      {
        id: "runtime:preset:film-look",
        hostRef: "runtime:preset:film-look",
        name: "Film Look",
        category: "Presets",
        effectType: "video",
        itemType: "preset",
        presetName: "Film Look",
        applySupported: false,
        limitation: "Preset apply is unavailable in the development preview; apply it manually in Premiere.",
        limitations: ["Preset apply is unavailable in the development preview; apply it manually in Premiere."],
        capability: "manual-apply-only",
        capabilities: { apply: false, manualApply: true },
        source: "dev-preview-runtime",
        matchText: "film look presets preset video manual apply unavailable runtime"
      }
    ];

    for (var index = 1; index <= 32; index += 1) {
      var suffix = index < 10 ? "0" + index : String(index);
      rows.push({
        id: "runtime:video:scroll-fixture-" + suffix,
        hostRef: "runtime:video:scroll-fixture-" + suffix,
        name: "QA Runtime Scroll Effect " + suffix,
        category: "QA Runtime",
        effectType: "video",
        itemType: "effect",
        applySupported: true,
        source: "dev-preview-runtime",
        matchText: "qa runtime scroll effect " + suffix + " video effect"
      });
    }

    return rows;
  }

  function effectQaListData() {
    var effects = effectQaRows();
    return {
      type: "listPremiereEffects",
      effects: effects,
      count: effects.length,
      apiLimited: false,
      fallbackOnly: false,
      presetCount: 1,
      presetApiLimited: true,
      presetFileCount: 0,
      presetParsedCount: 0,
      capabilities: {
        extensionRuntime: "CEP/ExtendScript development preview",
        effectApplyApi: "Runtime-only preview mock",
        officialEffectApplyAvailableHere: false,
        requiresUnsupportedQeDom: false,
        selectionApi: "No selected targets in development preview",
        presetApplyApi: "Manual apply only"
      },
      limitations: [
        "Development preview uses runtime-only effect rows and does not ship a production catalog.",
        "Preset apply is unavailable in the development preview; apply presets manually in Premiere."
      ],
      diagnostics: {
        qeAvailable: false,
        fallbackUsed: false,
        effectSources: [{ method: "dev-preview.runtimeEffects", status: "ok", rawCount: effects.length - 1, added: effects.length - 1 }],
        presetSources: [{ method: "dev-preview.runtimePresets", status: "ok", rawCount: 1, added: 1 }]
      },
      message: "Development preview runtime effect catalog is ready."
    };
  }

  function previewResponse(script) {
    var name = methodName(script);
    if (name === "ping") {
      if (zoomQaMode) {
        return result(true, { premiereHost: true, devPreview: true, zoomQa: true });
      }
      if (effectQaMode) {
        return result(true, { premiereHost: true, devPreview: true, effectQa: true });
      }
      if (ttsQaMode) {
        return result(true, { premiereHost: true, devPreview: true });
      }
      return result(true, { premiereHost: false, devPreview: true });
    }
    if (name === "getContext") {
      return result(true, {
        projectPath: ttsQaMode ? ttsQaProjectPath : (zoomQaMode ? "C:\\TF Agent Preview\\Zoom QA\\zoom-qa.prproj" : ""),
        activeSequence: ttsQaMode ? { sequenceID: "tts-qa-sequence", name: "TTS QA Sequence", timebase: "254016000000" } :
          (zoomQaMode ? { sequenceID: "zoom-qa-sequence", name: "Zoom QA Sequence", timebase: "8475667200" } : null),
        devPreview: true
      });
    }
    if (zoomQaMode && name === "inspectZoomInTarget") {
      return result(true, {
        type: "inspectZoomInTarget",
        clipName: "Interview_A_03.mp4",
        trackIndex: 0,
        clipIndex: 2,
        clipStart: 10,
        clipEnd: 28,
        playheadTime: 14.5,
        projectPath: "C:\\TF Agent Preview\\Zoom QA\\zoom-qa.prproj",
        sequenceName: "Zoom QA Sequence",
        sequenceID: "zoom-qa-sequence",
        frameWidth: 1920,
        frameHeight: 1080,
        frameRate: 29.97
      });
    }
    if (zoomQaMode && name === "captureCurrentFrameImage") {
      return result(true, {
        sourceFramePath: "C:\\TF Agent Preview\\zoom-in-current-frame.png",
        previewUrl: zoomQaPreviewUrl(),
        sequenceName: "Zoom QA Sequence",
        playheadTime: 14.5,
        timecode: "00:00:14:15",
        method: "dev-preview"
      });
    }
    if (zoomQaMode && name === "applyZoomInTransform") {
      return result(true, {
        type: "applyZoomInTransform",
        clipName: "Interview_A_03.mp4",
        mode: "in",
        scale: 312.5,
        durationSeconds: 0.5,
        transformAdded: true,
        message: "Interview_A_03.mp4에 줌 인 키프레임을 적용했습니다."
      });
    }
    if (ttsQaMode && name === "addTtsAssetToTimeline") {
      return result(true, {
        sequenceName: "TTS QA Sequence",
        time: 12.5,
        clipAdded: true,
        captionTrack: { type: "createCaptionTrack", result: true }
      });
    }
    if (ttsQaMode && name === "importTtsAsset") {
      return result(true, { binName: "TF agent TTS", imported: true });
    }
    if (effectQaMode && name === "listPremiereEffects") {
      return result(true, effectQaListData());
    }
    if (effectQaMode && name === "previewPremiereEffectTargets") {
      return result(true, {
        type: "previewPremiereEffectTargets",
        effectType: "video",
        selectedCount: 0,
        targets: [],
        canApply: true,
        devPreview: true
      });
    }
    if (effectQaMode && name === "applyPremiereEffectToSelection") {
      return result(false, {
        type: "applyPremiereEffectToSelection",
        selectedCount: 0,
        applied: 0,
        devPreview: true
      }, "No selected Premiere timeline clip is available for effect application in the development preview.");
    }
    if (name === "listProjectSequences") {
      return result(true, { sequences: [], activeSequence: null, devPreview: true });
    }
    if (name === "listMulticamSequence") {
      return result(true, {
        sequenceName: "",
        videoTracks: { count: 0, tracks: [] },
        audioTracks: { count: 0, tracks: [] },
        devPreview: true
      });
    }
    return result(false, { devPreview: true }, "DEV_PREVIEW_NO_PREMIERE");
  }

  window.__TF_AGENT_DEV_PREVIEW__ = true;
  window.__adobe_cep__ = {
    getSystemPath: function () {
      return window.location.origin || "";
    },
    getHostEnvironment: function () {
      return JSON.stringify({
        appId: "PPRO",
        appName: "Premiere Pro (development preview mock)",
        appVersion: "DEV-PREVIEW",
        appLocale: "ko_KR",
        appUILocale: "ko_KR",
        isAppOnline: false
      });
    },
    getExtensionId: function () {
      return "com.dnal.premiereagent.dev-preview";
    },
    getScaleFactor: function () {
      return 1;
    },
    evalScript: function (script, callback) {
      var response = previewResponse(script);
      window.setTimeout(function () {
        if (typeof callback === "function") {
          callback(response);
        }
      }, 0);
    },
    requestOpenExtension: function () {
      return false;
    },
    addEventListener: function () {},
    removeEventListener: function () {},
    dispatchEvent: function () {
      return false;
    },
    registerKeyEventsInterest: function () {
      return false;
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    var badge = document.createElement("div");
    badge.id = "tfAgentDevPreviewBadge";
    badge.setAttribute("role", "note");
    badge.textContent = zoomQaMode
      ? "DEV PREVIEW · Zoom/In selected clip fixture"
      : (effectQaMode
        ? "DEV PREVIEW · Effects runtime fixture"
        : (ttsQaMode
          ? "DEV PREVIEW · TTS project fixture"
          : "DEV PREVIEW · Premiere is not connected"));
    badge.style.cssText = [
      "position:fixed",
      "right:10px",
      "bottom:10px",
      "z-index:2147483647",
      "max-width:calc(100vw - 20px)",
      "padding:7px 10px",
      "border:1px solid rgba(255,255,255,.22)",
      "border-radius:6px",
      "background:#17151d",
      "color:#f1eafd",
      "font:600 11px/1.3 system-ui,sans-serif",
      "letter-spacing:.04em",
      "box-shadow:0 4px 18px rgba(0,0,0,.35)",
      "pointer-events:none"
    ].join(";");
    document.documentElement.setAttribute("data-tf-agent-dev-preview", "true");
    document.body.appendChild(badge);
  });
})();
