"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "client", "index.html"), "utf8");
const controller = fs.readFileSync(path.join(root, "client", "index.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "client", "styles.css"), "utf8");
const i18n = fs.readFileSync(path.join(root, "client", "i18n.js"), "utf8");

const providers = [
  ["pexels", "https://www.pexels.com/api/key/"],
  ["unsplash", "https://unsplash.com/oauth/applications"],
  ["pixabay", "https://pixabay.com/api/docs/"],
  ["typecast", "https://studio.typecast.ai/developers/api"],
  ["elevenlabs", "https://elevenlabs.io/app/developers/api-keys"]
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractControllerBlock(startMarker, endMarker) {
  const start = controller.indexOf(startMarker);
  const end = controller.indexOf(endMarker, start);
  assert.notEqual(start, -1, `Missing controller block: ${startMarker}`);
  assert.notEqual(end, -1, `Missing controller block terminator: ${endMarker}`);
  return controller.slice(start, end);
}

function createManagementLinkHarness() {
  const openedUrls = [];
  const context = {
    Object,
    openExternalUrl(url) {
      openedUrls.push(url);
    }
  };
  const source = [
    extractControllerBlock("var API_KEY_MANAGEMENT_URLS", "var MEDIA_SEARCH_STORAGE_KEY"),
    extractControllerBlock("function handleApiKeyManagementClick", "function on(element"),
    extractControllerBlock("function openApiKeyManagementPage", "function openExternalUrl")
  ].join("\n");
  vm.runInNewContext(`${source}\nthis.handleClick = handleApiKeyManagementClick;`, context);
  return {
    click(provider, insidePanel = true) {
      const button = {
        getAttribute(name) {
          return name === "data-api-key-management" ? provider : null;
        }
      };
      context.handleClick({
        currentTarget: { contains: () => insidePanel },
        target: { closest: () => button }
      });
    },
    openedUrls
  };
}

test("Given API settings, When rendered, Then every provider exposes one localized key-management button", () => {
  assert.equal((html.match(/data-api-key-management=/g) || []).length, providers.length);
  providers.forEach(([provider]) => {
    assert.match(html, new RegExp(`data-api-key-management=["']${provider}["']`));
    assert.match(html, new RegExp(`data-i18n-aria-label=["']settings\\.manageKey\\.${provider}["']`));
  });
  assert.equal((i18n.match(/["']settings\.manageKey["']\s*:/g) || []).length, 3);
});

test("Given a management button, When clicked, Then the exact allowlisted URL reaches the external browser", () => {
  const allowlist = controller.match(/var API_KEY_MANAGEMENT_URLS = \{([\s\S]*?)\n  \};/);
  assert.ok(allowlist, "API key management allowlist is missing");
  providers.forEach(([provider, url]) => {
    assert.match(allowlist[1], new RegExp(`${provider}:\\s*["']${escapeRegExp(url)}["']`));
  });
  const harness = createManagementLinkHarness();
  providers.forEach(([provider]) => harness.click(provider));
  assert.deepEqual(harness.openedUrls, providers.map(([, url]) => url));
  assert.match(controller, /on\(els\.settingsApiPanel, "click", handleApiKeyManagementClick\)/);
  assert.doesNotMatch(html, /data-api-key-management-url=/);
});

test("Given an unknown or out-of-panel provider, When clicked, Then no external URL is opened", () => {
  const harness = createManagementLinkHarness();
  harness.click("constructor");
  harness.click("toString");
  harness.click("pexels", false);
  assert.deepEqual(harness.openedUrls, []);
});

test("Given narrow settings, When provider rows wrap, Then fields and actions remain reachable", () => {
  assert.match(styles, /\.api-key-provider-row\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto/);
  assert.match(styles, /@media \(max-width:\s*620px\)[\s\S]*\.api-key-provider-row\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(styles, /\.api-key-provider-actions\s*\{[\s\S]*display:\s*flex/);
});
