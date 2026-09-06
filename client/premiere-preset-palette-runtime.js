(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) { module.exports = api; }
  if (root) { root.TFAgentPremierePresetPaletteRuntime = api; }
}(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  function create(options) {
    function loadSource(name, loader) {
      return Promise.resolve().then(loader).then(function (value) {
        return {
          name: name,
          items: value && value.items ? value.items : value || [],
          error: ""
        };
      }).catch(function (error) {
        return {
          name: name,
          items: [],
          error: error && error.message ? error.message : String(error)
        };
      });
    }

    return {
      load: function () {
        return loadSource("built-in effects", options.listBuiltIns).then(function (source) {
          var items = [];
          var errors = [];
          source.items.forEach(function (item) {
            var normalized = options.normalizeItem(item);
            if (normalized.itemType === "effect" && normalized.applySupported !== false) {
              items.push(normalized);
            }
          });
          if (source.error) {
            errors.push(source.name + ": " + source.error);
          }
          return { items: items, errors: errors };
        });
      },
      apply: function (item) {
        if (!item || item.itemType !== "effect") {
          return Promise.reject(new Error("Premiere 기본 효과만 적용할 수 있습니다."));
        }
        return options.applyBuiltIn(item);
      }
    };
  }

  function choosePresetFile(files) {
    var version = files.length ? files[0].version : "";
    return files.filter(function (item) {
      return item.version === version;
    }).sort(function (left, right) {
      return Number(right.modifiedMs || 0) - Number(left.modifiedMs || 0);
    })[0] || null;
  }

  function createPersonalService(options) {
    var worker = null;
    var pending = null;
    var profile = "";

    function ensureWorker() {
      if (worker) { return worker; }
      worker = new options.Worker("premiere-preset-worker.js");
      worker.onmessage = function (event) {
        var request = pending;
        pending = null;
        if (!request) { return; }
        if (event.data && event.data.ok) {
          request.resolve(event.data.data);
        } else {
          request.reject(new Error(event.data && event.data.error || "Preset worker failed."));
        }
      };
      worker.onerror = function (event) {
        var request = pending;
        pending = null;
        if (request) {
          request.reject(new Error(event.message || "Preset worker failed."));
        }
      };
      return worker;
    }

    function requestWorker(request, transfer) {
      return new Promise(function (resolve, reject) {
        if (pending) {
          reject(new Error("Preset worker is already busy."));
          return;
        }
        pending = { resolve: resolve, reject: reject };
        ensureWorker().postMessage(request, transfer || []);
      });
    }

    function load() {
      var file = choosePresetFile(options.engine.discoverPresetFiles({}));
      if (!file) {
        profile = "";
        return Promise.resolve([]);
      }
      profile = file.profile;
      return new Promise(function (resolve, reject) {
        options.node.fs.readFile(file.path, function (error, buffer) {
          var bytes;
          if (error) {
            reject(error);
            return;
          }
          bytes = buffer.buffer;
          if (buffer.byteOffset || buffer.byteLength !== bytes.byteLength) {
            bytes = bytes.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
          }
          requestWorker({
            type: "catalog",
            presetPath: file.path,
            bytes: bytes
          }, [bytes]).then(resolve, reject);
        });
      });
    }

    function apply(item) {
      var hostPath = options.node.path.join(
        options.extensionPath,
        "host",
        "preset-application.jsx"
      );
      return requestWorker({
        type: "parse",
        treeId: item.treeId
      }).then(function (preset) {
        var source = options.engine.buildApplyScript(hostPath, preset);
        return new Promise(function (resolve, reject) {
          options.evalScript(source, function (response) {
            try {
              resolve(JSON.parse(response));
            } catch (_) {
              reject(new Error("Premiere preset application returned invalid JSON."));
            }
          });
        });
      });
    }

    return {
      load: load,
      apply: apply,
      profile: function () { return profile; },
      dispose: function () {
        if (worker) {
          worker.terminate();
          worker = null;
        }
        pending = null;
      }
    };
  }

  return {
    create: create,
    createPersonalService: createPersonalService
  };
}));
