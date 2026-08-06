(function () {
  "use strict";

  var ttsQaMode = /(?:^|[?&])ttsQa=1(?:&|$)/.test(window.location.search || "");
  var effectQaMode = /(?:^|[?&])effectQa=1(?:&|$)/.test(window.location.search || "");
  var ttsQaProjectPath = "C:\\TF Agent Preview\\Project Alpha\\project-alpha.prproj";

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
        projectPath: ttsQaMode ? ttsQaProjectPath : "",
        activeSequence: ttsQaMode ? { sequenceID: "tts-qa-sequence", name: "TTS QA Sequence", timebase: "254016000000" } : null,
        devPreview: true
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
    badge.textContent = effectQaMode
      ? "DEV PREVIEW · Effects runtime fixture"
      : (ttsQaMode
        ? "DEV PREVIEW · TTS project fixture"
        : "DEV PREVIEW · Premiere is not connected");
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
