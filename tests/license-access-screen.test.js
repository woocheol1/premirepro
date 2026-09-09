"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { create } = require("../client/license-access-screen");
function harness() {
  let now = Date.parse("2026-09-09T00:00:00Z");
  let timer;
  const elements = {};
  for (const id of ["licenseAccessScreen", "licenseSettingsRoot", "settingsAccountPanel", "licenseAccessFormHost", "licenseAccessTitle", "settingsPanel", "settingsButton"]) {
    elements[id] = { hidden: false, focus() { this.focused = true; }, classList: { remove() {} }, appendChild(child) { child.parentNode = this; } };
  }
  elements.licenseSettingsRoot.parentNode = elements.licenseAccessFormHost;
  const body = { dataset: { licenseAccess: "locked" } };
  const controller = create({ document: { body, getElementById(id) { return elements[id]; } }, now: () => now, setTimeout(callback) { timer = callback; return 1; }, clearTimeout() { timer = null; } });
  return { elements, body, controller, expire() { now += 2000; timer(); } };
}
test("Given first paint, When scripts have not run, Then only the account surface is eligible for display", () => {
  const html = fs.readFileSync("client/index.html", "utf8");
  const css = fs.readFileSync("client/styles.css", "utf8");
  assert.match(html, /<body data-license-access="locked">/);
  assert.ok(html.indexOf('id="licenseSettingsRoot"') < html.indexOf('class="shell"'));
  assert.equal((html.match(/id="licensePairingForm"/g) || []).length, 1);
  assert.match(css, /body\[data-license-access="locked"\] > :not\(#licenseAccessScreen\)\s*\{ display: none !important;/);
});
test("Given a locked PC, When an explicitly allowed active license arrives, Then the same account form moves to settings", () => {
  const h = harness();
  h.controller.render({ state: "ACTIVE_ONLINE", allowed: true });
  assert.equal(h.body.dataset.licenseAccess, "allowed");
  assert.equal(h.elements.licenseAccessScreen.hidden, true);
  assert.equal(h.elements.licenseSettingsRoot.parentNode, h.elements.settingsAccountPanel);
});
for (const status of [{ state: "ACTIVE_ONLINE", allowed: false }, { state: "UNLINKED", enforcementEnabled: false, allowed: true }, { state: "SERVICE_ERROR" }, { state: "REVOKED", allowed: false }]) {
  test(`Given unlocked tools, When ${JSON.stringify(status)} arrives, Then account gate hides the workspace`, () => {
    const h = harness();
    h.controller.render({ state: "ACTIVE_ONLINE", allowed: true });
    h.controller.render(status);
    assert.equal(h.body.dataset.licenseAccess, "locked");
    assert.equal(h.elements.licenseAccessScreen.hidden, false);
    assert.equal(h.elements.licenseSettingsRoot.parentNode, h.elements.licenseAccessFormHost);
    assert.equal(h.elements.licenseAccessTitle.focused, true);
  });
}
test("Given a valid offline session, When its deadline arrives, Then the account gate relocks without waiting for verification", () => {
  const h = harness();
  h.controller.render({ state: "ACTIVE_OFFLINE", allowed: true, expiresAt: "2026-09-10T00:00:00Z", offlineGraceEndsAt: "2026-09-09T00:00:01Z" });
  assert.equal(h.body.dataset.licenseAccess, "allowed");
  h.expire();
  assert.equal(h.body.dataset.licenseAccess, "locked");
});
test("Given perpetual entitlement offline, When finite grace expires, Then the gate relocks", () => {
  const h = harness();
  h.controller.render({ state: "ACTIVE_OFFLINE", allowed: true, expiresAt: null, offlineGraceEndsAt: "2026-09-09T00:00:01Z" });
  assert.equal(h.body.dataset.licenseAccess, "allowed");
  h.expire();
  assert.equal(h.body.dataset.licenseAccess, "locked");
});
test("Given offline status with absent grace, When rendered, Then the gate remains locked", () => {
  const h = harness();
  h.controller.render({ state: "ACTIVE_OFFLINE", allowed: true, expiresAt: null });
  assert.equal(h.body.dataset.licenseAccess, "locked");
});
test("Given an active cancellable job, When the license is revoked, Then only a safe stop command stays reachable", () => {
  const h = harness();
  let stopped = false;
  let stop;
  h.elements.licenseStopTasksButton = { hidden: true, addEventListener(_name, action) { stop = action; } };
  h.elements.cancelVideoAnalysisButton = { hidden: false, disabled: false, getClientRects() { return [{}]; }, click() { stopped = true; } };
  h.controller.render({ state: "ACTIVE_ONLINE", allowed: true });
  h.controller.render({ state: "REVOKED", allowed: false });
  assert.equal(h.body.dataset.licenseAccess, "locked");
  assert.equal(h.elements.licenseStopTasksButton.hidden, false);
  stop();
  assert.equal(stopped, true);
  assert.equal(h.elements.licenseStopTasksButton.hidden, true);
});
