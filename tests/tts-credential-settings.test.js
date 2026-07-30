"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const modulePath = path.join(root, "client", "tts-credential-settings.js");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const controller = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const credentials = fs.existsSync(modulePath) ? require(modulePath) : {};

test("Given the settings panel, When rendered, Then both cloud TTS credentials expose save and live connection controls", () => {
  // Given
  const requiredIds = [
    "typecastApiKeyInput", "typecastApiKeyMask", "typecastApiConnectionStatus",
    "elevenlabsApiKeyInput", "elevenlabsApiKeyMask", "elevenlabsApiConnectionStatus",
    "saveTtsApiKeysButton", "clearTtsApiKeysButton", "testTtsApiKeysButton", "ttsApiSettingsStatus"
  ];

  // When / Then
  requiredIds.forEach((id) => assert.match(html, new RegExp(`id=["']${id}["']`), id));
  assert.match(html, /data-tts-api-test="typecast"/);
  assert.match(html, /data-tts-api-test="elevenlabs"/);
  assert.match(html, /id="ttsApiSettingsStatus"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /src="\.\/tts-credential-settings\.js"/);
  assert.ok(
    html.indexOf('src="./tts-credential-settings.js"') < html.indexOf('src="./index.js"'),
    "credential settings must initialize before the panel controller"
  );
  assert.match(controller, /tts-credentials-changed/);
});

test("Given provider credentials, When connection requests are built, Then official read-only endpoints and auth headers are used", () => {
  // Given / When
  assert.equal(typeof credentials.buildConnectionRequest, "function");
  const typecast = credentials.buildConnectionRequest("typecast", "TYPECAST_SECRET");
  const elevenlabs = credentials.buildConnectionRequest("elevenlabs", "ELEVENLABS_SECRET");

  // Then
  assert.equal(typecast.hostname, "api.typecast.ai");
  assert.equal(typecast.path, "/v2/voices?model=ssfm-v30");
  assert.equal(typecast.headers["X-API-KEY"], "TYPECAST_SECRET");
  assert.equal(elevenlabs.hostname, "api.elevenlabs.io");
  assert.equal(elevenlabs.path, "/v2/voices?page_size=1&include_total_count=false");
  assert.equal(elevenlabs.headers["xi-api-key"], "ELEVENLABS_SECRET");
  assert.doesNotMatch(typecast.path + elevenlabs.path, /SECRET/);
});

test("Given entered keys, When saved, Then local settings and worker environment receive them without leaving plaintext in inputs", () => {
  // Given
  assert.equal(typeof credentials.createController, "function");
  const fixture = controllerFixture();
  const settings = credentials.createController(fixture.options);
  settings.initialize();
  fixture.elements.typecastApiKeyInput.value = "  tc-secret-123456  ";
  fixture.elements.elevenlabsApiKeyInput.value = "  el-secret-654321  ";

  // When
  settings.save();

  // Then
  assert.deepEqual(JSON.parse(fixture.storage.value), {
    typecast: "tc-secret-123456",
    elevenlabs: "el-secret-654321"
  });
  assert.equal(fixture.process.env.TYPECAST_API_KEY, "tc-secret-123456");
  assert.equal(fixture.process.env.ELEVENLABS_API_KEY, "el-secret-654321");
  assert.equal(fixture.elements.typecastApiKeyInput.value, "");
  assert.equal(fixture.elements.elevenlabsApiKeyInput.value, "");
  assert.doesNotMatch(fixture.elements.typecastApiKeyMask.textContent, /tc-secret-123456/);
  assert.doesNotMatch(fixture.elements.elevenlabsApiKeyMask.textContent, /el-secret-654321/);
});

test("Given saved keys, When both provider checks succeed, Then each provider shows a connected state", async () => {
  // Given
  const fixture = controllerFixture({
    stored: { typecast: "tc-key", elevenlabs: "el-key" },
    requestConnection: async (provider) => ({ count: provider === "typecast" ? 42 : 7 })
  });
  const settings = credentials.createController(fixture.options);
  settings.initialize();

  // When
  await settings.test();

  // Then
  assert.equal(fixture.elements.typecastApiConnectionStatus.dataset.state, "connected");
  assert.equal(fixture.elements.elevenlabsApiConnectionStatus.dataset.state, "connected");
  assert.match(fixture.elements.ttsApiSettingsStatus.textContent, /Typecast 42개/);
  assert.match(fixture.elements.ttsApiSettingsStatus.textContent, /ElevenLabs 7개/);
});

test("Given an invalid provider key, When connection fails, Then the UI reports a safe authentication error without the key", async () => {
  // Given
  const fixture = controllerFixture({
    stored: { typecast: "secret-must-not-leak" },
    requestConnection: async () => {
      const error = new Error("secret-must-not-leak");
      error.code = "AUTHENTICATION_FAILED";
      throw error;
    }
  });
  const settings = credentials.createController(fixture.options);
  settings.initialize();

  // When
  await settings.test("typecast");

  // Then
  assert.equal(fixture.elements.typecastApiConnectionStatus.dataset.state, "invalid");
  assert.match(fixture.elements.ttsApiSettingsStatus.textContent, /API 키가 유효하지 않습니다/);
  assert.doesNotMatch(fixture.elements.ttsApiSettingsStatus.textContent, /secret-must-not-leak/);
});

function controllerFixture(overrides = {}) {
  const ids = [
    "typecastApiKeyInput", "typecastApiKeyMask", "typecastApiConnectionStatus",
    "elevenlabsApiKeyInput", "elevenlabsApiKeyMask", "elevenlabsApiConnectionStatus",
    "saveTtsApiKeysButton", "clearTtsApiKeysButton", "testTtsApiKeysButton", "ttsApiSettingsStatus"
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, fakeElement()]));
  const providerButtons = ["typecast", "elevenlabs"].map((provider) => {
    const button = fakeElement();
    button.dataset.ttsApiTest = provider;
    return button;
  });
  const stored = overrides.stored || {};
  const storage = {
    value: JSON.stringify(stored),
    getItem() { return this.value; },
    setItem(_, value) { this.value = value; },
    removeItem() { this.value = ""; }
  };
  const processRef = { env: {} };
  return {
    elements,
    storage,
    process: processRef,
    options: {
      document: {
        getElementById(id) { return elements[id] || null; },
        querySelectorAll(selector) {
          return selector === "[data-tts-api-test]" ? providerButtons : [];
        }
      },
      storage,
      process: processRef,
      confirm: () => true,
      dispatchCredentialChange: () => {},
      requestConnection: overrides.requestConnection || (async () => ({ count: 1 }))
    }
  };
}

function fakeElement() {
  return {
    value: "",
    textContent: "",
    disabled: false,
    dataset: {},
    classList: { toggle() {} },
    addEventListener() {}
  };
}
