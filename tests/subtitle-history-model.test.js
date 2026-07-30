const assert = require("node:assert/strict");
const test = require("node:test");
const history = require("../client/subtitle-history-model.js");

test("Given sequenceID and sequenceKey When ownership is built Then sequenceID wins", () => {
  // Given
  const source = { sequenceID: "42", sequenceKey: "legacy-key", sequenceName: "Interview" };

  // When
  const key = history.sequenceOwnerKey(source);

  // Then
  assert.equal(key, "id:42");
});

test("Given no sequenceID When ownership is built Then sequenceKey is the fallback", () => {
  // Given
  const source = { sequenceKey: "seq:Interview|timebase:254016000000" };

  // When
  const key = history.sequenceOwnerKey(source);

  // Then
  assert.equal(key, "key:seq:Interview|timebase:254016000000");
});

test("Given a sequence-name-only record When ownership is read Then it is rejected", () => {
  // Given
  const record = { sequenceName: "Duplicate Name" };

  // When
  const key = history.recordSequenceOwnerKey(record);

  // Then
  assert.equal(key, "");
});

test("Given legacy record shapes When ownership is read Then target and active sequence are supported", () => {
  // Given
  const targetRecord = { target: { sequenceID: "target-sequence" } };
  const activeRecord = { activeSequence: { sequenceID: "active-sequence" } };

  // When
  const targetKey = history.recordSequenceOwnerKey(targetRecord);
  const activeKey = history.recordSequenceOwnerKey(activeRecord);

  // Then
  assert.equal(targetKey, "id:target-sequence");
  assert.equal(activeKey, "id:active-sequence");
});

test("Given a target fallback key and active sequenceID When record ownership is read Then sequenceID wins", () => {
  // Given
  const record = {
    target: { sequenceKey: "legacy-target-key" },
    activeSequence: { sequenceID: "strong-active-id" }
  };

  // When
  const key = history.recordSequenceOwnerKey(record);

  // Then
  assert.equal(key, "id:strong-active-id");
});

test("Given duplicate legacy records When collapsed Then only the newest valid record per sequence remains", () => {
  // Given
  const records = [
    { id: "a-old", sequenceID: "A", updatedAt: "2026-01-01T00:00:00Z" },
    { id: "a-new", target: { sequenceID: "A" }, updatedAt: "2026-02-01T00:00:00Z" },
    { id: "b", activeSequence: { sequenceID: "B" }, createdAt: "2026-01-15T00:00:00Z" },
    { id: "unknown", sequenceName: "No identity" }
  ];

  // When
  const result = history.collapseRecordsBySequence(records);

  // Then
  assert.deepEqual(result.records.map((record) => record.id), ["a-new", "b"]);
  assert.equal(result.skipped, 1);
});

test("Given two sequence slots When one sequence is replaced Then the other sequence is unchanged", () => {
  // Given
  const current = [
    { id: "a-old", sequenceID: "A" },
    { id: "b", sequenceID: "B" }
  ];

  // When
  const next = history.replaceRecordForSequence(current, { id: "a-new", sequenceID: "A" });

  // Then
  assert.deepEqual(next.map((record) => record.id), ["a-new", "b"]);
});

test("Given records for multiple sequences When one is requested Then exact strong ownership is required", () => {
  // Given
  const records = [
    { id: "a", sequenceID: "A" },
    { id: "b", sequenceKey: "legacy-b" }
  ];

  // When
  const byId = history.recordForSequence(records, { sequenceID: "A" });
  const byKey = history.recordForSequence(records, { sequenceKey: "legacy-b" });
  const byName = history.recordForSequence(records, { sequenceName: "A" });

  // Then
  assert.equal(byId.id, "a");
  assert.equal(byKey.id, "b");
  assert.equal(byName, null);
});

test("Given one record per sequence When a v2 index is built Then every slot carries ownership metadata", () => {
  // Given
  const records = [
    {
      id: "a",
      sequenceID: "A",
      sequenceKey: "id:A",
      runDir: "C:/records/a",
      updatedAt: "2026-07-11T12:00:00Z"
    },
    {
      id: "b",
      sequenceKey: "legacy-b",
      historyRunDir: "C:/records/b",
      createdAt: "2026-07-11T11:00:00Z"
    }
  ];

  // When
  const index = history.buildIndex("project-1", records, "2026-07-11T13:00:00Z");

  // Then
  assert.equal(index.version, 2);
  assert.equal(index.projectKey, "project-1");
  assert.deepEqual(index.recordsBySequence["id:A"], {
    sequenceID: "A",
    sequenceKey: "id:A",
    recordId: "a",
    runDir: "C:/records/a",
    updatedAt: "2026-07-11T12:00:00Z"
  });
  assert.equal(index.recordsBySequence["key:legacy-b"].recordId, "b");
  assert.equal(index.recordsBySequence["key:legacy-b"].sequenceKey, "legacy-b");
});
