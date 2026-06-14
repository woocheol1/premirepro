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
      return window.__adobe_cep__.getSystemPath(pathType);
    }
    if (pathType === "extension") {
      var pathname = decodeURIComponent(window.location.pathname || "");
      return pathname.replace(/^\/([A-Za-z]:\/)/, "$1").replace(/\/client\/index\.html$/, "");
    }
    return "";
  };

  window.SystemPath = window.SystemPath || { EXTENSION: "extension" };
  window.CSInterface = window.CSInterface || CSInterface;
})();
