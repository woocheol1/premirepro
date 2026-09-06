(function () {
  "use strict";

  function CSInterface() {}

  CSInterface.prototype.evalScript = function (script, callback) {
    if (window.__adobe_cep__ && typeof window.__adobe_cep__.evalScript === "function") {
      window.__adobe_cep__.evalScript(script, callback || function () {});
      return;
    }
    if (callback) {
      callback(JSON.stringify({ ok: false, error: "CEP host bridge is unavailable." }));
    }
  };

  CSInterface.prototype.getSystemPath = function (pathType) {
    if (window.__adobe_cep__ && typeof window.__adobe_cep__.getSystemPath === "function") {
      return decodeURI(String(window.__adobe_cep__.getSystemPath(pathType) || ""))
        .replace(/^file:\/\/\/(?=[A-Za-z]:\/)/i, "")
        .replace(/^file:\/\//i, "");
    }
    if (pathType === "extension") {
      var pathname = decodeURIComponent(window.location.pathname || "");
      return pathname.replace(/^\/([A-Za-z]:\/)/, "$1").replace(/\/client\/index\.html$/, "");
    }
    return "";
  };

  CSInterface.prototype.requestOpenExtension = function (extensionId, params) {
    if (window.__adobe_cep__ && typeof window.__adobe_cep__.requestOpenExtension === "function") {
      return window.__adobe_cep__.requestOpenExtension(extensionId, params || "");
    }
    if (/\.effectPalette$/.test(String(extensionId || "")) && typeof window.open === "function") {
      window.open("./effect-palette.html", "tf-agent-effect-palette", "width=520,height=640");
      return true;
    }
    return false;
  };

  CSInterface.prototype.closeExtension = function () {
    if (window.__adobe_cep__ && typeof window.__adobe_cep__.closeExtension === "function") {
      return window.__adobe_cep__.closeExtension();
    }
    if (typeof window.close === "function") { window.close(); }
  };

  window.SystemPath = window.SystemPath || { EXTENSION: "extension" };
  window.CSInterface = window.CSInterface || CSInterface;
})();
