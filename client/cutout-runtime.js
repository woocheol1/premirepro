(function (root, factory) {
  var api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TFAgentCutoutRuntime = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function create(options) {
    var fsRef = options.fs;
    var pathRef = options.path;
    var processRef = options.process || (typeof process !== "undefined" ? process : null);
    var env = (processRef && processRef.env) || {};
    var homedir = (options.os && typeof options.os.homedir === "function" ? options.os.homedir() : "") || env.USERPROFILE || env.HOME || "";

    function resolveLocalRoot() {
      var configured = String(options.localRoot || "").trim();
      var windows = (processRef && processRef.platform === "win32") || (typeof navigator !== "undefined" && /win/i.test(navigator.platform));
      var mac = (processRef && processRef.platform === "darwin") || (typeof navigator !== "undefined" && /mac/i.test(navigator.platform));
      var candidates;
      if (configured && fsRef.existsSync(configured)) return configured;
      if (windows) {
        candidates = [
          env.LOCALAPPDATA ? pathRef.join(env.LOCALAPPDATA, "TFAgent") : "",
          env.localappdata ? pathRef.join(env.localappdata, "TFAgent") : "",
          env.APPDATA ? pathRef.join(env.APPDATA, "..", "Local", "TFAgent") : "",
          homedir ? pathRef.join(homedir, "AppData", "Local", "TFAgent") : ""
        ].filter(Boolean);
        for (var index = 0; index < candidates.length; index += 1) {
          if (fsRef.existsSync(candidates[index])) return candidates[index];
        }
        if (candidates.length) return candidates[0];
      }
      if (mac && homedir) {
        var macCandidate = pathRef.join(homedir, "Library", "Application Support", "TFAgent");
        if (fsRef.existsSync(macCandidate) || !configured) return macCandidate;
      }
      return configured || (homedir ? pathRef.join(homedir, ".local", "share", "TFAgent") : "");
    }

    function firstExisting(candidates) {
      for (var index = 0; index < candidates.length; index += 1) {
        if (candidates[index] && fsRef.existsSync(candidates[index])) return candidates[index];
      }
      return candidates[0] || "";
    }

    function findPython(localRoot) {
      var windows = (processRef && processRef.platform === "win32") || (typeof navigator !== "undefined" && /win/i.test(navigator.platform));
      var candidates = [];
      [localRoot, resolveLocalRoot()].filter(Boolean).forEach(function (runtimeRoot) {
        candidates.push(pathRef.join(runtimeRoot, "envs", "cutout", ".venv", windows ? "Scripts\\python.exe" : "bin/python"));
        candidates.push(pathRef.join(runtimeRoot, "envs", "cutout", ".venv", "Scripts", "python.exe"));
        candidates.push(pathRef.join(runtimeRoot, "envs", "cutout", ".venv", "bin", "python"));
        candidates.push(pathRef.join(runtimeRoot, "runtime", "python", windows ? "python.exe" : "bin/python"));
        candidates.push(pathRef.join(runtimeRoot, "runtime", "python", "python.exe"));
        candidates.push(pathRef.join(runtimeRoot, "envs", "whisperx", ".venv", windows ? "Scripts\\python.exe" : "bin/python"));
      });
      return firstExisting(candidates) || (windows ? "python.exe" : "python");
    }

    function findModel(localRoot) {
      var candidates = [];
      [localRoot, resolveLocalRoot()].filter(Boolean).forEach(function (runtimeRoot) {
        candidates.push(pathRef.join(runtimeRoot, "models", "rembg", "models", "u2net", "u2net.onnx"));
        candidates.push(pathRef.join(runtimeRoot, "models", "rembg", "u2net.onnx"));
        candidates.push(pathRef.join(runtimeRoot, "models", "u2net", "u2net.onnx"));
        candidates.push(pathRef.join(runtimeRoot, "models", "rembg", ".u2net", "u2net.onnx"));
        candidates.push(pathRef.join(runtimeRoot, "models", "rembg", "models", "u2net.onnx"));
      });
      if (homedir) {
        candidates.push(pathRef.join(homedir, ".u2net", "u2net.onnx"));
        candidates.push(pathRef.join(homedir, ".cache", "rembg", "u2net.onnx"));
        candidates.push(pathRef.join(homedir, "AppData", "Local", "TFAgent", "models", "rembg", "models", "u2net", "u2net.onnx"));
      }
      return firstExisting(candidates) || pathRef.join(localRoot || ".", "models", "rembg", "models", "u2net", "u2net.onnx");
    }

    function findWorker() {
      var extensionRoot = String(options.extensionRoot || "").trim();
      var candidates = [];
      if (extensionRoot) {
        candidates.push(pathRef.join(extensionRoot, "client", "cutout-worker.py"));
        candidates.push(pathRef.join(extensionRoot, "cutout-worker.py"));
      }
      if (root.location && root.location.pathname) {
        try {
          var locationPath = decodeURIComponent(String(root.location.pathname).replace(/^file:\/\/\/?/, "").replace(/^\/([A-Za-z]:)/, "$1"));
          var locationDirectory = pathRef.dirname(locationPath);
          candidates.push(pathRef.join(locationDirectory, "cutout-worker.py"));
          candidates.push(pathRef.join(locationDirectory, "client", "cutout-worker.py"));
          candidates.push(pathRef.join(locationDirectory, "..", "client", "cutout-worker.py"));
          candidates.push(pathRef.join(locationDirectory, "..", "cutout-worker.py"));
        } catch (_) {}
      }
      if (env.APPDATA) {
        var installedCep = pathRef.join(env.APPDATA, "Adobe", "CEP", "extensions", "com.dnal.premiereagent");
        candidates.push(pathRef.join(installedCep, "client", "cutout-worker.py"));
        candidates.push(pathRef.join(installedCep, "cutout-worker.py"));
      }
      return firstExisting(candidates) || pathRef.join(extensionRoot || ".", "client", "cutout-worker.py");
    }

    function paths() {
      var localRoot = resolveLocalRoot();
      var model = findModel(localRoot);
      var modelHome = options.model.inferModelHome(model, localRoot);
      var models = {
        u2net: model,
        samEncoder: pathRef.join(modelHome, "models", "sam", "sam_vit_b_01ec64.encoder.onnx"),
        samDecoder: pathRef.join(modelHome, "models", "sam", "sam_vit_b_01ec64.decoder.onnx"),
        birefnetGeneralLite: pathRef.join(modelHome, "models", "birefnet-general-lite", "birefnet-general-lite.onnx")
      };
      return {
        localRoot: localRoot,
        python: findPython(localRoot),
        model: model,
        models: models,
        missingModels: Object.keys(models).filter(function (name) { return !fsRef.existsSync(models[name]); }),
        modelHome: modelHome,
        worker: findWorker()
      };
    }

    function prepareWorker(workerPath, jobDirectory) {
      var sourceDirectory = pathRef.dirname(workerPath);
      var bundleDirectory = pathRef.join(jobDirectory, "worker");
      var clientDirectory = pathRef.join(bundleDirectory, "client");
      fsRef.mkdirSync(clientDirectory, { recursive: true });
      // Keep imports and the model lock inside the sandbox without granting access to CEP.
      ["cutout-worker.py", "cutout_engine.py", "cutout_pipeline.py", "cutout_selection.py"].forEach(function (name) {
        fsRef.copyFileSync(pathRef.join(sourceDirectory, name), pathRef.join(clientDirectory, name));
      });
      var sourceRoot = pathRef.basename(sourceDirectory).toLowerCase() === "client" ? pathRef.dirname(sourceDirectory) : sourceDirectory;
      fsRef.copyFileSync(pathRef.join(sourceRoot, "runtime-lock.json"), pathRef.join(bundleDirectory, "runtime-lock.json"));
      return pathRef.join(clientDirectory, "cutout-worker.py");
    }

    return { resolveLocalRoot: resolveLocalRoot, paths: paths, prepareWorker: prepareWorker };
  }

  return { create: create };
});
