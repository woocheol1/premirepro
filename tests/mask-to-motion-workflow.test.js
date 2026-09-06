const test = require("node:test");
const assert = require("node:assert/strict");

const workflow = require("../client/mask-to-motion-workflow.js");

test("Given Premiere finishes saving asynchronously, When awaiting the source snapshot, Then parsing starts only after two stable observations", async function () {
  const oldSignature = { size: 10, modified: 1 };
  const newSignature = { size: 12, modified: 2 };
  const signatures = [oldSignature, newSignature, newSignature];
  let signatureReads = 0;
  let snapshotReads = 0;
  let clock = 0;

  const result = await workflow.awaitStableSnapshot({
    previousSignature: oldSignature,
    pollMs: 20,
    minWaitMs: 20,
    timeoutMs: 500,
    now() { return clock; },
    delay(ms) { clock += ms; return Promise.resolve(); },
    readSignature() {
      const value = signatures[Math.min(signatureReads, signatures.length - 1)];
      signatureReads += 1;
      return value;
    },
    readSnapshot() {
      snapshotReads += 1;
      return { signature: newSignature, extraction: { masks: [{ id: "fresh" }] } };
    }
  });

  assert.equal(snapshotReads, 1);
  assert.ok(signatureReads >= 3);
  assert.equal(result.extraction.masks[0].id, "fresh");
});

test("Given a save with unchanged project bytes, When the file remains stable past the grace period, Then conversion may continue", async function () {
  const signature = { size: 10, modified: 1 };
  let clock = 0;
  let snapshotReads = 0;

  const result = await workflow.awaitStableSnapshot({
    previousSignature: signature,
    pollMs: 20,
    minWaitMs: 40,
    timeoutMs: 500,
    now() { return clock; },
    delay(ms) { clock += ms; return Promise.resolve(); },
    readSignature() { return signature; },
    readSnapshot() {
      snapshotReads += 1;
      return { signature, extraction: { masks: [{ id: "same" }] } };
    }
  });

  assert.equal(snapshotReads, 1);
  assert.equal(result.extraction.masks[0].id, "same");
});

