#!/usr/bin/env node
"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const project = require("../client/mask-to-motion-project.js");

function usage() {
  return "Usage: node tools/probe-mask-to-motion-project.js <before.prproj> <after.prproj> [tracked.prproj] --output <report.json>";
}

function parseArguments(values) {
  const outputIndex = values.indexOf("--output");
  if (outputIndex < 0 || !values[outputIndex + 1]) throw new Error(usage());
  const inputs = values.slice(0, outputIndex);
  if (inputs.length < 2 || values.length !== outputIndex + 2) throw new Error(usage());
  return { inputs: inputs.map(function (value) { return path.resolve(value); }), output: path.resolve(values[outputIndex + 1]) };
}

function safeAttributes(attributes) {
  const result = {};
  Object.keys(attributes || {}).sort().forEach(function (key) {
    const value = String(attributes[key]);
    result[key] = /^[+-]?\d+(?:\.\d+)?$/.test(value)
      ? value
      : "sha256:" + crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
  });
  return result;
}

function safeRecord(record) {
  return {
    path: record.path,
    name: record.name,
    attributes: safeAttributes(record.attributes),
    occurrence: record.occurrence,
    textFingerprint: record.textFingerprint,
    numericTokenShapes: record.numericTokenShapes
  };
}

function readProject(projectPath) {
  const compressed = fs.readFileSync(projectPath);
  const decoded = project.decodeProject(compressed, zlib.gunzipSync);
  const index = project.indexXml(decoded.xml);
  return {
    fileName: path.basename(projectPath),
    sha256: crypto.createHash("sha256").update(compressed).digest("hex"),
    compressedBytes: decoded.compressedBytes,
    uncompressedBytes: decoded.uncompressedBytes,
    rootName: decoded.rootName,
    index: index
  };
}

function safeDiff(left, right) {
  const diff = project.diffIndexes(left.index, right.index);
  return {
    from: left.fileName,
    to: right.fileName,
    added: diff.added.map(safeRecord),
    removed: diff.removed.map(safeRecord),
    changed: diff.changed.map(function (change) {
      return { path: change.path, before: safeRecord(change.before), after: safeRecord(change.after) };
    })
  };
}

function run() {
  const args = parseArguments(process.argv.slice(2));
  const projects = args.inputs.map(readProject);
  const report = {
    format: "tf-mask-to-motion-probe",
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    inputs: projects.map(function (item) {
      return {
        fileName: item.fileName,
        sha256: item.sha256,
        compressedBytes: item.compressedBytes,
        uncompressedBytes: item.uncompressedBytes,
        rootName: item.rootName,
        recordCount: item.index.records.length
      };
    }),
    diffs: projects.slice(1).map(function (item, index) { return safeDiff(projects[index], item); })
  };
  fs.mkdirSync(path.dirname(args.output), { recursive: true });
  fs.writeFileSync(args.output, JSON.stringify(report, null, 2) + "\n", "utf8");
  process.stdout.write(args.output + "\n");
}

try {
  run();
} catch (error) {
  process.stderr.write((error && error.message ? error.message : String(error)) + "\n");
  process.exitCode = 1;
}
