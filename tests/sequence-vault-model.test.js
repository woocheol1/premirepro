const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../client/sequence-vault-model.js");

test("sequence vault sanitizes package folder names", function () {
  assert.equal(model.safeSegment('  광고:30초/최종*  ', "Sequence"), "광고-30초-최종-");
  assert.equal(model.safeSegment("...", "Sequence"), "Sequence");
});

test("sequence vault parses frame timecode and rejects invalid frames", function () {
  assert.equal(model.parseTimecode("00:01:02:12", 24), 62.5);
  assert.equal(model.parseTimecode("00:00:00:24", 24), null);
  assert.equal(model.formatTimecode(62.5, 24), "00:01:02:12");
});

test("sequence vault formats package folder sizes for compact UI", function () {
  assert.equal(model.formatBytes(0), "0 B");
  assert.equal(model.formatBytes(133096), "130 KB");
  assert.equal(model.formatBytes(2230248), "2.1 MB");
  assert.equal(model.formatBytes(3221225472), "3 GB");
});

test("sequence vault accepts only complete versioned manifests", function () {
  var manifest = model.normalizeManifest({
    format: model.FORMAT,
    formatVersion: model.VERSION,
    packageId: "seq-1",
    collection: "광고",
    verified: true,
    host: { premiereVersion: "25.6.3", premiereBuild: "12" },
    sequence: { name: "메인", exportedSequenceID: "guid-1", durationSeconds: 10, frameRate: 24 },
    poster: { path: "poster.png", timeSeconds: 2, timecode: "00:00:02:00" },
    artifact: { projectPath: "sequence.prproj", projectRelativePath: "sequence.prproj" },
    dependencies: { mediaCount: 3, offlineCount: 1, warnings: ["폰트 제외"] }
  }, "C:/vault/광고/메인");
  assert.equal(manifest.sequence.name, "메인");
  assert.equal(manifest.host.premiereVersion, "25.6.3");
  assert.equal(manifest.dependencies.offlineCount, 1);
  assert.equal(model.normalizeManifest({ format: model.FORMAT, formatVersion: 2 }, "C:/vault"), null);
});

test("sequence vault filters by collection and search query", function () {
  var items = [
    { packageId: "a", collection: "광고", createdAt: "2026-08-13T10:00:00Z", mode: "project", sequence: { name: "여름 광고" } },
    { packageId: "b", collection: "유튜브", createdAt: "2026-08-13T11:00:00Z", mode: "media", sequence: { name: "브이로그" } }
  ];
  assert.deepEqual(model.filterPackages(items, { collection: "광고", query: "여름" }).map(function (item) { return item.packageId; }), ["a"]);
  assert.deepEqual(model.filterPackages(items, { collection: "all", query: "media" }).map(function (item) { return item.packageId; }), ["b"]);
});
