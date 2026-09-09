"use strict";

const https = require("https");
const {
  LicenseApiError,
  LicenseConfigurationError,
  LicenseNetworkError,
  LicenseProtocolError
} = require("./license-errors");

function createUnconfiguredBackend() {
  return Object.freeze({
    configured: false,
    claim: async function () { throw new LicenseConfigurationError(); },
    verify: async function () { throw new LicenseConfigurationError(); }
  });
}

function createHttpLicenseBackend(config, dependencies) {
  if (!config || !config.apiBaseUrl) return createUnconfiguredBackend();
  const deps = dependencies || {};
  const request = deps.request || https.request;

  async function requestJson(pathname, body) {
    const bodyText = JSON.stringify(body);
    return new Promise((resolve, reject) => {
      let settled = false;
      let requestRef;
      let deadline;

      function finish(error, value) {
        if (settled) return;
        settled = true;
        clearTimeout(deadline);
        if (error) reject(error);
        else resolve(value);
      }

      try {
        requestRef = request(new URL(pathname, config.apiBaseUrl), {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(bodyText)
          }
        }, response => {
          response.on("error", () => finish(new LicenseNetworkError()));
          response.on("aborted", () => finish(new LicenseNetworkError()));
          const chunks = [];
          let size = 0;
          response.on("data", chunk => {
            size += chunk.length;
            if (size > config.responseLimitBytes) {
              finish(new LicenseProtocolError("라이선스 서버 응답이 허용 크기를 초과했습니다."));
              if (requestRef && typeof requestRef.destroy === "function") requestRef.destroy();
              return;
            }
            chunks.push(Buffer.from(chunk));
          });
          response.on("end", () => {
            if (settled) return;
            let payload;
            try {
              payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            } catch (_) {
              finish(new LicenseProtocolError());
              return;
            }
            if (!payload || typeof payload !== "object" || Array.isArray(payload) || typeof payload.success !== "boolean") {
              finish(new LicenseProtocolError());
              return;
            }
            if (Number(response.statusCode || 0) < 200 || Number(response.statusCode || 0) >= 300 || payload.success !== true) {
              finish(new LicenseApiError(
                response.statusCode,
                payload.code,
                payload.message
              ));
              return;
            }
            if (!payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) {
              finish(new LicenseProtocolError());
              return;
            }
            finish(null, payload.data);
          });
        });
      } catch (_) {
        finish(new LicenseProtocolError());
        return;
      }

      const timeout = () => {
        finish(new LicenseNetworkError("라이선스 서버 연결 시간이 초과되었습니다."));
        if (typeof requestRef.destroy === "function") requestRef.destroy();
      };
      deadline = setTimeout(timeout, config.requestTimeoutMs);
      requestRef.setTimeout(config.requestTimeoutMs, timeout);
      requestRef.on("error", error => {
        const networkCodes = ["ECONNRESET", "EPIPE", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT", "ENETUNREACH", "EHOSTUNREACH", "ECONNREFUSED"];
        finish(networkCodes.includes(error && error.code) ? new LicenseNetworkError() : new LicenseProtocolError());
      });
      requestRef.write(bodyText);
      requestRef.end();
    });
  }

  return Object.freeze({
    configured: true,
    claim: function (requestBody) {
      return requestJson(`/api/products/${config.productCode}/pairing/claim`, requestBody);
    },
    verify: function (sessionToken) {
      return requestJson(`/api/products/${config.productCode}/pairing/verify`, { sessionToken });
    }
  });
}

module.exports = {
  createUnconfiguredBackend,
  createHttpLicenseBackend
};
