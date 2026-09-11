"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const styles = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");
const i18n = fs.readFileSync(path.join(root, "client", "i18n.js"), "utf8");
const { createController } = require("../client/license-settings");

function createElement(value) {
  return {
    value: value || "",
    textContent: "",
    hidden: false,
    disabled: false,
    dataset: {},
    attributes: {},
    classList: { toggle() {} },
    listeners: {},
    addEventListener(name, handler) { this.listeners[name] = handler; },
    setAttribute(name, nextValue) { this.attributes[name] = String(nextValue); },
    removeAttribute(name) { delete this.attributes[name]; },
    focus() {}
  };
}

function createHarness(request) {
  const ids = [
    "licenseSettingsRoot",
    "licenseStateBadge",
    "licenseStateTitle",
    "licenseStateMessage",
    "licensePairingForm",
    "licensePairingCodeInput",
    "licenseDeviceNameInput",
    "licensePairButton",
    "licenseRefreshButton",
    "licenseRefreshFeedback",
    "licenseDisconnectButton",
    "licenseMetadata",
    "licenseExpiresAt",
    "licenseLastVerifiedAt",
    "licenseOfflineGraceEndsAt",
    "licenseSettingsStatus",
    "licenseOpenAccountButton"
  ];
  const elements = Object.fromEntries(ids.map(id => [id, createElement()]));
  const windowListeners = {};
  const controller = createController({
    document: { getElementById: id => elements[id] || null },
    request,
    confirm: () => true,
    openExternal() {},
    addWindowListener(name, handler) { windowListeners[name] = handler; },
    translate: (_key, fallback) => fallback,
    formatDate: value => value || "-"
  });
  return { controller, elements, windowListeners };
}

test("Given the settings drawer, When rendered, Then it exposes one accessible account tab and license panel", () => {
  assert.match(html, /id="settingsAccountTab"[^>]*role="tab"[^>]*aria-controls="settingsAccountPanel"/);
  assert.match(html, /id="settingsAccountPanel"[^>]*role="tabpanel"[^>]*aria-labelledby="settingsAccountTab"[^>]*data-settings-panel="account"/);
  assert.match(html, /id="licensePairingForm"/);
  assert.match(html, /<label[^>]*for="licensePairingCodeInput"/);
  assert.match(html, /<label[^>]*for="licenseDeviceNameInput"/);
  assert.match(html, /id="licenseSettingsStatus"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.doesNotMatch(html, /license[^>]*(email|password)/i);
});

test("Given the panel scripts, When loaded, Then the bridge client precedes the isolated settings controller", () => {
  const bridgeIndex = html.indexOf("./license-bridge-client.js");
  const controllerIndex = html.indexOf("./license-settings.js");

  assert.notEqual(bridgeIndex, -1);
  assert.notEqual(controllerIndex, -1);
  assert.ok(bridgeIndex < controllerIndex);
});

test("Given three supported locales, When account UI copy is registered, Then every locale has the tab and state labels", () => {
  assert.equal((i18n.match(/["']settings\.tabs\.account["']\s*:/g) || []).length, 3);
  assert.equal((i18n.match(/["']settings\.license\.heading["']\s*:/g) || []).length, 3);
  assert.equal((i18n.match(/["']settings\.license\.state\.BACKEND_UNCONFIGURED["']\s*:/g) || []).length, 3);
});

test("Given initial settings load, When the backend is unavailable, Then enforcement stays on while account recovery is available", async () => {
  const harness = createHarness(async () => ({
    ok: true,
    status: {
      state: "BACKEND_UNCONFIGURED",
      backendConfigured: false,
      enforcementEnabled: true,
      deviceName: "Windows Premiere PC",
      message: "라이선스 서버 연결을 준비 중입니다."
    }
  }));

  await harness.controller.initialize();

  assert.equal(harness.elements.licenseSettingsRoot.dataset.state, "BACKEND_UNCONFIGURED");
  assert.equal(harness.elements.licenseStateMessage.textContent, "라이선스 서버 연결을 준비 중입니다.");
  assert.equal(harness.elements.licensePairButton.disabled, false);
  assert.equal(harness.elements.licenseSettingsRoot.dataset.enforcement, "on");
});

test("Given a pairing code, When submitted, Then it is cleared and only the bridge request result is rendered", async () => {
  const calls = [];
  const harness = createHarness(async (pathname, options) => {
    calls.push({ pathname, options });
    if (pathname === "/api/license/status") {
      return { ok: true, status: { state: "UNLINKED", allowed: false, backendConfigured: true, enforcementEnabled: true } };
    }
    return {
      ok: true,
      status: {
        state: "ACTIVE_ONLINE",
        backendConfigured: true,
        enforcementEnabled: true,
        deviceName: "회사 편집실",
        expiresAt: "2026-12-31T23:59:59.999Z",
        lastVerifiedAt: "2026-08-29T00:00:00.000Z",
        offlineGraceEndsAt: "2026-09-01T00:00:00.000Z"
      }
    };
  });
  await harness.controller.initialize();
  harness.elements.licensePairingCodeInput.value = "PAIR-CODE-SENTINEL";
  harness.elements.licenseDeviceNameInput.value = "회사 편집실";

  await harness.controller.pair();

  assert.equal(harness.elements.licensePairingCodeInput.value, "");
  assert.deepEqual(calls[1], {
    pathname: "/api/license/pair",
    options: {
      method: "POST",
      body: { pairingCode: "PAIR-CODE-SENTINEL", deviceName: "회사 편집실" }
    }
  });
  assert.equal(harness.elements.licenseSettingsRoot.dataset.state, "ACTIVE_ONLINE");
  assert.equal(harness.elements.licensePairingForm.hidden, false);
  assert.equal(harness.elements.licenseRefreshButton.hidden, false);
  assert.equal(JSON.stringify(harness.elements).includes("opaque-device-session"), false);
});

test("Given account settings styles, When the panel narrows, Then controls stack without overflow and retain focus states", () => {
  assert.match(styles, /\.license-settings-card\s*\{[\s\S]*border:\s*1px solid var\(--line\)/);
  assert.match(styles, /\.license-state-badge\[data-state="ACTIVE_ONLINE"\][\s\S]*var\(--green\)/);
  assert.match(styles, /\.license-settings-actions[^}]*display:\s*grid/);
  assert.match(styles, /\.license-settings-card[^}]*:focus-visible|\.license-settings-card[\s\S]*focus-visible/);
  assert.match(styles, /\.license-pairing-form\[hidden\]\s*\{[^}]*display:\s*none/);
  assert.match(styles, /data-state="ACTIVE_ONLINE"[\s\S]*#licensePairButton[\s\S]*display:\s*none/);
  assert.match(styles, /@media (?:screen and )?\(max-width:\s*620px\)[\s\S]*\.license-settings-actions\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("service failure renders a locked state while preserving web recovery links", async () => {
  let fail = false;
  const harness = createHarness(async () => {
    if (fail) throw new Error("bridge unavailable");
    return { ok: true, status: { state: "ACTIVE_ONLINE", enforcementEnabled: true, allowed: true, accountUrl: "https://example.test/account", deviceManagementUrl: "https://example.test/devices" } };
  });
  await harness.controller.initialize();
  fail = true;
  const status = await harness.controller.verify();
  assert.equal(status.allowed, false);
  assert.equal(harness.elements.licenseSettingsRoot.dataset.enforcement, "on");
  assert.equal(harness.elements.licenseStateTitle.textContent, "확인 실패");
  assert.equal(harness.elements.licenseOpenAccountButton.hidden, false);
});

for (const state of ["ACTIVE_ONLINE", "ACTIVE_OFFLINE", "EXPIRED"]) {
  test("manual recheck announces its result for " + state, async () => {
    const h = createHarness(async () => ({status: {state, enforcementEnabled: true}}));
    await h.controller.initialize();
    await h.controller.verify({ feedback: true });
    assert.equal(h.elements.licenseRefreshFeedback.hidden, false);
    assert.equal(h.elements.licenseRefreshFeedback.dataset.tone, state === "ACTIVE_ONLINE" ? "success" : "warning");
    assert.match(h.elements.licenseRefreshFeedback.textContent, state === "ACTIVE_ONLINE" ? /확인 완료됨/ : state === "ACTIVE_OFFLINE" ? /오프라인/ : /만료/);
  });
}
test("manual recheck shows progress and request errors", async () => {
  let rejectRequest;
  const h = createHarness(path => path.endsWith("/status") ? Promise.resolve({status: {state: "ACTIVE_ONLINE"}}) : new Promise((_, reject) => { rejectRequest = reject; }));
  await h.controller.initialize();
  const pending = h.controller.verify({ feedback: true });
  assert.match(h.elements.licenseRefreshFeedback.textContent, /확인 중/);
  assert.equal(h.elements.licenseRefreshButton.disabled, true);
  rejectRequest(new Error("bridge unavailable"));
  await pending;
  assert.match(h.elements.licenseRefreshFeedback.textContent, /bridge unavailable/);
  assert.equal(h.elements.licenseRefreshFeedback.dataset.tone, "error");
  assert.equal(h.elements.licenseRefreshButton.disabled, false);
});
