(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (root) { root.TFAgentTtsCredentialSettings = api; }
  if (typeof module === "object" && module.exports) { module.exports = api; }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  var STORAGE_KEY = "premiereAgent.ttsApiKeys";
  var PROVIDERS = ["typecast", "elevenlabs"];
  var LABELS = { typecast: "Typecast", elevenlabs: "ElevenLabs" };
  var ENV_NAMES = { typecast: "TYPECAST_API_KEY", elevenlabs: "ELEVENLABS_API_KEY" };

  function normalizeKeys(value) {
    var source = value && typeof value === "object" ? value : {};
    return {
      typecast: String(source.typecast || "").trim(),
      elevenlabs: String(source.elevenlabs || "").trim()
    };
  }

  function maskedKey(value) {
    var key = String(value || "").trim();
    if (!key) { return "미설정"; }
    if (key.length < 9) { return "저장됨 (" + key.slice(0, 2) + "••••)"; }
    return key.slice(0, 4) + "••••" + key.slice(-4);
  }

  function buildConnectionRequest(provider, key) {
    var headers = { Accept: "application/json" };
    if (provider === "typecast") {
      headers["X-API-KEY"] = key;
      return { hostname: "api.typecast.ai", path: "/v2/voices?model=ssfm-v30", method: "GET", headers: headers };
    }
    if (provider === "elevenlabs") {
      headers["xi-api-key"] = key;
      return { hostname: "api.elevenlabs.io", path: "/v2/voices?page_size=1&include_total_count=false", method: "GET", headers: headers };
    }
    throw connectionError("UNSUPPORTED_PROVIDER");
  }

  function connectionError(code) {
    var error = new Error(code);
    error.name = "TtsCredentialConnectionError";
    error.code = code;
    return error;
  }

  function parseConnectionBody(provider, body) {
    var parsed;
    try { parsed = JSON.parse(body); } catch (_) { throw connectionError("INVALID_RESPONSE"); }
    if (provider === "typecast" && Array.isArray(parsed)) { return { count: parsed.length }; }
    if (provider === "elevenlabs" && parsed && Array.isArray(parsed.voices)) {
      return { count: typeof parsed.total_count === "number" ? parsed.total_count : parsed.voices.length };
    }
    throw connectionError("INVALID_RESPONSE");
  }

  function requestConnection(provider, key, httpsRef) {
    var https = httpsRef || (typeof require === "function" ? require("https") : null);
    if (!https || typeof https.request !== "function") { return Promise.reject(connectionError("RUNTIME_UNAVAILABLE")); }
    return new Promise(function (resolve, reject) {
      var settled = false;
      var request = https.request(buildConnectionRequest(provider, key), function (response) {
        var chunks = [];
        var size = 0;
        response.on("data", function (chunk) {
          size += chunk.length;
          if (size > 512 * 1024) {
            response.destroy();
            finish(connectionError("INVALID_RESPONSE"));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", function () {
          var status = Number(response.statusCode || 0);
          if (status === 401) { finish(connectionError("AUTHENTICATION_FAILED")); return; }
          if (status === 403) { finish(connectionError("PERMISSION_DENIED")); return; }
          if (status === 429) { finish(connectionError("RATE_LIMITED")); return; }
          if (status < 200 || status >= 300) { finish(connectionError(status >= 500 ? "PROVIDER_UNAVAILABLE" : "PROVIDER_REJECTED")); return; }
          try { finish(null, parseConnectionBody(provider, Buffer.concat(chunks).toString("utf8"))); }
          catch (error) { finish(error); }
        });
      });
      function finish(error, value) {
        if (settled) { return; }
        settled = true;
        if (error) { reject(error); } else { resolve(value); }
      }
      request.setTimeout(15000, function () {
        request.destroy();
        finish(connectionError("REQUEST_TIMEOUT"));
      });
      request.on("error", function () { finish(connectionError("NETWORK_ERROR")); });
      request.end();
    });
  }

  function createController(options) {
    var deps = options || {};
    var documentRef = deps.document || (root && root.document);
    var storage = deps.storage || (root && root.localStorage);
    var processRef = deps.process || (typeof process !== "undefined" ? process : null);
    var check = deps.requestConnection || requestConnection;
    var confirmRef = deps.confirm || (root && root.confirm);
    var keys = normalizeKeys({});
    var elements = {};

    function initialize() {
      PROVIDERS.forEach(function (provider) {
        elements[provider + "Input"] = documentRef.getElementById(provider + "ApiKeyInput");
        elements[provider + "Mask"] = documentRef.getElementById(provider + "ApiKeyMask");
        elements[provider + "Connection"] = documentRef.getElementById(provider + "ApiConnectionStatus");
      });
      elements.status = documentRef.getElementById("ttsApiSettingsStatus");
      elements.save = documentRef.getElementById("saveTtsApiKeysButton");
      elements.clear = documentRef.getElementById("clearTtsApiKeysButton");
      elements.test = documentRef.getElementById("testTtsApiKeysButton");
      load();
      bind(elements.save, "click", function () { save(); });
      bind(elements.clear, "click", clear);
      bind(elements.test, "click", function () { void test(); });
      Array.prototype.forEach.call(documentRef.querySelectorAll("[data-tts-api-test]"), function (button) {
        bind(button, "click", function () { void test(button.dataset.ttsApiTest); });
      });
      return this;
    }

    function load() {
      var stored = {};
      try { stored = JSON.parse(storage.getItem(STORAGE_KEY) || "{}"); } catch (_) { stored = {}; }
      var env = processRef && processRef.env ? processRef.env : {};
      keys = normalizeKeys({
        typecast: stored.typecast || env.TYPECAST_API_KEY,
        elevenlabs: stored.elevenlabs || env.ELEVENLABS_API_KEY
      });
      applyEnvironment();
      renderKeys();
    }

    function save(settings) {
      var next = normalizeKeys(keys);
      PROVIDERS.forEach(function (provider) {
        var input = elements[provider + "Input"];
        if (input && input.value.trim()) { next[provider] = input.value.trim(); }
      });
      keys = next;
      storage.setItem(STORAGE_KEY, JSON.stringify(keys));
      applyEnvironment();
      renderKeys();
      dispatchChange();
      if (!settings || !settings.silent) { setOverallStatus("클라우드 TTS API 키를 저장했습니다.", false); }
      return keys;
    }

    function clear() {
      if (confirmRef && !confirmRef("저장된 Typecast와 ElevenLabs API 키를 모두 삭제할까요?")) { return; }
      keys = normalizeKeys({});
      storage.removeItem(STORAGE_KEY);
      applyEnvironment();
      renderKeys();
      PROVIDERS.forEach(function (provider) { setProviderStatus(provider, "idle", "미연결"); });
      dispatchChange();
      setOverallStatus("클라우드 TTS API 키를 삭제했습니다.", false);
    }

    async function test(provider) {
      var targets;
      var successes = [];
      var failures = [];
      save({ silent: true });
      targets = provider ? [provider] : PROVIDERS.filter(function (name) { return !!keys[name]; });
      if (!targets.length) { setOverallStatus("테스트할 API 키가 없습니다. 먼저 키를 입력하세요.", true); return; }
      for (var index = 0; index < targets.length; index += 1) {
        var name = targets[index];
        if (!keys[name]) {
          setProviderStatus(name, "invalid", "키 없음");
          failures.push(LABELS[name] + ": API 키가 없습니다.");
          continue;
        }
        setProviderStatus(name, "checking", "확인 중");
        try {
          var result = await check(name, keys[name]);
          setProviderStatus(name, "connected", "연결됨");
          successes.push(LABELS[name] + " " + Number(result.count || 0) + "개");
        } catch (error) {
          var message = connectionMessage(error);
          setProviderStatus(name, "invalid", "연결 실패");
          failures.push(LABELS[name] + ": " + message);
        }
      }
      setOverallStatus(failures.length ? "연결 확인 실패: " + failures.join(" / ") : "연결 확인 성공: " + successes.join(", "), failures.length > 0);
    }

    function applyEnvironment() {
      if (!processRef || !processRef.env) { return; }
      PROVIDERS.forEach(function (provider) {
        var name = ENV_NAMES[provider];
        if (keys[provider]) { processRef.env[name] = keys[provider]; } else { delete processRef.env[name]; }
      });
    }

    function renderKeys() {
      PROVIDERS.forEach(function (provider) {
        var mask = elements[provider + "Mask"];
        var input = elements[provider + "Input"];
        if (mask) {
          mask.textContent = maskedKey(keys[provider]);
          mask.classList.toggle("configured", !!keys[provider]);
        }
        if (input) { input.value = ""; }
        setProviderStatus(provider, keys[provider] ? "ready" : "idle", keys[provider] ? "확인 필요" : "미연결");
      });
    }

    function setProviderStatus(provider, status, text) {
      var element = elements[provider + "Connection"];
      if (!element) { return; }
      element.dataset.state = status;
      element.textContent = text;
    }

    function setOverallStatus(text, isError) {
      if (!elements.status) { return; }
      elements.status.textContent = text;
      elements.status.classList.toggle("error-text", !!isError);
    }

    function dispatchChange() {
      if (typeof deps.dispatchCredentialChange === "function") { deps.dispatchCredentialChange(); return; }
      if (root && root.dispatchEvent && root.CustomEvent) { root.dispatchEvent(new root.CustomEvent("tts-credentials-changed")); }
    }

    return { initialize: initialize, save: save, clear: clear, test: test };
  }

  function bind(element, eventName, handler) {
    if (element && element.addEventListener) { element.addEventListener(eventName, handler); }
  }

  function connectionMessage(error) {
    var messages = {
      AUTHENTICATION_FAILED: "API 키가 유효하지 않습니다.",
      PERMISSION_DENIED: "API 키 권한 또는 IP 허용 목록을 확인하세요.",
      RATE_LIMITED: "요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.",
      PROVIDER_UNAVAILABLE: "서비스가 일시적으로 응답하지 않습니다.",
      REQUEST_TIMEOUT: "연결 시간이 초과되었습니다.",
      NETWORK_ERROR: "네트워크 연결을 확인하세요.",
      INVALID_RESPONSE: "서비스 응답을 확인하지 못했습니다.",
      RUNTIME_UNAVAILABLE: "CEP 네트워크 런타임을 사용할 수 없습니다."
    };
    return messages[error && error.code] || "연결에 실패했습니다.";
  }

  function autoInitialize() {
    if (!root || !root.document) { return; }
    createController({ document: root.document }).initialize();
  }

  if (root && root.document) {
    if (root.document.readyState === "loading") { root.document.addEventListener("DOMContentLoaded", autoInitialize); }
    else { autoInitialize(); }
  }

  return Object.freeze({
    normalizeKeys: normalizeKeys,
    maskedKey: maskedKey,
    buildConnectionRequest: buildConnectionRequest,
    requestConnection: requestConnection,
    createController: createController
  });
});
