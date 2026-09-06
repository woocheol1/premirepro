"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

function reservePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function waitForReady(child) {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`bridge timeout: ${output}`)), 8000);
    child.stdout.on("data", chunk => {
      output += chunk.toString("utf8");
      if (output.includes("TF agent bridge listening")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once("exit", code => {
      clearTimeout(timer);
      reject(new Error(`bridge exited ${code}: ${output}`));
    });
  });
}

function requestStatus(port, token) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: "127.0.0.1",
      port,
      path: "/api/license/status",
      method: "GET",
      headers: { "X-Premiere-Agent-Token": token }
    }, response => {
      const chunks = [];
      response.on("data", chunk => chunks.push(Buffer.from(chunk)));
      response.on("end", () => resolve({
        statusCode: response.statusCode,
        payload: JSON.parse(Buffer.concat(chunks).toString("utf8"))
      }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("Given the real authenticated bridge, When license status is requested before Cloudflare setup, Then the prepared non-enforcing state is returned", async () => {
  const appData = fs.mkdtempSync(path.join(os.tmpdir(), "tf-license-bridge-e2e-"));
  const port = await reservePort();
  const child = spawn(process.execPath, [path.join(__dirname, "..", "bridge", "server.js")], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, APPDATA: appData, PREMIERE_AGENT_PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true
  });

  try {
    await waitForReady(child);
    const tokenFile = path.join(appData, "PremiereAgent", "bridge-token.json");
    const token = JSON.parse(fs.readFileSync(tokenFile, "utf8")).token;

    const response = await requestStatus(port, token);

    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.ok, true);
    assert.equal(response.payload.status.state, "BACKEND_UNCONFIGURED");
    assert.equal(response.payload.status.enforcementEnabled, false);
    assert.equal(JSON.stringify(response.payload).includes("sessionToken"), false);
  } finally {
    child.kill("SIGTERM");
  }
});
