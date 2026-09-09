"use strict";

const { LicenseError } = require("./license-errors");

const ROUTES = Object.freeze({
  "/api/license/status": "GET",
  "/api/license/authorize": "POST",
  "/api/license/pair": "POST",
  "/api/license/verify": "POST",
  "/api/license/disconnect": "POST"
});

function createLicenseRouteHandler(options) {
  const settings = options || {};
  const manager = settings.manager;
  const readJsonBody = settings.readJsonBody;
  const writeJson = settings.writeJson;

  return async function handleLicenseRoute(req, res, parsedUrl) {
    const pathname = parsedUrl && parsedUrl.pathname ? parsedUrl.pathname : "";
    const method = ROUTES[pathname];
    if (!method) return false;
    if (req.method !== method) {
      writeJson(res, 405, {
        ok: false,
        error: "METHOD_NOT_ALLOWED",
        message: "지원하지 않는 요청 방식입니다."
      });
      return true;
    }
    try {
      let status;
      if (pathname === "/api/license/status") {
        status = await manager.status();
      } else if (pathname === "/api/license/pair") {
        const body = await readJsonBody(req, 16 * 1024);
        status = await manager.pair(body && body.pairingCode, body && body.deviceName);
      } else if (pathname === "/api/license/verify") {
        status = await manager.verify();
      } else if (pathname === "/api/license/authorize") {
        status = await manager.assertAllowed();
      } else {
        status = await manager.disconnect();
      }
      writeJson(res, 200, { ok: true, status });
    } catch (error) {
      if (error instanceof LicenseError) {
        const payload = { ok: false, error: error.code, message: error.message };
        if (error.license) payload.status = error.license;
        writeJson(res, error.status, payload);
      } else {
        writeJson(res, 500, {
          ok: false,
          error: "LICENSE_SERVICE_ERROR",
          message: "라이선스 상태를 처리하지 못했습니다."
        });
      }
    }
    return true;
  };
}

module.exports = { createLicenseRouteHandler };
