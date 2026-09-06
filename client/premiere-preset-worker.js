(function (root) {
  "use strict";

  var parser;
  var cachedText = "";
  var cachedPath = "";

  if (typeof module === "object" && module.exports) {
    parser = require("./premiere-preset-parser");
  } else {
    importScripts(
      "premiere-preset-xml.js",
      "premiere-preset-source.js",
      "premiere-preset-catalog.js",
      "premiere-preset-parser.js"
    );
    parser = root.TFAgentPremierePresetParser;
  }

  function decode(bytes) {
    if (typeof bytes === "string") { return bytes; }
    return new TextDecoder("utf-8").decode(bytes);
  }

  function execute(request) {
    if (request.type === "catalog") {
      cachedText = decode(request.bytes || request.text || "");
      cachedPath = String(request.presetPath || "");
      return parser.listPresets(cachedText, cachedPath);
    }
    if (request.type === "parse") {
      if (!cachedText || !cachedPath) {
        throw new Error("Preset catalog must be loaded before apply.");
      }
      return parser.parsePreset(cachedText, request.treeId, cachedPath);
    }
    throw new Error("Unknown preset worker request.");
  }

  function workerReply(request) {
    try {
      root.postMessage({ ok: true, type: request.type, data: execute(request) });
    } catch (error) {
      root.postMessage({
        ok: false,
        type: request.type,
        error: error && error.message ? String(error.message) : String(error)
      });
    }
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { execute: execute };
  } else {
    root.onmessage = function (event) { workerReply(event.data || {}); };
  }
}(typeof self !== "undefined" ? self : globalThis));
