(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (root && root.document) {
    root.TFAgentLicenseBridge = api.createDefaultClient();
    root.TFAgentLicenseBridgeModule = api;
  }
  if (typeof module === "object" && module.exports) { module.exports = api; }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function createClient(options) {
    var settings = options || {};
    var readToken = settings.readToken;
    var requestJson = settings.requestJson;
    var startBridge = settings.startBridge;
    var delay = settings.delay || function (milliseconds) {
      return new Promise(function (resolve) { setTimeout(resolve, milliseconds); });
    };
    var readyPromise = null;

    async function health(token) {
      var result = await requestJson("/api/health", "GET", null, token);
      if (!result || result.ok !== true) { throw new Error("BRIDGE_UNAVAILABLE"); }
      return token;
    }

    async function ensureBridge() {
      var token;
      try {
        token = readToken();
        if (token) { return await health(token); }
      } catch (_) {}
      try { await startBridge(); }
      catch (cause) {
        var missing = cause && cause.code === "MODULE_NOT_FOUND";
        var failure = new Error(missing
          ? "인증 서비스 파일이 설치되지 않았습니다. TF agent를 최신 버전으로 다시 설치하세요."
          : "인증 서비스를 시작하지 못했습니다. Premiere를 완전히 종료한 뒤 다시 실행하세요.");
        failure.code = missing ? "LICENSE_BRIDGE_MISSING" : "LICENSE_BRIDGE_START_FAILED";
        throw failure;
      }
      for (var attempt = 0; attempt < 30; attempt += 1) {
        try {
          token = readToken();
          if (token) { return await health(token); }
        } catch (_) {}
        await delay(100);
      }
      throw new Error("로컬 라이선스 서비스에 연결하지 못했습니다.");
    }

    function ready() {
      if (!readyPromise) {
        readyPromise = ensureBridge().catch(function (error) {
          readyPromise = null;
          throw error;
        });
      }
      return readyPromise;
    }

    async function request(pathname, requestOptions) {
      var requestSettings = requestOptions || {};
      var token = await ready();
      return requestJson(
        pathname,
        requestSettings.method || "GET",
        requestSettings.body || null,
        token
      );
    }

    return Object.freeze({ ready: ready, request: request });
  }

  function detectExtensionRoot(pathRef, documentRef) {
    var pathname = decodeURIComponent(String(documentRef.location && documentRef.location.pathname || ""));
    if (/^\/[A-Za-z]:\//.test(pathname)) { pathname = pathname.slice(1); }
    pathname = pathname.replace(/\//g, pathRef.sep);
    return pathRef.dirname(pathRef.dirname(pathname));
  }

  function dataRoot(pathRef, osRef, processRef) {
    if (processRef.env && processRef.env.APPDATA) {
      return pathRef.join(processRef.env.APPDATA, "PremiereAgent");
    }
    if (processRef.platform === "darwin") {
      return pathRef.join(osRef.homedir(), "Library", "Application Support", "PremiereAgent");
    }
    return pathRef.join(osRef.homedir(), ".premiere-agent");
  }

  function createNodeRequest(httpRef, port) {
    return function requestJson(pathname, method, body, token) {
      return new Promise(function (resolve, reject) {
        var text = body ? JSON.stringify(body) : "";
        var req = httpRef.request({
          hostname: "127.0.0.1",
          port: port,
          path: pathname,
          method: method,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(text),
            "X-Premiere-Agent-Token": token
          }
        }, function (response) {
          var chunks = [];
          var size = 0;
          response.on("data", function (chunk) {
            size += chunk.length;
            if (size > 512 * 1024) {
              req.destroy();
              reject(new Error("로컬 라이선스 서비스 응답이 너무 큽니다."));
              return;
            }
            chunks.push(Buffer.from(chunk));
          });
          response.on("end", function () {
            var payload;
            try { payload = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
            catch (_) { reject(new Error("로컬 라이선스 서비스 응답을 확인하지 못했습니다.")); return; }
            if (Number(response.statusCode || 0) < 200 || Number(response.statusCode || 0) >= 300) {
              var error = new Error(payload.message || "라이선스 요청에 실패했습니다.");
              error.code = payload.error || "LICENSE_SERVICE_ERROR";
              error.status = response.statusCode;
              error.licenseStatus = payload.status;
              if (response.statusCode === 404) { error.message = "TF agent를 다시 시작하여 라이선스 서비스를 업데이트하세요."; }
              reject(error);
              return;
            }
            resolve(payload);
          });
        });
        req.setTimeout(30000, function () {
          req.destroy();
          reject(new Error("로컬 라이선스 서비스 연결 시간이 초과되었습니다."));
        });
        req.on("error", function () { reject(new Error("로컬 라이선스 서비스에 연결하지 못했습니다.")); });
        if (text) { req.write(text); }
        req.end();
      });
    };
  }

  function createDefaultClient() {
    var fsRef = require("fs");
    var httpRef = require("http");
    var osRef = require("os");
    var pathRef = require("path");
    var processRef = process;
    var extensionRoot = detectExtensionRoot(pathRef, root.document);
    var tokenFile = pathRef.join(dataRoot(pathRef, osRef, processRef), "bridge-token.json");
    var port = Number(processRef.env.PREMIERE_AGENT_PORT || 17456);
    return createClient({
      readToken: function () {
        var value = JSON.parse(fsRef.readFileSync(tokenFile, "utf8"));
        return value && typeof value.token === "string" ? value.token : "";
      },
      requestJson: createNodeRequest(httpRef, port),
      startBridge: function () {
        require(pathRef.join(extensionRoot, "bridge", "server.js"));
      }
    });
  }

  return Object.freeze({
    createClient: createClient,
    createDefaultClient: createDefaultClient,
    detectExtensionRoot: detectExtensionRoot
  });
});
