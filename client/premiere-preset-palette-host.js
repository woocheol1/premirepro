(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteHost = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function create(options) {
    function scriptFor(request) {
      var hostPath = options.path.join(options.extensionPath, "host", "preset-built-in-effects.jsx");
      return "$.evalFile(new File(" + JSON.stringify(hostPath) + "));\n" +
        "TFAgentPremiereBuiltInEffects.run(" + JSON.stringify(JSON.stringify(request)) + ");";
    }

    function call(request) {
      return new Promise(function (resolve, reject) {
        options.evalScript(scriptFor(request), function (response) {
          var result;
          try {
            result = JSON.parse(response);
          } catch (_) {
            reject(new Error("Premiere built-in effect host returned invalid JSON."));
            return;
          }
          if (!result || result.status !== "confirmed") {
            reject(new Error(result && result.message || "Premiere built-in effect host failed."));
            return;
          }
          resolve(result);
        });
      });
    }

    return {
      list: function () { return call({ type: "list" }); },
      apply: function (item) { return call({ type: "apply", effect: item }); }
    };
  }

  return { create: create };
}));
