const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const project = require("../client/mask-to-motion-project.js");
const parser = require("../client/mask-to-motion-parser.js");

function gzip(value) {
  return zlib.gzipSync(Buffer.from(value, "utf8"));
}

test("Given a saved Premiere project, When decoded, Then gzip XML metadata is returned", function () {
  const compressed = gzip('<?xml version="1.0"?><PremiereData Version="3"><Project ObjectID="1" /></PremiereData>');
  const result = project.decodeProject(compressed, zlib.gunzipSync);

  assert.equal(result.rootName, "PremiereData");
  assert.match(result.xml, /<Project ObjectID="1"\s*\/>/);
  assert.equal(result.compressedBytes, compressed.length);
  assert.equal(result.uncompressedBytes, Buffer.byteLength(result.xml, "utf8"));
});

test("Given a non-gzip project, When decoded, Then it fails with PROJECT_NOT_GZIP", function () {
  assert.throws(
    function () { project.decodeProject(Buffer.from("plain xml"), zlib.gunzipSync); },
    function (error) { return error && error.code === "PROJECT_NOT_GZIP"; }
  );
});

test("Given corrupt gzip data, When decoded, Then it fails with PROJECT_GZIP_INVALID", function () {
  assert.throws(
    function () { project.decodeProject(Buffer.from([0x1f, 0x8b, 0x08, 0x00]), zlib.gunzipSync); },
    function (error) { return error && error.code === "PROJECT_GZIP_INVALID"; }
  );
});

test("Given gzip text without an XML root, When decoded, Then it fails with PROJECT_XML_INVALID", function () {
  assert.throws(
    function () { project.decodeProject(gzip("not xml"), zlib.gunzipSync); },
    function (error) { return error && error.code === "PROJECT_XML_INVALID"; }
  );
});

test("Given Premiere XML, When indexed, Then structural records are stable across attribute order", function () {
  const left = project.indexXml('<PremiereData Version="3"><Project ObjectID="7" ClassID="4"><Name>Clip 01</Name></Project></PremiereData>');
  const right = project.indexXml('<PremiereData Version="3"><Project ClassID="4" ObjectID="7"><Name>Clip 01</Name></Project></PremiereData>');

  assert.deepEqual(left.records, right.records);
  assert.deepEqual(left.records.map(function (record) { return record.path; }), [
    "/PremiereData[1]",
    "/PremiereData[1]/Project[ObjectID=7]",
    "/PremiereData[1]/Project[ObjectID=7]/Name[1]"
  ]);
  assert.deepEqual(left.records[1].attributes, { ClassID: "4", ObjectID: "7" });
  assert.deepEqual(left.records[1].numericTokenShapes, ["integer", "integer"]);
  assert.equal(left.records[2].textFingerprint.length, 8);
});

test("Given baseline and tracked XML indexes, When diffed, Then added and changed records are sorted and projects stay untouched", function () {
  const beforeXml = '<PremiereData><Project ObjectID="1"><Name>Before</Name></Project></PremiereData>';
  const afterXml = '<PremiereData><Project ObjectID="1"><Name>After</Name><Mask ObjectID="9"><Keyframe>0 1.5</Keyframe></Mask></Project></PremiereData>';
  const before = project.indexXml(beforeXml);
  const after = project.indexXml(afterXml);
  const diff = project.diffIndexes(before, after);

  assert.deepEqual(diff.added.map(function (record) { return record.path; }), [
    "/PremiereData[1]/Project[ObjectID=1]/Mask[ObjectID=9]",
    "/PremiereData[1]/Project[ObjectID=1]/Mask[ObjectID=9]/Keyframe[1]"
  ]);
  assert.deepEqual(diff.removed, []);
  assert.deepEqual(diff.changed.map(function (change) { return change.path; }), [
    "/PremiereData[1]/Project[ObjectID=1]/Name[1]"
  ]);
  assert.equal(beforeXml.includes("Before"), true);
  assert.equal(afterXml.includes("After"), true);
});

test("Given two saved projects, When the probe CLI runs, Then it writes a hashed structural diff report", function (context) {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "tf-mask-motion-"));
  const beforePath = path.join(tempDirectory, "before.prproj");
  const afterPath = path.join(tempDirectory, "after.prproj");
  const outputPath = path.join(tempDirectory, "report.json");
  context.after(function () { fs.rmSync(tempDirectory, { recursive: true, force: true }); });
  fs.writeFileSync(beforePath, gzip("<PremiereData><Project ObjectID=\"1\" /></PremiereData>"));
  fs.writeFileSync(afterPath, gzip("<PremiereData><Project ObjectID=\"1\"><Mask ObjectID=\"2\" /></Project></PremiereData>"));

  const run = childProcess.spawnSync(process.execPath, [
    path.join(__dirname, "..", "tools", "probe-mask-to-motion-project.js"),
    beforePath,
    afterPath,
    "--output",
    outputPath
  ], { encoding: "utf8" });

  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(fs.readFileSync(outputPath, "utf8"));
  assert.equal(report.format, "tf-mask-to-motion-probe");
  assert.equal(report.inputs.length, 2);
  assert.match(report.inputs[0].sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(report.diffs[0].added.map(function (record) { return record.path; }), [
    "/PremiereData[1]/Project[ObjectID=1]/Mask[ObjectID=2]"
  ]);
});

test("Given a Premiere 26 rectangle mask, When extracted, Then ordered regular-mask position samples are returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const xml = fixture.replace("<Sequence ObjectUID=", '<Sequence ObjectRef="900"/><Sequence ObjectUID=');

  const result = parser.extractRegularMaskTracks(xml, {
    sequenceId: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0
  });

  assert.equal(result.premiereVersion, "26.3.2x2");
  assert.deepEqual(result.source, {
    sequenceId: "sequence-fixture",
    trackIndex: 0,
    clipId: "63",
    nodeId: "master-fixture",
    startTicks: 254016000000,
    endTicks: 1270080000000
  });
  assert.deepEqual(result.effect, { componentId: "88", displayName: "Mask2" });
  assert.deepEqual(result.masks, [{
    id: "125",
    name: "Rectangle Mask 02",
    kind: "rectangle",
    trackingMode: "position",
    samples: [
      { ticks: 0, points: [[0.2, 0.5]] },
      { ticks: 8467200000, points: [[0.225, 0.51]] },
      { ticks: 16934400000, points: [[0.25, 0.52]] }
    ]
  }]);
});

test("Given only a Premiere Object Mask, When extracted, Then MASK_NOT_FOUND is returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const xml = fixture.replace("-91445760000000000,2,0,0,0,0,0,0", "-91445760000000000,4,0,0,0,0,0,0");

  assert.throws(
    function () { parser.extractRegularMaskTracks(xml, { sequenceId: "sequence-fixture", trackIndex: 0, clipIndex: 0 }); },
    function (error) { return error && error.code === "MASK_NOT_FOUND"; }
  );
});

test("Given ambiguous linked clips, When no clip selector is supplied, Then MASK_TARGET_AMBIGUOUS is returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const xml = fixture.replace(
    '<TrackItem Index="0" ObjectRef="63"/>',
    '<TrackItem Index="0" ObjectRef="63"/><TrackItem Index="1" ObjectRef="63"/>'
  );

  assert.throws(
    function () { parser.extractRegularMaskTracks(xml, { sequenceId: "sequence-fixture", trackIndex: 0 }); },
    function (error) { return error && error.code === "MASK_TARGET_AMBIGUOUS"; }
  );
});

test("Given a mask without clip component linkage, When extracted, Then MASK_CLIP_LINK_MISSING is returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const xml = fixture.replace('<SelectionComponents ObjectRef="75"/>', "");

  assert.throws(
    function () { parser.extractRegularMaskTracks(xml, { sequenceId: "sequence-fixture", trackIndex: 0, clipIndex: 0 }); },
    function (error) { return error && error.code === "MASK_CLIP_LINK_MISSING"; }
  );
});

test("Given an unseen Premiere project schema, When extracted, Then MASK_SCHEMA_UNSUPPORTED is returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const xml = fixture.replace('<PremiereData Version="3">', '<PremiereData Version="4">');

  assert.throws(
    function () { parser.extractRegularMaskTracks(xml, { sequenceId: "sequence-fixture", trackIndex: 0, clipIndex: 0 }); },
    function (error) { return error && error.code === "MASK_SCHEMA_UNSUPPORTED"; }
  );
});
