(function (root, factory) {
  "use strict";
  var api = factory();
  if (root) { root.TFAgentTtsProviderApi = api; }
  if (typeof module === "object" && module.exports) { module.exports = api; }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var PROVIDERS = Object.freeze(["typecast", "elevenlabs"]);
  var COMMAND_FIELDS = Object.freeze({
    status: [], catalog: [], preview: ["voice_id", "output_path"],
    generate: ["voice_id", "voice_name", "source", "public_owner_id", "text", "output_path", "speed", "pitch", "model", "output_format", "split_max_chars", "emotion_type", "emotion_preset", "emotion_intensity", "stability", "similarity", "style", "speaker_boost", "normalization"],
    save_shared: ["voice_id", "public_owner_id", "new_name"]
  });
  var MAX_REQUEST = 64 * 1024;
  var MAX_STDOUT = 1024 * 1024;

  function ProviderClientError(code, message, provider, retryable) {
    Error.call(this, message);
    this.name = "ProviderClientError";
    this.message = message;
    this.code = code;
    this.provider = provider || null;
    this.retryable = retryable === true;
  }
  ProviderClientError.prototype = Object.create(Error.prototype);
  ProviderClientError.prototype.constructor = ProviderClientError;

  function typedError(code, message, provider, retryable) {
    return new ProviderClientError(code, message, provider, retryable);
  }

  function isRecord(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function guardResult(value, depth) {
    var keys;
    if (depth > 8) { return false; }
    if (value === null || typeof value === "boolean") { return true; }
    if (typeof value === "number") { return isFinite(value); }
    if (typeof value === "string") { return value.length <= 20000; }
    if (Array.isArray(value)) {
      if (value.length > 10000 || !value.every(function (item) { return guardResult(item, depth + 1); })) { return false; }
      Object.freeze(value); return true;
    }
    if (!isRecord(value)) { return false; }
    keys = Object.keys(value);
    if (keys.length > 200) { return false; }
    if (!keys.every(function (key) {
      return key.length <= 100 && !/^(?:__proto__|prototype|constructor)$/i.test(key) && !/(?:api.?key|secret|access.?token|auth.?token)$/i.test(key) && guardResult(value[key], depth + 1);
    })) { return false; }
    Object.freeze(value); return true;
  }

  function parseEnvelope(stdout, provider) {
    var lines = String(stdout || "").trim().split(/\r?\n/).filter(function (line) { return line.trim(); });
    var value;
    if (lines.length !== 1) { throw typedError("INVALID_WORKER_RESPONSE", "Worker returned an invalid response.", provider); }
    try { value = JSON.parse(lines[0]); } catch (_) { throw typedError("INVALID_WORKER_RESPONSE", "Worker returned an invalid response.", provider); }
    if (!isRecord(value) || value.version !== 1 || typeof value.ok !== "boolean") {
      throw typedError("INVALID_WORKER_RESPONSE", "Worker returned an invalid response.", provider);
    }
    if (value.ok === true) {
      if (!isRecord(value.result) || !guardResult(value.result, 0) || (typeof value.result.provider === "string" && provider && value.result.provider !== provider)) {
        throw typedError("INVALID_WORKER_RESPONSE", "Worker returned an invalid result.", provider);
      }
      return Object.freeze({ version: 1, ok: true, result: value.result });
    }
    if (!isRecord(value.error) || typeof value.error.code !== "string" || !/^[A-Z][A-Z0-9_]{1,63}$/.test(value.error.code) || typeof value.error.message !== "string") {
      throw typedError("INVALID_WORKER_RESPONSE", "Worker returned an invalid error.", provider);
    }
    if (typeof value.error.provider === "string" && provider && value.error.provider !== provider) {
      throw typedError("INVALID_WORKER_RESPONSE", "Worker returned a mismatched provider error.", provider);
    }
    throw typedError(value.error.code, "Provider request failed.", typeof value.error.provider === "string" ? value.error.provider : provider, value.error.retryable);
  }

  function validateProvider(provider) {
    if (PROVIDERS.indexOf(provider) < 0) { throw typedError("INVALID_REQUEST", "Unsupported provider.", null); }
  }

  function buildRequest(command, provider, payload) {
    var allowed = COMMAND_FIELDS[command];
    var request = { version: 1, command: command };
    var source = payload || {};
    if (!allowed || !isRecord(source)) { throw typedError("INVALID_REQUEST", "Invalid request payload.", provider); }
    if (command !== "status") { validateProvider(provider); request.provider = provider; }
    Object.keys(source).forEach(function (key) {
      if (allowed.indexOf(key) < 0) { throw typedError("INVALID_REQUEST", "Unsupported request field.", provider); }
      request[key] = source[key];
    });
    return request;
  }

  function defaultLocalRoot(deps) {
    var env = deps.process && deps.process.env ? deps.process.env : {};
    if (deps.process && deps.process.platform === "win32" && env.LOCALAPPDATA) { return deps.path.join(env.LOCALAPPDATA, "TFAgent"); }
    if (deps.process && deps.process.platform === "darwin") { return deps.path.join(deps.os.homedir(), "Library", "Application Support", "TFAgent"); }
    return deps.path.join(deps.os.homedir(), ".local", "share", "TFAgent");
  }

  function discoverRuntime(deps) {
    var workerPath = deps.workerPath || (typeof __dirname === "string" ? deps.path.join(__dirname, "tts-provider-worker", "main.py") : "");
    var root = defaultLocalRoot(deps);
    var python = deps.process && deps.process.platform === "win32"
      ? deps.path.join(root, "envs", "cloud-tts", ".venv", "Scripts", "python.exe")
      : deps.path.join(root, "envs", "cloud-tts", ".venv", "bin", "python");
    if (!workerPath || !deps.fs.existsSync(workerPath)) { throw typedError("WORKER_MISSING", "TTS provider worker is not installed."); }
    if (!deps.fs.existsSync(python)) { throw typedError("RUNTIME_MISSING", "Managed Python runtime is not installed."); }
    return { command: python, args: [], workerPath: workerPath };
  }

  function createClient(options) {
    var deps = options || {};
    var fsRef = deps.fs || (typeof require === "function" ? require("fs") : null);
    var pathRef = deps.path || (typeof require === "function" ? require("path") : null);
    var osRef = deps.os || (typeof require === "function" ? require("os") : null);
    var childProcess = deps.childProcess || (typeof require === "function" ? require("child_process") : null);
    var processRef = deps.process || (typeof process !== "undefined" ? process : null);
    var timers = { set: deps.setTimeout || setTimeout, clear: deps.clearTimeout || clearTimeout };
    var generation = 0;
    var active = null;
    var timeoutMs = Number(deps.timeoutMs) > 0 ? Number(deps.timeoutMs) : 45000;
    var base = { fs: fsRef, path: pathRef, os: osRef, childProcess: childProcess, process: processRef };

    function killTree(child) {
      if (child && child.pid && processRef && processRef.platform === "win32" && childProcess && typeof childProcess.spawnSync === "function") {
        try { childProcess.spawnSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"], { windowsHide: true, stdio: "ignore" }); } catch (_) {}
      }
      try { if (child && typeof child.kill === "function") { child.kill(); } } catch (_) {}
    }

    function cancel() {
      var operation = active;
      generation += 1;
      if (typeof deps.onAudioCleanup === "function") { try { deps.onAudioCleanup(); } catch (_) {} }
      if (!operation) { return false; }
      active = null;
      timers.clear(operation.timer);
      killTree(operation.child);
      try { fsRef.unlinkSync(operation.requestPath); } catch (_) {}
      operation.resolve(Object.freeze({ version: 1, ok: false, cancelled: true, error: Object.freeze({ code: "REQUEST_CANCELLED", message: "Request cancelled." }) }));
      return true;
    }

    function invoke(command, provider, payload) {
      var request;
      try { request = buildRequest(command, provider, payload); } catch (error) { return Promise.reject(error); }
      if (active) { cancel(); }
      generation += 1;
      var token = generation;
      return new Promise(function (resolve, reject) {
        var runtime;
        var tempDir;
        var requestPath;
        var json = JSON.stringify(request);
        var child;
        var stdout = "";
        var finished = false;
        function finish(error, value) {
          if (finished) { return; }
          finished = true;
          if (active && active.token === token) { timers.clear(active.timer); active = null; }
          try { fsRef.unlinkSync(requestPath); } catch (_) {}
          if (error) { reject(error); } else { resolve(value); }
        }
        if (!fsRef || !pathRef || !osRef || !childProcess || typeof childProcess.spawn !== "function" || !processRef) {
          reject(typedError("RUNTIME_MISSING", "CEP Node process support is unavailable.", provider)); return;
        }
        try {
          runtime = deps.runtime || discoverRuntime(base);
          if (!runtime.workerPath || !fsRef.existsSync(runtime.workerPath)) { throw typedError("WORKER_MISSING", "TTS provider worker is not installed.", provider); }
          if (Buffer.byteLength(json, "utf8") > MAX_REQUEST) { throw typedError("INVALID_REQUEST", "Request exceeded the size limit.", provider); }
          tempDir = deps.tempDir || pathRef.join(defaultLocalRoot(base), "tts", "provider-requests");
          fsRef.mkdirSync(tempDir, { recursive: true, mode: 0o700 });
          try { fsRef.chmodSync(tempDir, 0o700); } catch (error) { if (!processRef || processRef.platform !== "win32") { throw error; } }
          requestPath = pathRef.join(tempDir, "request-" + token + "-" + Date.now() + ".json");
          fsRef.writeFileSync(requestPath, json, { encoding: "utf8", flag: "wx", mode: 0o600 });
          try { fsRef.chmodSync(requestPath, 0o600); } catch (error) { if (!processRef || processRef.platform !== "win32") { throw error; } }
          child = childProcess.spawn(runtime.command, (runtime.args || []).concat([runtime.workerPath]), { cwd: pathRef.dirname(runtime.workerPath), env: processRef.env, windowsHide: true });
        } catch (error) { finish(error instanceof ProviderClientError ? error : typedError("WORKER_START_FAILED", "TTS provider worker could not start.", provider)); return; }
        active = { token: token, child: child, requestPath: requestPath, command: command, provider: provider || null, resolve: resolve, timer: null };
        active.timer = timers.set(function () { killTree(child); finish(typedError("REQUEST_TIMEOUT", "TTS provider request timed out.", provider)); }, timeoutMs);
        child.stdout.on("data", function (chunk) {
          stdout += String(chunk || "");
          if (Buffer.byteLength(stdout, "utf8") > MAX_STDOUT) { killTree(child); finish(typedError("INVALID_WORKER_RESPONSE", "Worker response exceeded the size limit.", provider)); }
        });
        child.stderr.on("data", function () {});
        child.on("error", function () { finish(typedError("WORKER_PROCESS_FAILED", "TTS provider worker failed.", provider)); });
        child.on("close", function (code) {
          if (finished || token !== generation) { return; }
          if (code !== 0) { finish(typedError("WORKER_PROCESS_FAILED", "TTS provider worker exited unsuccessfully.", provider)); return; }
          try { finish(null, parseEnvelope(stdout, provider)); } catch (error) { finish(error); }
        });
        try { child.stdin.end(fsRef.readFileSync(requestPath, "utf8")); } catch (_) { killTree(child); finish(typedError("WORKER_PROCESS_FAILED", "TTS provider request could not be sent.", provider)); }
      });
    }

    return Object.freeze({
      status: function () { return invoke("status", null, {}); },
      catalog: function (provider, payload) { if (payload && Object.keys(payload).length) { throw typedError("INVALID_REQUEST", "Unsupported request field.", provider); } validateProvider(provider); return invoke("catalog", provider, {}); },
      preview: function (provider, payload) { validateProvider(provider); return invoke("preview", provider, payload); },
      generate: function (provider, payload) { validateProvider(provider); return invoke("generate", provider, payload); },
      saveShared: function (provider, payload) { validateProvider(provider); return invoke("save_shared", provider, payload); },
      cancel: cancel, providerChanged: cancel, stopPreview: cancel,
      getLifecycleStatus: function () { return Object.freeze({ active: !!active, generation: generation, command: active ? active.command : null, provider: active ? active.provider : null }); }
    });
  }

  return Object.freeze({ createClient: createClient, parseEnvelope: parseEnvelope, ProviderClientError: ProviderClientError });
});
