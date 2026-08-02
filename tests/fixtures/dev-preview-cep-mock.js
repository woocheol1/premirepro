(function () {
  "use strict";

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

  function previewResponse(script) {
    var name = methodName(script);
    if (name === "ping") {
      return result(true, { premiereHost: false, devPreview: true });
    }
    if (name === "getContext") {
      return result(true, { projectPath: "", activeSequence: null, devPreview: true });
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
    badge.textContent = "DEV PREVIEW · Premiere is not connected";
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
