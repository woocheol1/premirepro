"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../client/timeline-inventory-model.js");

function inventory(sequenceKey, fingerprint, projectKey) {
  const key = projectKey || "project-1";
  return {
    type: "timelineInventory",
    schemaVersion: 1,
    projectKey: key,
    project: { id: key, fingerprint: "project-fingerprint" },
    projectName: "Fixture project",
    activeSequenceKey: sequenceKey,
    sequenceCatalog: [
      { sequenceKey, sequenceID: sequenceKey.replace(/^id:/, ""), sequenceName: sequenceKey, active: true }
    ],
    activeSequence: {
      sequenceKey,
      sequenceID: sequenceKey.replace(/^id:/, ""),
      sequenceName: sequenceKey,
      structureFingerprint: fingerprint,
      snapshot: {
        type: "timelineStructureSnapshot",
        schemaVersion: 1,
        snapshotFingerprint: fingerprint,
        sequence: { key: sequenceKey },
        tracks: { video: [], audio: [] },
        captionTracks: []
      }
    },
    contentPolicy: { structureOnly: true, clipContent: "onDemand", captionText: "onDemand", transcript: "onDemand" },
    inventoryFingerprint: "inventory-" + fingerprint
  };
}

test("Given one project with multiple sequences, When inventories are upserted, Then each sequence remains reusable under one project key", () => {
  const store = model.createStore();

  model.upsert(store, inventory("id:sequence-a", "fingerprint-a"));
  model.upsert(store, inventory("id:sequence-b", "fingerprint-b"));

  assert.equal(model.getSequence(store, "project-1", "id:sequence-a").snapshot.snapshotFingerprint, "fingerprint-a");
  assert.equal(model.getSequence(store, "project-1", "id:sequence-b").snapshot.snapshotFingerprint, "fingerprint-b");
  assert.equal(model.getActiveSequence(store).sequenceKey, "id:sequence-b");
  assert.equal(model.activeSnapshot(inventory("id:sequence-a", "fingerprint-a")).sequence.key, "id:sequence-a");
});

test("Given a refreshed sequence, When the structure fingerprint changes, Then the shared store replaces the stale revision", () => {
  const store = model.createStore();
  const first = inventory("id:sequence-a", "fingerprint-a");
  const second = inventory("id:sequence-a", "fingerprint-b");

  model.upsert(store, first);
  model.upsert(store, second);

  assert.equal(model.getSequence(store, "project-1", "id:sequence-a").snapshot.snapshotFingerprint, "fingerprint-b");
  assert.equal(first.activeSequence.snapshot.snapshotFingerprint, "fingerprint-a");
});

test("Given a timeline mutation, When the active inventory is invalidated, Then consumers cannot reuse stale structure", () => {
  const store = model.createStore();
  model.upsert(store, inventory("id:sequence-a", "fingerprint-a"));

  model.invalidateActive(store);

  assert.equal(model.getActiveSequence(store), null);
  assert.equal(model.getSequence(store, "project-1", "id:sequence-a"), null);
});

test("Given malformed or unsafe inventory identity, When it crosses the shared boundary, Then it fails closed", () => {
  const store = model.createStore();
  const mismatched = inventory("id:sequence-a", "fingerprint-a");
  mismatched.activeSequence.sequenceKey = "id:other";

  assert.throws(() => model.upsert(store, mismatched), /active sequence identity/i);
  assert.throws(() => model.upsert(store, inventory("id:sequence-a", "fingerprint-a", "__proto__")), /project key/i);
  assert.throws(() => model.activeSnapshot({}), /timeline inventory/i);
});
