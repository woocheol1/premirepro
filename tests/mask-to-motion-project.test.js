const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const project = require("../client/mask-to-motion-project.js");
const parser = require("../client/mask-to-motion-parser.js");
const model = require("../client/mask-to-motion-model.js");

const RECTANGLE_PATH = "AgAAAAEAAABWeQAAAAIAAAAEAAAAAAAAANytXT4AAMM+3K1dPgAAwz7crV0+AADDPgAAAAAiHMI+AADDPiIcwj4AAMM+IhzCPgAAwz4AAAAAIhzCPgAALz8iHMI+AAAvPyIcwj4AAC8/AAAAANytXT4AAC8/3K1dPgAALz/crV0+AAAvPwE=";

function encodeMaskPath(points) {
  const buffer = Buffer.alloc(25 + (points.length * 24) + ((points.length - 1) * 4) + 1);
  buffer.writeUInt32LE(2, 0);
  buffer.writeUInt32LE(1, 4);
  buffer.writeUInt32LE(31062, 8);
  buffer.writeUInt32LE(2, 13);
  buffer.writeUInt32LE(points.length, 17);
  let offset = 25;
  points.forEach(function (point, index) {
    for (let copy = 0; copy < 3; copy += 1) {
      buffer.writeFloatLE(point[0], offset);
      buffer.writeFloatLE(point[1], offset + 4);
      offset += 8;
    }
    if (index < points.length - 1) offset += 4;
  });
  buffer[offset] = 1;
  return buffer.toString("base64");
}

function encodeTrackerTransform(matrix) {
  const buffer = Buffer.alloc(104);
  buffer.writeUInt32LE(1, 0);
  matrix.forEach(function (value, index) {
    buffer.writeFloatLE(value, 4 + (index * 4));
  });
  buffer.writeFloatLE(1, 4 + (22 * 4));
  buffer.writeFloatLE(1, 4 + (23 * 4));
  return buffer.toString("base64");
}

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

test("Given a Premiere 26 rectangle mask, When extracted, Then ordered similarity samples and output capabilities are returned", function () {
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
  assert.deepEqual(result.excludedMasks, [
    { id: "124", name: "Object Mask 01", reason: "objectMask" }
  ]);
  const mask = result.masks[0];
  assert.equal(mask.id, "125");
  assert.equal(mask.name, "Rectangle Mask 02");
  assert.equal(mask.kind, "rectangle");
  assert.equal(mask.trackingMode, "similarity");
  assert.equal(mask.tracked, true);
  assert.equal(mask.keyframeCount, 3);
  assert.deepEqual(mask.availableOutputs, { position: true, scale: true, rotation: true, cornerPin: false });
  assert.deepEqual(mask.samples.map(function (sample) {
    return {
      ticks: sample.ticks,
      center: sample.center,
      scale: sample.scale,
      rotation: sample.rotation,
      cornerCount: sample.corners.length
    };
  }), [
    { ticks: 0, center: [0.2, 0.5], scale: [1, 1], rotation: 0, cornerCount: 4 },
    { ticks: 8467200000, center: [0.225, 0.51], scale: [1.1, 1.2], rotation: 15, cornerCount: 4 },
    { ticks: 16934400000, center: [0.25, 0.52], scale: [1.2, 1.4], rotation: 30, cornerCount: 4 }
  ]);
});

test("Given Premiere 26 tracker matrices at source-media times, When extracted, Then transformed geometry is clip-relative", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const frameTicks = 8467200000;
  const sourceInTicks = 1000000000000;
  const identity = encodeTrackerTransform([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const translated = encodeTrackerTransform([1, 0, 0, 0, 1, 0, 0.1, 0.2, 1]);
  const angle = Math.PI / 12;
  const aspect = 640 / 360;
  const rotatedMatrix = [
    0.8 * Math.cos(angle), 0.8 * Math.sin(angle) * aspect, 0,
    -0.8 * Math.sin(angle) / aspect, 0.8 * Math.cos(angle), 0,
    0.1, 0.2, 1
  ];
  const rotated = encodeTrackerTransform(rotatedMatrix);
  const xml = fixture
    .replace(
      '<SubClip ObjectID="74" Version="6">',
      '<SubClip ObjectID="74" Version="6"><Clip ObjectRef="180"/>'
    )
    .replace(
      "<Keyframes>16934400000,AQ==;0,AQ==;8467200000,AQ==;</Keyframes>",
      "<Keyframes>" + (sourceInTicks + (frameTicks * 2)) + "," + rotated + ";" +
        sourceInTicks + "," + identity + ";" +
        (sourceInTicks + frameTicks) + "," + translated + ";</Keyframes>"
    )
    .replace(
      "</PremiereData>",
      '<VideoClip ObjectID="180" Version="11"><Clip Version="18"><InPoint>' + sourceInTicks + "</InPoint></Clip></VideoClip></PremiereData>"
    );

  const mask = parser.extractRegularMaskTracks(xml, {
    sequenceId: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0
  }).masks[0];

  assert.deepEqual(mask.samples.map(function (sample) { return sample.ticks; }), [0, frameTicks, frameTicks * 2]);
  assert.deepEqual(mask.samples[0].center.map(function (value) { return Math.round(value * 1000000) / 1000000; }), [0.297802, 0.532227]);
  assert.equal(mask.trackingMode, "similarity");
  assert.deepEqual(mask.samples[2].center.map(function (value) { return Math.round(value * 1000000) / 1000000; }), [0.268136, 0.720894]);
});

test("Given a real Premiere rectangle path payload, When decoded, Then ordered normalized vertices are returned", function () {
  const result = parser.decodeMaskPath(RECTANGLE_PATH);

  assert.equal(result.closed, true);
  assert.deepEqual(result.vertices.map(function (vertex) {
    return vertex.anchor.map(function (value) { return Math.round(value * 1000000) / 1000000; });
  }), [
    [0.216484, 0.380859],
    [0.379121, 0.380859],
    [0.379121, 0.683594],
    [0.216484, 0.683594]
  ]);
});

test("Given a static skewed Pen path, When extracted, Then it remains a similarity mask", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const skewed = encodeMaskPath([[0.2, 0.3], [0.8, 0.25], [0.7, 0.8], [0.1, 0.7]]);
  const xml = fixture
    .replace("-91445760000000000,2,0,0,0,0,0,0", "-91445760000000000,3,0,0,0,0,0,0")
    .split(RECTANGLE_PATH).join(skewed);

  const mask = parser.extractRegularMaskTracks(xml, {
    sequenceId: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0
  }).masks[0];

  assert.equal(mask.trackingMode, "similarity");
  assert.deepEqual(mask.availableOutputs, { position: true, scale: true, rotation: true, cornerPin: false });
});

test("Given projectively changing four-corner paths, When extracted, Then Corner Pin capability is returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const middle = encodeMaskPath([[0.2, 0.3], [0.8, 0.25], [0.7, 0.8], [0.1, 0.7]]);
  const end = encodeMaskPath([[0.18, 0.35], [0.82, 0.2], [0.68, 0.85], [0.12, 0.72]]);
  const xml = fixture
    .replace("8467200000," + RECTANGLE_PATH, "8467200000," + middle)
    .replace("16934400000," + RECTANGLE_PATH, "16934400000," + end);

  const mask = parser.extractRegularMaskTracks(xml, {
    sequenceId: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0
  }).masks[0];

  assert.equal(mask.trackingMode, "perspective");
  assert.deepEqual(mask.availableOutputs, { position: false, scale: false, rotation: false, cornerPin: true });
});

test("Given an untracked regular mask, When extracted, Then MASK_NOT_FOUND is returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const xml = fixture.replace(
    "<Keyframes>16934400000,AQ==;0,AQ==;8467200000,AQ==;</Keyframes>",
    "<Keyframes>0,AQ==;</Keyframes>"
  );

  assert.throws(
    function () { parser.extractRegularMaskTracks(xml, { sequenceId: "sequence-fixture", trackIndex: 0, clipIndex: 0 }); },
    function (error) { return error && error.code === "MASK_NOT_FOUND"; }
  );
});

test("Given regular non-rectangle mask types, When extracted, Then ellipse and pen masks remain selectable", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const ellipse = parser.extractRegularMaskTracks(
    fixture.replace("-91445760000000000,2,0,0,0,0,0,0", "-91445760000000000,1,0,0,0,0,0,0"),
    { sequenceId: "sequence-fixture", trackIndex: 0, clipIndex: 0 }
  ).masks[0];
  const pen = parser.extractRegularMaskTracks(
    fixture.replace("-91445760000000000,2,0,0,0,0,0,0", "-91445760000000000,3,0,0,0,0,0,0"),
    { sequenceId: "sequence-fixture", trackIndex: 0, clipIndex: 0 }
  ).masks[0];

  assert.equal(ellipse.kind, "ellipse");
  assert.equal(ellipse.name, "Ellipse Mask 02");
  assert.equal(pen.kind, "pen");
  assert.equal(pen.name, "Pen Mask 02");
});

test("Given a tracked five-point Pen mask, When converted, Then similarity Motion tracks are produced", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const start = encodeMaskPath([[0.2, 0.2], [0.7, 0.2], [0.8, 0.5], [0.5, 0.8], [0.2, 0.6]]);
  const middle = encodeMaskPath([[0.22, 0.21], [0.72, 0.21], [0.82, 0.51], [0.52, 0.81], [0.22, 0.61]]);
  const end = encodeMaskPath([[0.25, 0.22], [0.75, 0.22], [0.85, 0.52], [0.55, 0.82], [0.25, 0.62]]);
  const xml = fixture
    .replace("-91445760000000000,2,0,0,0,0,0,0", "-91445760000000000,3,0,0,0,0,0,0")
    .replace(RECTANGLE_PATH, start)
    .replace(RECTANGLE_PATH, middle)
    .replace(RECTANGLE_PATH, end);
  const mask = parser.extractRegularMaskTracks(xml, {
    sequenceId: "sequence-fixture",
    trackIndex: 0,
    clipIndex: 0
  }).masks[0];

  assert.equal(mask.kind, "pen");
  assert.equal(mask.trackingMode, "similarity");
  const result = model.buildMotionTracks({
    samples: mask.samples,
    clipStartTicks: 0,
    frameSize: [640, 360],
    coordinateSpace: "pixels",
    baseValues: { position: [320, 180], scale: 100, rotation: 0 },
    appliedItems: { position: true, scale: true, rotation: true }
  });

  assert.equal(result.tracks.position.length, 3);
  assert.equal(result.tracks.scale.length, 3);
  assert.equal(result.tracks.rotation.length, 3);
});

test("Given only a Premiere Object Mask, When extracted, Then OBJECT_MASK_UNSUPPORTED is returned", function () {
  const fixture = fs.readFileSync(path.join(__dirname, "fixtures", "mask-to-motion", "premiere-26-rectangle.xml"), "utf8");
  const xml = fixture.replace("-91445760000000000,2,0,0,0,0,0,0", "-91445760000000000,4,0,0,0,0,0,0");

  assert.throws(
    function () { parser.extractRegularMaskTracks(xml, { sequenceId: "sequence-fixture", trackIndex: 0, clipIndex: 0 }); },
    function (error) {
      return error
        && error.code === "OBJECT_MASK_UNSUPPORTED"
        && /Object Mask는 지원하지 않습니다/.test(error.message)
        && /타원 \/ 사각형 \/ 펜/.test(error.message);
    }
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
