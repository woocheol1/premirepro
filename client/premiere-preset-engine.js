(function (root, factory) {
  "use strict";
  var parser = root && root.TFAgentPremierePresetParser;
  var api;
  if (!parser && typeof require === "function") {
    parser = require("./premiere-preset-parser");
  }
  api = factory(parser);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.TFAgentPremierePresetEngine = api;
  }
}(typeof window !== "undefined" ? window : globalThis, function (parser) {
  "use strict";

  function dependencies(options) {
    var load = typeof require === "function" ? require : null;
    return {
      fs: options.fs || (load && load("fs")),
      path: options.path || (load && load("path")),
      os: options.os || (load && load("os"))
    };
  }

  function versionNumber(value) {
    var parsed = Number.parseFloat(String(value));
    return Number.isFinite(parsed) ? parsed : -1;
  }

  function directoryNames(fs, path, directory) {
    if (!fs.existsSync(directory)) {
      return [];
    }
    return fs.readdirSync(directory).filter(function (name) {
      return fs.statSync(path.join(directory, name)).isDirectory();
    });
  }

  function discoverPresetFiles(options) {
    var deps = dependencies(options || {});
    var fs = deps.fs;
    var path = deps.path;
    var environment = options.env || (typeof process === "object" && process.env) || {};
    var documentsPaths = [];
    var seenDocumentsPaths = {};
    var output = [];

    function addDocumentsPath(value) {
      var candidate = String(value || "");
      var identity;
      if (!candidate) { return; }
      identity = path.normalize(candidate).toLowerCase();
      if (!seenDocumentsPaths[identity]) {
        seenDocumentsPaths[identity] = true;
        documentsPaths.push(candidate);
      }
    }

    if (!fs || !path) { return output; }
    if (options.documentsPath) {
      addDocumentsPath(options.documentsPath);
    } else {
      addDocumentsPath(path.join(deps.os.homedir(), "Documents"));
      ["OneDrive", "OneDriveConsumer", "OneDriveCommercial"].forEach(function (name) {
        if (environment[name]) {
          addDocumentsPath(path.join(environment[name], "Documents"));
        }
      });
    }

    documentsPaths.forEach(function (documentsPath) {
      var premiereRoot = path.join(documentsPath, "Adobe", "Premiere Pro");
      var versions;
      if (!fs.existsSync(premiereRoot)) { return; }
      versions = directoryNames(fs, path, premiereRoot);
      versions.forEach(function (version) {
        var versionPath = path.join(premiereRoot, version);
        directoryNames(fs, path, versionPath).filter(function (profile) {
          return /^Profile/i.test(profile);
        }).forEach(function (profile) {
          var presetPath = path.join(
            versionPath,
            profile,
            "Effect Presets and Custom Items.prfpset"
          );
          if (fs.existsSync(presetPath) && fs.statSync(presetPath).isFile()) {
            output.push({
              path: presetPath,
              version: version,
              profile: profile,
              modifiedMs: Number(fs.statSync(presetPath).mtimeMs || 0)
            });
          }
        });
      });
    });
    return output.sort(function (left, right) {
      return versionNumber(right.version) - versionNumber(left.version) ||
        Number(right.modifiedMs || 0) - Number(left.modifiedMs || 0) ||
        left.profile.localeCompare(right.profile) ||
        left.path.localeCompare(right.path);
    });
  }

  function readPreset(options) {
    var deps = dependencies(options || {});
    if (!deps.fs || !options.presetPath) {
      throw new Error("An explicit Premiere preset file is required.");
    }
    return deps.fs.readFileSync(options.presetPath, "utf8");
  }

  function listPresets(options) {
    return parser.listPresets(readPreset(options), options.presetPath);
  }

  function parsePreset(options) {
    if (!options.treeId) {
      throw new Error("An explicit Premiere preset tree identity is required.");
    }
    return parser.parsePreset(readPreset(options), options.treeId, options.presetPath);
  }

  function buildApplyScript(hostModulePath, preset) {
    return "$.evalFile(new File(" + JSON.stringify(String(hostModulePath)) + "));\n" +
      "TFAgentPremierePresetApplication.run(" + JSON.stringify(JSON.stringify(preset)) + ");";
  }

  function applyPreset(options) {
    var preset = parsePreset(options);
    var source;
    var timeoutMs;
    if (typeof options.evalScript !== "function") {
      return Promise.reject(new Error("A live CEP evalScript transport is required."));
    }
    if (!options.hostModulePath) {
      return Promise.reject(new Error("The preset application host module path is required."));
    }
    source = buildApplyScript(options.hostModulePath, preset);
    timeoutMs = Number(options.timeoutMs || 30000);
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          reject(new Error("Premiere preset application timed out."));
        }
      }, timeoutMs);
      try {
        options.evalScript(source, function (response) {
          if (settled) { return; }
          settled = true;
          clearTimeout(timer);
          try {
            resolve(JSON.parse(response));
          } catch (_) {
            reject(new Error("Premiere preset application returned invalid JSON."));
          }
        });
      } catch (error) {
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    });
  }

  return {
    discoverPresetFiles: discoverPresetFiles,
    listPresets: listPresets,
    parsePreset: parsePreset,
    buildApplyScript: buildApplyScript,
    applyPreset: applyPreset
  };
}));
