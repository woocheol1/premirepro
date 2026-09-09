"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { LicenseError } = require("../bridge/license/license-errors");

function finishHarness(allowed) {
  const source = fs.readFileSync(path.join(__dirname, "..", "bridge", "server.js"), "utf8");
  const start = source.indexOf("async function finishRun(");
  const end = source.indexOf("\nfunction parseAgentOutput(", start);
  assert.ok(start >= 0 && end > start);
  const events = [], messages = [];
  let closed = false, awaiting = false;
  const output = { reply: "Analysis saved", actions: [{ type: "addSequenceMarker" }] };
  const context = vm.createContext({
    licenseManager: { async assertAllowed() {
      if (!allowed) throw new LicenseError("LicenseRequiredError", 403, "LICENSE_REQUIRED", "Authentication required");
      return { allowed: true };
    } },
    emit(_run, event) { events.push(event); },
    closeClients() { closed = true; },
    readText() { return JSON.stringify(output); },
    normalizePremiereOutput(value) { return value; },
    parseAgentOutput: JSON.parse,
    validatePremiereOutput() { return { ok: true }; },
    appendConversationMessage(_id, message) { messages.push(message); },
    awaitActionResult() { awaiting = true; }
  });
  vm.runInContext(source.slice(start, end), context);
  return { context, events, messages, closed: () => closed, awaiting: () => awaiting };
}

test("revocation at the action boundary preserves analysis without dispatching timeline changes", async () => {
  const harness = finishHarness(false);
  const run = { ended: false, stdoutLineBuffer: "", mode: "agent", status: "running", text: "", outputFile: "output", conversationId: "qa" };
  await harness.context.finishRun(run, 0, "");
  assert.equal(run.status, "failed");
  assert.equal(harness.events.some(event => event.type === "action_preview"), false);
  assert.equal(harness.awaiting(), false);
  assert.equal(harness.messages[0].content, "Analysis saved");
  assert.equal(harness.closed(), true);
});

test("authorized action completion still dispatches and awaits host results", async () => {
  const harness = finishHarness(true);
  const run = { ended: false, stdoutLineBuffer: "", mode: "agent", status: "running", text: "", outputFile: "output", conversationId: "qa" };
  await harness.context.finishRun(run, 0, "");
  assert.equal(harness.events.some(event => event.type === "action_preview"), true);
  assert.equal(harness.awaiting(), true);
  assert.equal(harness.closed(), false);
});

test("cancellation during permission refresh prevents late action dispatch", async () => {
  const harness = finishHarness(true);
  let release;
  harness.context.licenseManager.assertAllowed = () => new Promise(resolve => { release = resolve; });
  const run = { ended: false, stdoutLineBuffer: "", mode: "agent", status: "running", text: "", outputFile: "output", conversationId: "qa" };
  const finished = harness.context.finishRun(run, 0, "");
  run.status = "cancelled";
  release({ allowed: true });
  await finished;
  assert.equal(harness.events.some(event => event.type === "action_preview"), false);
  assert.equal(harness.events.some(event => event.type === "end" && event.status === "cancelled"), true);
  assert.equal(harness.closed(), true);
});
